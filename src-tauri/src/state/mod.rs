mod extensions;
mod persistence;
mod queue;
mod scrobble;
pub mod sleep_timer;
mod types;

use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Instant;

use crossbeam_channel::unbounded;
use parking_lot::Mutex;
use tauri::{AppHandle, Emitter, Manager};

use crate::audio::{
    probe_local_track_metadata, AudioCommand, AudioEnergy, AudioEngine, AudioEvent,
};
use crate::media_controls::SystemMediaBridge;
use crate::netease::{NeteaseClient, NeteaseTrack};
use crate::shutdown::ShutdownSignal;
use crate::tray;

use persistence::{load_persisted_state, remove_persisted_state, save_persisted_state};
use queue::compute_next_index;
pub use sleep_timer::SleepTimerMode;
use sleep_timer::SleepTimerState;
use types::{
    local_metadata_to_track_item, netease_to_track_item, quality_tag_from_level,
    PersistedPlaybackState, QueueState,
};
pub use types::{PlayMode, PlayerProgressTick, PlayerSnapshot, TrackItem};

const MAX_CONSECUTIVE_SKIP_FAILURES: u32 = 3;
const AUTO_SKIP_COOLDOWN_MS: u64 = 850;
const MAX_PERSISTED_QUEUE_LEN: usize = 500;

pub struct PlayerController {
    pub(crate) engine: AudioEngine,
    pub(crate) netease: Arc<NeteaseClient>,
    pub(crate) media_controls: Arc<SystemMediaBridge>,
    pub(crate) state: Mutex<QueueState>,
    pub(crate) sleep_timer: Mutex<SleepTimerState>,
    pub(crate) app: AppHandle,
    pub(crate) shutdown: ShutdownSignal,
    persist_enabled: AtomicBool,
    persist_dirty: AtomicBool,
}

