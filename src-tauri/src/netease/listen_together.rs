use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use anyhow::{anyhow, Result};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Notify;

use crate::netease::NeteaseClient;
use crate::state::PlayerController;

const SYNC_INTERVAL_SECS: u64 = 4;
const MAX_CONSECUTIVE_SYNC_ERRORS: u32 = 3;
const LOCAL_CMD_GRACE_SECS: f64 = 3.0;
const SEEK_DRIFT_THRESHOLD_SECS: f64 = 3.5;
const MAX_SYNC_PLAYLIST_TRACKS: usize = 200;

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

struct RoomRuntime {
    state: ListenTogetherState,
    client_seq: u64,
    playlist_version: u64,
    my_user_id: i64,
    last_local_cmd_at: Option<Instant>,
    last_remote_song_id: Option<i64>,
}

pub struct ListenTogetherManager {
    netease: Arc<NeteaseClient>,
    app: AppHandle,
    runtime: Mutex<RoomRuntime>,
    generation: AtomicU64,
    applying_remote: AtomicBool,
    stop_notify: Notify,
}

impl ListenTogetherManager {
    pub fn new(app: AppHandle, netease: Arc<NeteaseClient>) -> Arc<Self> {
        Arc::new(Self {
            netease,
            app,
            runtime: Mutex::new(RoomRuntime {
                state: ListenTogetherState::default(),
                client_seq: 0,
                playlist_version: 1,
                my_user_id: 0,
                last_local_cmd_at: None,
                last_remote_song_id: None,
            }),
            generation: AtomicU64::new(0),
            applying_remote: AtomicBool::new(false),
            stop_notify: Notify::new(),
        })
    }

    pub fn snapshot(&self) -> ListenTogetherState {
        self.runtime.lock().state.clone()
    }

    pub fn is_active(&self) -> bool {
        self.runtime.lock().state.in_room
    }

    fn emit_state(&self) {
        if let Some(win) = self.app.get_webview_window("main") {
            let _ = win.emit("listen-together://state", self.snapshot());
        }
    }

    fn emit_notice(&self, msg: &str) {
        if let Some(win) = self.app.get_webview_window("main") {
            let _ = win.emit("player://error", msg.to_string());
        }
    }

    /// Create a new NetEase Listen Together room and start low-frequency sync loop.
    pub async fn create_room(
        self: &Arc<Self>,
        ctrl: Arc<PlayerController>,
    ) -> Result<ListenTogetherState> {
        if !self.netease.has_login_cookie() {
            return Err(anyhow!("请先扫码登录网易云音乐账号"));
        }

        let account = self
            .netease
            .get_account()
            .await?
            .ok_or_else(|| anyhow!("登录状态已失效，请重新扫码登录"))?;

        let res = self
            .netease
            .eapi_post(
                "/api/listen/together/room/create",
                json!({ "refer": "songplay_more" }),
            )
            .await?;

        let code = res.get("code").and_then(|v| v.as_i64()).unwrap_or(0);
        if code != 200 {
            let msg = res
                .get("message")
                .or_else(|| res.get("msg"))
                .and_then(|v| v.as_str())
                .unwrap_or("网易云接口拒绝创建房间（请检查账号状态或稍后再试）");
            return Err(anyhow!("创建房间失败（code {code}）：{msg}"));
        }

        let room_info = res
            .pointer("/data/roomInfo")
            .ok_or_else(|| anyhow!("创建房间响应缺少 roomInfo"))?;
        let room_id =
            extract_room_id(room_info).ok_or_else(|| anyhow!("创建房间响应缺少 roomId"))?;
        let creator_id = room_info
            .get("creatorId")
            .and_then(|v| v.as_i64())
            .unwrap_or(account.user_id);

        let members = parse_members(room_info, creator_id, Some(&account));
        let snap = ctrl.snapshot();
        let cur_song_id = snap
            .current_track
            .as_ref()
            .and_then(|t| t.netease_id)
            .unwrap_or(0);

        let share_url = build_share_url(&room_id, account.user_id, cur_song_id);

        {
            let mut rt = self.runtime.lock();
            rt.my_user_id = account.user_id;
            rt.client_seq = 1;
            rt.playlist_version = 1;
            rt.last_local_cmd_at = Some(Instant::now());
            rt.last_remote_song_id = if cur_song_id > 0 {
                Some(cur_song_id)
            } else {
                None
            };
            rt.state = ListenTogetherState {
                in_room: true,
                room_id: Some(room_id.clone()),
                creator_id: Some(creator_id),
                inviter_id: Some(account.user_id),
                status: res
                    .pointer("/data/status")
                    .and_then(|v| v.as_str())
                    .unwrap_or("WAIT")
                    .to_string(),
                share_url: Some(share_url),
                members,
                last_sync_at_ms: Some(now_ms()),
                last_error: None,
            };
        }

        // Best-effort initial playlist & current track sync to the new room
        self.push_queue_snapshot(&ctrl).await;
        if cur_song_id > 0 {
            let status_str = if snap.is_playing { "PLAY" } else { "PAUSE" };
            let _ = self
                .send_play_command(
                    status_str,
                    cur_song_id,
                    -1,
                    (snap.position_secs * 1000.0).round() as i64,
                    status_str,
                )
                .await;
        }

        self.start_sync_loop(ctrl);
        self.emit_state();
        Ok(self.snapshot())
    }

