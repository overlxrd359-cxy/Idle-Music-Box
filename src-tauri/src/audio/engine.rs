use std::f32::consts::FRAC_PI_2;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use anyhow::{anyhow, Result};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{SampleFormat, Stream, StreamConfig};
use crossbeam_channel::{bounded, Receiver, Sender};
use ringbuf::traits::{Consumer, Observer, Producer, Split};
use ringbuf::HeapRb;

use super::decoder::AudioDeck;

const MIX_CHUNK_FRAMES: usize = 512;
/// ~170ms ring buffer at 48kHz stereo: low latency for seek/pause, immune to gaming CPU spikes
const RING_BUFFER_FRAMES: usize = 8192;

#[derive(Debug, Clone)]
pub enum AudioCommand {
    /// Load and immediately play a track. If `fade_secs > 0.0` and already playing, smooth crossfades.
    LoadAndPlay { path: String, fade_secs: f32 },
    /// Preload the upcoming track into Deck B for seamless Gapless or Crossfade transition.
    PreloadNext { path: Option<String> },
    Play,
    Pause,
    Stop,
    Seek { seconds: f64 },
    SetVolume { volume: f32 },
    SetCrossfade { seconds: f32 },
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioEnergy {
    pub bass: f32,
    pub rms: f32,
    pub peak: f32,
}

#[derive(Debug, Clone)]
pub enum AudioEvent {
    /// Primary track naturally ended or seamlessly transitioned into preloaded Deck B.
    TrackTransitioned { promoted_preloaded: bool },
    /// Failed to decode or open an audio file.
    Error(String),
}

struct SharedAtomics {
    is_playing: AtomicBool,
    position_ms: AtomicU64,
    duration_ms: AtomicU64,
    volume_bits: AtomicU32,
    crossfade_bits: AtomicU32,
    bass_bits: AtomicU32,
    rms_bits: AtomicU32,
    peak_bits: AtomicU32,
}

impl SharedAtomics {
    fn new() -> Self {
        Self {
            is_playing: AtomicBool::new(false),
            position_ms: AtomicU64::new(0),
            duration_ms: AtomicU64::new(0),
            volume_bits: AtomicU32::new(0.8_f32.to_bits()),
            crossfade_bits: AtomicU32::new(3.0_f32.to_bits()),
            bass_bits: AtomicU32::new(0.0_f32.to_bits()),
            rms_bits: AtomicU32::new(0.0_f32.to_bits()),
            peak_bits: AtomicU32::new(0.0_f32.to_bits()),
        }
    }
}

pub struct AudioEngine {
    cmd_tx: Sender<AudioCommand>,
    atomics: Arc<SharedAtomics>,
    // Keep the cpal stream alive for the lifetime of the engine
    _stream: Stream,
}

// Stream is owned on creation and only dropped on app exit
unsafe impl Send for AudioEngine {}
unsafe impl Sync for AudioEngine {}

impl AudioEngine {
    pub fn start(event_tx: Sender<AudioEvent>) -> Result<Self> {
        let host = cpal::default_host();
        let device = host
            .default_output_device()
            .ok_or_else(|| anyhow!("No default audio output device found"))?;

        let supported_config = device.default_output_config()?;
        let dst_sample_rate = supported_config.sample_rate().0;
        let dst_channels = supported_config.channels() as usize;
        let sample_format = supported_config.sample_format();
        let stream_config: StreamConfig = supported_config.into();

        let rb = HeapRb::<f32>::new(RING_BUFFER_FRAMES * 2);
        let (prod, mut cons) = rb.split();

        let atomics = Arc::new(SharedAtomics::new());
        let cb_atomics = Arc::clone(&atomics);

        let err_fn = |err| log::error!("CPAL output stream error: {err}");

        let stream = match sample_format {
            SampleFormat::F32 => device.build_output_stream(
                &stream_config,
                move |data: &mut [f32], _| {
                    fill_output_f32(data, dst_channels, &mut cons, &cb_atomics);
                },
                err_fn,
                None,
            )?,
            SampleFormat::I16 => device.build_output_stream(
                &stream_config,
                move |data: &mut [i16], _| {
                    fill_output_i16(data, dst_channels, &mut cons, &cb_atomics);
                },
                err_fn,
                None,
            )?,
            SampleFormat::U16 => device.build_output_stream(
                &stream_config,
                move |data: &mut [u16], _| {
                    fill_output_u16(data, dst_channels, &mut cons, &cb_atomics);
                },
                err_fn,
                None,
            )?,
            other => return Err(anyhow!("Unsupported CPAL sample format: {other:?}")),
        };

        stream.play()?;

        let (cmd_tx, cmd_rx) = bounded::<AudioCommand>(64);
        let worker_atomics = Arc::clone(&atomics);

        thread::Builder::new()
            .name("idle-audio-mixer".into())
            .spawn(move || {
                run_mixer_loop(dst_sample_rate, prod, cmd_rx, event_tx, worker_atomics);
            })?;

        Ok(Self {
            cmd_tx,
            atomics,
            _stream: stream,
        })
    }

