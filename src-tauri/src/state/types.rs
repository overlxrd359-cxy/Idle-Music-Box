use std::time::Instant;

use serde::{Deserialize, Serialize};

use crate::audio::metadata::LocalTrackMetadata;
use crate::netease::{NeteaseArtistBrief, NeteaseTrack, ScrobbleStatus};
use crate::qq::{QqArtistBrief, QqTrack};
use crate::state::sleep_timer::SleepTimerMode;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PlayMode {
    Sequence,
    RepeatAll,
    RepeatOne,
    Shuffle,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TrackSource {
    #[default]
    Local,
    Netease,
    Qq,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackItem {
    pub id: String,
    #[serde(default)]
    pub source: TrackSource,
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
    #[serde(default)]
    pub qq_mid: Option<String>,
    #[serde(default)]
    pub qq_media_mid: Option<String>,
    #[serde(default)]
    pub qq_song_id: Option<i64>,
    #[serde(default)]
    pub qq_album_mid: Option<String>,
    #[serde(default)]
    pub qq_singers: Vec<QqArtistBrief>,
    pub is_trial: bool,
}

impl TrackItem {
    /// Migrate legacy persisted v1.3.x items (which omitted `source`) into canonical `TrackSource`.
    pub fn normalize_source(&mut self) {
        if self.source == TrackSource::Local {
            if self.netease_id.is_some() {
                self.source = TrackSource::Netease;
            } else if self.qq_mid.is_some() {
                self.source = TrackSource::Qq;
            }
        }
    }

    pub fn is_online(&self) -> bool {
        self.source != TrackSource::Local || self.netease_id.is_some() || self.qq_mid.is_some()
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerSnapshot {
    pub revision: u64,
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

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct PlannedNext {
    pub index: usize,
    pub track_id: String,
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
    /// Monotonic playback command generation guarding async track resolves & engine transitions.
    pub play_generation: u64,
    /// Monotonic preload generation guarding async Deck B preloads against stale overwrites.
    pub preload_generation: u64,
    /// Locked upcoming track target so Shuffle / Deck B promotion never drifts from UI metadata.
    pub planned_next: Option<PlannedNext>,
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
        source: TrackSource::Local,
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
        qq_mid: None,
        qq_media_mid: None,
        qq_song_id: None,
        qq_album_mid: None,
        qq_singers: Vec::new(),
        is_trial: false,
    }
}

pub(crate) fn netease_to_track_item(t: NeteaseTrack, source_id: Option<i64>) -> TrackItem {
    TrackItem {
        id: format!("ncm-{}", t.id),
        source: TrackSource::Netease,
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
        qq_mid: None,
        qq_media_mid: None,
        qq_song_id: None,
        qq_album_mid: None,
        qq_singers: Vec::new(),
        is_trial: false,
    }
}

pub(crate) fn qq_to_track_item(t: QqTrack) -> TrackItem {
    TrackItem {
        id: format!("qq-{}", t.song_mid),
        source: TrackSource::Qq,
        title: t.title,
        artist: t.artist,
        artists: Vec::new(),
        album: t.album,
        album_id: 0,
        cover_url: t.cover_url,
        path: String::new(),
        duration_secs: t.duration_secs,
        sample_rate: 44100,
        quality_tag: t.quality_tag,
        liked: false,
        netease_id: None,
        source_id: None,
        qq_mid: Some(t.song_mid),
        qq_media_mid: Some(t.media_mid),
        qq_song_id: Some(t.song_id),
        qq_album_mid: if t.album_mid.is_empty() {
            None
        } else {
            Some(t.album_mid)
        },
        qq_singers: t.singers,
        is_trial: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_v13_persisted_track_migrates_source_cleanly() {
        let legacy_json = r#"{
            "id": "ncm-186016",
            "title": "晴天",
            "artist": "周杰伦",
            "artists": [],
            "album": "叶惠美",
            "albumId": 18905,
            "coverUrl": "https://example.com/a.jpg",
            "path": "",
            "durationSecs": 269.0,
            "sampleRate": 44100,
            "qualityTag": "FLAC",
            "liked": true,
            "neteaseId": 186016,
            "sourceId": 123,
            "isTrial": false
        }"#;
        let mut item: TrackItem = serde_json::from_str(legacy_json).unwrap();
        assert_eq!(item.source, TrackSource::Local);
        item.normalize_source();
        assert_eq!(item.source, TrackSource::Netease);
        assert!(item.is_online());
        assert_eq!(item.qq_mid, None);
    }

    #[test]
    fn qq_track_converts_to_multi_source_track_item() {
        let qq = QqTrack {
            song_id: 97773,
            song_mid: "0039MnYb0qxYhV".into(),
            media_mid: "003Qui1q2u1Zho".into(),
            title: "晴天".into(),
            artist: "周杰伦".into(),
            singers: vec![QqArtistBrief {
                singer_mid: "0025NhlN2yWrP4".into(),
                name: "周杰伦".into(),
            }],
            album: "叶惠美".into(),
            album_mid: "000MkMni19ClKG".into(),
            cover_url: "https://y.gtimg.cn/music/photo_new/T002R300x300M000000MkMni19ClKG.jpg"
                .into(),
            duration_secs: 269.0,
            pay_play: 1,
            quality_tag: "FLAC".into(),
        };
        let item = qq_to_track_item(qq);
        assert_eq!(item.id, "qq-0039MnYb0qxYhV");
        assert_eq!(item.source, TrackSource::Qq);
        assert!(item.is_online());
        assert_eq!(item.netease_id, None);
        assert_eq!(item.qq_mid.as_deref(), Some("0039MnYb0qxYhV"));
        assert_eq!(item.qq_media_mid.as_deref(), Some("003Qui1q2u1Zho"));
        assert_eq!(item.qq_song_id, Some(97773));
    }
}
