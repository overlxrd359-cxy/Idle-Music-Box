use std::sync::Arc;
use std::time::Instant;

use tauri::{AppHandle, Emitter, Manager};

use crate::netease::NeteaseClient;

use super::types::{ActiveListenSession, QueueState, TrackItem};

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
            scrobbled: false,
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
    let sess = st.listen_session.as_mut()?;
    let threshold = scrobble_threshold_secs(sess.duration_secs);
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
        match netease
            .scrobble(track_id, source_id, played_secs, &title)
            .await
        {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scrobble_threshold_respects_bounds() {
        assert!((scrobble_threshold_secs(20.0) - 25.0).abs() < 1e-6);
        assert!((scrobble_threshold_secs(60.0) - 39.6).abs() < 1e-6);
        assert!((scrobble_threshold_secs(240.0) - 60.0).abs() < 1e-6);
    }
}
