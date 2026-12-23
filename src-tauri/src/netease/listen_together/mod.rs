pub mod fsm;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use anyhow::{anyhow, Result};
use parking_lot::Mutex;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Notify;

use crate::error::AppError;
use crate::netease::NeteaseClient;
use crate::state::PlayerController;

pub use fsm::ListenTogetherState;
use fsm::{
    build_share_url, decide_remote_playback_sync, extract_room_id, parse_members,
    parse_room_invite, transition_sync, PlaybackSyncInput, RemoteSyncAction, SyncEffect, SyncEvent,
    SyncFsmState, LOCAL_CMD_GRACE_SECS, MAX_SYNC_PLAYLIST_TRACKS, SYNC_INTERVAL_SECS,
};

struct RoomRuntime {
    fsm: SyncFsmState,
    next_generation: u64,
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
    applying_remote: AtomicBool,
    stop_notify: Notify,
}

impl ListenTogetherManager {
    pub fn new(app: AppHandle, netease: Arc<NeteaseClient>) -> Arc<Self> {
        Arc::new(Self {
            netease,
            app,
            runtime: Mutex::new(RoomRuntime {
                fsm: SyncFsmState::Idle,
                next_generation: 0,
                state: ListenTogetherState::default(),
                client_seq: 0,
                playlist_version: 1,
                my_user_id: 0,
                last_local_cmd_at: None,
                last_remote_song_id: None,
            }),
            applying_remote: AtomicBool::new(false),
            stop_notify: Notify::new(),
        })
    }

    pub fn snapshot(&self) -> ListenTogetherState {
        self.runtime.lock().state.clone()
    }

    pub fn is_active(&self) -> bool {
        self.runtime.lock().fsm.is_active()
    }

    /// Cooperatively stop any active sync loop when the application exits.
    pub fn shutdown(&self) {
        let _ = self.leave_room_state(None);
    }

    fn enter_room_state(
        &self,
        user_id: i64,
        last_local_cmd_at: Option<Instant>,
        last_remote_song_id: Option<i64>,
        mut state: ListenTogetherState,
    ) -> u64 {
        let generation = {
            let mut rt = self.runtime.lock();
            rt.next_generation = rt.next_generation.saturating_add(1);
            let generation = rt.next_generation;
            let (next_fsm, _) = transition_sync(rt.fsm, SyncEvent::EnterRoom { generation });
            rt.fsm = next_fsm;
            rt.my_user_id = user_id;
            rt.client_seq = 1;
            rt.playlist_version = 1;
            rt.last_local_cmd_at = last_local_cmd_at;
            rt.last_remote_song_id = last_remote_song_id;
            state.in_room = next_fsm.is_active();
            rt.state = state;
            generation
        };
        self.stop_notify.notify_waiters();
        generation
    }

    fn leave_room_state(&self, last_error: Option<String>) -> Option<String> {
        let room_id = {
            let mut rt = self.runtime.lock();
            let (next_fsm, _) = transition_sync(rt.fsm, SyncEvent::LeaveRoom);
            rt.fsm = next_fsm;
            let rid = rt.state.room_id.take();
            rt.state = ListenTogetherState {
                in_room: next_fsm.is_active(),
                last_error,
                ..ListenTogetherState::default()
            };
            rt.last_local_cmd_at = None;
            rt.last_remote_song_id = None;
            rid
        };
        self.stop_notify.notify_waiters();
        room_id
    }

    fn drive_fsm(&self, event: SyncEvent) -> SyncEffect {
        let effect = {
            let mut rt = self.runtime.lock();
            let (next_fsm, effect) = transition_sync(rt.fsm, event);
            rt.fsm = next_fsm;
            if let SyncEffect::Disconnect(reason) = effect {
                rt.state = ListenTogetherState {
                    in_room: next_fsm.is_active(),
                    last_error: Some(reason.to_string()),
                    ..ListenTogetherState::default()
                };
                rt.last_local_cmd_at = None;
                rt.last_remote_song_id = None;
            }
            effect
        };

        if let SyncEffect::Disconnect(reason) = effect {
            self.stop_notify.notify_waiters();
            self.emit_state();
            self.emit_notice(reason);
        }

        effect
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
            return Err(AppError::AuthExpired("请先扫码登录网易云音乐账号".into()).into());
        }

        let account = self
            .netease
            .get_account()
            .await?
            .ok_or_else(|| AppError::AuthExpired("登录状态已失效，请重新扫码登录".into()))?;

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

