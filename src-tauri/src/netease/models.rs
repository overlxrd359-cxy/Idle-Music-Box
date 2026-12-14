use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseUser {
    pub user_id: i64,
    pub nickname: String,
    pub avatar_url: String,
    pub vip_type: i64,
    pub signature: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QrKeyInfo {
    pub unikey: String,
    pub qr_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QrCheckStatus {
    /// 800 = expired, 801 = waiting scan, 802 = confirming, 803 = logged in
    pub code: i64,
    pub message: String,
    pub nickname: Option<String>,
    pub avatar_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseArtistBrief {
    pub id: i64,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseTrack {
    pub id: i64,
    pub title: String,
    pub artist: String,
    #[serde(default)]
    pub artists: Vec<NeteaseArtistBrief>,
    pub album: String,
    #[serde(default)]
    pub album_id: i64,
    pub cover_url: String,
    pub duration_secs: f64,
    pub fee: i64,
    pub quality_tag: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseArtistCard {
    pub id: i64,
    pub name: String,
    pub avatar_url: String,
    pub album_size: i64,
    pub music_size: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseAlbumCard {
    pub id: i64,
    pub name: String,
    pub artist: String,
    pub artist_id: i64,
    pub cover_url: String,
    pub publish_time: i64,
    pub size: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseArtistDetail {
    pub id: i64,
    pub name: String,
    pub avatar_url: String,
    pub brief_desc: String,
    pub album_size: i64,
    pub music_size: i64,
    pub hot_songs: Vec<NeteaseTrack>,
    pub albums: Vec<NeteaseAlbumCard>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseAlbumDetail {
    pub album: NeteaseAlbumCard,
    pub description: String,
    pub tracks: Vec<NeteaseTrack>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteasePlaylist {
    pub id: i64,
    pub title: String,
    pub subtitle: String,
    pub creator: String,
    pub cover_url: String,
    pub play_count: i64,
    pub track_count: i64,
    pub is_user_created: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteasePlaylistDetail {
    pub playlist: NeteasePlaylist,
    pub tracks: Vec<NeteaseTrack>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeteaseSearchAll {
    pub songs: Vec<NeteaseTrack>,
    pub artists: Vec<NeteaseArtistCard>,
    pub albums: Vec<NeteaseAlbumCard>,
    pub playlists: Vec<NeteasePlaylist>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricLineDto {
    pub time: f64,
    pub text: String,
    pub sub_text: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SongUrlInfo {
    pub id: i64,
    pub url: String,
    pub br: i64,
    pub level: String,
    pub is_trial: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScrobbleStatus {
    pub synced_count: u32,
    pub synced_secs: u64,
    pub last_track_title: Option<String>,
    pub last_synced_at_ms: Option<u64>,
}