    /// Join an existing room via pasted NetEase share link, share text, or raw room ID.
    pub async fn join_room(
        self: &Arc<Self>,
        invite_input: String,
        ctrl: Arc<PlayerController>,
    ) -> Result<ListenTogetherState> {
        if !self.netease.has_login_cookie() {
            return Err(anyhow!("请先扫码登录网易云音乐账号"));
        }

        let (room_id, inviter_id) = parse_room_invite(&invite_input).ok_or_else(|| {
            anyhow!("无法识别邀请链接或房间号，请粘贴完整的网易云一起听链接或房间 ID")
        })?;

        let account = self
            .netease
            .get_account()
            .await?
            .ok_or_else(|| anyhow!("登录状态已失效，请重新扫码登录"))?;

        // 1. Validate room availability
        let check_res = self
            .netease
            .eapi_post(
                "/api/listen/together/room/check",
                json!({ "roomId": room_id }),
            )
            .await?;
        let check_code = check_res.get("code").and_then(|v| v.as_i64()).unwrap_or(0);
        let joinable = check_res
            .pointer("/data/joinable")
            .and_then(|v| v.as_bool())
            .unwrap_or(true);
        if check_code != 200 || !joinable {
            let status_hint = check_res
                .pointer("/data/status")
                .and_then(|v| v.as_str())
                .unwrap_or("UNAVAILABLE");
            return Err(anyhow!(
                "该房间当前不可加入（状态：{status_hint}，可能已关闭或人数已满）"
            ));
        }

        // 2. Accept invitation if inviterId was parsed from share link
        if let Some(inv_id) = inviter_id {
            let accept_res = self
                .netease
                .eapi_post(
                    "/api/listen/together/play/invitation/accept",
                    json!({
                        "refer": "inbox_invite",
                        "roomId": room_id,
                        "inviterId": inv_id
                    }),
                )
                .await?;
            let acc_code = accept_res.get("code").and_then(|v| v.as_i64()).unwrap_or(0);
            if acc_code != 200 {
                let msg = accept_res
                    .get("message")
                    .or_else(|| accept_res.get("msg"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("加入房间失败");
                return Err(anyhow!("接受一起听邀请失败（code {acc_code}）：{msg}"));
            }
        }

        // 3. Fetch live status and hydrate room state
        let status_res = self
            .netease
            .eapi_post("/api/listen/together/status/get", json!({}))
            .await?;

        let room_info = status_res.pointer("/data/roomInfo");
        let creator_id = room_info
            .and_then(|r| r.get("creatorId"))
            .and_then(|v| v.as_i64())
            .or(inviter_id)
            .unwrap_or(0);
        let members = room_info
            .map(|r| parse_members(r, creator_id, Some(&account)))
            .unwrap_or_default();
        let status_label = status_res
            .pointer("/data/status")
            .and_then(|v| v.as_str())
            .unwrap_or("CONNECTED")
            .to_string();

        {
            let mut rt = self.runtime.lock();
            rt.my_user_id = account.user_id;
            rt.client_seq = 1;
            rt.playlist_version = 1;
            rt.last_local_cmd_at = None;
            rt.last_remote_song_id = None;
            rt.state = ListenTogetherState {
                in_room: true,
                room_id: Some(room_id.clone()),
                creator_id: Some(creator_id),
                inviter_id,
                status: status_label,
                share_url: Some(build_share_url(
                    &room_id,
                    creator_id.max(account.user_id),
                    0,
                )),
                members,
                last_sync_at_ms: Some(now_ms()),
                last_error: None,
            };
        }

        // 4. Hydrate shared playlist from the room if available
        let _ = self.pull_room_playlist(&room_id, &ctrl).await;

        self.start_sync_loop(ctrl);
        self.emit_state();
        Ok(self.snapshot())
    }

    /// One-shot user-triggered check: if the user already entered a room on mobile NetEase, attach to it.
    pub async fn attach_existing_room(
        self: &Arc<Self>,
        ctrl: Arc<PlayerController>,
    ) -> Result<ListenTogetherState> {
        if !self.netease.has_login_cookie() {
            return Err(anyhow!("请先扫码登录网易云音乐账号"));
        }

        let account = self
            .netease
            .get_account()
            .await?
            .ok_or_else(|| anyhow!("登录状态已失效，请重新扫码登录"))?;

        let res = self
            .netease
            .eapi_post("/api/listen/together/status/get", json!({}))
            .await?;
        let code = res.get("code").and_then(|v| v.as_i64()).unwrap_or(0);
        if code != 200 {
            return Err(anyhow!("查询一起听状态失败（code {code}）"));
        }

        let in_room = res
            .pointer("/data/inRoom")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let Some(room_info) = res.pointer("/data/roomInfo").filter(|v| v.is_object()) else {
            if !in_room {
                return Err(anyhow!("当前账号未在任何一起听房间中"));
            }
            return Err(anyhow!("未获取到房间信息"));
        };

        let room_id =
            extract_room_id(room_info).ok_or_else(|| anyhow!("当前账号未在有效的一起听房间中"))?;
        let creator_id = room_info
            .get("creatorId")
            .and_then(|v| v.as_i64())
            .unwrap_or(account.user_id);
        let members = parse_members(room_info, creator_id, Some(&account));
        let status_label = res
            .pointer("/data/status")
            .and_then(|v| v.as_str())
            .unwrap_or("CONNECTED")
            .to_string();

        {
            let mut rt = self.runtime.lock();
            rt.my_user_id = account.user_id;
            rt.client_seq = 1;
            rt.playlist_version = 1;
            rt.last_local_cmd_at = None;
            rt.state = ListenTogetherState {
                in_room: true,
                room_id: Some(room_id.clone()),
                creator_id: Some(creator_id),
                inviter_id: Some(creator_id),
                status: status_label,
                share_url: Some(build_share_url(&room_id, creator_id, 0)),
                members,
                last_sync_at_ms: Some(now_ms()),
                last_error: None,
            };
        }

        let _ = self.pull_room_playlist(&room_id, &ctrl).await;
        self.start_sync_loop(ctrl);
        self.emit_state();
        Ok(self.snapshot())
    }

    /// Leave the active Listen Together room, stop all background polling, and notify NetEase.
    pub async fn leave_room(self: &Arc<Self>) -> ListenTogetherState {
        let room_id = {
            let mut rt = self.runtime.lock();
            let rid = rt.state.room_id.clone();
            rt.state = ListenTogetherState::default();
            rt.last_local_cmd_at = None;
            rt.last_remote_song_id = None;
            rid
        };

        // Immediately stop any active sync loop
        self.generation.fetch_add(1, Ordering::AcqRel);
        self.stop_notify.notify_waiters();

        if let Some(rid) = room_id {
            let _ = self
                .netease
                .eapi_post("/api/listen/together/end/v2", json!({ "roomId": rid }))
                .await;
        }

        self.emit_state();
        self.snapshot()
    }

    /// Synchronous best-effort stop on app quit.
    pub fn shutdown_sync(&self) {
        let room_id = {
            let mut rt = self.runtime.lock();
            let rid = rt.state.room_id.take();
            rt.state = ListenTogetherState::default();
            rid
        };
        self.generation.fetch_add(1, Ordering::AcqRel);
        self.stop_notify.notify_waiters();

        if let Some(rid) = room_id {
            let netease = Arc::clone(&self.netease);
            tauri::async_runtime::spawn(async move {
                let _ = netease
                    .eapi_post("/api/listen/together/end/v2", json!({ "roomId": rid }))
                    .await;
            });
        }
    }

    /// Report a local user play/pause/seek/track-switch action to the active room (non-blocking).
    pub fn notify_local_play_action(
        self: &Arc<Self>,
        ctrl: &Arc<PlayerController>,
        command_type: &'static str,
        former_song_id: i64,
    ) {
        if self.applying_remote.load(Ordering::Acquire) || !self.is_active() {
            return;
        }
        let snap = ctrl.snapshot();
        let Some(song_id) = snap.current_track.as_ref().and_then(|t| t.netease_id) else {
            return;
        };
        let play_status = if snap.is_playing { "PLAY" } else { "PAUSE" };
        let progress_ms = (snap.position_secs * 1000.0).round() as i64;

        {
            let mut rt = self.runtime.lock();
            rt.last_local_cmd_at = Some(Instant::now());
            rt.last_remote_song_id = Some(song_id);
        }

        let mgr = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            let _ = mgr
                .send_play_command(
                    command_type,
                    song_id,
                    former_song_id,
                    progress_ms,
                    play_status,
                )
                .await;
        });
    }

