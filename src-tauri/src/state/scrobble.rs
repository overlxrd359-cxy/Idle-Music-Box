use std::sync::Arc;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager};

use crate::netease::NeteaseClient;

use super::types::{ActiveListenSession, QueueState, ScrobbleState, TrackItem};
use super::PlayerController;

/// Anti-abuse cap: 1 initial attempt + at most 1 retry after cooldown.
pub(crate) const MAX_SCROBBLE_ATTEMPTS: u8 = 2;
pub(crate) const SCROBBLE_RETRY_COOLDOWN: Duration = Duration::from_secs(10);

/// Anti-abuse scrobble threshold: at least 60s or 2/3 of track duration (clamped to [25s, 60s]).
pub(crate) fn scrobble_threshold_secs(duration_secs: f64) -> f64 {
    (duration_secs.max(30.0) * 0.66).clamp(25.0, 60.0)
}

pub(crate) fn start_session(st: &mut QueueState, item: &TrackItem) {
    if let Some(ncm_id) = item.netease_id {
        st.listen_session = Some(ActiveListenSession {
            netease_id: ncm_id,
            source_id: item.source_id.unwrap_or(0),
            title: item.title.clone(),
            duration_secs: item.duration_secs.max(30.0),
            accumulated_secs: 0.0,
            last_tick: Some(Instant::now()),
            scrobble_state: ScrobbleState::Pending,
        });
    } else {
        st.listen_session = None;
    }
}

