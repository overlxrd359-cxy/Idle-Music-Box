use std::path::Path;
use std::sync::Arc;
use std::time::Instant;

use crossbeam_channel::unbounded;
use parking_lot::Mutex;
use rand::Rng;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use crate::audio::{AudioCommand, AudioDeck, AudioEnergy, AudioEngine, AudioEvent};
use crate::netease::{NeteaseArtistBrief, NeteaseClient, NeteaseTrack, ScrobbleStatus};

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
    pub artists: Vec<NeteaseArtistBrief>,
    pub album: String,
    pub album_id: i64,
    pub cover_url: String,
    pub path: String,
    pub duration_secs: f64,
    pub sample_rate: u32,
    pub quality_tag: String,
    pub liked: bool,
    pub netease_id: Option<i64>,
    pub source_id: Option<i64>,
    pub is_trial: bool,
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
    pub scrobble_status: ScrobbleStatus,
}

struct ActiveListenSession {
    netease_id: i64,
    source_id: i64,
    title: String,
    duration_secs: f64,
    accumulated_secs: f64,
    last_tick: Option<Instant>,
    scrobbled: bool,
}

struct QueueState {
    queue: Vec<TrackItem>,
    current_index: Option<usize>,
    play_mode: PlayMode,
    stealth_count: u32,
    listen_session: Option<ActiveListenSession>,
}

pub struct PlayerController {
    engine: AudioEngine,
    netease: Arc<NeteaseClient>,
    state: Mutex<QueueState>,
    app: AppHandle,
}

