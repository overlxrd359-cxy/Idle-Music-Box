use std::path::Path;
use std::sync::Arc;

use crossbeam_channel::unbounded;
use parking_lot::Mutex;
use rand::Rng;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use crate::audio::{AudioCommand, AudioDeck, AudioEnergy, AudioEngine, AudioEvent};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PlayMode {
    Sequence,
    RepeatAll,
    RepeatOne,
    Shuffle,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackItem {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub path: String,
    pub duration_secs: f64,
    pub sample_rate: u32,
    pub liked: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerSnapshot {
    pub queue: Vec<TrackItem>,
    pub current_index: Option<usize>,
    pub current_track: Option<TrackItem>,
    pub is_playing: bool,
    pub position_secs: f64,
    pub duration_secs: f64,
    pub volume: f32,
    pub crossfade_secs: f32,
    pub play_mode: PlayMode,
    pub stealth_count: u32,
}

struct QueueState {
    queue: Vec<TrackItem>,
    current_index: Option<usize>,
    play_mode: PlayMode,
    stealth_count: u32,
}

pub struct PlayerController {
    engine: AudioEngine,
    state: Mutex<QueueState>,
}

impl PlayerController {
    pub fn new(app: AppHandle) -> anyhow::Result<Arc<Self>> {
        let (event_tx, event_rx) = unbounded::<AudioEvent>();
        let engine = AudioEngine::start(event_tx)?;

        let controller = Arc::new(Self {
            engine,
            state: Mutex::new(QueueState {
                queue: Vec::new(),
                current_index: None,
                play_mode: PlayMode::RepeatAll,
                stealth_count: 0,
            }),
        });

        // Background listener for AudioEngine events (track transitions / errors)
        let ctrl_clone = Arc::clone(&controller);
        let app_clone = app.clone();
        std::thread::Builder::new()
            .name("idle-audio-events".into())
            .spawn(move || {
                while let Ok(evt) = event_rx.recv() {
                    match evt {
                        AudioEvent::TrackTransitioned { promoted_preloaded } => {
                            ctrl_clone.on_track_transitioned(promoted_preloaded);
                            ctrl_clone.emit_state_if_window_alive(&app_clone);
                        }
                        AudioEvent::Error(msg) => {
                            log::error!("Audio engine error: {msg}");
                            if let Some(win) = app_clone.get_webview_window("main") {
                                let _ = win.emit("player://error", msg);
                            }
                        }
                    }
                }
            })?;

        // Lightweight UI ticker: ONLY emits when the `main` WebView window exists!
        // When the window is destroyed (stealth/gaming mode), this does virtually zero work.
        let ctrl_tick = Arc::clone(&controller);
        let app_tick = app;
        std::thread::Builder::new()
            .name("idle-ui-ticker".into())
            .spawn(move || {
                let mut tick_count: u64 = 0;
                loop {
                    if let Some(win) = app_tick.get_webview_window("main") {
                        let energy: AudioEnergy = ctrl_tick.engine.energy();
                        let _ = win.emit("player://energy", &energy);

                        // Push progress snapshot every ~200ms (6 ticks @ ~33ms)
                        if tick_count % 6 == 0 {
                            let snap = ctrl_tick.snapshot();
                            let _ = win.emit("player://state", &snap);
                        }
                        tick_count = tick_count.wrapping_add(1);
                        std::thread::sleep(std::time::Duration::from_millis(33));
                    } else {
                        // Stealth mode: WebView is destroyed, sleep deeply to save CPU
                        std::thread::sleep(std::time::Duration::from_millis(300));
                    }
                }
            })?;

        Ok(controller)
    }

    pub fn snapshot(&self) -> PlayerSnapshot {
        let st = self.state.lock();
        let current_track = st.current_index.and_then(|i| st.queue.get(i).cloned());
        let duration_secs = self.engine.duration_secs();
        let fallback_duration = current_track.as_ref().map(|t| t.duration_secs).unwrap_or(0.0);

        PlayerSnapshot {
            queue: st.queue.clone(),
            current_index: st.current_index,
            current_track,
            is_playing: self.engine.is_playing(),
            position_secs: self.engine.position_secs(),
            duration_secs: if duration_secs > 0.0 {
                duration_secs
            } else {
                fallback_duration
            },
            volume: self.engine.volume(),
            crossfade_secs: self.engine.crossfade_secs(),
            play_mode: st.play_mode,
            stealth_count: st.stealth_count,
        }
    }

    pub fn emit_state_if_window_alive(&self, app: &AppHandle) {
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.emit("player://state", self.snapshot());
        }
    }

    pub fn increment_stealth_count(&self) {
        let mut st = self.state.lock();
        st.stealth_count = st.stealth_count.saturating_add(1);
    }

    /// Add local audio files into the playback queue and start playing if idle.
    pub fn add_local_files(&self, paths: Vec<String>) -> PlayerSnapshot {
        let mut new_items = Vec::new();
        for (idx, path) in paths.into_iter().enumerate() {
            let p = Path::new(&path);
            let title = p
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Unknown Track")
                .to_string();

            let (duration_secs, sample_rate) = match AudioDeck::probe(&path) {
                Ok(info) => (info.duration_secs, info.sample_rate),
                Err(e) => {
                    log::warn!("Skipping unreadable audio file {path}: {e}");
                    continue;
                }
            };

            new_items.push(TrackItem {
                id: format!("local-{}-{idx}", std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .map(|d| d.as_millis())
                    .unwrap_or(0)),
                title,
                artist: "Local Audio".to_string(),
                path,
                duration_secs,
                sample_rate,
                liked: false,
            });
        }

        if new_items.is_empty() {
            return self.snapshot();
        }

        let start_play_index = {
            let mut st = self.state.lock();
            let was_empty = st.queue.is_empty();
            st.queue.extend(new_items);
            if was_empty || st.current_index.is_none() {
                st.current_index = Some(0);
                Some(0)
            } else {
                None
            }
        };

        if let Some(i) = start_play_index {
            self.play_index(i, false);
        } else {
            self.preload_upcoming();
        }

        self.snapshot()
    }

    pub fn play_index(&self, index: usize, manual_fade: bool) -> PlayerSnapshot {
        let path_opt = {
            let mut st = self.state.lock();
            if index >= st.queue.len() {
                None
            } else {
                st.current_index = Some(index);
                Some(st.queue[index].path.clone())
            }
        };

        if let Some(path) = path_opt {
            let fade_secs = if manual_fade {
                self.engine.crossfade_secs().min(1.2)
            } else {
                0.0
            };
            self.engine
                .send(AudioCommand::LoadAndPlay { path, fade_secs });
            self.preload_upcoming();
        }

        self.snapshot()
    }

    pub fn toggle_play(&self) -> PlayerSnapshot {
        if self.engine.is_playing() {
            self.engine.send(AudioCommand::Pause);
        } else {
            let need_load = {
                let st = self.state.lock();
                if st.current_index.is_none() && !st.queue.is_empty() {
                    Some(0)
                } else {
                    None
                }
            };
            if let Some(idx) = need_load {
                return self.play_index(idx, false);
            }
            self.engine.send(AudioCommand::Play);
        }
        self.snapshot()
    }

    pub fn next_track(&self) -> PlayerSnapshot {
        let next_idx = {
            let st = self.state.lock();
            compute_next_index(&st, true)
        };
        if let Some(idx) = next_idx {
            self.play_index(idx, true)
        } else {
            self.engine.send(AudioCommand::Stop);
            self.snapshot()
        }
    }

    pub fn prev_track(&self) -> PlayerSnapshot {
        // If played more than 3 seconds, restart current track first (standard player ergonomics)
        if self.engine.position_secs() > 3.0 {
            self.engine.send(AudioCommand::Seek { seconds: 0.0 });
            return self.snapshot();
        }

        let prev_idx = {
            let st = self.state.lock();
            if st.queue.is_empty() {
                None
            } else {
                let cur = st.current_index.unwrap_or(0);
                if cur == 0 {
                    Some(st.queue.len() - 1)
                } else {
                    Some(cur - 1)
                }
            }
        };

        if let Some(idx) = prev_idx {
            self.play_index(idx, true)
        } else {
            self.snapshot()
        }
    }

    pub fn seek(&self, seconds: f64) -> PlayerSnapshot {
        self.engine.send(AudioCommand::Seek { seconds });
        self.snapshot()
    }

    pub fn set_volume(&self, volume: f32) -> PlayerSnapshot {
        self.engine.send(AudioCommand::SetVolume { volume });
        self.snapshot()
    }

    pub fn set_crossfade(&self, seconds: f32) -> PlayerSnapshot {
        self.engine.send(AudioCommand::SetCrossfade { seconds });
        self.snapshot()
    }

    pub fn set_play_mode(&self, mode: PlayMode) -> PlayerSnapshot {
        {
            let mut st = self.state.lock();
            st.play_mode = mode;
        }
        self.preload_upcoming();
        self.snapshot()
    }

    pub fn toggle_like(&self, track_id: String) -> PlayerSnapshot {
        {
            let mut st = self.state.lock();
            if let Some(t) = st.queue.iter_mut().find(|t| t.id == track_id) {
                t.liked = !t.liked;
            }
        }
        self.snapshot()
    }

    pub fn clear_queue(&self) -> PlayerSnapshot {
        self.engine.send(AudioCommand::Stop);
        self.engine.send(AudioCommand::PreloadNext { path: None });
        {
            let mut st = self.state.lock();
            st.queue.clear();
            st.current_index = None;
        }
        self.snapshot()
    }

    fn on_track_transitioned(&self, promoted_preloaded: bool) {
        if promoted_preloaded {
            // Deck B was already promoted to Deck A seamlessly; advance index to match
            let mut st = self.state.lock();
            if let Some(next_idx) = compute_next_index(&st, false) {
                st.current_index = Some(next_idx);
            }
            drop(st);
            self.preload_upcoming();
        } else {
            // Queue ended or no preloaded deck available
            let next_idx = {
                let st = self.state.lock();
                compute_next_index(&st, false)
            };
            if let Some(idx) = next_idx {
                self.play_index(idx, false);
            }
        }
    }

    fn preload_upcoming(&self) {
        let next_path = {
            let st = self.state.lock();
            compute_next_index(&st, false).and_then(|i| st.queue.get(i).map(|t| t.path.clone()))
        };
        self.engine
            .send(AudioCommand::PreloadNext { path: next_path });
    }
}

fn compute_next_index(st: &QueueState, is_manual: bool) -> Option<usize> {
    if st.queue.is_empty() {
        return None;
    }
    let len = st.queue.len();
    let cur = st.current_index.unwrap_or(0);

    match st.play_mode {
        PlayMode::RepeatOne if !is_manual => Some(cur),
        PlayMode::RepeatOne | PlayMode::RepeatAll => Some((cur + 1) % len),
        PlayMode::Sequence => {
            if cur + 1 < len {
                Some(cur + 1)
            } else if is_manual {
                Some(0)
            } else {
                None
            }
        }
        PlayMode::Shuffle => {
            if len == 1 {
                Some(0)
            } else {
                let mut rng = rand::thread_rng();
                let mut next = rng.gen_range(0..len);
                if next == cur {
                    next = (cur + 1) % len;
                }
                Some(next)
            }
        }
    }
}