    /// Report a local NetEase queue replacement to the active room (non-blocking).
    pub fn notify_local_queue_replaced(self: &Arc<Self>, ctrl: &Arc<PlayerController>) {
        if self.applying_remote.load(Ordering::Acquire) || !self.is_active() {
            return;
        }
        {
            let mut rt = self.runtime.lock();
            rt.last_local_cmd_at = Some(Instant::now());
        }
        let mgr = Arc::clone(self);
        let ctrl_c = Arc::clone(ctrl);
        tauri::async_runtime::spawn(async move {
            mgr.push_queue_snapshot(&ctrl_c).await;
            mgr.notify_local_play_action(&ctrl_c, "PLAY", -1);
        });
    }

    async fn send_play_command(
        &self,
        command_type: &str,
        target_song_id: i64,
        former_song_id: i64,
        progress_ms: i64,
        play_status: &str,
    ) -> Result<()> {
        let (room_id, seq) = {
            let mut rt = self.runtime.lock();
            let Some(rid) = rt.state.room_id.clone() else {
                return Ok(());
            };
            rt.client_seq = rt.client_seq.saturating_add(1);
            (rid, rt.client_seq)
        };

        let cmd_info = json!({
            "commandType": command_type,
            "progress": progress_ms.max(0),
            "playStatus": play_status,
            "formerSongId": former_song_id.to_string(),
            "targetSongId": target_song_id.to_string(),
            "clientSeq": seq.to_string(),
        });

        let _ = self
            .netease
            .eapi_post(
                "/api/listen/together/play/command/report",
                json!({
                    "roomId": room_id,
                    "commandInfo": serde_json::to_string(&cmd_info)?,
                }),
            )
            .await?;
        Ok(())
    }

