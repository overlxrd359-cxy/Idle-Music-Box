use rand::Rng;

use super::types::{PlannedNext, PlayMode, QueueState};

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

/// Resolve the queue index matching a Deck B `promoted_track_id` emitted by `AudioEngine`.
/// Prefers the locked `planned_next` slot (preserving exact index even when duplicate track IDs exist),
/// and falls back to searching the queue by `track_id` if the queue was reordered mid-transition.
pub(crate) fn resolve_promoted_index(st: &QueueState, promoted_track_id: &str) -> Option<usize> {
    if let Some(planned) = st.planned_next.as_ref() {
        if planned.track_id == promoted_track_id
            && st
                .queue
                .get(planned.index)
                .is_some_and(|t| t.id == promoted_track_id)
        {
            return Some(planned.index);
        }
    }
    st.queue.iter().position(|t| t.id == promoted_track_id)
}

/// Guard for async online track resolution callbacks: ensures neither the playback generation
/// nor the track identity at `index` changed while the network download was in flight.
pub(crate) fn should_commit_online_resolve(
    st: &QueueState,
    expected_play_gen: u64,
    index: usize,
    track_id: &str,
) -> bool {
    st.play_generation == expected_play_gen
        && st.current_index == Some(index)
        && st.queue.get(index).is_some_and(|t| t.id == track_id)
}

/// Guard for async online Deck B preload callbacks: ensures playback epoch, preload epoch,
/// locked `planned_next`, and queue slot identity all still match before touching Deck B.
pub(crate) fn should_commit_online_preload(
    st: &QueueState,
    expected_play_gen: u64,
    expected_preload_gen: u64,
    next_idx: usize,
    track_id: &str,
) -> bool {
    st.play_generation == expected_play_gen
        && st.preload_generation == expected_preload_gen
        && st
            .planned_next
            .as_ref()
            .is_some_and(|pn| pn.index == next_idx && pn.track_id == track_id)
        && st.queue.get(next_idx).is_some_and(|t| t.id == track_id)
}

/// Lock and return the next track target (`index`, `track_id`) for preloading.
/// In Shuffle mode this rolls the RNG once and stores the choice in `planned_next`,
/// guaranteeing Deck B and UI metadata always agree when the track transitions.
pub(crate) fn plan_upcoming_target(st: &mut QueueState) -> Option<PlannedNext> {
    let next_idx = compute_next_index(st, false)?;
    let track_id = st.queue.get(next_idx)?.id.clone();
    let target = PlannedNext {
        index: next_idx,
        track_id,
    };
    st.planned_next = Some(target.clone());
    Some(target)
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
            play_generation: 1,
            preload_generation: 1,
            planned_next: None,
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

    #[test]
    fn shuffle_planned_next_matches_promoted_track_across_100_transitions() {
        let mut st = make_queue_state(25, Some(0), PlayMode::Shuffle);
        for _ in 0..100 {
            let planned = plan_upcoming_target(&mut st).expect("shuffle should pick a next track");
            assert_ne!(planned.index, st.current_index.unwrap());
            // AudioEngine promotes the exact preloaded track_id -> state aligns to that exact track
            let resolved_idx =
                resolve_promoted_index(&st, &planned.track_id).expect("must resolve promoted id");
            assert_eq!(resolved_idx, planned.index);
            assert_eq!(st.queue[resolved_idx].id, planned.track_id);
            st.current_index = Some(resolved_idx);
            st.planned_next = None;
        }
    }

    #[test]
    fn resolve_promoted_index_handles_reorder_and_duplicate_track_ids() {
        let mut st = make_queue_state(4, Some(0), PlayMode::RepeatAll);
        // Simulate duplicate track id at index 1 and index 3, with index 3 planned
        st.queue[3].id = st.queue[1].id.clone();
        let dup_id = st.queue[1].id.clone();
        st.planned_next = Some(PlannedNext {
            index: 3,
            track_id: dup_id.clone(),
        });
        // Prefers the exact planned slot (3) over the earlier duplicate (1)
        assert_eq!(resolve_promoted_index(&st, &dup_id), Some(3));

        // If the queue was reordered mid-transition so planned index no longer holds t-2,
        // fallback locates the promoted track_id at its new index
        let mut reordered = make_queue_state(4, Some(0), PlayMode::Shuffle);
        reordered.planned_next = Some(PlannedNext {
            index: 2,
            track_id: "t-2".into(),
        });
        let item = reordered.queue.remove(2);
        reordered.queue.insert(1, item);
        assert_eq!(resolve_promoted_index(&reordered, "t-2"), Some(1));
    }

    #[test]
    fn online_resolve_guard_rejects_same_index_playlist_switch_and_stale_generation() {
        let mut st = make_queue_state(3, Some(0), PlayMode::RepeatAll);
        st.queue[0].id = "ncm-111".into();
        st.play_generation = 1;
        assert!(should_commit_online_resolve(&st, 1, 0, "ncm-111"));

        // User switches to Playlist B at the exact same index 0 (ncm-222)
        st.queue[0].id = "ncm-222".into();
        st.play_generation = 2;
        assert!(!should_commit_online_resolve(&st, 1, 0, "ncm-111"));
        assert!(!should_commit_online_resolve(&st, 2, 0, "ncm-111"));
        assert!(should_commit_online_resolve(&st, 2, 0, "ncm-222"));

        // User pauses while loading -> play_generation increments even though track_id stayed same
        st.play_generation = 3;
        assert!(!should_commit_online_resolve(&st, 2, 0, "ncm-222"));
    }

    #[test]
    fn online_preload_guard_rejects_stale_preload_after_track_jump_or_mode_change() {
        let mut st = make_queue_state(8, Some(0), PlayMode::RepeatAll);
        st.play_generation = 1;
        st.preload_generation = 1;
        let planned = plan_upcoming_target(&mut st).expect("next track planned");
        assert_eq!(planned.index, 1);
        assert_eq!(planned.track_id, "t-1");
        assert!(should_commit_online_preload(&st, 1, 1, 1, "t-1"));

        // User jumps to index 5 while track 1 is still downloading (track 1 still sits at queue[1]!)
        st.current_index = Some(5);
        st.play_generation = 2;
        st.preload_generation = 2;
        let new_planned = plan_upcoming_target(&mut st).expect("next after 5");
        assert_eq!(new_planned.index, 6);

        // Old preload for index 1 ("t-1") MUST be rejected even though queue[1] still has id "t-1"
        assert!(!should_commit_online_preload(&st, 1, 1, 1, "t-1"));
        assert!(!should_commit_online_preload(&st, 2, 1, 1, "t-1"));
        assert!(should_commit_online_preload(&st, 2, 2, 6, "t-6"));

        // User changes PlayMode to RepeatOne -> preload_generation bumps & planned_next changes
        st.play_mode = PlayMode::RepeatOne;
        st.preload_generation = 3;
        let rep_planned = plan_upcoming_target(&mut st).expect("repeat one");
        assert_eq!(rep_planned.index, 5);
        assert!(!should_commit_online_preload(&st, 2, 2, 6, "t-6"));
        assert!(should_commit_online_preload(&st, 2, 3, 5, "t-5"));
    }
}
