use std::sync::Arc;
use std::time::Instant;

use tauri::{Emitter, Manager};

use crate::audio::AudioCommand;
use crate::media_controls::NowPlayingMeta;
use crate::netease::NeteaseTrack;
use crate::qq::QqTrack;
use crate::state::sleep_timer::{SleepTimerMode, SleepTimerTickAction};
use crate::state::types::{netease_to_track_item, qq_to_track_item, TrackItem};
use crate::state::{PlayerController, PlayerSnapshot};

impl PlayerController {
    /// Switch the OS audio output device at runtime (`None` = system default).
    pub fn switch_output_device(&self, device_name: Option<String>) {
        self.engine
            .send(AudioCommand::SwitchOutputDevice { device_name });
    }

    /// Enable or disable OS media center integration (Windows SMTC / macOS Now Playing).
    pub fn set_system_media_controls_enabled(&self, enabled: bool) {
        self.media_controls.set_enabled(enabled);
        if enabled {
            self.sync_media_controls();
        }
    }

    /// Push current track metadata & playback status to OS media controls (if enabled).
    pub fn sync_media_controls(&self) {
        let (track_opt, pos_secs, playing) = {
            let st = self.state.lock();
            let tr = st.current_index.and_then(|i| st.queue.get(i).cloned());
            let pos = if st.engine_loaded {
                self.engine.position_secs()
            } else {
                st.resume_position_secs.unwrap_or(0.0)
            };
            (tr, pos, self.engine.is_playing())
        };

        let Some(tr) = track_opt else {
            self.media_controls.clear();
            return;
        };

        let engine_dur = self.engine.duration_secs();
        let duration_secs = if engine_dur > 0.0 {
            engine_dur
        } else {
            tr.duration_secs
        };

        self.media_controls.update_metadata(NowPlayingMeta {
            title: tr.title,
            artist: tr.artist,
            album: tr.album,
            cover_url: (!tr.cover_url.is_empty()).then_some(tr.cover_url),
            duration_secs,
        });
        self.media_controls.update_playback(playing, pos_secs);
    }

    /// Configure or cancel the Stealth-safe sleep timer.
    pub fn set_sleep_timer(
        self: &Arc<Self>,
        mode: SleepTimerMode,
        minutes: Option<u32>,
    ) -> PlayerSnapshot {
        let restore_vol = {
            let mut timer = self.sleep_timer.lock();
            match mode {
                SleepTimerMode::Off => timer.set_off(),
                SleepTimerMode::Countdown => {
                    timer.set_countdown_minutes(minutes.unwrap_or(30), Instant::now())
                }
                SleepTimerMode::AfterTrack => timer.set_after_track(),
            }
        };
        if let Some(v) = restore_vol {
            self.engine.set_volume(v);
        }
        if mode == SleepTimerMode::AfterTrack {
            {
                let mut st = self.state.lock();
                st.preload_generation = st.preload_generation.wrapping_add(1);
                st.planned_next = None;
            }
            self.engine.send(AudioCommand::PreloadNext { next: None });
        } else {
            self.preload_upcoming();
        }
        let snap = self.snapshot();
        self.emit_state_if_window_alive(&self.app);
        snap
    }

    /// Tick sleep timer from `idle-ui-ticker` (fades out over final 3s and pauses cleanly).
    pub(crate) fn tick_sleep_timer(&self) {
        let cur_vol = self.engine.volume();
        let action = self.sleep_timer.lock().tick(Instant::now(), cur_vol);
        match action {
            SleepTimerTickAction::None => {}
            SleepTimerTickAction::FadeVolume { multiplier } => {
                self.engine.set_volume(multiplier);
            }
            SleepTimerTickAction::TriggerPause { restore_volume } => {
                self.engine.send(AudioCommand::Pause);
                self.engine.set_volume(restore_volume);
                self.flush_listen_session();
                self.sync_tray_tooltip();
                self.emit_state_if_window_alive(&self.app);
                if let Some(win) = self.app.get_webview_window("main") {
                    let _ = win.emit("player://notice", "睡眠定时器已到达，已自动暂停播放");
                }
            }
        }
    }

    /// Start NetEase Personal FM mode (enables automatic queue refill and FM Trash feedback).
    pub fn play_personal_fm(
        self: &Arc<Self>,
        tracks: Vec<NeteaseTrack>,
        start_index: usize,
    ) -> PlayerSnapshot {
        self.flush_listen_session();

        let items: Vec<_> = tracks
            .into_iter()
            .map(|t| netease_to_track_item(t, None))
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
            st.is_personal_fm = true;
            st.fm_refill_in_flight = false;
        }