impl PlayerController {
    pub fn new(app: AppHandle, netease: Arc<NeteaseClient>) -> anyhow::Result<Arc<Self>> {
        let (event_tx, event_rx) = unbounded::<AudioEvent>();
        let engine = AudioEngine::start(event_tx)?;

        let controller = Arc::new(Self {
            engine,
            netease,
            state: Mutex::new(QueueState {
                queue: Vec::new(),
                current_index: None,
                play_mode: PlayMode::RepeatAll,
                stealth_count: 0,
                listen_session: None,
            }),
            app: app.clone(),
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

        // Lightweight UI ticker + Stealth-safe Scrobble accumulator:
        // Works even when WebView is completely destroyed in Stealth/Gaming Mode!
        let ctrl_tick = Arc::clone(&controller);
        let app_tick = app;
        std::thread::Builder::new()
            .name("idle-ui-ticker".into())
            .spawn(move || {
                let mut tick_count: u64 = 0;
                loop {
                    ctrl_tick.tick_listen_session();

                    if let Some(win) = app_tick.get_webview_window("main") {
                        let energy: AudioEnergy = ctrl_tick.engine.energy();
                        let _ = win.emit("player://energy", &energy);

                        if tick_count % 6 == 0 {
                            let snap = ctrl_tick.snapshot();
                            let _ = win.emit("player://state", &snap);
                        }
                        tick_count = tick_count.wrapping_add(1);
                        std::thread::sleep(std::time::Duration::from_millis(33));
                    } else {
                        // Stealth mode: WebView is destroyed, sleep deeply to save CPU
                        std::thread::sleep(std::time::Duration::from_millis(400));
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
            scrobble_status: self.netease.scrobble_status(),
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
    pub fn add_local_files(self: &Arc<Self>, paths: Vec<String>) -> PlayerSnapshot {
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
                id: format!(
                    "local-{}-{idx}",
                    std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH)
                        .map(|d| d.as_millis())
                        .unwrap_or(0)
                ),
                title,
                artist: "Local Audio".to_string(),
                artists: Vec::new(),
                album: "本地音频".to_string(),
                album_id: 0,
                cover_url: String::new(),
                path,
                duration_secs,
                sample_rate,
                quality_tag: "LOCAL".to_string(),
                liked: false,
                netease_id: None,
                source_id: None,
                is_trial: false,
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

    /// Replace queue with NetEase Cloud Music tracks and start playing `start_index`.
    pub fn play_netease_queue(
        self: &Arc<Self>,
        tracks: Vec<NeteaseTrack>,
        start_index: usize,
        source_id: Option<i64>,
    ) -> PlayerSnapshot {
        self.flush_listen_session();

        let items: Vec<TrackItem> = tracks
            .into_iter()
            .map(|t| TrackItem {
                id: format!("ncm-{}", t.id),
                title: t.title,
                artist: t.artist,
                artists: t.artists,
                album: t.album,
                album_id: t.album_id,
                cover_url: t.cover_url,
                path: String::new(), // resolved lazily & cached to disk
                duration_secs: t.duration_secs,
                sample_rate: 44100,
                quality_tag: t.quality_tag,
                liked: false,
                netease_id: Some(t.id),
                source_id,
                is_trial: false,
            })
            .collect();

        if items.is_empty() {
            return self.snapshot();
        }

        let safe_idx = start_index.min(items.len() - 1);
        {
            let mut st = self.state.lock();
            st.queue = items;
            st.current_index = Some(safe_idx);
        }

        self.play_index(safe_idx, true);
        self.snapshot()
    }

    pub fn play_index(self: &Arc<Self>, index: usize, manual_fade: bool) -> PlayerSnapshot {
        self.flush_listen_session();

        let item_opt = {
            let mut st = self.state.lock();
            if index >= st.queue.len() {
                None
            } else {
                st.current_index = Some(index);
                Some(st.queue[index].clone())
            }
        };

        if let Some(item) = item_opt {
            let fade_secs = if manual_fade {
                self.engine.crossfade_secs().min(1.2)
            } else {
                0.0
            };

            if !item.path.is_empty() {
                self.start_listen_session(&item);
                self.engine.send(AudioCommand::LoadAndPlay {
                    path: item.path,
                    fade_secs,
                });
                self.preload_upcoming();
            } else if let Some(ncm_id) = item.netease_id {
                // Resolve & cache online audio asynchronously without blocking UI
                let ctrl = Arc::clone(self);
                tauri::async_runtime::spawn(async move {
                    match ctrl.netease.resolve_and_cache_track(ncm_id).await {
                        Ok((cached_path, info)) => {
                            let still_current;
                            let mut updated_item = item.clone();
                            {
                                let mut st = ctrl.state.lock();
                                if let Some(slot) = st.queue.get_mut(index) {
                                    if slot.netease_id == Some(ncm_id) {
                                        slot.path = cached_path.clone();
                                        slot.is_trial = info.is_trial;
                                        updated_item = slot.clone();
                                    }
                                }
                                still_current = st.current_index == Some(index);
                            }
                            if still_current {
                                ctrl.start_listen_session(&updated_item);
                                ctrl.engine.send(AudioCommand::LoadAndPlay {
                                    path: cached_path,
                                    fade_secs,
                                });
                                ctrl.preload_upcoming();
                                ctrl.emit_state_if_window_alive(&ctrl.app);
                            }
                        }
                        Err(e) => {
                            log::error!("Failed to resolve NetEase track {ncm_id}: {e}");
                            if let Some(win) = ctrl.app.get_webview_window("main") {
                                let _ = win.emit("player://error", e.to_string());
                            }
                        }
                    }
                });
            }
        }

        self.snapshot()
    }

    pub fn toggle_play(self: &Arc<Self>) -> PlayerSnapshot {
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

    pub fn next_track(self: &Arc<Self>) -> PlayerSnapshot {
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

    pub fn prev_track(self: &Arc<Self>) -> PlayerSnapshot {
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

    pub fn set_play_mode(self: &Arc<Self>, mode: PlayMode) -> PlayerSnapshot {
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
        self.flush_listen_session();
        self.engine.send(AudioCommand::Stop);
        self.engine.send(AudioCommand::PreloadNext { path: None });
        {
            let mut st = self.state.lock();
            st.queue.clear();
            st.current_index = None;
        }
        self.snapshot()
    }

    fn on_track_transitioned(self: &Arc<Self>, promoted_preloaded: bool) {
        self.flush_listen_session();

        if promoted_preloaded {
            let new_track = {
                let mut st = self.state.lock();
                if let Some(next_idx) = compute_next_index(&st, false) {
                    st.current_index = Some(next_idx);
                    st.queue.get(next_idx).cloned()
                } else {
                    None
                }
            };
            if let Some(tr) = new_track {
                self.start_listen_session(&tr);
            }
            self.preload_upcoming();
        } else {
            let next_idx = {
                let st = self.state.lock();
                compute_next_index(&st, false)
            };
            if let Some(idx) = next_idx {
                self.play_index(idx, false);
            }
        }
    }

    /// Preload the next track into cache & Deck B so Gapless / Crossfade works seamlessly online too!
    fn preload_upcoming(self: &Arc<Self>) {
        let next_info = {
            let st = self.state.lock();
            compute_next_index(&st, false).and_then(|i| st.queue.get(i).cloned().map(|t| (i, t)))
        };

        let Some((next_idx, next_item)) = next_info else {
            self.engine.send(AudioCommand::PreloadNext { path: None });
            return;
        };

        if !next_item.path.is_empty() {
            self.engine.send(AudioCommand::PreloadNext {
                path: Some(next_item.path),
            });
            return;
        }

        if let Some(ncm_id) = next_item.netease_id {
            let ctrl = Arc::clone(self);
            tauri::async_runtime::spawn(async move {
                if let Ok((cached_path, info)) = ctrl.netease.resolve_and_cache_track(ncm_id).await
                {
                    let mut st = ctrl.state.lock();
                    if let Some(slot) = st.queue.get_mut(next_idx) {
                        if slot.netease_id == Some(ncm_id) {
                            slot.path = cached_path.clone();
                            slot.is_trial = info.is_trial;
                        }
                    }
                    drop(st);
                    ctrl.engine.send(AudioCommand::PreloadNext {
                        path: Some(cached_path),
                    });
                }
            });
        }
    }

    // ---------- Anti-Abuse Listening Time Sync (Scrobble) ----------

    fn start_listen_session(&self, item: &TrackItem) {
        let mut st = self.state.lock();
        if let Some(ncm_id) = item.netease_id {
            st.listen_session = Some(ActiveListenSession {
                netease_id: ncm_id,
                source_id: item.source_id.unwrap_or(0),
                title: item.title.clone(),
                duration_secs: item.duration_secs.max(30.0),
                accumulated_secs: 0.0,
                last_tick: Some(Instant::now()),
                scrobbled: false,
            });
        } else {
            st.listen_session = None;
        }
    }

    fn tick_listen_session(&self) {
        let playing = self.engine.is_playing();
        let now = Instant::now();
        let mut st = self.state.lock();
        if let Some(sess) = st.listen_session.as_mut() {
            if playing {
                if let Some(prev) = sess.last_tick {
                    let dt = now.duration_since(prev).as_secs_f64();
                    if dt > 0.0 && dt < 2.0 {
                        sess.accumulated_secs += dt;
                    }
                }
                sess.last_tick = Some(now);
            } else {
                sess.last_tick = None;
            }
        }
    }

    fn flush_listen_session(&self) {
        let to_scrobble = {
            let mut st = self.state.lock();
            if let Some(sess) = st.listen_session.as_mut() {
                // Only report genuine listening: >= 60s OR >= 2/3 of track duration (and >= 25s)
                let threshold = (sess.duration_secs * 0.66).min(60.0).max(25.0);
                if !sess.scrobbled && sess.accumulated_secs >= threshold {
                    sess.scrobbled = true;
                    Some((
                        sess.netease_id,
                        sess.source_id,
                        sess.accumulated_secs.round() as u64,
                        sess.title.clone(),
                    ))
                } else {
                    None
                }
            } else {
                None
            }
        };

        if let Some((track_id, source_id, played_secs, title)) = to_scrobble {
            let netease = Arc::clone(&self.netease);
            let app = self.app.clone();
            tauri::async_runtime::spawn(async move {
                match netease.scrobble(track_id, source_id, played_secs, &title).await {
                    Ok(true) => {
                        log::info!("Scrobbled '{title}' ({played_secs}s) to NetEase Cloud Music");
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.emit("player://scrobble", netease.scrobble_status());
                        }
                    }
                    Ok(false) => log::warn!("NetEase scrobble returned non-200 for {track_id}"),
                    Err(e) => log::warn!("NetEase scrobble failed for {track_id}: {e}"),
                }
            });
        }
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