    async fn push_queue_snapshot(&self, ctrl: &Arc<PlayerController>) {
        let (room_id, uid, version) = {
            let mut rt = self.runtime.lock();
            let Some(rid) = rt.state.room_id.clone() else {
                return;
            };
            rt.playlist_version = rt.playlist_version.saturating_add(1);
            (rid, rt.my_user_id, rt.playlist_version)
        };

        let snap = ctrl.snapshot();
        let ids: Vec<String> = snap
            .queue
            .iter()
            .filter_map(|t| t.netease_id)
            .take(MAX_SYNC_PLAYLIST_TRACKS)
            .map(|id| id.to_string())
            .collect();
        if ids.is_empty() {
            return;
        }

        let playlist_param = json!({
            "commandType": "REPLACE",
            "version": [{ "userId": uid, "version": version }],
            "anchorSongId": "",
            "anchorPosition": -1,
            "randomList": ids,
            "displayList": ids,
        });

        if let Ok(param_str) = serde_json::to_string(&playlist_param) {
            let _ = self
                .netease
                .eapi_post(
                    "/api/listen/together/sync/list/command/report",
                    json!({
                        "roomId": room_id,
                        "playlistParam": param_str,
                    }),
                )
                .await;
        }
    }

    async fn pull_room_playlist(
        self: &Arc<Self>,
        room_id: &str,
        ctrl: &Arc<PlayerController>,
    ) -> Result<()> {
        let res = self
            .netease
            .eapi_post(
                "/api/listen/together/sync/playlist/get",
                json!({ "roomId": room_id }),
            )
            .await?;

        let raw_ids = res
            .pointer("/data/playlist/displayList/result")
            .or_else(|| res.pointer("/data/playlist/displayList"))
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();

        let song_ids: Vec<i64> = raw_ids
            .iter()
            .filter_map(|v| {
                v.as_i64()
                    .or_else(|| v.as_str().and_then(|s| s.parse::<i64>().ok()))
            })
            .take(MAX_SYNC_PLAYLIST_TRACKS)
            .collect();

        if song_ids.is_empty() {
            return Ok(());
        }

        let tracks = self.netease.get_song_details(&song_ids).await?;
        if tracks.is_empty() {
            return Ok(());
        }

        self.applying_remote.store(true, Ordering::Release);
        ctrl.play_netease_queue(tracks, 0, None);
        self.applying_remote.store(false, Ordering::Release);
        Ok(())
    }