        self.mark_dirty();
        let snap = self.play_index(safe_idx, true);
        self.maybe_refill_personal_fm();
        snap
    }

    /// Automatically fetch and append fresh Personal FM tracks when the queue is running low.
    pub(crate) fn maybe_refill_personal_fm(self: &Arc<Self>) {
        let should_refill = {
            let mut st = self.state.lock();
            if !st.is_personal_fm || st.fm_refill_in_flight {
                false
            } else {
                let remaining = match st.current_index {
                    Some(idx) => st.queue.len().saturating_sub(idx + 1),
                    None => 0,
                };
                if remaining <= 1 {
                    st.fm_refill_in_flight = true;
                    true
                } else {
                    false
                }
            }
        };

        if !should_refill {
            return;
        }

        let ctrl = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            let fetched = ctrl.netease.get_personal_fm().await;
            let mut appended = false;
            {
                let mut st = ctrl.state.lock();
                st.fm_refill_in_flight = false;
                if st.is_personal_fm {
                    if let Ok(tracks) = fetched {
                        for tr in tracks {
                            let id = format!("ncm-{}", tr.id);
                            if !st.queue.iter().any(|existing| existing.id == id) {
                                st.queue.push(netease_to_track_item(tr, None));
                                appended = true;
                            }
                        }
                    }
                }
            }
            if appended {
                ctrl.mark_dirty();
                ctrl.preload_upcoming();
                ctrl.emit_state_if_window_alive(&ctrl.app);
            }
        });
    }

    /// Report current FM track to NetEase FM Trash, remove it from queue, and advance smoothly.
    pub fn fm_trash_current(self: &Arc<Self>) -> PlayerSnapshot {
        let (cur_idx, ncm_id) = {
            let st = self.state.lock();
            let idx = st.current_index;
            let id = idx.and_then(|i| st.queue.get(i)).and_then(|t| t.netease_id);
            (idx, id)
        };

        if let Some(track_id) = ncm_id {
            let ncm = Arc::clone(&self.netease);
            tauri::async_runtime::spawn(async move {
                if let Err(e) = ncm.fm_trash(track_id).await {
                    log::warn!("NetEase FM trash failed for {track_id}: {e}");
                }
            });
        }

        let snap = if let Some(idx) = cur_idx {
            self.remove_from_queue(idx)
        } else {
            self.snapshot()
        };
        self.maybe_refill_personal_fm();
        snap
    }

    /// Cooperatively shut down audio mixer, ticker thread, and OS media controls on app exit.
    pub fn shutdown(&self) {
        self.save_persisted_now();
        self.shutdown.trigger();
        self.engine.send(AudioCommand::Shutdown);
        self.media_controls.shutdown();
    }

    /// Replace queue with QQ Music tracks and start playing `start_index`.
    pub fn play_qq_queue(
        self: &Arc<Self>,
        tracks: Vec<QqTrack>,
        start_index: usize,
    ) -> PlayerSnapshot {
        self.flush_listen_session();

        let items: Vec<TrackItem> = tracks.into_iter().map(qq_to_track_item).collect();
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

    /// Insert a NetEase track right after the currently playing track (or play immediately if idle).
    pub fn play_next_netease(
        self: &Arc<Self>,
        track: NeteaseTrack,
        source_id: Option<i64>,
    ) -> PlayerSnapshot {
        self.insert_play_next_item(netease_to_track_item(track, source_id))
    }

    /// Insert a QQ Music track right after the currently playing track (or play immediately if idle).
    pub fn play_next_qq(self: &Arc<Self>, track: QqTrack) -> PlayerSnapshot {
        self.insert_play_next_item(qq_to_track_item(track))
    }

    /// Append a NetEase track to the end of the queue (or play immediately if idle).
    pub fn enqueue_netease(
        self: &Arc<Self>,
        track: NeteaseTrack,
        source_id: Option<i64>,
    ) -> PlayerSnapshot {
        self.enqueue_item(netease_to_track_item(track, source_id))
    }

    /// Append a QQ Music track to the end of the queue (or play immediately if idle).
    pub fn enqueue_qq(self: &Arc<Self>, track: QqTrack) -> PlayerSnapshot {
        self.enqueue_item(qq_to_track_item(track))
    }

    fn insert_play_next_item(self: &Arc<Self>, item: TrackItem) -> PlayerSnapshot {
        let play_immediately = {
            let mut st = self.state.lock();
            if st.queue.is_empty() || st.current_index.is_none() {
                st.queue.push(item);
                st.current_index = Some(0);
                st.resume_position_secs = None;
                st.consecutive_resolve_failures = 0;
                true
            } else {
                let mut cur = st.current_index.unwrap_or(0);
                if let Some(existing) = st.queue.iter().position(|t| t.id == item.id) {
                    if existing == cur {
                        return self.snapshot();
                    }
                    st.queue.remove(existing);
                    if existing < cur {
                        cur = cur.saturating_sub(1);
                        st.current_index = Some(cur);
                    }
                }
                let insert_at = (cur + 1).min(st.queue.len());
                st.queue.insert(insert_at, item);
                false
            }
        };

        self.mark_dirty();

        if play_immediately {
            self.play_index(0, false)
        } else {
            self.preload_upcoming();
            let snap = self.snapshot();
            self.emit_state_if_window_alive(&self.app);
            snap
        }
    }

    fn enqueue_item(self: &Arc<Self>, item: TrackItem) -> PlayerSnapshot {
        let play_immediately = {
            let mut st = self.state.lock();
            if st.queue.is_empty() || st.current_index.is_none() {
                st.queue.push(item);
                st.current_index = Some(0);
                st.resume_position_secs = None;
                st.consecutive_resolve_failures = 0;
                true
            } else {
                if !st.queue.iter().any(|t| t.id == item.id) {
                    st.queue.push(item);
                }
                false
            }
        };

        self.mark_dirty();

        if play_immediately {
            self.play_index(0, false)
        } else {
            self.preload_upcoming();
            let snap = self.snapshot();
            self.emit_state_if_window_alive(&self.app);
            snap
        }
    }
}