        let generation = self.enter_room_state(
            account.user_id,
            Some(Instant::now()),
            if cur_song_id > 0 {
                Some(cur_song_id)
            } else {
                None
            },
            ListenTogetherState {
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
            },
        );

        // Best-effort initial playlist & current track sync to the new room
        self.push_queue_snapshot(&ctrl).await;
        if cur_song_id > 0 {
            let status_str = if snap.is_playing { "PLAY" } else { "PAUSE" };
            if let Err(e) = self
                .send_play_command(
                    status_str,
                    cur_song_id,
                    -1,
                    (snap.position_secs * 1000.0).round() as i64,
                    status_str,
                )
                .await
            {
                log::warn!("ListenTogether initial play command sync failed: {e}");
            }
        }

        self.start_sync_loop(ctrl, generation);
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
            return Err(AppError::AuthExpired("请先扫码登录网易云音乐账号".into()).into());
        }

        let (room_id, inviter_id) = parse_room_invite(&invite_input).ok_or_else(|| {
            AppError::InvalidInput(
                "无法识别邀请链接或房间号，请粘贴完整的网易云一起听链接或房间 ID".into(),
            )
        })?;

        let account = self
            .netease
            .get_account()
            .await?
            .ok_or_else(|| AppError::AuthExpired("登录状态已失效，请重新扫码登录".into()))?;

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

        let generation = self.enter_room_state(
            account.user_id,
            None,
            None,
            ListenTogetherState {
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
            },
        );

        // 4. Hydrate shared playlist from the room if available
        if let Err(e) = self.pull_room_playlist(&room_id, &ctrl).await {
            log::warn!("ListenTogether failed to pull shared playlist on join: {e}");
        }

        self.start_sync_loop(ctrl, generation);
        self.emit_state();
        Ok(self.snapshot())
    }

    /// One-shot user-triggered check: if the user already entered a room on mobile NetEase, attach to it.
    pub async fn attach_existing_room(
        self: &Arc<Self>,
        ctrl: Arc<PlayerController>,
    ) -> Result<ListenTogetherState> {
        if !self.netease.has_login_cookie() {
            return Err(AppError::AuthExpired("请先扫码登录网易云音乐账号".into()).into());
        }

        let account = self
            .netease
            .get_account()
            .await?
            .ok_or_else(|| AppError::AuthExpired("登录状态已失效，请重新扫码登录".into()))?;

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

        let generation = self.enter_room_state(
            account.user_id,
            None,
            None,
            ListenTogetherState {
                in_room: true,
                room_id: Some(room_id.clone()),
                creator_id: Some(creator_id),
                inviter_id: Some(creator_id),
                status: status_label,
                share_url: Some(build_share_url(&room_id, creator_id, 0)),
                members,
                last_sync_at_ms: Some(now_ms()),
                last_error: None,
            },
        );

        if let Err(e) = self.pull_room_playlist(&room_id, &ctrl).await {
            log::warn!("ListenTogether failed to pull shared playlist on attach: {e}");
        }
        self.start_sync_loop(ctrl, generation);
        self.emit_state();
        Ok(self.snapshot())
    }

    /// Leave the active Listen Together room, stop all background polling, and notify NetEase.
    pub async fn leave_room(self: &Arc<Self>) -> ListenTogetherState {
        let room_id = self.leave_room_state(None);

        if let Some(rid) = room_id {
            if let Err(e) = self
                .netease
                .eapi_post("/api/listen/together/end/v2", json!({ "roomId": rid }))
                .await
            {
                log::warn!("ListenTogether end/v2 failed on leave: {e}");
            }
        }

        self.emit_state();
        self.snapshot()
    }

    /// Synchronous best-effort stop on app quit.
    pub fn shutdown_sync(&self) {
        let room_id = self.leave_room_state(None);

        if let Some(rid) = room_id {
            let netease = Arc::clone(&self.netease);
            tauri::async_runtime::spawn(async move {
                if let Err(e) = netease
                    .eapi_post("/api/listen/together/end/v2", json!({ "roomId": rid }))
                    .await
                {
                    log::warn!("ListenTogether end/v2 failed on shutdown: {e}");
                }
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
            if let Err(e) = mgr
                .send_play_command(
                    command_type,
                    song_id,
                    former_song_id,
                    progress_ms,
                    play_status,
                )
                .await
            {
                log::warn!("ListenTogether play command report ({command_type}) failed: {e}");
            }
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
            if let Err(e) = self
                .netease
                .eapi_post(
                    "/api/listen/together/sync/list/command/report",
                    json!({
                        "roomId": room_id,
                        "playlistParam": param_str,
                    }),
                )
                .await
            {
                log::warn!("ListenTogether sync playlist report failed: {e}");
            }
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

    fn start_sync_loop(self: &Arc<Self>, ctrl: Arc<PlayerController>, my_gen: u64) {
        let mgr = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            loop {
                tokio::select! {
                    _ = tokio::time::sleep(Duration::from_secs(SYNC_INTERVAL_SECS)) => {}
                    _ = mgr.stop_notify.notified() => {
                        if mgr.drive_fsm(SyncEvent::GenerationCheck {
                            loop_generation: my_gen,
                        }) == SyncEffect::StopSilent
                        {
                            break;
                        }
                        continue;
                    }
                }

                if mgr.drive_fsm(SyncEvent::GenerationCheck {
                    loop_generation: my_gen,
                }) == SyncEffect::StopSilent
                {
                    break;
                }

                let room_id = {
                    let rt = mgr.runtime.lock();
                    match rt.fsm {
                        SyncFsmState::Active { generation, .. } if generation == my_gen => {
                            rt.state.room_id.clone()
                        }
                        _ => None,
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

                // 1. Heartbeat keep-alive driven by the runtime-owned FSM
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

                let hb_event = match hb {
                    Ok(val) => {
                        let code = val.get("code").and_then(|v| v.as_i64()).unwrap_or(200);
                        SyncEvent::HeartbeatCode {
                            loop_generation: my_gen,
                            code,
                        }
                    }
                    Err(e) => {
                        log::warn!("ListenTogether heartbeat failed: {e}");
                        SyncEvent::HeartbeatTransportError {
                            loop_generation: my_gen,
                        }
                    }
                };

                match mgr.drive_fsm(hb_event) {
                    SyncEffect::Disconnect(_) | SyncEffect::StopSilent => break,
                    SyncEffect::Continue | SyncEffect::ApplyStatus => {}
                }

                // 2. Fetch latest room status (members & remote playback snapshot)
                match mgr
                    .netease
                    .eapi_post("/api/listen/together/status/get", json!({}))
                    .await
                {
                    Ok(st_val) => {
                        let code = st_val.get("code").and_then(|v| v.as_i64()).unwrap_or(0);
                        let in_room = st_val
                            .pointer("/data/inRoom")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(true);
                        match mgr.drive_fsm(SyncEvent::StatusReply {
                            loop_generation: my_gen,
                            code,
                            in_room,
                        }) {
                            SyncEffect::Disconnect(_) | SyncEffect::StopSilent => break,
                            SyncEffect::ApplyStatus => {
                                mgr.apply_status_snapshot(&st_val, &ctrl).await;
                            }
                            SyncEffect::Continue => {}
                        }
                    }
                    Err(e) => {
                        log::warn!("ListenTogether status/get failed: {e}");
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

        let action = decide_remote_playback_sync(PlaybackSyncInput {
            in_grace_window,
            local_song_id,
            local_playing: snap.is_playing,
            local_pos_secs: snap.position_secs,
            remote_song_id,
            remote_playing,
            remote_pos_secs: remote_progress_secs,
        });

        if action == RemoteSyncAction::Ignore {
            return;
        }

        self.applying_remote.store(true, Ordering::Release);

        match action {
            RemoteSyncAction::Ignore => {}
            RemoteSyncAction::SwitchTrack {
                song_id,
                seek_secs,
                pause_after,
            } => {
                if let Some(idx) = snap
                    .queue
                    .iter()
                    .position(|t| t.netease_id == Some(song_id))
                {
                    ctrl.play_index_at(idx, true, Some(seek_secs));
                    if pause_after {
                        ctrl.set_paused_explicit(true);
                    }
                } else if let Ok(mut tracks) = self.netease.get_song_details(&[song_id]).await {
                    if let Some(tr) = tracks.pop() {
                        ctrl.play_next_netease(tr, None);
                        let updated = ctrl.snapshot();
                        if let Some(idx) = updated
                            .queue
                            .iter()
                            .position(|t| t.netease_id == Some(song_id))
                        {
                            ctrl.play_index_at(idx, true, Some(seek_secs));
                            if pause_after {
                                ctrl.set_paused_explicit(true);
                            }
                        }
                    }
                }
            }
            RemoteSyncAction::AdjustCurrent {
                set_paused,
                seek_secs,
            } => {
                if let Some(paused) = set_paused {
                    ctrl.set_paused_explicit(paused);
                }
                if let Some(secs) = seek_secs {
                    ctrl.seek(secs);
                }
            }
        }

        self.applying_remote.store(false, Ordering::Release);
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}
