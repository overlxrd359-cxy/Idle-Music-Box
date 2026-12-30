use std::f32::consts::FRAC_PI_2;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

use anyhow::Result;
use cpal::traits::{DeviceTrait, StreamTrait};
use cpal::{SampleFormat, StreamConfig};
use crossbeam_channel::{bounded, Receiver, RecvTimeoutError, Sender};
use ringbuf::traits::{Consumer, Observer, Producer, Split};
use ringbuf::HeapRb;

use super::decoder::AudioDeck;
use super::devices::resolve_output_device;
use super::AudioError;

const MIX_CHUNK_FRAMES: usize = 512;
/// ~170ms ring buffer at 48kHz stereo: low latency for seek/pause, immune to gaming CPU spikes
const RING_BUFFER_FRAMES: usize = 8192;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PreloadTarget {
    pub path: String,
    pub track_id: String,
    pub generation: u64,
}

#[derive(Debug, Clone)]
pub enum AudioCommand {
    /// Load and immediately play a track. If `fade_secs > 0.0` and already playing, smooth crossfades.
    LoadAndPlay {
        path: String,
        track_id: String,
        generation: u64,
        fade_secs: f32,
    },
    /// Preload the upcoming track into Deck B for seamless Gapless or Crossfade transition.
    PreloadNext {
        next: Option<PreloadTarget>,
    },
    Play,
    Pause,
    Stop,
    Seek {
        seconds: f64,
    },
    /// Switch output device at runtime (`None` = follow OS default device).
    SwitchOutputDevice {
        device_name: Option<String>,
    },
    /// Cooperatively terminate the mixer thread and release the OS audio stream.
    Shutdown,
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioEnergy {
    pub bass: f32,
    pub rms: f32,
    pub peak: f32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AudioEvent {
    /// Primary track naturally ended or seamlessly transitioned into preloaded Deck B.
    TrackTransitioned {
        /// Canonical `track_id` of the promoted Deck B track (`None` when ended with no preloaded deck).
        promoted_track_id: Option<String>,
        /// Playback generation of the transitioned deck so stale events can be discarded.
        generation: u64,
    },
    /// Output audio device changed (user switch or automatic reconnect after disconnect).
    DeviceChanged { device_name: String },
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

/// Pure-Rust dual-deck audio engine.
///
/// The non-`Send` `cpal::Stream` is created, owned, and dropped exclusively on the
/// dedicated `idle-audio-mixer` thread, so `AudioEngine` is naturally `Send + Sync`
/// with zero `unsafe` blocks.
pub struct AudioEngine {
    cmd_tx: Sender<AudioCommand>,
    atomics: Arc<SharedAtomics>,
}

impl AudioEngine {
    pub fn start(event_tx: Sender<AudioEvent>, preferred_device: Option<String>) -> Result<Self> {
        let atomics = Arc::new(SharedAtomics::new());
        let (cmd_tx, cmd_rx) = bounded::<AudioCommand>(64);
        let (ready_tx, ready_rx) = bounded::<Result<()>>(1);
        let worker_atomics = Arc::clone(&atomics);

        thread::Builder::new()
            .name("idle-audio-mixer".into())
            .spawn(move || {
                let stream_failed = Arc::new(AtomicBool::new(false));
                let init_result = open_output_stream(
                    preferred_device.as_deref(),
                    Arc::clone(&worker_atomics),
                    Arc::clone(&stream_failed),
                );

                match init_result {
                    Ok(output) => {
                        let _ = ready_tx.send(Ok(()));
                        run_mixer_loop(
                            output,
                            preferred_device,
                            stream_failed,
                            cmd_rx,
                            event_tx,
                            worker_atomics,
                        );
                    }
                    Err(e) => {
                        let _ = ready_tx.send(Err(e));
                    }
                }
            })?;

        ready_rx
            .recv()
            .map_err(|_| AudioError("Audio mixer thread exited during initialization".into()))??;

        Ok(Self { cmd_tx, atomics })
    }

    pub fn send(&self, cmd: AudioCommand) {
        if let Err(e) = self.cmd_tx.send(cmd) {
            log::warn!("Failed to deliver audio command to mixer thread (channel closed): {e}");
        }
    }

    /// Synchronously update output volume in lock-free atomics (0ms latency, no stale snapshot race).
    pub fn set_volume(&self, volume: f32) -> f32 {
        let clamped = if volume.is_finite() {
            volume.clamp(0.0, 1.0)
        } else {
            0.8
        };
        self.atomics
            .volume_bits
            .store(clamped.to_bits(), Ordering::Relaxed);
        clamped
    }

    /// Synchronously update crossfade duration in lock-free atomics.
    pub fn set_crossfade(&self, seconds: f32) -> f32 {
        let clamped = if seconds.is_finite() {
            seconds.clamp(0.0, 8.0)
        } else {
            3.0
        };
        self.atomics
            .crossfade_bits
            .store(clamped.to_bits(), Ordering::Relaxed);
        clamped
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

/// Equal-power crossfade gains `(gain_in, gain_out)` preserving perceived loudness (`sin^2 + cos^2 = 1`).
pub fn equal_power_gains(progress: f32) -> (f32, f32) {
    let p = progress.clamp(0.0, 1.0);
    let angle = p * FRAC_PI_2;
    (angle.sin(), angle.cos())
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

struct DeckSlot {
    deck: AudioDeck,
    track_id: String,
    generation: u64,
}

struct ActiveFade {
    outgoing: AudioDeck,
    total_frames: u64,
    elapsed_frames: u64,
}

struct MixerState {
    dst_sample_rate: u32,
    primary: Option<DeckSlot>,
    preloaded: Option<DeckSlot>,
    active_fade: Option<ActiveFade>,
    is_playing: bool,
}

impl MixerState {
    fn new(dst_sample_rate: u32) -> Self {
        Self {
            dst_sample_rate,
            primary: None,
            preloaded: None,
            active_fade: None,
            is_playing: false,
        }
    }

    fn stop_primary_and_clear(&mut self, atomics: &SharedAtomics) {
        self.is_playing = false;
        self.primary = None;
        self.preloaded = None;
        self.active_fade = None;
        atomics.is_playing.store(false, Ordering::Relaxed);
        atomics.position_ms.store(0, Ordering::Relaxed);
        atomics.duration_ms.store(0, Ordering::Relaxed);
    }

    fn handle_command(
        &mut self,
        cmd: AudioCommand,
        atomics: &SharedAtomics,
        event_tx: &Sender<AudioEvent>,
    ) {
        match cmd {
            AudioCommand::LoadAndPlay {
                path,
                track_id,
                generation,
                fade_secs,
            } => {
                // Reject out-of-order stale LoadAndPlay commands from superseded async tasks.
                if self
                    .primary
                    .as_ref()
                    .is_some_and(|cur| generation < cur.generation)
                {
                    return;
                }

                let reused = self
                    .preloaded
                    .take_if(|slot| slot.deck.path == path && slot.track_id == track_id);
                // Any other preloaded deck belonged to the previous track and must never linger.
                self.preloaded = None;

                let new_deck = if let Some(slot) = reused {
                    slot.deck
                } else {
                    match AudioDeck::open(&path, self.dst_sample_rate) {
                        Ok(d) => d,
                        Err(e) => {
                            // Never leave the previous track audible under the newly selected UI metadata.
                            self.stop_primary_and_clear(atomics);
                            let _ = event_tx.send(AudioEvent::Error(e.to_string()));
                            return;
                        }
                    }
                };

                let duration_ms = (new_deck.duration_secs() * 1000.0) as u64;

                if self.is_playing && fade_secs > 0.05 {
                    if let Some(old_slot) = self.primary.take() {
                        let fade_frames = (fade_secs as f64 * self.dst_sample_rate as f64) as u64;
                        self.active_fade = Some(ActiveFade {
                            outgoing: old_slot.deck,
                            total_frames: fade_frames.max(1),
                            elapsed_frames: 0,
                        });
                    }
                } else {
                    self.active_fade = None;
                }

                self.primary = Some(DeckSlot {
                    deck: new_deck,
                    track_id,
                    generation,
                });
                self.is_playing = true;
                atomics.duration_ms.store(duration_ms, Ordering::Relaxed);
                atomics.position_ms.store(0, Ordering::Relaxed);
                atomics.is_playing.store(true, Ordering::Relaxed);
            }
            AudioCommand::PreloadNext { next } => match next {
                Some(target) => {
                    if self
                        .primary
                        .as_ref()
                        .is_some_and(|cur| target.generation < cur.generation)
                    {
                        return;
                    }
                    if let Some(existing) = self.preloaded.as_mut() {
                        if existing.deck.path == target.path && existing.track_id == target.track_id
                        {
                            existing.generation = target.generation;
                            return;
                        }
                    }
                    match AudioDeck::open(&target.path, self.dst_sample_rate) {
                        Ok(deck) => {
                            self.preloaded = Some(DeckSlot {
                                deck,
                                track_id: target.track_id,
                                generation: target.generation,
                            });
                        }
                        Err(e) => {
                            // Clear stale Deck B so a failed preload never leaves an older track queued.
                            self.preloaded = None;
                            log::warn!("Preload failed for {}: {e}", target.path);
                        }
                    }
                }
                None => self.preloaded = None,
            },
            AudioCommand::Play => {
                if self.primary.is_some() {
                    self.is_playing = true;
                    atomics.is_playing.store(true, Ordering::Relaxed);
                }
            }
            AudioCommand::Pause => {
                self.is_playing = false;
                atomics.is_playing.store(false, Ordering::Relaxed);
            }
            AudioCommand::Stop => {
                self.stop_primary_and_clear(atomics);
            }
            AudioCommand::Seek { seconds } => {
                if let Some(slot) = self.primary.as_mut() {
                    if let Err(e) = slot.deck.seek(seconds) {
                        let _ = event_tx.send(AudioEvent::Error(format!("Seek failed: {e}")));
                    } else {
                        self.active_fade = None;
                        atomics.position_ms.store(
                            (slot.deck.position_secs() * 1000.0) as u64,
                            Ordering::Relaxed,
                        );
                    }
                }
            }
            AudioCommand::SwitchOutputDevice { .. } | AudioCommand::Shutdown => {}
        }
    }

    fn update_sample_rate(&mut self, new_rate: u32) {
        if self.dst_sample_rate == new_rate {
            return;
        }
        self.dst_sample_rate = new_rate;
        self.active_fade = None;

        if let Some(old_primary) = self.primary.take() {
            let pos = old_primary.deck.position_secs();
            let path = old_primary.deck.path;
            if let Ok(mut deck) = AudioDeck::open(&path, new_rate) {
                if pos > 0.1 {
                    let _ = deck.seek(pos);
                }
                self.primary = Some(DeckSlot {
                    deck,
                    track_id: old_primary.track_id,
                    generation: old_primary.generation,
                });
            }
        }
        if let Some(old_pre) = self.preloaded.take() {
            if let Ok(deck) = AudioDeck::open(&old_pre.deck.path, new_rate) {
                self.preloaded = Some(DeckSlot {
                    deck,
                    track_id: old_pre.track_id,
                    generation: old_pre.generation,
                });
            }
        }
    }
}

type RingProducer = ringbuf::CachingProd<Arc<HeapRb<f32>>>;

struct ActiveOutputStream {
    _stream: cpal::Stream,
    sample_rate: u32,
    device_name: String,
    prod: RingProducer,
}

fn open_output_stream(
    preferred_device: Option<&str>,
    atomics: Arc<SharedAtomics>,
    stream_failed: Arc<AtomicBool>,
) -> Result<ActiveOutputStream> {
    let (device, device_name) = resolve_output_device(preferred_device)?;
    let supported_config = device.default_output_config()?;
    let dst_sample_rate = supported_config.sample_rate().0;
    let dst_channels = supported_config.channels() as usize;
    let sample_format = supported_config.sample_format();
    let stream_config: StreamConfig = supported_config.into();

    let rb = HeapRb::<f32>::new(RING_BUFFER_FRAMES * 2);
    let (prod, mut cons) = rb.split();

    let err_flag = Arc::clone(&stream_failed);
    let err_fn = move |err| {
        log::error!("CPAL output stream error (triggering reconnect): {err}");
        err_flag.store(true, Ordering::Release);
    };

    let stream = match sample_format {
        SampleFormat::F32 => device.build_output_stream(
            &stream_config,
            move |data: &mut [f32], _| {
                fill_output_f32(data, dst_channels, &mut cons, &atomics);
            },
            err_fn,
            None,
        )?,
        SampleFormat::I16 => device.build_output_stream(
            &stream_config,
            move |data: &mut [i16], _| {
                fill_output_i16(data, dst_channels, &mut cons, &atomics);
            },
            err_fn,
            None,
        )?,
        SampleFormat::U16 => device.build_output_stream(
            &stream_config,
            move |data: &mut [u16], _| {
                fill_output_u16(data, dst_channels, &mut cons, &atomics);
            },
            err_fn,
            None,
        )?,
        other => {
            return Err(AudioError(format!("Unsupported CPAL sample format: {other:?}")).into())
        }
    };

    stream.play()?;
    stream_failed.store(false, Ordering::Release);

    Ok(ActiveOutputStream {
        _stream: stream,
        sample_rate: dst_sample_rate,
        device_name,
        prod,
    })
}

fn compute_lp_alpha(sample_rate: u32) -> f32 {
    let dt = 1.0 / sample_rate.max(1) as f32;
    let rc = 1.0 / (2.0 * std::f32::consts::PI * 180.0);
    dt / (rc + dt)
}

fn run_mixer_loop(
    mut output: ActiveOutputStream,
    mut preferred_device: Option<String>,
    stream_failed: Arc<AtomicBool>,
    cmd_rx: Receiver<AudioCommand>,
    event_tx: Sender<AudioEvent>,
    atomics: Arc<SharedAtomics>,
) {
    let mut state = MixerState::new(output.sample_rate);
    let mut last_reconnect_attempt = Instant::now() - Duration::from_secs(5);

    let mut buf_a = vec![0.0f32; MIX_CHUNK_FRAMES * 2];
    let mut buf_b = vec![0.0f32; MIX_CHUNK_FRAMES * 2];
    let mut mix_out = vec![0.0f32; MIX_CHUNK_FRAMES * 2];

    let mut lp_alpha = compute_lp_alpha(output.sample_rate);
    let mut lp_state = 0.0f32;
    let mut smooth_bass = 0.0f32;
    let mut smooth_rms = 0.0f32;

    let try_switch_output = |target: Option<String>,
                             current: &mut ActiveOutputStream,
                             mixer: &mut MixerState,
                             alpha: &mut f32|
     -> bool {
        match open_output_stream(
            target.as_deref(),
            Arc::clone(&atomics),
            Arc::clone(&stream_failed),
        ) {
            Ok(next_out) => {
                let new_rate = next_out.sample_rate;
                let dev_name = next_out.device_name.clone();
                *current = next_out;
                mixer.update_sample_rate(new_rate);
                *alpha = compute_lp_alpha(new_rate);
                let _ = event_tx.send(AudioEvent::DeviceChanged {
                    device_name: dev_name,
                });
                true
            }
            Err(e) => {
                log::error!("Failed to open audio output stream: {e}");
                let _ = event_tx.send(AudioEvent::Error(format!("音频输出设备切换失败：{e}")));
                false
            }
        }
    };

    loop {
        // Drain all pending commands without blocking when playing
        let mut should_exit = false;
        while let Ok(cmd) = cmd_rx.try_recv() {
            match cmd {
                AudioCommand::Shutdown => {
                    should_exit = true;
                    break;
                }
                AudioCommand::SwitchOutputDevice { device_name } => {
                    preferred_device = device_name;
                    try_switch_output(
                        preferred_device.clone(),
                        &mut output,
                        &mut state,
                        &mut lp_alpha,
                    );
                }
                other => state.handle_command(other, &atomics, &event_tx),
            }
        }
        if should_exit {
            break;
        }

        // On-demand automatic reconnect when OS audio device disconnects or errors (zero idle polling)
        if stream_failed.load(Ordering::Acquire)
            && last_reconnect_attempt.elapsed() >= Duration::from_millis(800)
        {
            last_reconnect_attempt = Instant::now();
            log::info!("Attempting automatic audio output stream reconnect...");
            let mut recovered = try_switch_output(
                preferred_device.clone(),
                &mut output,
                &mut state,
                &mut lp_alpha,
            );
            if !recovered {
                // Retry with OS default if preferred device was unplugged
                preferred_device = None;
                recovered = try_switch_output(None, &mut output, &mut state, &mut lp_alpha);
            }
            if !recovered {
                // Prevent fake-playing state (UI showing playing while output stream is dead)
                state.is_playing = false;
                atomics.is_playing.store(false, Ordering::Relaxed);
                let _ = event_tx.send(AudioEvent::Error(
                    "音频输出设备异常且自动重连失败，已暂停播放".into(),
                ));
            }
        }

        if !state.is_playing || state.primary.is_none() {
            // Decay energy smoothly to 0 when paused
            if smooth_bass > 0.001 || smooth_rms > 0.001 {
                smooth_bass *= 0.85;
                smooth_rms *= 0.85;
                atomics
                    .bass_bits
                    .store(smooth_bass.to_bits(), Ordering::Relaxed);
                atomics
                    .rms_bits
                    .store(smooth_rms.to_bits(), Ordering::Relaxed);
                atomics
                    .peak_bits
                    .store(0.0_f32.to_bits(), Ordering::Relaxed);
            }
            // Wait efficiently on command channel (near 0% CPU when idle)
            match cmd_rx.recv_timeout(Duration::from_millis(25)) {
                Ok(AudioCommand::Shutdown) => break,
                Ok(AudioCommand::SwitchOutputDevice { device_name }) => {
                    preferred_device = device_name;
                    try_switch_output(
                        preferred_device.clone(),
                        &mut output,
                        &mut state,
                        &mut lp_alpha,
                    );
                }
                Ok(cmd) => state.handle_command(cmd, &atomics, &event_tx),
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => break,
            }
            continue;
        }

        // Wait if ring buffer is sufficiently full
        if output.prod.vacant_len() < MIX_CHUNK_FRAMES * 2 {
            thread::sleep(Duration::from_millis(4));
            continue;
        }

        let dst_sample_rate = output.sample_rate;
        let crossfade_secs = f32::from_bits(atomics.crossfade_bits.load(Ordering::Relaxed));

        // Check if we should trigger automatic end-of-track Crossfade into preloaded Deck B
        if state.active_fade.is_none() && crossfade_secs > 0.05 {
            let can_promote = match (&state.primary, &state.preloaded) {
                (Some(cur), Some(pre)) => pre.generation == cur.generation,
                _ => false,
            };
            let should_trigger = if can_promote {
                state.primary.as_ref().and_then(|slot| {
                    let rem = slot.deck.remaining_secs();
                    if rem.is_finite()
                        && rem <= crossfade_secs as f64
                        && slot.deck.duration_secs() > crossfade_secs as f64 * 1.5
                    {
                        Some(rem)
                    } else {
                        None
                    }
                })
            } else {
                None
            };

            if let Some(rem) = should_trigger {
                if let (Some(outgoing), Some(incoming)) =
                    (state.primary.take(), state.preloaded.take())
                {
                    let fade_frames = (rem.max(0.1) * dst_sample_rate as f64) as u64;
                    let incoming_dur_ms = (incoming.deck.duration_secs() * 1000.0) as u64;
                    let promoted_track_id = incoming.track_id.clone();
                    let generation = incoming.generation;
                    state.primary = Some(incoming);
                    state.active_fade = Some(ActiveFade {
                        outgoing: outgoing.deck,
                        total_frames: fade_frames.max(1),
                        elapsed_frames: 0,
                    });
                    atomics
                        .duration_ms
                        .store(incoming_dur_ms, Ordering::Relaxed);
                    let _ = event_tx.send(AudioEvent::TrackTransitioned {
                        promoted_track_id: Some(promoted_track_id),
                        generation,
                    });
                }
            }
        }

        let (frames_a, decode_err, reached_eof, primary_gen) = {
            let slot_a = match state.primary.as_mut() {
                Some(s) => s,
                None => continue,
            };
            buf_a.fill(0.0);
            let frames = slot_a.deck.read_frames(&mut buf_a, MIX_CHUNK_FRAMES);
            let err = slot_a.deck.take_error();
            let eof = frames == 0 && slot_a.deck.is_eof();
            (frames, err, eof, slot_a.generation)
        };

        // Surface fatal decode errors explicitly instead of disguising them as natural EOF
        if let Some(err_msg) = decode_err {
            state.active_fade = None;
            state.is_playing = false;
            atomics.is_playing.store(false, Ordering::Relaxed);
            let _ = event_tx.send(AudioEvent::Error(err_msg));
            continue;
        }

        // Handle natural EOF (Gapless or track end)
        if reached_eof {
            // Clear any in-flight crossfade so old outgoing audio cannot bleed into the next track
            state.active_fade = None;
            let matching_preload = state.preloaded.take_if(|pre| pre.generation == primary_gen);
            if let Some(next_slot) = matching_preload {
                // Gapless 0ms promotion!
                let next_dur_ms = (next_slot.deck.duration_secs() * 1000.0) as u64;
                let promoted_track_id = next_slot.track_id.clone();
                state.primary = Some(next_slot);
                atomics.duration_ms.store(next_dur_ms, Ordering::Relaxed);
                atomics.position_ms.store(0, Ordering::Relaxed);
                let _ = event_tx.send(AudioEvent::TrackTransitioned {
                    promoted_track_id: Some(promoted_track_id),
                    generation: primary_gen,
                });
                continue;
            } else {
                // End of queue (or preloaded deck belonged to an old generation)
                state.preloaded = None;
                state.is_playing = false;
                atomics.is_playing.store(false, Ordering::Relaxed);
                let _ = event_tx.send(AudioEvent::TrackTransitioned {
                    promoted_track_id: None,
                    generation: primary_gen,
                });
                continue;
            }
        }

        // Mix active equal-power crossfade if running
        let mut fade_done = false;
        if let Some(fade) = state.active_fade.as_mut() {
            buf_b.fill(0.0);
            let frames_out = fade.outgoing.read_frames(&mut buf_b, frames_a);

            for i in 0..frames_a {
                let progress = (fade.elapsed_frames + i as u64) as f32 / fade.total_frames as f32;
                let (gain_in, gain_out) = equal_power_gains(progress);

                let out_l = if i < frames_out { buf_b[i * 2] } else { 0.0 };
                let out_r = if i < frames_out {
                    buf_b[i * 2 + 1]
                } else {
                    0.0
                };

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
            state.active_fade = None;
        }

        // Update position atomic
        if let Some(p) = state.primary.as_ref() {
            atomics
                .position_ms
                .store((p.deck.position_secs() * 1000.0) as u64, Ordering::Relaxed);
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
            atomics
                .bass_bits
                .store(smooth_bass.to_bits(), Ordering::Relaxed);
            atomics
                .rms_bits
                .store(smooth_rms.to_bits(), Ordering::Relaxed);
            atomics.peak_bits.store(peak.to_bits(), Ordering::Relaxed);
        }

        // Push mixed stereo samples into lock-free ring buffer
        let _ = output.prod.push_slice(&mix_out[..frames_a * 2]);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn equal_power_gains_preserve_power_across_curve() {
        for step in 0..=20 {
            let p = step as f32 / 20.0;
            let (g_in, g_out) = equal_power_gains(p);
            let power = g_in * g_in + g_out * g_out;
            assert!((power - 1.0).abs() < 1e-5, "power={power} at p={p}");
        }
        assert!((equal_power_gains(0.0).0 - 0.0).abs() < 1e-6);
        assert!((equal_power_gains(0.0).1 - 1.0).abs() < 1e-6);
        assert!((equal_power_gains(1.0).0 - 1.0).abs() < 1e-6);
        assert!((equal_power_gains(1.0).1 - 0.0).abs() < 1e-5);
        // Out-of-range inputs clamp cleanly
        assert_eq!(equal_power_gains(-0.5), equal_power_gains(0.0));
        assert_eq!(equal_power_gains(1.5), equal_power_gains(1.0));
    }

    #[test]
    fn fill_output_f32_applies_volume_and_silence_when_paused() {
        let rb = HeapRb::<f32>::new(16);
        let (mut prod, mut cons) = rb.split();
        let _ = prod.push_slice(&[0.5, -0.5, 1.0, -1.0]);

        let atomics = SharedAtomics::new();
        atomics
            .volume_bits
            .store(0.5_f32.to_bits(), Ordering::Relaxed);

        let mut out = [9.9f32; 4];
        // Paused -> zeroed
        fill_output_f32(&mut out, 2, &mut cons, &atomics);
        assert_eq!(out, [0.0, 0.0, 0.0, 0.0]);

        // Playing -> scaled by volume 0.5
        atomics.is_playing.store(true, Ordering::Relaxed);
        fill_output_f32(&mut out, 2, &mut cons, &atomics);
        assert_eq!(out, [0.25, -0.25, 0.5, -0.5]);
    }

    #[test]
    fn mixer_load_failure_clears_playback_state_and_emits_error() {
        let mut mixer = MixerState::new(48_000);
        let atomics = SharedAtomics::new();
        let (tx, rx) = crossbeam_channel::unbounded();

        mixer.is_playing = true;
        atomics.is_playing.store(true, Ordering::Relaxed);
        atomics.duration_ms.store(180_000, Ordering::Relaxed);
        atomics.position_ms.store(45_000, Ordering::Relaxed);

        mixer.handle_command(
            AudioCommand::LoadAndPlay {
                path: "/nonexistent/idle-music-box-missing-track.flac".into(),
                track_id: "ncm-999".into(),
                generation: 2,
                fade_secs: 1.0,
            },
            &atomics,
            &tx,
        );

        assert!(!mixer.is_playing);
        assert!(mixer.primary.is_none());
        assert!(mixer.preloaded.is_none());
        assert!(!atomics.is_playing.load(Ordering::Relaxed));
        assert_eq!(atomics.position_ms.load(Ordering::Relaxed), 0);
        assert_eq!(atomics.duration_ms.load(Ordering::Relaxed), 0);
        assert!(matches!(rx.try_recv(), Ok(AudioEvent::Error(_))));
    }
}