    fn start_sync_loop(self: &Arc<Self>, ctrl: Arc<PlayerController>) {
        let my_gen = self.generation.fetch_add(1, Ordering::AcqRel) + 1;
        self.stop_notify.notify_waiters();

        let mgr = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            let mut consecutive_errors: u32 = 0;

            loop {
                tokio::select! {
                    _ = tokio::time::sleep(Duration::from_secs(SYNC_INTERVAL_SECS)) => {}
                    _ = mgr.stop_notify.notified() => {
                        break;
                    }
                }

                if mgr.generation.load(Ordering::Acquire) != my_gen {
                    break;
                }

                let room_id = {
                    let rt = mgr.runtime.lock();
                    if !rt.state.in_room {
                        None
                    } else {
                        rt.state.room_id.clone()
                    }
                };

                let Some(rid) = room_id else {
                    break;
                };

                let snap = ctrl.snapshot();
                let local_song_id = snap
                    .current_track
                    .as_ref()
                    .and_then(|t| t.netease_id)
                    .unwrap_or(0);
                let local_status = if snap.is_playing { "PLAY" } else { "PAUSE" };
                let local_progress_ms = (snap.position_secs * 1000.0).round() as i64;

                // 1. Heartbeat keep-alive
                let hb = mgr
                    .netease
                    .eapi_post(
                        "/api/listen/together/heartbeat",
                        json!({
                            "roomId": rid,
                            "songId": local_song_id,
                            "playStatus": local_status,
                            "progress": local_progress_ms,
                        }),
                    )
                    .await;

                match hb {
                    Ok(val) => {
                        let code = val.get("code").and_then(|v| v.as_i64()).unwrap_or(200);
                        if code == 488 || code == 404 {
                            // Room closed by peer -> stop cleanly
                            mgr.force_disconnect("一起听房间已结束");
                            break;
                        }
                        if code != 200 {
                            consecutive_errors += 1;
                        } else {
                            consecutive_errors = 0;
                        }
                    }
                    Err(e) => {
                        log::warn!("ListenTogether heartbeat failed: {e}");
                        consecutive_errors += 1;
                    }
                }

                if consecutive_errors >= MAX_CONSECUTIVE_SYNC_ERRORS {
                    mgr.force_disconnect("一起听连接连续异常，已自动断开以保护账号安全");
                    break;
                }

                // 2. Fetch latest room status (members & remote playback snapshot)
                if let Ok(st_val) = mgr
                    .netease
                    .eapi_post("/api/listen/together/status/get", json!({}))
                    .await
                {
                    let code = st_val.get("code").and_then(|v| v.as_i64()).unwrap_or(0);
                    let in_room = st_val
                        .pointer("/data/inRoom")
                        .and_then(|v| v.as_bool())
                        .unwrap_or(true);
                    if code == 488 || !in_room {
                        mgr.force_disconnect("一起听房间已结束");
                        break;
                    }

                    if code == 200 {
                        mgr.apply_status_snapshot(&st_val, &ctrl).await;
                    }
                }
            }
        });
    }

    async fn apply_status_snapshot(self: &Arc<Self>, st_val: &Value, ctrl: &Arc<PlayerController>) {
        let room_info = st_val.pointer("/data/roomInfo");
        let status_label = st_val
            .pointer("/data/status")
            .and_then(|v| v.as_str())
            .unwrap_or("CONNECTED")
            .to_string();

        let in_grace_window = {
            let mut rt = self.runtime.lock();
            let creator_id = room_info
                .and_then(|r| r.get("creatorId"))
                .and_then(|v| v.as_i64())
                .or(rt.state.creator_id)
                .unwrap_or(0);
            if let Some(ri) = room_info {
                let parsed_members = parse_members(ri, creator_id, None);
                if !parsed_members.is_empty() {
                    rt.state.members = parsed_members;
                }
            }
            rt.state.status = status_label;
            rt.state.last_sync_at_ms = Some(now_ms());
            rt.state.last_error = None;

            rt.last_local_cmd_at
                .map(|t| t.elapsed().as_secs_f64() < LOCAL_CMD_GRACE_SECS)
                .unwrap_or(false)
        };

        self.emit_state();

        if in_grace_window {
            return;
        }

        // Extract optional remote playback state if NetEase returns it in status payload
        let play_info = st_val
            .pointer("/data/roomInfo/playInfo")
            .or_else(|| st_val.pointer("/data/playInfo"));
        let Some(pi) = play_info.filter(|v| v.is_object()) else {
            return;
        };

        let remote_song_id = pi
            .get("songId")
            .or_else(|| pi.get("targetSongId"))
            .and_then(|v| {
                v.as_i64()
                    .or_else(|| v.as_str().and_then(|s| s.parse::<i64>().ok()))
            })
            .unwrap_or(0);
        if remote_song_id <= 0 {
            return;
        }

        let remote_status = pi
            .get("playStatus")
            .and_then(|v| v.as_str())
            .unwrap_or("PLAY");
        let remote_playing = remote_status.eq_ignore_ascii_case("PLAY");
        let remote_progress_secs = pi
            .get("progress")
            .and_then(|v| v.as_f64())
            .map(|ms| ms / 1000.0)
            .unwrap_or(0.0);

        let snap = ctrl.snapshot();
        let local_song_id = snap
            .current_track
            .as_ref()
            .and_then(|t| t.netease_id)
            .unwrap_or(0);

        self.applying_remote.store(true, Ordering::Release);

        if remote_song_id != local_song_id {
            if let Some(idx) = snap
                .queue
                .iter()
                .position(|t| t.netease_id == Some(remote_song_id))
            {
                ctrl.play_index_at(idx, true, Some(remote_progress_secs));
                if !remote_playing {
                    ctrl.set_paused_explicit(true);
                }
            } else if let Ok(mut tracks) = self.netease.get_song_details(&[remote_song_id]).await {
                if let Some(tr) = tracks.pop() {
                    ctrl.play_next_netease(tr, None);
                    let updated = ctrl.snapshot();
                    if let Some(idx) = updated
                        .queue
                        .iter()
                        .position(|t| t.netease_id == Some(remote_song_id))
                    {
                        ctrl.play_index_at(idx, true, Some(remote_progress_secs));
                        if !remote_playing {
                            ctrl.set_paused_explicit(true);
                        }
                    }
                }
            }
        } else {
            if snap.is_playing != remote_playing {
                ctrl.set_paused_explicit(!remote_playing);
            }
            if (remote_progress_secs - snap.position_secs).abs() > SEEK_DRIFT_THRESHOLD_SECS {
                ctrl.seek(remote_progress_secs);
            }
        }

        self.applying_remote.store(false, Ordering::Release);
    }

    fn force_disconnect(&self, reason: &str) {
        {
            let mut rt = self.runtime.lock();
            rt.state = ListenTogetherState {
                last_error: Some(reason.to_string()),
                ..ListenTogetherState::default()
            };
            rt.last_local_cmd_at = None;
            rt.last_remote_song_id = None;
        }
        self.generation.fetch_add(1, Ordering::AcqRel);
        self.stop_notify.notify_waiters();
        self.emit_state();
        self.emit_notice(reason);
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn extract_room_id(room_info: &Value) -> Option<String> {
    room_info
        .get("roomId")
        .and_then(|v| {
            v.as_str()
                .map(|s| s.to_string())
                .or_else(|| v.as_i64().map(|n| n.to_string()))
        })
        .filter(|s| !s.is_empty())
}

fn build_share_url(room_id: &str, inviter_id: i64, song_id: i64) -> String {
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

fn parse_members(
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
                .map(|s| {
                    if let Some(rest) = s.strip_prefix("http://") {
                        format!("https://{rest}")
                    } else {
                        s.to_string()
                    }
                })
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

    // 1. Query-string extraction (handles full URLs and pasted mobile share text containing a URL)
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

    // 2. Fallback: `roomId:inviterId`
    if let Some((r, inv)) = trimmed.split_once(':') {
        let r_clean = r.trim();
        let inv_clean = inv.trim();
        if !r_clean.is_empty() && !r_clean.contains('/') {
            return Some((r_clean.to_string(), inv_clean.parse::<i64>().ok()));
        }
    }

    // 3. Fallback: single raw roomId token (alphanumeric / hyphen / underscore)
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
    fn parses_netease_share_url_and_copy() {
        let text = "邀请你一起听歌 https://st.music.163.com/listen-together/share/?songId=186016&roomId=abc_123-xyz&inviterId=987654321 快来加入";
        let (rid, inv) = parse_room_invite(text).unwrap();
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
