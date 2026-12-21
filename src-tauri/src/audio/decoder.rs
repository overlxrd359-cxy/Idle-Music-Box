use std::fs::File;
use std::path::Path;

use anyhow::{Context, Result};
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{Decoder, DecoderOptions, CODEC_TYPE_NULL};
use symphonia::core::errors::Error as SymphoniaError;
use symphonia::core::formats::{FormatOptions, FormatReader, SeekMode, SeekTo};
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;
use symphonia::core::units::Time;

use super::resampler::StereoResampler;
use super::AudioError;

/// Decodes a single audio source into resampled interleaved stereo `f32` frames.
pub struct AudioDeck {
    pub path: String,
    format: Box<dyn FormatReader>,
    decoder: Box<dyn Decoder>,
    track_id: u32,
    dst_sample_rate: u32,
    duration_secs: f64,
    /// Current playback position in output frames
    played_dst_frames: u64,
    resampler: StereoResampler,
    sample_buf: Option<SampleBuffer<f32>>,
    stereo_scratch: Vec<f32>,
    eof: bool,
    last_error: Option<String>,
}

impl AudioDeck {
    pub fn open(path: &str, dst_sample_rate: u32) -> Result<Self> {
        let file =
            File::open(path).with_context(|| format!("Failed to open audio file: {path}"))?;
        let mss = MediaSourceStream::new(Box::new(file), Default::default());

        let mut hint = Hint::new();
        if let Some(ext) = Path::new(path).extension().and_then(|e| e.to_str()) {
            hint.with_extension(ext);
        }

        let probed = symphonia::default::get_probe()
            .format(
                &hint,
                mss,
                &FormatOptions {
                    enable_gapless: true,
                    ..Default::default()
                },
                &MetadataOptions::default(),
            )
            .with_context(|| format!("Unsupported or invalid audio format: {path}"))?;

        let format = probed.format;
        let track = format
            .tracks()
            .iter()
            .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
            .ok_or_else(|| AudioError(format!("No decodable audio track found in {path}")))?;

        let track_id = track.id;
        let codec_params = track.codec_params.clone();
        let src_sample_rate = codec_params.sample_rate.unwrap_or(44_100);

        let duration_secs = match (codec_params.n_frames, codec_params.time_base) {
            (Some(n_frames), Some(tb)) => {
                let time = tb.calc_time(n_frames);
                time.seconds as f64 + time.frac
            }
            (Some(n_frames), None) => n_frames as f64 / src_sample_rate as f64,
            _ => 0.0,
        };

        let decoder = symphonia::default::get_codecs()
            .make(&codec_params, &DecoderOptions::default())
            .with_context(|| format!("Failed to initialize decoder for {path}"))?;

        Ok(Self {
            path: path.to_string(),
            format,
            decoder,
            track_id,
            dst_sample_rate,
            duration_secs,
            played_dst_frames: 0,
            resampler: StereoResampler::new(src_sample_rate, dst_sample_rate),
            sample_buf: None,
            stereo_scratch: Vec::with_capacity(8192),
            eof: false,
            last_error: None,
        })
    }

    pub fn duration_secs(&self) -> f64 {
        self.duration_secs
    }

    pub fn position_secs(&self) -> f64 {
        if self.dst_sample_rate == 0 {
            0.0
        } else {
            self.played_dst_frames as f64 / self.dst_sample_rate as f64
        }
    }

    pub fn remaining_secs(&self) -> f64 {
        if self.duration_secs <= 0.0 {
            f64::INFINITY
        } else {
            (self.duration_secs - self.position_secs()).max(0.0)
        }
    }

    pub fn is_eof(&self) -> bool {
        self.eof
    }

    pub fn take_error(&mut self) -> Option<String> {
        self.last_error.take()
    }

    /// Seek accurately to `seconds`.
    pub fn seek(&mut self, seconds: f64) -> Result<()> {
        let clamped = if self.duration_secs > 0.0 {
            seconds.clamp(0.0, (self.duration_secs - 0.05).max(0.0))
        } else {
            seconds.max(0.0)
        };

        let whole_secs = clamped.floor() as u64;
        let frac = clamped - whole_secs as f64;
        let seek_to = SeekTo::Time {
            time: Time::new(whole_secs, frac),
            track_id: Some(self.track_id),
        };

        let seeked = self.format.seek(SeekMode::Accurate, seek_to)?;
        self.decoder.reset();
        self.resampler.reset();
        self.eof = false;
        self.last_error = None;

        // Sync frame counter to actual seek timestamp if available
        let actual_secs =
            if let Some(track) = self.format.tracks().iter().find(|t| t.id == self.track_id) {
                if let Some(tb) = track.codec_params.time_base {
                    let t = tb.calc_time(seeked.actual_ts);
                    t.seconds as f64 + t.frac
                } else {
                    clamped
                }
            } else {
                clamped
            };

        self.played_dst_frames = (actual_secs * self.dst_sample_rate as f64) as u64;
        Ok(())
    }

