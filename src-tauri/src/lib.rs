mod audio;
mod netease;
mod state;
mod tray;

use std::sync::Arc;

use netease::{
    LyricLineDto, NeteaseClient, NeteasePlaylist, NeteasePlaylistDetail, NeteaseTrack, NeteaseUser,
    QrCheckStatus, QrKeyInfo, ScrobbleStatus,
};
use state::{PlayMode, PlayerController, PlayerSnapshot};
use tauri::{AppHandle, Manager, RunEvent, State, WindowEvent};

// ---------- Core Player Commands ----------

#[tauri::command]
fn get_player_state(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.snapshot()
}

#[tauri::command]
fn add_local_files(
    paths: Vec<String>,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.inner().add_local_files(paths)
}

#[tauri::command]
fn play_netease_queue(
    tracks: Vec<NeteaseTrack>,
    start_index: usize,
    source_id: Option<i64>,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.inner().play_netease_queue(tracks, start_index, source_id)
}

#[tauri::command]
fn play_index(index: usize, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().play_index(index, true)
}

#[tauri::command]
fn toggle_play(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().toggle_play()
}

#[tauri::command]
fn next_track(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().next_track()
}

#[tauri::command]
fn prev_track(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().prev_track()
}

#[tauri::command]
fn seek_track(seconds: f64, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.seek(seconds)
}

#[tauri::command]
fn set_volume(volume: f32, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.set_volume(volume)
}

#[tauri::command]
fn set_crossfade(seconds: f32, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.set_crossfade(seconds)
}

#[tauri::command]
fn set_play_mode(mode: PlayMode, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().set_play_mode(mode)
}

#[tauri::command]
fn toggle_like(track_id: String, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.toggle_like(track_id)
}

#[tauri::command]
fn clear_queue(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.clear_queue()
}

#[tauri::command]
fn enter_stealth_mode(app: AppHandle) {
    tray::enter_stealth_mode(&app);
}

// ---------- NetEase Cloud Music Native Commands ----------

#[tauri::command]
async fn netease_qr_key(ncm: State<'_, Arc<NeteaseClient>>) -> Result<QrKeyInfo, String> {
    ncm.get_qr_key().await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_qr_check(
    unikey: String,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<QrCheckStatus, String> {
    ncm.check_qr_status(&unikey).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_account(ncm: State<'_, Arc<NeteaseClient>>) -> Result<Option<NeteaseUser>, String> {
    ncm.get_account().await.map_err(|e| e.to_string())
}

#[tauri::command]
fn netease_logout(ncm: State<'_, Arc<NeteaseClient>>) {
    ncm.logout();
}

#[tauri::command]
async fn netease_daily_tracks(
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, String> {
    ncm.get_daily_tracks().await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_personal_fm(
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, String> {
    ncm.get_personal_fm().await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_recommend_playlists(
    limit: Option<i64>,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteasePlaylist>, String> {
    ncm.get_recommend_playlists(limit.unwrap_or(15))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_top_playlists(
    cat: String,
    limit: Option<i64>,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteasePlaylist>, String> {
    ncm.get_top_playlists(&cat, limit.unwrap_or(20))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_user_playlists(
    uid: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteasePlaylist>, String> {
    ncm.get_user_playlists(uid)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_playlist_detail(
    id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<NeteasePlaylistDetail, String> {
    ncm.get_playlist_detail(id).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_liked_ids(
    uid: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<i64>, String> {
    ncm.get_liked_ids(uid).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_like_track(
    track_id: i64,
    like: bool,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<bool, String> {
    ncm.like_track(track_id, like)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_playlist_add_track(
    playlist_id: i64,
    track_id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<bool, String> {
    ncm.playlist_add_track(playlist_id, track_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_create_playlist(
    name: String,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<NeteasePlaylist, String> {
    ncm.create_playlist(&name).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_search_songs(
    keywords: String,
    limit: Option<i64>,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, String> {
    ncm.search_songs(&keywords, limit.unwrap_or(30))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_lyric(
    track_id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<LyricLineDto>, String> {
    ncm.get_lyric(track_id).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn netease_user_record(
    uid: i64,
    week_only: bool,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, String> {
    ncm.get_user_record(uid, week_only)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn netease_scrobble_status(ncm: State<'_, Arc<NeteaseClient>>) -> ScrobbleStatus {
    ncm.scrobble_status()
}

#[tauri::command]
fn netease_set_custom_api_base(base: Option<String>, ncm: State<'_, Arc<NeteaseClient>>) {
    ncm.set_custom_api_base(base);
}

#[tauri::command]
fn netease_get_custom_api_base(ncm: State<'_, Arc<NeteaseClient>>) -> Option<String> {
    ncm.get_custom_api_base()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let netease = Arc::new(
                NeteaseClient::new()
                    .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e.to_string()))?,
            );
            let controller = PlayerController::new(app.handle().clone(), Arc::clone(&netease))
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e.to_string()))?;
            app.manage(netease);
            app.manage(controller);
            tray::setup_tray(app.handle())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_player_state,
            add_local_files,
            play_netease_queue,
            play_index,
            toggle_play,
            next_track,
            prev_track,
            seek_track,
            set_volume,
            set_crossfade,
            set_play_mode,
            toggle_like,
            clear_queue,
            enter_stealth_mode,
            netease_qr_key,
            netease_qr_check,
            netease_account,
            netease_logout,
            netease_daily_tracks,
            netease_personal_fm,
            netease_recommend_playlists,
            netease_top_playlists,
            netease_user_playlists,
            netease_playlist_detail,
            netease_liked_ids,
            netease_like_track,
            netease_playlist_add_track,
            netease_create_playlist,
            netease_search_songs,
            netease_lyric,
            netease_user_record,
            netease_scrobble_status,
            netease_set_custom_api_base,
            netease_get_custom_api_base,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Idle Music Box");

    app.run(|app_handle, event| match event {
        // Intercept window close: DESTROY WebView to reclaim RAM/GPU while audio keeps playing!
        RunEvent::WindowEvent {
            label,
            event: WindowEvent::CloseRequested { api, .. },
            ..
        } if label == tray::MAIN_WINDOW_LABEL => {
            api.prevent_close();
            tray::enter_stealth_mode(app_handle);
        }
        // Prevent app exit when the last WebView window is intentionally destroyed in stealth mode
        RunEvent::ExitRequested { api, code, .. } => {
            if code.is_none() {
                api.prevent_exit();
            }
        }
        #[cfg(target_os = "macos")]
        RunEvent::Reopen {
            has_visible_windows,
            ..
        } => {
            if !has_visible_windows {
                tray::show_or_recreate_main_window(app_handle);
            }
        }
        _ => {}
    });
}
