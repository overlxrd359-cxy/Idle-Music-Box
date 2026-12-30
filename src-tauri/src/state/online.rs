use std::sync::Arc;

use anyhow::Result;
use tauri::{Emitter, Manager};

use crate::audio::{AudioCommand, PreloadTarget};
use crate::state::queue::{
    compute_next_index, should_commit_online_preload, should_commit_online_resolve,
};
use crate::state::sleep_timer::SleepTimerMode;
use crate::state::types::{quality_tag_from_level, TrackItem, TrackSource};
use crate::state::{PlayerController, AUTO_SKIP_COOLDOWN_MS, MAX_CONSECUTIVE_SKIP_FAILURES};

struct ResolvedAudio {
    cached_path: String,
    quality_tag: String,
    is_trial: bool,
}

impl PlayerController {
    async fn resolve_online_item(&self, item: &TrackItem) -> Result<ResolvedAudio> {
        match item.source {
            TrackSource::Netease => {
                let ncm_id = item
                    .netease_id
                    .ok_or_else(|| anyhow::anyhow!("Missing NetEase track ID"))?;
                let (cached_path, info) = self.netease.resolve_and_cache_track(ncm_id).await?;
                Ok(ResolvedAudio {
                    cached_path,
                    quality_tag: quality_tag_from_level(&info.level),
                    is_trial: info.is_trial,
                })
            }
            TrackSource::Qq => {
                let mid = item
                    .qq_mid
                    .as_deref()
                    .ok_or_else(|| anyhow::anyhow!("Missing QQ Music song mid"))?;
                let media_mid = item.qq_media_mid.as_deref().unwrap_or(mid);
                let (cached_path, info) = self.qq.resolve_and_cache_track(mid, media_mid).await?;
                Ok(ResolvedAudio {
                    cached_path,
                    quality_tag: info.quality_tag,
                    is_trial: info.is_trial,
                })
            }
            TrackSource::Local => anyhow::bail!("Local track does not require online resolution"),
        }
    }

    /// Resolve & cache an online track (NetEase or QQ Music) asynchronously without blocking UI,
    /// guarded by `(expected_play_gen, index, item.id)` so stale resolves can never hijack playback.
    pub(crate) fn spawn_resolve_and_play_online(
        self: &Arc<Self>,
        index: usize,
        item: TrackItem,
        expected_play_gen: u64,
        fade_secs: f32,
        start_secs: Option<f64>,
    ) {
        let ctrl = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            match ctrl.resolve_online_item(&item).await {
                Ok(resolved) => {
                    let still_current;
                    let mut updated_item = item.clone();
                    {
                        let mut st = ctrl.state.lock();
                        // Always backfill the disk cache path if the track is still in the queue at that slot.
                        if let Some(slot) = st.queue.get_mut(index) {
                            if slot.id == item.id {
                                slot.path = resolved.cached_path.clone();
                                slot.is_trial = resolved.is_trial;
                                slot.quality_tag = resolved.quality_tag;
                                updated_item = slot.clone();
                            }
                        }
                        still_current =
                            should_commit_online_resolve(&st, expected_play_gen, index, &item.id);
                        if still_current {
                            st.engine_loaded = true;
                            st.consecutive_resolve_failures = 0;
                        }
                    }
                    if still_current {
                        ctrl.start_listen_session(&updated_item);
                        ctrl.engine.send(AudioCommand::LoadAndPlay {
                            path: resolved.cached_path,
                            track_id: updated_item.id,
                            generation: expected_play_gen,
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
                    log::error!(
                        "Failed to resolve online track {} ({:?}): {e}",
                        item.id,
                        item.source
                    );
                    let (still_current, fail_count, next_skip_idx) = {
                        let mut st = ctrl.state.lock();
                        if !should_commit_online_resolve(&st, expected_play_gen, index, &item.id) {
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
                                format!("《{}》暂不可播放（{}），即将自动跳过", item.title, e),
                            );
                        }
                        // Cooldown guard to prevent rapid API burst on gray playlists
                        tokio::time::sleep(std::time::Duration::from_millis(AUTO_SKIP_COOLDOWN_MS))
                            .await;
                        let still_same = {
                            let st = ctrl.state.lock();
                            should_commit_online_resolve(&st, expected_play_gen, index, &item.id)
                        };
                        if still_same {
                            ctrl.play_index_internal(next_idx, false, true, None);
                        }
                    } else {
                        ctrl.engine.send(AudioCommand::Stop);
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

    /// Preload an upcoming online track (NetEase or QQ Music) into disk cache & Deck B,
    /// guarded by `(expected_play_gen, expected_preload_gen, planned_next)` so stale preloads
    /// can never overwrite Deck B after a track switch, queue reorder, or play mode change.
    pub(crate) fn spawn_preload_online_upcoming(
        self: &Arc<Self>,
        next_idx: usize,
        next_item: TrackItem,
        expected_play_gen: u64,
        expected_preload_gen: u64,
    ) {
        let ctrl = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            match ctrl.resolve_online_item(&next_item).await {
                Ok(resolved) => {
                    if ctrl.sleep_timer.lock().mode() == SleepTimerMode::AfterTrack {
                        return;
                    }
                    let should_preload = {
                        let mut st = ctrl.state.lock();
                        if let Some(slot) = st.queue.get_mut(next_idx) {
                            if slot.id == next_item.id {
                                slot.path = resolved.cached_path.clone();
                                slot.is_trial = resolved.is_trial;
                                slot.quality_tag = resolved.quality_tag;
                            }
                        }
                        should_commit_online_preload(
                            &st,
                            expected_play_gen,
                            expected_preload_gen,
                            next_idx,
                            &next_item.id,
                        )
                    };
                    if should_preload {
                        ctrl.engine.send(AudioCommand::PreloadNext {
                            next: Some(PreloadTarget {
                                path: resolved.cached_path,
                                track_id: next_item.id,
                                generation: expected_play_gen,
                            }),
                        });
                    }
                }
                Err(e) => {
                    log::debug!("Upcoming online preload skipped for {}: {e}", next_item.id);
                }
            }
        });
    }
}
