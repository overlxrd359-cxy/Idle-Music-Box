use rand::Rng;

use super::types::{PlayMode, QueueState};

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
}