pub(crate) fn tick_session(st: &mut QueueState, playing: bool) {
    let now = Instant::now();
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

pub(crate) fn take_pending_scrobble(st: &mut QueueState) -> Option<(i64, i64, u64, String)> {
    take_pending_scrobble_at(st, Instant::now())
}

pub(crate) fn take_pending_scrobble_at(
    st: &mut QueueState,
    now: Instant,
) -> Option<(i64, i64, u64, String)> {
    let sess = st.listen_session.as_mut()?;
    let threshold = scrobble_threshold_secs(sess.duration_secs);
    if sess.accumulated_secs < threshold {
        return None;
    }

    let next_attempt = match sess.scrobble_state {
        ScrobbleState::Pending => Some(1),
        ScrobbleState::RetryCooldown {
            attempts,
            failed_at,
        } if attempts < MAX_SCROBBLE_ATTEMPTS
            && now.duration_since(failed_at) >= SCROBBLE_RETRY_COOLDOWN =>
        {
            Some(attempts.saturating_add(1))
        }
        ScrobbleState::InFlight { .. }
        | ScrobbleState::Succeeded
        | ScrobbleState::RetryCooldown { .. }
        | ScrobbleState::Exhausted => None,
    }?;

    sess.scrobble_state = ScrobbleState::InFlight {
        attempt: next_attempt,
    };
    Some((
        sess.netease_id,
        sess.source_id,
        sess.accumulated_secs.round() as u64,
        sess.title.clone(),
    ))
}

pub(crate) fn record_scrobble_outcome(st: &mut QueueState, track_id: i64, succeeded: bool) {
    record_scrobble_outcome_at(st, track_id, succeeded, Instant::now());
}

pub(crate) fn record_scrobble_outcome_at(
    st: &mut QueueState,
    track_id: i64,
    succeeded: bool,
    now: Instant,
) {
    let Some(sess) = st.listen_session.as_mut() else {
        return;
    };
    if sess.netease_id != track_id {
        return;
    }

    if succeeded {
        sess.scrobble_state = ScrobbleState::Succeeded;
        return;
    }

    if let ScrobbleState::InFlight { attempt } = sess.scrobble_state {
        if attempt < MAX_SCROBBLE_ATTEMPTS {
            sess.scrobble_state = ScrobbleState::RetryCooldown {
                attempts: attempt,
                failed_at: now,
            };
        } else {
            sess.scrobble_state = ScrobbleState::Exhausted;
        }
    }
}

pub(crate) fn spawn_scrobble_report(
    app: AppHandle,
    netease: Arc<NeteaseClient>,
    track_id: i64,
    source_id: i64,
    played_secs: u64,
    title: String,
) {
    tauri::async_runtime::spawn(async move {
        let succeeded = match netease
            .scrobble(track_id, source_id, played_secs, &title)
            .await
        {
            Ok(true) => {
                log::info!("Scrobbled '{title}' ({played_secs}s) to NetEase Cloud Music");
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.emit("player://scrobble", netease.scrobble_status());
                }
                true
            }
            Ok(false) => {
                log::warn!("NetEase scrobble returned non-200 for {track_id}");
                false
            }
            Err(e) => {
                log::warn!("NetEase scrobble failed for {track_id}: {e}");
                false
            }
        };

        if let Some(ctrl) = app.try_state::<Arc<PlayerController>>() {
            ctrl.record_scrobble_outcome(track_id, succeeded);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::types::PlayMode;

    fn make_queue_with_session(netease_id: i64, accumulated_secs: f64) -> QueueState {
        QueueState {
            queue: Vec::new(),
            current_index: None,
            play_mode: PlayMode::Sequence,
            stealth_count: 0,
            listen_session: Some(ActiveListenSession {
                netease_id,
                source_id: 100,
                title: "Test Track".into(),
                duration_secs: 180.0,
                accumulated_secs,
                last_tick: None,
                scrobble_state: ScrobbleState::Pending,
            }),
            engine_loaded: true,
            resume_position_secs: None,
            consecutive_resolve_failures: 0,
            is_personal_fm: false,
            fm_refill_in_flight: false,
            play_generation: 1,
            preload_generation: 1,
            planned_next: None,
        }
    }

    #[test]
    fn scrobble_threshold_respects_bounds() {
        assert!((scrobble_threshold_secs(20.0) - 25.0).abs() < 1e-6);
        assert!((scrobble_threshold_secs(60.0) - 39.6).abs() < 1e-6);
        assert!((scrobble_threshold_secs(240.0) - 60.0).abs() < 1e-6);
    }

    #[test]
    fn scrobble_retries_once_after_cooldown_and_exhausts_on_second_failure() {
        let t0 = Instant::now();
        let mut st = make_queue_with_session(42, 65.0);

        // 1. Initial trigger moves Pending -> InFlight(1)
        let first = take_pending_scrobble_at(&mut st, t0);
        assert!(first.is_some());
        assert_eq!(
            st.listen_session.as_ref().unwrap().scrobble_state,
            ScrobbleState::InFlight { attempt: 1 }
        );
        // Duplicate tick while InFlight does not double-fire
        assert!(take_pending_scrobble_at(&mut st, t0).is_none());

        // 2. First failure enters 10s cooldown
        record_scrobble_outcome_at(&mut st, 42, false, t0);
        assert!(take_pending_scrobble_at(&mut st, t0 + Duration::from_secs(5)).is_none());

        // 3. After cooldown, retries once (attempt 2)
        let retry = take_pending_scrobble_at(&mut st, t0 + SCROBBLE_RETRY_COOLDOWN);
        assert!(retry.is_some());
        assert_eq!(
            st.listen_session.as_ref().unwrap().scrobble_state,
            ScrobbleState::InFlight { attempt: 2 }
        );

        // 4. Second failure exhausts retries permanently (anti-abuse guard)
        record_scrobble_outcome_at(&mut st, 42, false, t0 + Duration::from_secs(12));
        assert_eq!(
            st.listen_session.as_ref().unwrap().scrobble_state,
            ScrobbleState::Exhausted
        );
        assert!(take_pending_scrobble_at(&mut st, t0 + Duration::from_secs(120)).is_none());
    }

    #[test]
    fn stale_track_scrobble_outcome_does_not_mutate_new_session() {
        let t0 = Instant::now();
        let mut st = make_queue_with_session(99, 65.0);
        assert!(take_pending_scrobble_at(&mut st, t0).is_some());

        // Outcome for an older track id (42) must be ignored
        record_scrobble_outcome_at(&mut st, 42, false, t0);
        assert_eq!(
            st.listen_session.as_ref().unwrap().scrobble_state,
            ScrobbleState::InFlight { attempt: 1 }
        );

        // Outcome for current track id (99) succeeds cleanly
        record_scrobble_outcome_at(&mut st, 99, true, t0);
        assert_eq!(
            st.listen_session.as_ref().unwrap().scrobble_state,
            ScrobbleState::Succeeded
        );
    }
}
