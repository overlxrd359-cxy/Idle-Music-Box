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

/// Pure, explicit state machine governing the Listen Together sync lifecycle.
/// Using a named enum eliminates illegal states such as `in_room == false` with
/// non-zero `consecutive_errors` at compile time.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum SyncFsmState {
    #[default]
    Idle,
    Active {
        generation: u64,
        consecutive_errors: u32,
    },
}

impl SyncFsmState {
    pub const fn is_active(&self) -> bool {
        matches!(self, Self::Active { .. })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SyncEvent {
    EnterRoom {
        generation: u64,
    },
    LeaveRoom,
    GenerationCheck {
        loop_generation: u64,
    },
    HeartbeatCode {
        loop_generation: u64,
        code: i64,
    },
    HeartbeatTransportError {
        loop_generation: u64,
    },
    StatusReply {
        loop_generation: u64,
        code: i64,
        in_room: bool,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SyncEffect {
    Continue,
    ApplyStatus,
    StopSilent,
    Disconnect(&'static str),
}

pub fn transition_sync(state: SyncFsmState, event: SyncEvent) -> (SyncFsmState, SyncEffect) {
    match event {
        SyncEvent::EnterRoom { generation } => (
            SyncFsmState::Active {
                generation,
                consecutive_errors: 0,
            },
            SyncEffect::Continue,
        ),
        SyncEvent::LeaveRoom => (SyncFsmState::Idle, SyncEffect::StopSilent),
        SyncEvent::GenerationCheck { loop_generation } => match state {
            SyncFsmState::Active { generation, .. } if generation == loop_generation => {
                (state, SyncEffect::Continue)
            }
            _ => (state, SyncEffect::StopSilent),
        },
        SyncEvent::HeartbeatCode {
            loop_generation,
            code,
        } => match state {
            SyncFsmState::Active {
                generation,
                consecutive_errors,
            } if generation == loop_generation => {
                if code == 488 || code == 404 {
                    (
                        SyncFsmState::Idle,
                        SyncEffect::Disconnect("一起听房间已结束"),
                    )
                } else if code == 200 {
                    (
                        SyncFsmState::Active {
                            generation,
                            consecutive_errors: 0,
                        },
                        SyncEffect::Continue,
                    )
                } else {
                    let next_errors = consecutive_errors.saturating_add(1);
                    if next_errors >= MAX_CONSECUTIVE_SYNC_ERRORS {
                        (
                            SyncFsmState::Idle,
                            SyncEffect::Disconnect("一起听连接连续异常，已自动断开以保护账号安全"),
                        )
                    } else {
                        (
                            SyncFsmState::Active {
                                generation,
                                consecutive_errors: next_errors,
                            },
                            SyncEffect::Continue,
                        )
                    }
                }
            }
            _ => (state, SyncEffect::StopSilent),
        },
        SyncEvent::HeartbeatTransportError { loop_generation } => match state {
            SyncFsmState::Active {
                generation,
                consecutive_errors,
            } if generation == loop_generation => {
                let next_errors = consecutive_errors.saturating_add(1);
                if next_errors >= MAX_CONSECUTIVE_SYNC_ERRORS {
                    (
                        SyncFsmState::Idle,
                        SyncEffect::Disconnect("一起听连接连续异常，已自动断开以保护账号安全"),
                    )
                } else {
                    (
                        SyncFsmState::Active {
                            generation,
                            consecutive_errors: next_errors,
                        },
                        SyncEffect::Continue,
                    )
                }
            }
            _ => (state, SyncEffect::StopSilent),
        },
        SyncEvent::StatusReply {
            loop_generation,
            code,
            in_room,
        } => match state {
            SyncFsmState::Active { generation, .. } if generation == loop_generation => {
                if code == 488 || !in_room {
                    (
                        SyncFsmState::Idle,
                        SyncEffect::Disconnect("一起听房间已结束"),
                    )
                } else if code == 200 {
                    (state, SyncEffect::ApplyStatus)
                } else {
                    (state, SyncEffect::Continue)
                }
            }
            _ => (state, SyncEffect::StopSilent),
        },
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
        let active = |generation: u64, consecutive_errors: u32| SyncFsmState::Active {
            generation,
            consecutive_errors,
        };
        let idle = SyncFsmState::Idle;

        let cases: &[(&str, SyncFsmState, SyncEvent, SyncFsmState, SyncEffect)] = &[
            (
                "enter_room_from_idle_starts_active_gen_1",
                idle,
                SyncEvent::EnterRoom { generation: 1 },
                active(1, 0),
                SyncEffect::Continue,
            ),
            (
                "reenter_room_replaces_generation_and_clears_errors",
                active(1, 2),
                SyncEvent::EnterRoom { generation: 2 },
                active(2, 0),
                SyncEffect::Continue,
            ),
            (
                "leave_room_from_active_returns_idle",
                active(2, 1),
                SyncEvent::LeaveRoom,
                idle,
                SyncEffect::StopSilent,
            ),
            (
                "generation_check_matching_continues",
                active(2, 0),
                SyncEvent::GenerationCheck { loop_generation: 2 },
                active(2, 0),
                SyncEffect::Continue,
            ),
            (
                "generation_check_stale_stops_silently_without_clobbering_active",
                active(2, 1),
                SyncEvent::GenerationCheck { loop_generation: 1 },
                active(2, 1),
                SyncEffect::StopSilent,
            ),
            (
                "stale_loop_heartbeat_488_cannot_disconnect_newer_room",
                active(2, 0),
                SyncEvent::HeartbeatCode {
                    loop_generation: 1,
                    code: 488,
                },
                active(2, 0),
                SyncEffect::StopSilent,
            ),
            (
                "stale_loop_transport_error_cannot_increment_newer_room",
                active(2, 0),
                SyncEvent::HeartbeatTransportError { loop_generation: 1 },
                active(2, 0),
                SyncEffect::StopSilent,
            ),
            (
                "stale_loop_status_reply_cannot_disconnect_newer_room",
                active(2, 0),
                SyncEvent::StatusReply {
                    loop_generation: 1,
                    code: 200,
                    in_room: false,
                },
                active(2, 0),
                SyncEffect::StopSilent,
            ),
            (
                "transport_error_1_increments_counter",
                active(1, 0),
                SyncEvent::HeartbeatTransportError { loop_generation: 1 },
                active(1, 1),
                SyncEffect::Continue,
            ),
            (
                "heartbeat_non_200_error_2_increments_counter",
                active(1, 1),
                SyncEvent::HeartbeatCode {
                    loop_generation: 1,
                    code: 500,
                },
                active(1, 2),
                SyncEffect::Continue,
            ),
            (
                "heartbeat_200_resets_consecutive_errors",
                active(1, 2),
                SyncEvent::HeartbeatCode {
                    loop_generation: 1,
                    code: 200,
                },
                active(1, 0),
                SyncEffect::Continue,
            ),
            (
                "transport_error_3_trips_circuit_breaker",
                active(1, 2),
                SyncEvent::HeartbeatTransportError { loop_generation: 1 },
                idle,
                SyncEffect::Disconnect("一起听连接连续异常，已自动断开以保护账号安全"),
            ),
            (
                "heartbeat_code_error_3_trips_circuit_breaker",
                active(1, 2),
                SyncEvent::HeartbeatCode {
                    loop_generation: 1,
                    code: 502,
                },
                idle,
                SyncEffect::Disconnect("一起听连接连续异常，已自动断开以保护账号安全"),
            ),
            (
                "heartbeat_488_disconnects_immediately",
                active(1, 0),
                SyncEvent::HeartbeatCode {
                    loop_generation: 1,
                    code: 488,
                },
                idle,
                SyncEffect::Disconnect("一起听房间已结束"),
            ),
            (
                "heartbeat_404_disconnects_immediately",
                active(1, 1),
                SyncEvent::HeartbeatCode {
                    loop_generation: 1,
                    code: 404,
                },
                idle,
                SyncEffect::Disconnect("一起听房间已结束"),
            ),
            (
                "status_reply_not_in_room_disconnects",
                active(1, 0),
                SyncEvent::StatusReply {
                    loop_generation: 1,
                    code: 200,
                    in_room: false,
                },
                idle,
                SyncEffect::Disconnect("一起听房间已结束"),
            ),
            (
                "status_reply_488_even_if_in_room_true_disconnects",
                active(1, 0),
                SyncEvent::StatusReply {
                    loop_generation: 1,
                    code: 488,
                    in_room: true,
                },
                idle,
                SyncEffect::Disconnect("一起听房间已结束"),
            ),
            (
                "status_reply_other_error_code_continues",
                active(1, 0),
                SyncEvent::StatusReply {
                    loop_generation: 1,
                    code: 500,
                    in_room: true,
                },
                active(1, 0),
                SyncEffect::Continue,
            ),
            (
                "status_reply_200_in_room_applies_status",
                active(1, 0),
                SyncEvent::StatusReply {
                    loop_generation: 1,
                    code: 200,
                    in_room: true,
                },
                active(1, 0),
                SyncEffect::ApplyStatus,
            ),
            (
                "dead_state_invariant_ignores_heartbeat_200",
                idle,
                SyncEvent::HeartbeatCode {
                    loop_generation: 1,
                    code: 200,
                },
                idle,
                SyncEffect::StopSilent,
            ),
            (
                "dead_state_invariant_ignores_status_reply",
                idle,
                SyncEvent::StatusReply {
                    loop_generation: 1,
                    code: 200,
                    in_room: true,
                },
                idle,
                SyncEffect::StopSilent,
            ),
            (
                "dead_state_invariant_ignores_transport_error",
                idle,
                SyncEvent::HeartbeatTransportError { loop_generation: 1 },
                idle,
                SyncEffect::StopSilent,
            ),
        ];

        for &(name, initial, event, expected_state, expected_effect) in cases {
            let (next_state, effect) = transition_sync(initial, event);
            assert_eq!(next_state, expected_state, "state mismatch in case: {name}");
            assert_eq!(effect, expected_effect, "effect mismatch in case: {name}");
        }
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
