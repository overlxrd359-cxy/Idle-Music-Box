use std::time::Instant;

use serde::{Deserialize, Serialize};

use crate::audio::metadata::LocalTrackMetadata;
use crate::netease::{NeteaseArtistBrief, NeteaseTrack, ScrobbleStatus};
use crate::state::sleep_timer::SleepTimerMode;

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
    pub sleep_timer_mode: SleepTimerMode,
    pub sleep_timer_remaining_secs: Option<u64>,
    pub is_personal_fm: bool,
}

/// Ultra-lightweight periodic progress event (avoids cloning/serializing full queue every 200ms).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerProgressTick {
    pub is_playing: bool,
    pub position_secs: f64,
    pub duration_secs: f64,
    pub sleep_timer_mode: SleepTimerMode,
    pub sleep_timer_remaining_secs: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PersistedPlaybackState {
    pub queue: Vec<TrackItem>,
    pub current_index: Option<usize>,
    pub position_secs: f64,
    pub volume: f32,
    pub play_mode: PlayMode,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ScrobbleState {
    Pending,
    InFlight { attempt: u8 },
    Succeeded,
    RetryCooldown { attempts: u8, failed_at: Instant },
    Exhausted,
}

pub(crate) struct ActiveListenSession {
    pub netease_id: i64,
    pub source_id: i64,
    pub title: String,
    pub duration_secs: f64,
    pub accumulated_secs: f64,
    pub last_tick: Option<Instant>,
    pub scrobble_state: ScrobbleState,
}

pub(crate) struct QueueState {
    pub queue: Vec<TrackItem>,
    pub current_index: Option<usize>,
    pub play_mode: PlayMode,
    pub stealth_count: u32,
    pub listen_session: Option<ActiveListenSession>,
    /// False after cold-start restoration until the audio engine actually loads a deck.
    pub engine_loaded: bool,
    /// Saved position restored from disk; applied once when user resumes playback.
    pub resume_position_secs: Option<f64>,
    /// Anti-abuse guard for automatic gray-track skipping.
    pub consecutive_resolve_failures: u32,
    /// True when the active queue was started as NetEase Personal FM (enables auto-refill & FM trash).
    pub is_personal_fm: bool,
    /// Deduplicates in-flight Personal FM refill requests.
    pub fm_refill_in_flight: bool,
}

pub(crate) fn quality_tag_from_level(level: &str) -> String {
    match level.trim().to_ascii_lowercase().as_str() {
        "hires" | "jymaster" | "sky" => "Hi-Res".to_string(),
        "lossless" | "jyeffect" => "FLAC".to_string(),
        "exhigh" => "HQ".to_string(),
        _ => "STD".to_string(),
    }
}

pub(crate) fn local_metadata_to_track_item(
    path: String,
    idx: usize,
    meta: LocalTrackMetadata,
) -> TrackItem {
    TrackItem {
        id: format!(
            "local-{}-{idx}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_millis())
                .unwrap_or(0)
        ),
        title: meta.title,
        artist: meta.artist,
        artists: Vec::new(),
        album: meta.album,
        album_id: 0,
        cover_url: String::new(),
        path,
        duration_secs: meta.duration_secs,
        sample_rate: meta.sample_rate,
        quality_tag: meta.quality_tag,
        liked: false,
        netease_id: None,
        source_id: None,
        is_trial: false,
    }
}

pub(crate) fn netease_to_track_item(t: NeteaseTrack, source_id: Option<i64>) -> TrackItem {
    TrackItem {
        id: format!("ncm-{}", t.id),
        title: t.title,
        artist: t.artist,
        artists: t.artists,
        album: t.album,
        album_id: t.album_id,
        cover_url: t.cover_url,
        path: String::new(),
        duration_secs: t.duration_secs,
        sample_rate: 44100,
        quality_tag: t.quality_tag,
        liked: false,
        netease_id: Some(t.id),
        source_id,
        is_trial: false,
    }
}
