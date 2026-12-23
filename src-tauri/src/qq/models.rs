use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqUser {
    pub music_id: i64,
    pub nickname: String,
    pub avatar_url: String,
    pub expires_at_ms: Option<u64>,
    /// "qq" | "wechat"
    pub login_type: String,
    pub is_expired: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqQrInit {
    pub qr_key: String,
    pub qr_image_data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqQrCheckStatus {
    /// "waiting" | "confirming" | "confirmed" | "expired"
    pub status: String,
    pub message: String,
    pub user: Option<QqUser>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqArtistBrief {
    pub singer_mid: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqTrack {
    pub song_id: i64,
    pub song_mid: String,
    pub media_mid: String,
    pub title: String,
    pub artist: String,
    #[serde(default)]
    pub singers: Vec<QqArtistBrief>,
    pub album: String,
    pub album_mid: String,
    pub cover_url: String,
    pub duration_secs: f64,
    pub pay_play: i64,
    pub quality_tag: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqPlaylist {
    pub id: i64,
    #[serde(default)]
    pub dir_id: i64,
    pub title: String,
    pub subtitle: String,
    pub creator: String,
    pub cover_url: String,
    pub track_count: i64,
    pub is_liked: bool,
    #[serde(default)]
    pub is_user_created: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqPlaylistDetail {
    pub playlist: QqPlaylist,
    pub tracks: Vec<QqTrack>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqAlbumCard {
    pub album_mid: String,
    pub name: String,
    pub artist: String,
    #[serde(default)]
    pub singer_mid: String,
    pub cover_url: String,
    pub publish_date: String,
    pub song_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqAlbumDetail {
    pub album: QqAlbumCard,
    pub description: String,
    pub tracks: Vec<QqTrack>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqArtistCard {
    pub singer_mid: String,
    pub name: String,
    pub avatar_url: String,
    pub song_count: i64,
    pub album_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqArtistDetail {
    pub singer_mid: String,
    pub name: String,
    pub avatar_url: String,
    pub brief_desc: String,
    pub song_count: i64,
    pub album_count: i64,
    pub hot_songs: Vec<QqTrack>,
    pub albums: Vec<QqAlbumCard>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqSearchAll {
    pub songs: Vec<QqTrack>,
    pub artists: Vec<QqArtistCard>,
    pub albums: Vec<QqAlbumCard>,
    pub playlists: Vec<QqPlaylist>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqToplistCard {
    pub top_id: i64,
    pub title: String,
    pub period: String,
    pub update_tips: String,
    pub cover_url: String,
    pub group_name: String,
    pub listen_num: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QqToplistDetail {
    pub toplist: QqToplistCard,
    pub description: String,
    pub total_num: i64,
    pub tracks: Vec<QqTrack>,
}

#[derive(Debug, Clone)]
pub struct QqAudioResolved {
    pub quality_tag: String,
    pub is_trial: bool,
}
