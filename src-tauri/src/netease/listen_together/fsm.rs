use serde::{Deserialize, Serialize};
use serde_json::Value;

pub const SYNC_INTERVAL_SECS: u64 = 4;
pub const MAX_CONSECUTIVE_SYNC_ERRORS: u32 = 3;
pub const LOCAL_CMD_GRACE_SECS: f64 = 3.0;
pub const SEEK_DRIFT_THRESHOLD_SECS: f64 = 3.5;
pub const MAX_SYNC_PLAYLIST_TRACKS: usize = 200;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListenTogetherMember {
    pub user_id: i64,
    pub nickname: String,
    pub avatar_url: String,
    pub is_creator: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListenTogetherState {
    pub in_room: bool,
    pub room_id: Option<String>,
    pub creator_id: Option<i64>,
    pub inviter_id: Option<i64>,
    pub status: String,
    pub share_url: Option<String>,
    pub members: Vec<ListenTogetherMember>,
    pub last_sync_at_ms: Option<u64>,
    pub last_error: Option<String>,
}

impl Default for ListenTogetherState {
    fn default() -> Self {
        Self {
            in_room: false,
            room_id: None,
            creator_id: None,
            inviter_id: None,
            status: "IDLE".to_string(),
            share_url: None,
            members: Vec::new(),
            last_sync_at_ms: None,
            last_error: None,
        }
    }
}

/// Pure, explicit state machine governing the Listen Together sync loop.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SyncFsmState {
    pub in_room: bool,
    pub consecutive_errors: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SyncEvent {
    GenerationExpired,
    HeartbeatCode(i64),
    HeartbeatTransportError,
    StatusReply { code: i64, in_room: bool },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SyncEffect {
    Continue,
    ApplyStatus,
    StopSilent,
    Disconnect(&'static str),
}

pub fn transition_sync(mut state: SyncFsmState, event: SyncEvent) -> (SyncFsmState, SyncEffect) {
    if !state.in_room {
        return (state, SyncEffect::StopSilent);
    }

    match event {
        SyncEvent::GenerationExpired => {
            state.in_room = false;
            (state, SyncEffect::StopSilent)
        }
        SyncEvent::HeartbeatCode(code) => {
            if code == 488 || code == 404 {
                state.in_room = false;
                (state, SyncEffect::Disconnect("一起听房间已结束"))
            } else if code == 200 {
                state.consecutive_errors = 0;
                (state, SyncEffect::Continue)
            } else {
                state.consecutive_errors = state.consecutive_errors.saturating_add(1);
                if state.consecutive_errors >= MAX_CONSECUTIVE_SYNC_ERRORS {
                    state.in_room = false;
                    (
                        state,
                        SyncEffect::Disconnect("一起听连接连续异常，已自动断开以保护账号安全"),
                    )
                } else {
                    (state, SyncEffect::Continue)
                }
            }
        }
        SyncEvent::HeartbeatTransportError => {
            state.consecutive_errors = state.consecutive_errors.saturating_add(1);
            if state.consecutive_errors >= MAX_CONSECUTIVE_SYNC_ERRORS {
                state.in_room = false;
                (
                    state,
                    SyncEffect::Disconnect("一起听连接连续异常，已自动断开以保护账号安全"),
                )
            } else {
                (state, SyncEffect::Continue)
            }
        }
        SyncEvent::StatusReply { code, in_room } => {
            if code == 488 || !in_room {
                state.in_room = false;
                (state, SyncEffect::Disconnect("一起听房间已结束"))
            } else if code == 200 {
                (state, SyncEffect::ApplyStatus)
            } else {
                (state, SyncEffect::Continue)
            }
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum RemoteSyncAction {
    Ignore,
    SwitchTrack {
        song_id: i64,
        seek_secs: f64,
        pause_after: bool,
    },
    AdjustCurrent {
        set_paused: Option<bool>,
        seek_secs: Option<f64>,
    },
}

#[derive(Debug, Clone, Copy)]
pub struct PlaybackSyncInput {
    pub in_grace_window: bool,
    pub local_song_id: i64,
    pub local_playing: bool,
    pub local_pos_secs: f64,
    pub remote_song_id: i64,
    pub remote_playing: bool,
    pub remote_pos_secs: f64,
}

/// Pure decision function for applying a remote playback state snapshot without echo loops
/// or micro-seek audio stutter.
pub fn decide_remote_playback_sync(input: PlaybackSyncInput) -> RemoteSyncAction {
    if input.in_grace_window || input.remote_song_id <= 0 {
        return RemoteSyncAction::Ignore;
    }

    if input.remote_song_id != input.local_song_id {
        return RemoteSyncAction::SwitchTrack {
            song_id: input.remote_song_id,
            seek_secs: input.remote_pos_secs.max(0.0),
            pause_after: !input.remote_playing,
        };
    }

    let set_paused = if input.local_playing != input.remote_playing {
        Some(!input.remote_playing)
    } else {
        None
    };

    let seek_secs =
        if (input.remote_pos_secs - input.local_pos_secs).abs() > SEEK_DRIFT_THRESHOLD_SECS {
            Some(input.remote_pos_secs.max(0.0))
        } else {
            None
        };

    if set_paused.is_none() && seek_secs.is_none() {
        RemoteSyncAction::Ignore
    } else {
        RemoteSyncAction::AdjustCurrent {
            set_paused,
            seek_secs,
        }
    }
}

pub fn extract_room_id(room_info: &Value) -> Option<String> {
    room_info
        .get("roomId")
        .and_then(|v| {
            v.as_str()
                .map(|s| s.to_string())
                .or_else(|| v.as_i64().map(|n| n.to_string()))
        })
        .filter(|s| !s.is_empty())
}

pub fn build_share_url(room_id: &str, inviter_id: i64, song_id: i64) -> String {
    if song_id > 0 {
        format!(
            "https://st.music.163.com/listen-together/share/?songId={song_id}&roomId={room_id}&inviterId={inviter_id}"
        )
    } else {
        format!(
            "https://st.music.163.com/listen-together/share/?roomId={room_id}&inviterId={inviter_id}"
        )
    }
}

pub fn parse_members(
    room_info: &Value,
    creator_id: i64,
    fallback_self: Option<&crate::netease::NeteaseUser>,
) -> Vec<ListenTogetherMember> {
    let mut members = Vec::new();
    if let Some(arr) = room_info.get("roomUsers").and_then(|v| v.as_array()) {
        for u in arr {
            let uid = u.get("userId").and_then(|v| v.as_i64()).unwrap_or(0);
            if uid == 0 {
                continue;
            }
            let nickname = u
                .get("nickname")
                .and_then(|v| v.as_str())
                .unwrap_or("听友")
                .to_string();
            let avatar_url = u
                .get("avatarUrl")
                .and_then(|v| v.as_str())
                .map(crate::netease::parser::ensure_https)
                .unwrap_or_default();
            members.push(ListenTogetherMember {
                user_id: uid,
                nickname,
                avatar_url,
                is_creator: uid == creator_id,
            });
        }
    }

    if members.is_empty() {
        if let Some(me) = fallback_self {
            members.push(ListenTogetherMember {
                user_id: me.user_id,
                nickname: me.nickname.clone(),
                avatar_url: me.avatar_url.clone(),
                is_creator: me.user_id == creator_id,
            });
        }
    }

    members
}

/// Parse NetEase Listen Together invite URL / share copy / `roomId:inviterId` / raw `roomId`.
pub fn parse_room_invite(input: &str) -> Option<(String, Option<i64>)> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return None;
    }

    let mut room_id: Option<String> = None;
    let mut inviter_id: Option<i64> = None;

    for token in trimmed.split(|c: char| c.is_whitespace() || c == '?' || c == '&' || c == '#') {
        if let Some((k, v)) = token.split_once('=') {
            let key = k.trim();
            let val = v.trim().trim_end_matches(|c: char| {
                matches!(c, ')' | ']' | '】' | ',' | '，' | '。' | '"' | '\'')
            });
            if key.eq_ignore_ascii_case("roomId") && !val.is_empty() {
                room_id = Some(val.to_string());
            } else if key.eq_ignore_ascii_case("inviterId") {
                if let Ok(n) = val.parse::<i64>() {
                    inviter_id = Some(n);
                }
            }
        }
    }

    if let Some(rid) = room_id {
        return Some((rid, inviter_id));
    }

    if let Some((r, inv)) = trimmed.split_once(':') {
        let r_clean = r.trim();
        let inv_clean = inv.trim();
        if !r_clean.is_empty() && !r_clean.contains('/') {
            return Some((r_clean.to_string(), inv_clean.parse::<i64>().ok()));
        }
    }

    if !trimmed.contains(char::is_whitespace)
        && trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Some((trimmed.to_string(), None));
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sync_fsm_table_driven_transitions() {
        let active = SyncFsmState {
            in_room: true,
            consecutive_errors: 0,
        };

        // 1. Two transport errors do not disconnect; a 200 resets error counter
        let (s1, e1) = transition_sync(active, SyncEvent::HeartbeatTransportError);
        assert_eq!(e1, SyncEffect::Continue);
        assert_eq!(s1.consecutive_errors, 1);

        let (s2, e2) = transition_sync(s1, SyncEvent::HeartbeatCode(500));
        assert_eq!(e2, SyncEffect::Continue);
        assert_eq!(s2.consecutive_errors, 2);

        let (s_ok, e_ok) = transition_sync(s2, SyncEvent::HeartbeatCode(200));
        assert_eq!(e_ok, SyncEffect::Continue);
        assert_eq!(s_ok.consecutive_errors, 0);

        // 2. Third consecutive error trips circuit breaker
        let (s3, e3) = transition_sync(s2, SyncEvent::HeartbeatTransportError);
        assert!(!s3.in_room);
        assert!(matches!(e3, SyncEffect::Disconnect(_)));

        // 3. Peer room close (488 / 404) disconnects immediately
        let (s488, e488) = transition_sync(active, SyncEvent::HeartbeatCode(488));
        assert!(!s488.in_room);
        assert_eq!(e488, SyncEffect::Disconnect("一起听房间已结束"));

        // 4. Status reply with in_room = false disconnects immediately
        let (s_out, e_out) = transition_sync(
            active,
            SyncEvent::StatusReply {
                code: 200,
                in_room: false,
            },
        );
        assert!(!s_out.in_room);
        assert_eq!(e_out, SyncEffect::Disconnect("一起听房间已结束"));

        // 5. Status reply 200 + in_room = true applies snapshot
        let (s_apply, e_apply) = transition_sync(
            active,
            SyncEvent::StatusReply {
                code: 200,
                in_room: true,
            },
        );
        assert!(s_apply.in_room);
        assert_eq!(e_apply, SyncEffect::ApplyStatus);

        // 6. Generation expiration stops silently
        let (s_exp, e_exp) = transition_sync(active, SyncEvent::GenerationExpired);
        assert!(!s_exp.in_room);
        assert_eq!(e_exp, SyncEffect::StopSilent);
    }

    #[test]
    fn remote_playback_sync_respects_grace_window_and_drift_threshold() {
        // Grace window suppresses echo
        assert_eq!(
            decide_remote_playback_sync(PlaybackSyncInput {
                in_grace_window: true,
                local_song_id: 1,
                local_playing: true,
                local_pos_secs: 10.0,
                remote_song_id: 2,
                remote_playing: true,
                remote_pos_secs: 0.0,
            }),
            RemoteSyncAction::Ignore
        );

        // Different track -> SwitchTrack
        assert_eq!(
            decide_remote_playback_sync(PlaybackSyncInput {
                in_grace_window: false,
                local_song_id: 1,
                local_playing: true,
                local_pos_secs: 10.0,
                remote_song_id: 2,
                remote_playing: false,
                remote_pos_secs: 42.5,
            }),
            RemoteSyncAction::SwitchTrack {
                song_id: 2,
                seek_secs: 42.5,
                pause_after: true,
            }
        );

        // Same track, small drift (< 3.5s) -> Ignore
        assert_eq!(
            decide_remote_playback_sync(PlaybackSyncInput {
                in_grace_window: false,
                local_song_id: 5,
                local_playing: true,
                local_pos_secs: 20.0,
                remote_song_id: 5,
                remote_playing: true,
                remote_pos_secs: 22.0,
            }),
            RemoteSyncAction::Ignore
        );

        // Same track, large drift (> 3.5s) + pause change -> AdjustCurrent
        assert_eq!(
            decide_remote_playback_sync(PlaybackSyncInput {
                in_grace_window: false,
                local_song_id: 5,
                local_playing: true,
                local_pos_secs: 20.0,
                remote_song_id: 5,
                remote_playing: false,
                remote_pos_secs: 30.0,
            }),
            RemoteSyncAction::AdjustCurrent {
                set_paused: Some(true),
                seek_secs: Some(30.0),
            }
        );
    }

    #[test]
    fn parses_netease_share_url_and_copy() {
        let text = "邀请你一起听歌 https://st.music.163.com/listen-together/share/?songId=186016&roomId=abc_123-xyz&inviterId=987654321 快来加入";
        let (rid, inv) = parse_room_invite(text).expect("valid invite");
        assert_eq!(rid, "abc_123-xyz");
        assert_eq!(inv, Some(987654321));
    }

    #[test]
    fn parses_raw_room_id_and_colon_format() {
        assert_eq!(
            parse_room_invite("room_9988:12345"),
            Some(("room_9988".into(), Some(12345)))
        );
        assert_eq!(
            parse_room_invite("room_9988"),
            Some(("room_9988".into(), None))
        );
        assert_eq!(parse_room_invite("   "), None);
    }
}