    /// Fill `out` with up to `max_frames` interleaved stereo `f32` frames.
    /// Returns the number of frames written.
    pub fn read_frames(&mut self, out: &mut [f32], max_frames: usize) -> usize {
        let mut total_written = 0;

        while total_written < max_frames {
            let need = max_frames - total_written;
            let got = self
                .resampler
                .pull_stereo(&mut out[total_written * 2..], need);
            total_written += got;
            self.played_dst_frames += got as u64;

            if total_written >= max_frames {
                break;
            }

            if self.eof {
                break;
            }

            if !self.decode_next_packet() {
                self.eof = true;
                break;
            }
        }

        total_written
    }

    fn decode_next_packet(&mut self) -> bool {
        loop {
            let packet = match self.format.next_packet() {
                Ok(p) => p,
                Err(err) => match classify_packet_error(&err) {
                    PacketErrorAction::Eof => return false,
                    PacketErrorAction::ResetAndContinue => {
                        self.decoder.reset();
                        continue;
                    }
                    PacketErrorAction::Fatal(msg) => {
                        log::warn!("Audio packet read error in {}: {msg}", self.path);
                        self.last_error = Some(msg);
                        return false;
                    }
                },
            };

            if packet.track_id() != self.track_id {
                continue;
            }

            match self.decoder.decode(&packet) {
                Ok(decoded) => {
                    let spec = *decoded.spec();
                    let frames = decoded.frames();
                    if frames == 0 {
                        continue;
                    }

                    let required = frames * spec.channels.count();
                    if self
                        .sample_buf
                        .as_ref()
                        .is_none_or(|buf| buf.capacity() < required)
                    {
                        self.sample_buf =
                            Some(SampleBuffer::<f32>::new(decoded.capacity() as u64, spec));
                    }

                    let buf = self.sample_buf.get_or_insert_with(|| {
                        SampleBuffer::<f32>::new(decoded.capacity() as u64, spec)
                    });
                    buf.copy_interleaved_ref(decoded);
                    let samples = buf.samples();
                    let ch = spec.channels.count().max(1);

                    self.stereo_scratch.clear();
                    self.stereo_scratch.reserve(frames * 2);
                    match ch {
                        1 => {
                            for &s in samples {
                                self.stereo_scratch.push(s);
                                self.stereo_scratch.push(s);
                            }
                        }
                        2 => {
                            self.stereo_scratch.extend_from_slice(samples);
                        }
                        _ => {
                            // Downmix multi-channel to stereo using first two channels
                            for frame in samples.chunks_exact(ch) {
                                self.stereo_scratch.push(frame[0]);
                                self.stereo_scratch.push(frame[1]);
                            }
                        }
                    }

                    self.resampler.push_stereo(&self.stereo_scratch);
                    return true;
                }
                Err(SymphoniaError::DecodeError(_)) => {
                    // Skip corrupted packet and continue
                    continue;
                }
                Err(err) => {
                    let msg = format!("音频解码异常：{err}");
                    log::warn!("Audio decode error in {}: {msg}", self.path);
                    self.last_error = Some(msg);
                    return false;
                }
            }
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
enum PacketErrorAction {
    Eof,
    ResetAndContinue,
    Fatal(String),
}

fn classify_packet_error(err: &SymphoniaError) -> PacketErrorAction {
    match err {
        SymphoniaError::IoError(io_err) if io_err.kind() == std::io::ErrorKind::UnexpectedEof => {
            PacketErrorAction::Eof
        }
        SymphoniaError::ResetRequired => PacketErrorAction::ResetAndContinue,
        other => PacketErrorAction::Fatal(format!("音频流读取失败：{other}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classify_packet_error_distinguishes_eof_reset_and_fatal_io() {
        let eof = SymphoniaError::IoError(std::io::Error::new(
            std::io::ErrorKind::UnexpectedEof,
            "eof",
        ));
        assert_eq!(classify_packet_error(&eof), PacketErrorAction::Eof);

        assert_eq!(
            classify_packet_error(&SymphoniaError::ResetRequired),
            PacketErrorAction::ResetAndContinue
        );

        let disk_err = SymphoniaError::IoError(std::io::Error::new(
            std::io::ErrorKind::PermissionDenied,
            "disk read failed",
        ));
        assert!(matches!(
            classify_packet_error(&disk_err),
            PacketErrorAction::Fatal(_)
        ));
    }
}
