use rand::Rng;

use super::types::{PlayMode, QueueState};

pub(crate) const PREV_TRACK_RESTART_THRESHOLD_SECS: f64 = 3.0;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum PrevTrackAction {
    Noop,
    RestartCurrent,
    SwitchTo(usize),
}

pub(crate) fn compute_prev_action(st: &QueueState, position_secs: f64) -> PrevTrackAction {
    if st.queue.is_empty() {
        return PrevTrackAction::Noop;
    }
    if position_secs > PREV_TRACK_RESTART_THRESHOLD_SECS {
        return PrevTrackAction::RestartCurrent;
    }
    let cur = st.current_index.unwrap_or(0).min(st.queue.len() - 1);
    let prev = if cur == 0 {
        st.queue.len() - 1
    } else {
        cur - 1
    };
    PrevTrackAction::SwitchTo(prev)
}

/// Compute the updated `current_index` after moving queue item `from` to `to`.
pub(crate) fn compute_moved_current_index(
    current_index: Option<usize>,
    from: usize,
    to: usize,
    len: usize,
) -> Option<usize> {
    let cur = current_index?;
    if len == 0 || from >= len || to >= len || from == to || cur >= len {
        return Some(cur);
    }
    if cur == from {
        Some(to)
    } else if from < cur && to >= cur {
        Some(cur - 1)
    } else if from > cur && to <= cur {
        Some(cur + 1)
    } else {
        Some(cur)
    }
}

pub(crate) fn compute_next_index(st: &QueueState, is_manual: bool) -> Option<usize> {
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::types::{TrackItem, TrackSource};

    fn make_track(id: &str) -> TrackItem {
        TrackItem {
            id: id.into(),
            source: TrackSource::Local,
            title: id.into(),
            artist: "Artist".into(),
            artists: vec![],
            album: "Album".into(),
            album_id: 0,
            cover_url: String::new(),
            path: String::new(),
            duration_secs: 180.0,
            sample_rate: 44100,
            quality_tag: "HQ".into(),
            liked: false,
            netease_id: None,
            source_id: None,
            qq_mid: None,
            qq_media_mid: None,
            qq_song_id: None,
            qq_album_mid: None,
            qq_singers: vec![],
            is_trial: false,
        }
    }

    fn make_queue_state(
        count: usize,
        current_index: Option<usize>,
        play_mode: PlayMode,
    ) -> QueueState {
        let queue = (0..count).map(|i| make_track(&format!("t-{i}"))).collect();
        QueueState {
            queue,
            current_index,
            play_mode,
            stealth_count: 0,
            listen_session: None,
            engine_loaded: false,
            resume_position_secs: None,
            consecutive_resolve_failures: 0,
            is_personal_fm: false,
            fm_refill_in_flight: false,
        }
    }

    #[test]
    fn compute_next_index_handles_all_play_modes_and_boundaries() {
        let empty = make_queue_state(0, None, PlayMode::RepeatAll);
        assert_eq!(compute_next_index(&empty, false), None);
        assert_eq!(compute_next_index(&empty, true), None);

        let seq_mid = make_queue_state(3, Some(1), PlayMode::Sequence);
        assert_eq!(compute_next_index(&seq_mid, false), Some(2));
        let seq_end = make_queue_state(3, Some(2), PlayMode::Sequence);
        assert_eq!(compute_next_index(&seq_end, false), None);
        assert_eq!(compute_next_index(&seq_end, true), Some(0));

        let rep_all = make_queue_state(3, Some(2), PlayMode::RepeatAll);
        assert_eq!(compute_next_index(&rep_all, false), Some(0));
        assert_eq!(compute_next_index(&rep_all, true), Some(0));

        let rep_one = make_queue_state(3, Some(1), PlayMode::RepeatOne);
        assert_eq!(compute_next_index(&rep_one, false), Some(1));
        assert_eq!(compute_next_index(&rep_one, true), Some(2));

        let shuf_one = make_queue_state(1, Some(0), PlayMode::Shuffle);
        assert_eq!(compute_next_index(&shuf_one, false), Some(0));
        let shuf_many = make_queue_state(5, Some(2), PlayMode::Shuffle);
        for _ in 0..30 {
            let next = compute_next_index(&shuf_many, false).expect("non-empty");
            assert!(next < 5 && next != 2);
        }
    }

    #[test]
    fn compute_prev_action_handles_empty_restart_threshold_and_wraparound() {
        let empty = make_queue_state(0, None, PlayMode::RepeatAll);
        assert_eq!(compute_prev_action(&empty, 0.0), PrevTrackAction::Noop);
        assert_eq!(compute_prev_action(&empty, 15.0), PrevTrackAction::Noop);

        let mid = make_queue_state(3, Some(1), PlayMode::RepeatAll);
        // Strictly above 3.0s restarts current track
        assert_eq!(
            compute_prev_action(&mid, 3.01),
            PrevTrackAction::RestartCurrent
        );
        // At or below 3.0s switches to previous track
        assert_eq!(compute_prev_action(&mid, 3.0), PrevTrackAction::SwitchTo(0));
        assert_eq!(compute_prev_action(&mid, 0.0), PrevTrackAction::SwitchTo(0));

        // Index 0 wraps around to the last track
        let first = make_queue_state(3, Some(0), PlayMode::Sequence);
        assert_eq!(
            compute_prev_action(&first, 1.2),
            PrevTrackAction::SwitchTo(2)
        );

        // Single-track queue wraps cleanly to index 0
        let single = make_queue_state(1, Some(0), PlayMode::RepeatOne);
        assert_eq!(
            compute_prev_action(&single, 0.5),
            PrevTrackAction::SwitchTo(0)
        );

        // Missing or out-of-bounds current_index degrades safely without panicking
        let none_idx = make_queue_state(3, None, PlayMode::Shuffle);
        assert_eq!(
            compute_prev_action(&none_idx, 0.0),
            PrevTrackAction::SwitchTo(2)
        );
        let oob_idx = make_queue_state(3, Some(99), PlayMode::RepeatAll);
        assert_eq!(
            compute_prev_action(&oob_idx, 0.0),
            PrevTrackAction::SwitchTo(1)
        );
    }

    #[test]
    fn compute_moved_current_index_tracks_current_across_all_reorder_directions() {
        assert_eq!(compute_moved_current_index(None, 0, 2, 5), None);
        // Moving the active track itself follows it to the new slot
        assert_eq!(compute_moved_current_index(Some(1), 1, 4, 5), Some(4));
        assert_eq!(compute_moved_current_index(Some(3), 3, 0, 5), Some(0));
        // Moving an item from before current to after current shifts current left
        assert_eq!(compute_moved_current_index(Some(2), 0, 2, 5), Some(1));
        assert_eq!(compute_moved_current_index(Some(2), 1, 4, 5), Some(1));
        // Moving an item from after current to before/at current shifts current right
        assert_eq!(compute_moved_current_index(Some(2), 4, 2, 5), Some(3));
        assert_eq!(compute_moved_current_index(Some(2), 3, 0, 5), Some(3));
        // Unrelated moves or noop/out-of-bounds leave current unchanged
        assert_eq!(compute_moved_current_index(Some(2), 3, 4, 5), Some(2));
        assert_eq!(compute_moved_current_index(Some(2), 0, 1, 5), Some(2));
        assert_eq!(compute_moved_current_index(Some(2), 2, 2, 5), Some(2));
        assert_eq!(compute_moved_current_index(Some(2), 9, 1, 5), Some(2));
    }
}