    pub fn send(&self, cmd: AudioCommand) {
        let _ = self.cmd_tx.send(cmd);
    }

    pub fn is_playing(&self) -> bool {
        self.atomics.is_playing.load(Ordering::Relaxed)
    }

    pub fn position_secs(&self) -> f64 {
        self.atomics.position_ms.load(Ordering::Relaxed) as f64 / 1000.0
    }

    pub fn duration_secs(&self) -> f64 {
        self.atomics.duration_ms.load(Ordering::Relaxed) as f64 / 1000.0
    }

    pub fn volume(&self) -> f32 {
        f32::from_bits(self.atomics.volume_bits.load(Ordering::Relaxed))
    }

    pub fn crossfade_secs(&self) -> f32 {
        f32::from_bits(self.atomics.crossfade_bits.load(Ordering::Relaxed))
    }

    pub fn energy(&self) -> AudioEnergy {
        AudioEnergy {
            bass: f32::from_bits(self.atomics.bass_bits.load(Ordering::Relaxed)),
            rms: f32::from_bits(self.atomics.rms_bits.load(Ordering::Relaxed)),
            peak: f32::from_bits(self.atomics.peak_bits.load(Ordering::Relaxed)),
        }
    }
}

/// Real-time audio callback (lock-free, zero allocations)
fn fill_output_f32<C: Consumer<Item = f32>>(
    data: &mut [f32],
    dst_channels: usize,
    cons: &mut C,
    atomics: &SharedAtomics,
) {
    let playing = atomics.is_playing.load(Ordering::Relaxed);
    let vol = f32::from_bits(atomics.volume_bits.load(Ordering::Relaxed));

    if !playing {
        data.fill(0.0);
        return;
    }

    for frame in data.chunks_mut(dst_channels.max(1)) {
        let l = cons.try_pop().unwrap_or(0.0) * vol;
        let r = cons.try_pop().unwrap_or(0.0) * vol;
        match frame.len() {
            0 => {}
            1 => frame[0] = (l + r) * 0.5,
            2 => {
                frame[0] = l;
                frame[1] = r;
            }
            _ => {
                frame[0] = l;
                frame[1] = r;
                for s in &mut frame[2..] {
                    *s = 0.0;
                }
            }
        }
    }
}

fn fill_output_i16<C: Consumer<Item = f32>>(
    data: &mut [i16],
    dst_channels: usize,
    cons: &mut C,
    atomics: &SharedAtomics,
) {
    let playing = atomics.is_playing.load(Ordering::Relaxed);
    let vol = f32::from_bits(atomics.volume_bits.load(Ordering::Relaxed));

    if !playing {
        data.fill(0);
        return;
    }

    for frame in data.chunks_mut(dst_channels.max(1)) {
        let l = (cons.try_pop().unwrap_or(0.0) * vol).clamp(-1.0, 1.0);
        let r = (cons.try_pop().unwrap_or(0.0) * vol).clamp(-1.0, 1.0);
        let li = (l * i16::MAX as f32) as i16;
        let ri = (r * i16::MAX as f32) as i16;
        match frame.len() {
            0 => {}
            1 => frame[0] = (((l + r) * 0.5) * i16::MAX as f32) as i16,
            2 => {
                frame[0] = li;
                frame[1] = ri;
            }
            _ => {
                frame[0] = li;
                frame[1] = ri;
                for s in &mut frame[2..] {
                    *s = 0;
                }
            }
        }
    }
}

fn fill_output_u16<C: Consumer<Item = f32>>(
    data: &mut [u16],
    dst_channels: usize,
    cons: &mut C,
    atomics: &SharedAtomics,
) {
    let playing = atomics.is_playing.load(Ordering::Relaxed);
    let vol = f32::from_bits(atomics.volume_bits.load(Ordering::Relaxed));

    if !playing {
        data.fill(u16::MAX / 2);
        return;
    }

    for frame in data.chunks_mut(dst_channels.max(1)) {
        let l = (cons.try_pop().unwrap_or(0.0) * vol).clamp(-1.0, 1.0);
        let r = (cons.try_pop().unwrap_or(0.0) * vol).clamp(-1.0, 1.0);
        let lu = ((l * 0.5 + 0.5) * u16::MAX as f32) as u16;
        let ru = ((r * 0.5 + 0.5) * u16::MAX as f32) as u16;
        match frame.len() {
            0 => {}
            1 => frame[0] = (((l + r) * 0.25 + 0.5) * u16::MAX as f32) as u16,
            2 => {
                frame[0] = lu;
                frame[1] = ru;
            }
            _ => {
                frame[0] = lu;
                frame[1] = ru;
                for s in &mut frame[2..] {
                    *s = u16::MAX / 2;
                }
            }
        }
    }
}

struct ActiveFade {
    outgoing: AudioDeck,
    total_frames: u64,
    elapsed_frames: u64,
}

fn run_mixer_loop<P: Producer<Item = f32> + Observer>(
    dst_sample_rate: u32,
    mut prod: P,
    cmd_rx: Receiver<AudioCommand>,
    event_tx: Sender<AudioEvent>,
    atomics: Arc<SharedAtomics>,
) {
    let mut primary: Option<AudioDeck> = None;
    let mut preloaded: Option<AudioDeck> = None;
    let mut active_fade: Option<ActiveFade> = None;
    let mut is_playing = false;
    let mut crossfade_secs: f32 = 3.0;

    let mut buf_a = vec![0.0f32; MIX_CHUNK_FRAMES * 2];
    let mut buf_b = vec![0.0f32; MIX_CHUNK_FRAMES * 2];
    let mut mix_out = vec![0.0f32; MIX_CHUNK_FRAMES * 2];

    // Simple 1-pole low-pass filter (~180Hz) for ultra-cheap bass energy extraction
    let dt = 1.0 / dst_sample_rate.max(1) as f32;
    let rc = 1.0 / (2.0 * std::f32::consts::PI * 180.0);
    let lp_alpha = dt / (rc + dt);
    let mut lp_state = 0.0f32;
    let mut smooth_bass = 0.0f32;
    let mut smooth_rms = 0.0f32;

    loop {
        // Drain all pending commands without blocking when playing
        while let Ok(cmd) = cmd_rx.try_recv() {
            handle_command(
                cmd,
                dst_sample_rate,
                &mut primary,
                &mut preloaded,
                &mut active_fade,
                &mut is_playing,
                &mut crossfade_secs,
                &atomics,
                &event_tx,
            );
        }

        if !is_playing || primary.is_none() {
            // Decay energy smoothly to 0 when paused
            if smooth_bass > 0.001 || smooth_rms > 0.001 {
                smooth_bass *= 0.85;
                smooth_rms *= 0.85;
                atomics.bass_bits.store(smooth_bass.to_bits(), Ordering::Relaxed);
                atomics.rms_bits.store(smooth_rms.to_bits(), Ordering::Relaxed);
                atomics.peak_bits.store(0.0_f32.to_bits(), Ordering::Relaxed);
            }
            // Wait efficiently on command channel (near 0% CPU when idle)
            if let Ok(cmd) = cmd_rx.recv_timeout(Duration::from_millis(25)) {
                handle_command(
                    cmd,
                    dst_sample_rate,
                    &mut primary,
                    &mut preloaded,
                    &mut active_fade,
                    &mut is_playing,
                    &mut crossfade_secs,
                    &atomics,
                    &event_tx,
                );
            }
            continue;
        }

        // Wait if ring buffer is sufficiently full
        if prod.vacant_len() < MIX_CHUNK_FRAMES * 2 {
            thread::sleep(Duration::from_millis(4));
            continue;
        }

        // Check if we should trigger automatic end-of-track Crossfade into preloaded Deck B
        if active_fade.is_none() && crossfade_secs > 0.05 && preloaded.is_some() {
            if let Some(deck) = primary.as_ref() {
                let rem = deck.remaining_secs();
                if rem.is_finite() && rem <= crossfade_secs as f64 && deck.duration_secs() > crossfade_secs as f64 * 1.5 {
                    let outgoing = primary.take().unwrap();
                    let incoming = preloaded.take().unwrap();
                    let fade_frames = (rem.max(0.1) * dst_sample_rate as f64) as u64;
                    primary = Some(incoming);
                    active_fade = Some(ActiveFade {
                        outgoing,
                        total_frames: fade_frames.max(1),
                        elapsed_frames: 0,
                    });
                    if let Some(p) = primary.as_ref() {
                        atomics
                            .duration_ms
                            .store((p.duration_secs() * 1000.0) as u64, Ordering::Relaxed);
                    }
                    let _ = event_tx.send(AudioEvent::TrackTransitioned {
                        promoted_preloaded: true,
                    });
                }
            }
        }

        let deck_a = match primary.as_mut() {
            Some(d) => d,
            None => continue,
        };

        buf_a.fill(0.0);
        let frames_a = deck_a.read_frames(&mut buf_a, MIX_CHUNK_FRAMES);

        // Handle natural EOF (Gapless or track end)
        if frames_a == 0 && deck_a.is_eof() {
            if let Some(next_deck) = preloaded.take() {
                // Gapless 0ms promotion!
                primary = Some(next_deck);
                if let Some(p) = primary.as_ref() {
                    atomics
                        .duration_ms
                        .store((p.duration_secs() * 1000.0) as u64, Ordering::Relaxed);
                    atomics.position_ms.store(0, Ordering::Relaxed);
                }
                let _ = event_tx.send(AudioEvent::TrackTransitioned {
                    promoted_preloaded: true,
                });
                continue;
            } else {
                // End of queue
                is_playing = false;
                atomics.is_playing.store(false, Ordering::Relaxed);
                let _ = event_tx.send(AudioEvent::TrackTransitioned {
                    promoted_preloaded: false,
                });
                continue;
            }
        }

        // Mix active equal-power crossfade if running
        let mut fade_done = false;
        if let Some(fade) = active_fade.as_mut() {
            buf_b.fill(0.0);
            let frames_out = fade.outgoing.read_frames(&mut buf_b, frames_a);

            for i in 0..frames_a {
                let progress = ((fade.elapsed_frames + i as u64) as f32 / fade.total_frames as f32)
                    .clamp(0.0, 1.0);
                // Equal-power crossfade curves (smooth perceived loudness)
                let gain_in = (progress * FRAC_PI_2).sin();
                let gain_out = (progress * FRAC_PI_2).cos();

                let out_l = if i < frames_out { buf_b[i * 2] } else { 0.0 };
                let out_r = if i < frames_out { buf_b[i * 2 + 1] } else { 0.0 };

                mix_out[i * 2] = (buf_a[i * 2] * gain_in + out_l * gain_out).clamp(-1.0, 1.0);
                mix_out[i * 2 + 1] =
                    (buf_a[i * 2 + 1] * gain_in + out_r * gain_out).clamp(-1.0, 1.0);
            }

            fade.elapsed_frames += frames_a as u64;
            if fade.elapsed_frames >= fade.total_frames || fade.outgoing.is_eof() {
                fade_done = true;
            }
        } else {
            mix_out[..frames_a * 2].copy_from_slice(&buf_a[..frames_a * 2]);
        }

        if fade_done {
            active_fade = None;
        }

        // Update position atomic
        if let Some(p) = primary.as_ref() {
            atomics
                .position_ms
                .store((p.position_secs() * 1000.0) as u64, Ordering::Relaxed);
        }

        // Compute ultra-lightweight audio energy (bass + rms + peak)
        let mut sum_sq = 0.0f32;
        let mut bass_sq = 0.0f32;
        let mut peak = 0.0f32;
        for i in 0..frames_a {
            let mono = (mix_out[i * 2] + mix_out[i * 2 + 1]) * 0.5;
            let abs_m = mono.abs();
            if abs_m > peak {
                peak = abs_m;
            }
            sum_sq += mono * mono;
            lp_state += lp_alpha * (mono - lp_state);
            bass_sq += lp_state * lp_state;
        }
        if frames_a > 0 {
            let rms = (sum_sq / frames_a as f32).sqrt();
            let bass = (bass_sq / frames_a as f32).sqrt();
            smooth_rms = smooth_rms * 0.7 + rms * 0.3;
            smooth_bass = smooth_bass * 0.65 + (bass * 1.8).min(1.0) * 0.35;
            atomics.bass_bits.store(smooth_bass.to_bits(), Ordering::Relaxed);
            atomics.rms_bits.store(smooth_rms.to_bits(), Ordering::Relaxed);
            atomics.peak_bits.store(peak.to_bits(), Ordering::Relaxed);
        }

        // Push mixed stereo samples into lock-free ring buffer
        let _ = prod.push_slice(&mix_out[..frames_a * 2]);
    }
}

#[allow(clippy::too_many_arguments)]
fn handle_command(
    cmd: AudioCommand,
    dst_sample_rate: u32,
    primary: &mut Option<AudioDeck>,
    preloaded: &mut Option<AudioDeck>,
    active_fade: &mut Option<ActiveFade>,
    is_playing: &mut bool,
    crossfade_secs: &mut f32,
    atomics: &SharedAtomics,
    event_tx: &Sender<AudioEvent>,
) {
    match cmd {
        AudioCommand::LoadAndPlay { path, fade_secs } => {
            // Reuse preloaded deck if it already matches the requested path
            let new_deck = if preloaded.as_ref().is_some_and(|d| d.path == path) {
                preloaded.take().unwrap()
            } else {
                match AudioDeck::open(&path, dst_sample_rate) {
                    Ok(d) => d,
                    Err(e) => {
                        let _ = event_tx.send(AudioEvent::Error(e.to_string()));
                        return;
                    }
                }
            };

            let duration_ms = (new_deck.duration_secs() * 1000.0) as u64;

            if *is_playing && fade_secs > 0.05 {
                if let Some(old_deck) = primary.take() {
                    let fade_frames = (fade_secs as f64 * dst_sample_rate as f64) as u64;
                    *active_fade = Some(ActiveFade {
                        outgoing: old_deck,
                        total_frames: fade_frames.max(1),
                        elapsed_frames: 0,
                    });
                }
            } else {
                *active_fade = None;
            }

            *primary = Some(new_deck);
            *is_playing = true;
            atomics.duration_ms.store(duration_ms, Ordering::Relaxed);
            atomics.position_ms.store(0, Ordering::Relaxed);
            atomics.is_playing.store(true, Ordering::Relaxed);
        }
        AudioCommand::PreloadNext { path } => match path {
            Some(p) => {
                if preloaded.as_ref().is_some_and(|d| d.path == p) {
                    return;
                }
                match AudioDeck::open(&p, dst_sample_rate) {
                    Ok(d) => *preloaded = Some(d),
                    Err(e) => log::warn!("Preload failed for {p}: {e}"),
                }
            }
            None => *preloaded = None,
        },
        AudioCommand::Play => {
            if primary.is_some() {
                *is_playing = true;
                atomics.is_playing.store(true, Ordering::Relaxed);
            }
        }
        AudioCommand::Pause => {
            *is_playing = false;
            atomics.is_playing.store(false, Ordering::Relaxed);
        }
        AudioCommand::Stop => {
            *is_playing = false;
            *primary = None;
            *active_fade = None;
            atomics.is_playing.store(false, Ordering::Relaxed);
            atomics.position_ms.store(0, Ordering::Relaxed);
            atomics.duration_ms.store(0, Ordering::Relaxed);
        }
        AudioCommand::Seek { seconds } => {
            if let Some(deck) = primary.as_mut() {
                if let Err(e) = deck.seek(seconds) {
                    let _ = event_tx.send(AudioEvent::Error(format!("Seek failed: {e}")));
                } else {
                    *active_fade = None;
                    atomics
                        .position_ms
                        .store((deck.position_secs() * 1000.0) as u64, Ordering::Relaxed);
                }
            }
        }
        AudioCommand::SetVolume { volume } => {
            let clamped = volume.clamp(0.0, 1.0);
            atomics.volume_bits.store(clamped.to_bits(), Ordering::Relaxed);
        }
        AudioCommand::SetCrossfade { seconds } => {
            let clamped = seconds.clamp(0.0, 8.0);
            *crossfade_secs = clamped;
            atomics
                .crossfade_bits
                .store(clamped.to_bits(), Ordering::Relaxed);
        }
    }
}