impl PlayerController {
    pub fn new(
        app: AppHandle,
        netease: Arc<NeteaseClient>,
        media_controls: Arc<SystemMediaBridge>,
        shutdown: ShutdownSignal,
        persist_enabled: bool,
        preferred_device: Option<String>,
    ) -> anyhow::Result<Arc<Self>> {
        let (event_tx, event_rx) = unbounded::<AudioEvent>();
        let engine = AudioEngine::start(event_tx, preferred_device)?;

        let mut initial_queue = Vec::new();
        let mut initial_index = None;
        let mut initial_mode = PlayMode::RepeatAll;
        let mut initial_resume_pos = None;

        if persist_enabled {
            if let Ok(saved) = load_persisted_state() {
                engine.set_volume(saved.volume.clamp(0.0, 1.0));
                initial_mode = saved.play_mode;

                // Filter out missing local files and clear transient NetEase cache paths
                let mut filtered = Vec::with_capacity(saved.queue.len());
                let mut mapped_index = None;
                for (orig_idx, mut item) in saved.queue.into_iter().enumerate() {
                    if item.netease_id.is_some() {
                        item.path.clear();
                    } else if !Path::new(&item.path).exists() {
                        continue;
                    }
                    if saved.current_index == Some(orig_idx) {
                        mapped_index = Some(filtered.len());
                    }
                    filtered.push(item);
                }

                if !filtered.is_empty() {
                    initial_queue = filtered;
                    initial_index = mapped_index.or(Some(0));
                    if saved.position_secs > 3.0 {
                        initial_resume_pos = Some(saved.position_secs);
                    }
                }
            }
        }

        let controller = Arc::new(Self {
            engine,
            netease,
            media_controls,
            state: Mutex::new(QueueState {
                queue: initial_queue,
                current_index: initial_index,
                play_mode: initial_mode,
                stealth_count: 0,
                listen_session: None,
                engine_loaded: false,
                resume_position_secs: initial_resume_pos,
                consecutive_resolve_failures: 0,
                is_personal_fm: false,
                fm_refill_in_flight: false,
            }),
            sleep_timer: Mutex::new(SleepTimerState::new()),
            app: app.clone(),
            shutdown,
            persist_enabled: AtomicBool::new(persist_enabled),
            persist_dirty: AtomicBool::new(false),
        });

        // Background listener for AudioEngine events (track transitions / device changes / errors)
        let ctrl_clone = Arc::clone(&controller);
        let app_clone = app.clone();
        std::thread::Builder::new()
            .name("idle-audio-events".into())
            .spawn(move || {
                while let Ok(evt) = event_rx.recv() {
                    if ctrl_clone.shutdown.is_triggered() {
                        break;
                    }
                    match evt {
                        AudioEvent::TrackTransitioned { promoted_preloaded } => {
                            ctrl_clone.on_track_transitioned(promoted_preloaded);
                            ctrl_clone.sync_tray_tooltip();
                            ctrl_clone.emit_state_if_window_alive(&app_clone);
                        }
                        AudioEvent::DeviceChanged { device_name } => {
                            log::info!("Audio output switched to: {device_name}");
                            if let Some(win) = app_clone.get_webview_window("main") {
                                let _ = win.emit(
                                    "player://notice",
                                    format!("已切换音频输出设备：{device_name}"),
                                );
                            }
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

        // Lightweight UI ticker + Stealth-safe Scrobble accumulator + Sleep Timer + Debounced persistence:
        // Works even when WebView is completely destroyed in Stealth/Gaming Mode!
        let ctrl_tick = Arc::clone(&controller);
        let app_tick = app;
        std::thread::Builder::new()
            .name("idle-ui-ticker".into())
            .spawn(move || {
                let mut tick_count: u64 = 0;
                let mut last_persist_flush = Instant::now();
                let mut last_pos_save = Instant::now();

                loop {
                    if ctrl_tick.shutdown.is_triggered() {
                        break;
                    }
                    ctrl_tick.tick_listen_session();
                    ctrl_tick.tick_sleep_timer();

                    if let Some(win) = app_tick.get_webview_window("main") {
                        let energy: AudioEnergy = ctrl_tick.engine.energy();
                        let _ = win.emit("player://energy", &energy);

                        // Emit tiny progress tick (~48 bytes) instead of full queue snapshot every 200ms!
                        if tick_count.is_multiple_of(6) {
                            let tick = ctrl_tick.progress_tick();
                            let _ = win.emit("player://tick", &tick);
                        }
                        tick_count = tick_count.wrapping_add(1);
                        std::thread::sleep(std::time::Duration::from_millis(33));
                    } else {
                        // Stealth mode: WebView is destroyed, sleep deeply to save CPU
                        std::thread::sleep(std::time::Duration::from_millis(400));
                    }

                    // Periodically mark position dirty while playing (every 15s) so breakpoint resume stays fresh
                    if ctrl_tick.engine.is_playing() && last_pos_save.elapsed().as_secs() >= 15 {
                        last_pos_save = Instant::now();
                        ctrl_tick.mark_dirty();
                    }

                    // Debounced local persistence flush (at most once every 2s when dirty)
                    if last_persist_flush.elapsed().as_secs() >= 2
                        && ctrl_tick.persist_dirty.swap(false, Ordering::AcqRel)
                    {
                        last_persist_flush = Instant::now();
                        ctrl_tick.save_persisted_now();
                    }
                }
            })?;

        Ok(controller)
    }

    pub fn snapshot(&self) -> PlayerSnapshot {
        let st = self.state.lock();
        let current_track = st.current_index.and_then(|i| st.queue.get(i).cloned());
        let engine_duration = self.engine.duration_secs();
        let fallback_duration = current_track
            .as_ref()
            .map(|t| t.duration_secs)
            .unwrap_or(0.0);
        let position_secs = if st.engine_loaded {
            self.engine.position_secs()
        } else {
            st.resume_position_secs.unwrap_or(0.0)
        };

        let (sleep_timer_mode, sleep_timer_remaining_secs) = {
            let timer = self.sleep_timer.lock();
            (timer.mode(), timer.remaining_secs(Instant::now()))
        };

        PlayerSnapshot {
            queue: st.queue.clone(),
            current_index: st.current_index,
            current_track,
            is_playing: self.engine.is_playing(),
            position_secs,
            duration_secs: if engine_duration > 0.0 {
                engine_duration
            } else {
                fallback_duration
            },
            volume: self.engine.volume(),
            crossfade_secs: self.engine.crossfade_secs(),
            play_mode: st.play_mode,
            stealth_count: st.stealth_count,
            scrobble_status: self.netease.scrobble_status(),
            sleep_timer_mode,
            sleep_timer_remaining_secs,
            is_personal_fm: st.is_personal_fm,
        }
    }

    pub fn progress_tick(&self) -> PlayerProgressTick {
        let st = self.state.lock();
        let fallback_duration = st
            .current_index
            .and_then(|i| st.queue.get(i))
            .map(|t| t.duration_secs)
            .unwrap_or(0.0);
        let engine_duration = self.engine.duration_secs();
        let position_secs = if st.engine_loaded {
            self.engine.position_secs()
        } else {
            st.resume_position_secs.unwrap_or(0.0)
        };
        let (sleep_timer_mode, sleep_timer_remaining_secs) = {
            let timer = self.sleep_timer.lock();
            (timer.mode(), timer.remaining_secs(Instant::now()))
        };

        PlayerProgressTick {
            is_playing: self.engine.is_playing(),
            position_secs,
            duration_secs: if engine_duration > 0.0 {
                engine_duration
            } else {
                fallback_duration
            },
            sleep_timer_mode,
            sleep_timer_remaining_secs,
        }
    }

    pub fn emit_state_if_window_alive(&self, app: &AppHandle) {
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.emit("player://state", self.snapshot());
        }
    }

    pub fn sync_tray_tooltip(&self) {
        let st = self.state.lock();
        let current = st.current_index.and_then(|i| st.queue.get(i));
        let playing = self.engine.is_playing();
        let tooltip = match current {
            Some(tr) if playing => format!("正在播放：{} - {}", tr.title, tr.artist),
            Some(tr) => format!("已暂停：{} - {}", tr.title, tr.artist),
            None => tray::DEFAULT_TRAY_TOOLTIP.to_string(),
        };
        drop(st);
        tray::update_tray_tooltip(&self.app, &tooltip);
        self.sync_media_controls();
    }

    pub fn increment_stealth_count(&self) {
        let mut st = self.state.lock();
        st.stealth_count = st.stealth_count.saturating_add(1);
    }

    pub fn set_persist_enabled(&self, enabled: bool) {
        self.persist_enabled.store(enabled, Ordering::Release);
        if !enabled {
            self.clear_persisted_state();
        } else {
            self.mark_dirty();
        }
    }

    pub fn invalidate_netease_queue_paths(&self) {
        let mut st = self.state.lock();
        for item in &mut st.queue {
            if item.netease_id.is_some() {
                item.path.clear();
            }
        }
        self.engine.send(AudioCommand::PreloadNext { path: None });
    }

    pub fn clear_persisted_state(&self) {
        self.persist_dirty.store(false, Ordering::Release);
        remove_persisted_state();
    }

    pub(crate) fn mark_dirty(&self) {
        if self.persist_enabled.load(Ordering::Acquire) {
            self.persist_dirty.store(true, Ordering::Release);
        }
    }

    pub fn save_persisted_now(&self) {
        if !self.persist_enabled.load(Ordering::Acquire) {
            return;
        }
        let st = self.state.lock();
        let queue: Vec<TrackItem> = st
            .queue
            .iter()
            .take(MAX_PERSISTED_QUEUE_LEN)
            .cloned()
            .map(|mut item| {
                if item.netease_id.is_some() {
                    item.path.clear();
                }
                item
            })
            .collect();
        let current_index = st.current_index.filter(|&i| i < queue.len());
        let position_secs = if st.engine_loaded {
            self.engine.position_secs()
        } else {
            st.resume_position_secs.unwrap_or(0.0)
        };
        let payload = PersistedPlaybackState {
            queue,
            current_index,
            position_secs,
            volume: self.engine.volume(),
            play_mode: st.play_mode,
        };
        drop(st);

        save_persisted_state(&payload);
    }

    /// Add local audio files into the playback queue and start playing if idle.
    pub fn add_local_files(self: &Arc<Self>, paths: Vec<String>) -> PlayerSnapshot {
        let mut new_items = Vec::new();
        for (idx, path) in paths.into_iter().enumerate() {
            if !Path::new(&path).is_file() {
                continue;
            }
            let meta = probe_local_track_metadata(&path);
            new_items.push(local_metadata_to_track_item(path, idx, meta));
        }

        if new_items.is_empty() {
            return self.snapshot();
        }

        let start_play_index = {
            let mut st = self.state.lock();
            let was_empty = st.queue.is_empty();
            st.queue.extend(new_items);
            st.consecutive_resolve_failures = 0;
            st.is_personal_fm = false;
            if was_empty || st.current_index.is_none() {
                st.current_index = Some(0);
                Some(0)
            } else {
                None
            }
        };

        self.mark_dirty();

        if let Some(i) = start_play_index {
            self.play_index(i, false)
        } else {
            self.preload_upcoming();
            self.sync_tray_tooltip();
            let snap = self.snapshot();
            self.emit_state_if_window_alive(&self.app);
            snap
        }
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
            .map(|t| netease_to_track_item(t, source_id))
            .collect();

        if items.is_empty() {
            return self.snapshot();
        }

        let safe_idx = start_index.min(items.len() - 1);
        {
            let mut st = self.state.lock();
            st.queue = items;
            st.current_index = Some(safe_idx);
            st.resume_position_secs = None;
            st.consecutive_resolve_failures = 0;
            st.is_personal_fm = false;
            st.fm_refill_in_flight = false;
        }

        self.mark_dirty();
        self.play_index(safe_idx, true)
    }

    /// Remove a single track from the queue by index while keeping current playback & Deck B consistent.
    pub fn remove_from_queue(self: &Arc<Self>, index: usize) -> PlayerSnapshot {
        enum Action {
            None,
            StopAll,
            PlayNext(usize),
            RefreshPreload,
        }

        let was_playing = self.engine.is_playing();
        let action = {
            let mut st = self.state.lock();
            if index >= st.queue.len() {
                Action::None
            } else {
                let removing_current = st.current_index == Some(index);
                st.queue.remove(index);

                if st.queue.is_empty() {
                    st.current_index = None;
                    st.engine_loaded = false;
                    st.resume_position_secs = None;
                    Action::StopAll
                } else if removing_current {
                    let next_idx = index.min(st.queue.len() - 1);
                    st.current_index = Some(next_idx);
                    st.resume_position_secs = None;
                    if was_playing {
                        Action::PlayNext(next_idx)
                    } else {
                        st.engine_loaded = false;
                        Action::StopAll
                    }
                } else {
                    if let Some(cur) = st.current_index {
                        if index < cur {
                            st.current_index = Some(cur - 1);
                        }
                    }
                    Action::RefreshPreload
                }
            }
        };

        self.mark_dirty();

        match action {
            Action::None => self.snapshot(),
            Action::StopAll => {
                self.flush_listen_session();
                self.engine.send(AudioCommand::Stop);
                self.engine.send(AudioCommand::PreloadNext { path: None });
                self.sync_tray_tooltip();
                let snap = self.snapshot();
                self.emit_state_if_window_alive(&self.app);
                snap
            }
            Action::PlayNext(idx) => self.play_index(idx, true),
            Action::RefreshPreload => {
                self.preload_upcoming();
                let snap = self.snapshot();
                self.emit_state_if_window_alive(&self.app);
                snap
            }
        }
    }

    pub fn play_index(self: &Arc<Self>, index: usize, manual_fade: bool) -> PlayerSnapshot {
        self.play_index_internal(index, manual_fade, false, None)
    }

    /// Play a specific index with optional initial seek position (used by breakpoint resume & Listen Together).
    pub fn play_index_at(
        self: &Arc<Self>,
        index: usize,
        manual_fade: bool,
        start_secs: Option<f64>,
    ) -> PlayerSnapshot {
        self.play_index_internal(index, manual_fade, false, start_secs)
    }

    fn play_index_internal(
        self: &Arc<Self>,
        index: usize,
        manual_fade: bool,
        from_auto_skip: bool,
        start_secs: Option<f64>,
    ) -> PlayerSnapshot {
        self.flush_listen_session();

        let item_opt = {
            let mut st = self.state.lock();
            if index >= st.queue.len() {
                None
            } else {
                st.current_index = Some(index);
                st.resume_position_secs = None;
                if !from_auto_skip {
                    st.consecutive_resolve_failures = 0;
                }
                Some(st.queue[index].clone())
            }
        };

        self.mark_dirty();

        if let Some(item) = item_opt {
            let fade_secs = if manual_fade {
                self.engine.crossfade_secs().min(1.2)
            } else {
                0.0
            };

            if !item.path.is_empty() {
                {
                    let mut st = self.state.lock();
                    st.engine_loaded = true;
                    st.consecutive_resolve_failures = 0;
                }
                self.start_listen_session(&item);
                self.engine.send(AudioCommand::LoadAndPlay {
                    path: item.path,
                    fade_secs,
                });
                if let Some(sec) = start_secs.filter(|&s| s > 1.0) {
                    self.engine.send(AudioCommand::Seek { seconds: sec });
                }
                self.preload_upcoming();
                self.sync_tray_tooltip();
                self.emit_state_if_window_alive(&self.app);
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
                                        slot.quality_tag = quality_tag_from_level(&info.level);
                                        updated_item = slot.clone();
                                    }
                                }
                                still_current = st.current_index == Some(index);
                                if still_current {
                                    st.engine_loaded = true;
                                    st.consecutive_resolve_failures = 0;
                                }
                            }
                            if still_current {
                                ctrl.start_listen_session(&updated_item);
                                ctrl.engine.send(AudioCommand::LoadAndPlay {
                                    path: cached_path,
                                    fade_secs,
                                });
                                if let Some(sec) = start_secs.filter(|&s| s > 1.0) {
                                    ctrl.engine.send(AudioCommand::Seek { seconds: sec });
                                }
                                ctrl.preload_upcoming();
                                ctrl.sync_tray_tooltip();
                                ctrl.emit_state_if_window_alive(&ctrl.app);
                            }
                        }
                        Err(e) => {
                            log::error!("Failed to resolve NetEase track {ncm_id}: {e}");
                            let (still_current, fail_count, next_skip_idx) = {
                                let mut st = ctrl.state.lock();
                                let cur_match = st.current_index == Some(index);
                                if !cur_match {
                                    (false, 0, None)
                                } else {
                                    st.consecutive_resolve_failures =
                                        st.consecutive_resolve_failures.saturating_add(1);
                                    let count = st.consecutive_resolve_failures;
                                    let next_idx = if count < MAX_CONSECUTIVE_SKIP_FAILURES {
                                        compute_next_index(&st, false).filter(|&ni| ni != index)
                                    } else {
                                        None
                                    };
                                    (true, count, next_idx)
                                }
                            };

                            if !still_current {
                                return;
                            }

                            if let Some(next_idx) = next_skip_idx {
                                if let Some(win) = ctrl.app.get_webview_window("main") {
                                    let _ = win.emit(
                                        "player://error",
                                        format!(
                                            "《{}》暂不可播放（{}），即将自动跳过",
                                            item.title, e
                                        ),
                                    );
                                }
                                // Cooldown guard to prevent rapid API burst on gray playlists
                                tokio::time::sleep(std::time::Duration::from_millis(
                                    AUTO_SKIP_COOLDOWN_MS,
                                ))
                                .await;
                                let still_same = {
                                    let st = ctrl.state.lock();
                                    st.current_index == Some(index)
                                };
                                if still_same {
                                    ctrl.play_index_internal(next_idx, false, true, None);
                                }
                            } else {
                                ctrl.engine.send(AudioCommand::Pause);
                                ctrl.sync_tray_tooltip();
                                if let Some(win) = ctrl.app.get_webview_window("main") {
                                    let msg = if fail_count >= MAX_CONSECUTIVE_SKIP_FAILURES {
                                        format!(
                                            "连续 {MAX_CONSECUTIVE_SKIP_FAILURES} 首歌曲无法播放（无版权或需 VIP），已停止自动跳过"
                                        )
                                    } else {
                                        format!("《{}》无法播放：{}", item.title, e)
                                    };
                                    let _ = win.emit("player://error", msg);
                                }
                                ctrl.emit_state_if_window_alive(&ctrl.app);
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
            self.mark_dirty();
            self.sync_tray_tooltip();
            let snap = self.snapshot();
            self.emit_state_if_window_alive(&self.app);
            return snap;
        }

        let load_action = {
            let mut st = self.state.lock();
            if st.queue.is_empty() {
                None
            } else if !st.engine_loaded {
                let idx = st.current_index.unwrap_or(0).min(st.queue.len() - 1);
                let resume = st.resume_position_secs.take();
                Some((idx, resume))
            } else if st.current_index.is_none() {
                Some((0, None))
            } else {
                None
            }
        };

        if let Some((idx, resume_secs)) = load_action {
            return self.play_index_internal(idx, false, false, resume_secs);
        }

        self.engine.send(AudioCommand::Play);
        self.sync_tray_tooltip();
        let snap = self.snapshot();
        self.emit_state_if_window_alive(&self.app);
        snap
    }

    pub fn set_paused_explicit(self: &Arc<Self>, paused: bool) -> PlayerSnapshot {
        if paused {
            self.engine.send(AudioCommand::Pause);
            self.sync_tray_tooltip();
            let snap = self.snapshot();
            self.emit_state_if_window_alive(&self.app);
            snap
        } else if !self.engine.is_playing() {
            self.toggle_play()
        } else {
            self.snapshot()
        }
    }

    pub fn next_track(self: &Arc<Self>) -> PlayerSnapshot {
        let next_idx = {
            let st = self.state.lock();
            compute_next_index(&st, true)
        };
        if let Some(idx) = next_idx {
            let snap = self.play_index(idx, true);
            self.maybe_refill_personal_fm();
            snap
        } else {
            self.engine.send(AudioCommand::Stop);
            self.sync_tray_tooltip();
            let snap = self.snapshot();
            self.emit_state_if_window_alive(&self.app);
            snap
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
        {
            let mut st = self.state.lock();
            if !st.engine_loaded {
                st.resume_position_secs = Some(seconds.max(0.0));
            }
        }
        self.engine.send(AudioCommand::Seek { seconds });
        self.mark_dirty();
        self.sync_media_controls();
        self.snapshot()
    }

    pub fn set_volume(&self, volume: f32) -> f32 {
        let clamped = self.engine.set_volume(volume);
        self.mark_dirty();
        clamped
    }

    pub fn set_crossfade(&self, seconds: f32) -> f32 {
        self.engine.set_crossfade(seconds)
    }

    pub fn set_play_mode(self: &Arc<Self>, mode: PlayMode) -> PlayerSnapshot {
        {
            let mut st = self.state.lock();
            st.play_mode = mode;
        }
        self.mark_dirty();
        self.preload_upcoming();
        let snap = self.snapshot();
        self.emit_state_if_window_alive(&self.app);
        snap
    }

    pub fn toggle_like(&self, track_id: String) -> PlayerSnapshot {
        {
            let mut st = self.state.lock();
            if let Some(t) = st.queue.iter_mut().find(|t| t.id == track_id) {
                t.liked = !t.liked;
            }
        }
        self.mark_dirty();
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
            st.engine_loaded = false;
            st.resume_position_secs = None;
            st.consecutive_resolve_failures = 0;
            st.is_personal_fm = false;
            st.fm_refill_in_flight = false;
        }
        self.mark_dirty();
        self.sync_tray_tooltip();
        let snap = self.snapshot();
        self.emit_state_if_window_alive(&self.app);
        snap
    }

    fn on_track_transitioned(self: &Arc<Self>, promoted_preloaded: bool) {
        self.flush_listen_session();

        if self.sleep_timer.lock().consume_after_track_trigger() {
            self.engine.send(AudioCommand::Pause);
            if let Some(win) = self.app.get_webview_window("main") {
                let _ = win.emit("player://notice", "本曲播放完毕，睡眠定时器已自动暂停");
            }
            return;
        }

        if promoted_preloaded {
            let new_track = {
                let mut st = self.state.lock();
                if let Some(next_idx) = compute_next_index(&st, false) {
                    st.current_index = Some(next_idx);
                    st.engine_loaded = true;
                    st.consecutive_resolve_failures = 0;
                    st.queue.get(next_idx).cloned()
                } else {
                    None
                }
            };
            self.mark_dirty();
            if let Some(tr) = new_track {
                self.start_listen_session(&tr);
            }
            self.preload_upcoming();
            self.maybe_refill_personal_fm();
        } else {
            let next_idx = {
                let st = self.state.lock();
                compute_next_index(&st, false)
            };
            if let Some(idx) = next_idx {
                self.play_index(idx, false);
                self.maybe_refill_personal_fm();
            }
        }
    }

    /// Preload the next track into cache & Deck B so Gapless / Crossfade works seamlessly online too!
    pub(crate) fn preload_upcoming(self: &Arc<Self>) {
        if self.sleep_timer.lock().mode() == SleepTimerMode::AfterTrack {
            self.engine.send(AudioCommand::PreloadNext { path: None });
            return;
        }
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
                    let still_next = {
                        let mut st = ctrl.state.lock();
                        if let Some(slot) = st.queue.get_mut(next_idx) {
                            if slot.netease_id == Some(ncm_id) {
                                slot.path = cached_path.clone();
                                slot.is_trial = info.is_trial;
                                slot.quality_tag = quality_tag_from_level(&info.level);
                                true
                            } else {
                                false
                            }
                        } else {
                            false
                        }
                    };
                    if still_next {
                        ctrl.engine.send(AudioCommand::PreloadNext {
                            path: Some(cached_path),
                        });
                    }
                }
            });
        }
    }

    // ---------- Anti-Abuse Listening Time Sync (Scrobble) ----------

    fn start_listen_session(&self, item: &TrackItem) {
        let mut st = self.state.lock();
        scrobble::start_session(&mut st, item);
    }

    fn tick_listen_session(&self) {
        let playing = self.engine.is_playing();
        let mut st = self.state.lock();
        scrobble::tick_session(&mut st, playing);
    }

    pub(crate) fn flush_listen_session(&self) {
        let pending = {
            let mut st = self.state.lock();
            scrobble::take_pending_scrobble(&mut st)
        };
        if let Some((track_id, source_id, played_secs, title)) = pending {
            scrobble::spawn_scrobble_report(
                self.app.clone(),
                Arc::clone(&self.netease),
                track_id,
                source_id,
                played_secs,
                title,
            );
        }
    }

    pub(crate) fn record_scrobble_outcome(&self, track_id: i64, succeeded: bool) {
        let mut st = self.state.lock();
        scrobble::record_scrobble_outcome(&mut st, track_id, succeeded);
    }
}
