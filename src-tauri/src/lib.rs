mod audio;
mod error;
mod game_guard;
mod media_controls;
mod netease;
mod qq;
mod shortcuts;
mod shutdown;
mod state;
mod storage;
mod tray;
mod updater;
mod wallpaper;

use std::sync::Arc;

use audio::{extract_local_track_cover_data_url, list_output_devices, AudioOutputDeviceInfo};
use error::AppError;
use game_guard::{AppSettings, GameGuard, PlatformInfo};
use media_controls::SystemMediaBridge;
use netease::{
    ListenTogetherManager, ListenTogetherState, LyricLineDto, NeteaseAlbumCard, NeteaseAlbumDetail,
    NeteaseArtistDetail, NeteaseClient, NeteasePlaylist, NeteasePlaylistDetail, NeteaseSearchAll,
    NeteaseTrack, NeteaseUser, QrCheckStatus, QrKeyInfo, ScrobbleStatus,
};
use qq::{
    QqAlbumCard, QqAlbumDetail, QqArtistDetail, QqClient, QqPlaylist, QqPlaylistDetail,
    QqQrCheckStatus, QqQrInit, QqSearchAll, QqToplistCard, QqToplistDetail, QqTrack, QqUser,
};
use shutdown::ShutdownSignal;
use state::{PlayMode, PlayerController, PlayerSnapshot, SleepTimerMode};
use storage::audio_cache::{
    clear_audio_cache as clear_cache_files, get_cache_stats as read_cache_stats, CacheStats,
};
use tauri::{AppHandle, Manager, RunEvent, State, WindowEvent};
use tauri_plugin_log::{RotationStrategy, Target, TargetKind};

fn current_netease_id(ctrl: &Arc<PlayerController>) -> i64 {
    ctrl.snapshot()
        .current_track
        .and_then(|t| t.netease_id)
        .unwrap_or(-1)
}

fn broadcast_lt_action(
    lt: &Arc<ListenTogetherManager>,
    ctrl: &Arc<PlayerController>,
    cmd: &'static str,
    former_id: i64,
) {
    if lt.is_active() {
        lt.notify_local_play_action(ctrl, cmd, former_id);
    }
}

fn with_lt_goto<F>(
    ctrl: &Arc<PlayerController>,
    lt: &Arc<ListenTogetherManager>,
    op: F,
) -> PlayerSnapshot
where
    F: FnOnce(&Arc<PlayerController>) -> PlayerSnapshot,
{
    let former_id = current_netease_id(ctrl);
    let snap = op(ctrl);
    broadcast_lt_action(lt, ctrl, "GOTO", former_id);
    snap
}

fn with_lt_queue_replaced<F>(
    ctrl: &Arc<PlayerController>,
    lt: &Arc<ListenTogetherManager>,
    op: F,
) -> PlayerSnapshot
where
    F: FnOnce(&Arc<PlayerController>) -> PlayerSnapshot,
{
    let snap = op(ctrl);
    if lt.is_active() {
        lt.notify_local_queue_replaced(ctrl);
    }
    snap
}

// ---------- Core Player Commands ----------

#[tauri::command]
fn get_player_state(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.snapshot()
}

#[tauri::command]
fn add_local_files(paths: Vec<String>, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().add_local_files(paths)
}

#[tauri::command]
fn play_netease_queue(
    tracks: Vec<NeteaseTrack>,
    start_index: usize,
    source_id: Option<i64>,
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> PlayerSnapshot {
    with_lt_queue_replaced(ctrl.inner(), lt.inner(), |c| {
        c.play_netease_queue(tracks, start_index, source_id)
    })
}

#[tauri::command]
fn play_qq_queue(
    tracks: Vec<QqTrack>,
    start_index: usize,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.inner().play_qq_queue(tracks, start_index)
}

#[tauri::command]
fn play_next_netease(
    track: NeteaseTrack,
    source_id: Option<i64>,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.inner().play_next_netease(track, source_id)
}

#[tauri::command]
fn play_next_qq(track: QqTrack, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().play_next_qq(track)
}

#[tauri::command]
fn enqueue_netease(
    track: NeteaseTrack,
    source_id: Option<i64>,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.inner().enqueue_netease(track, source_id)
}

#[tauri::command]
fn enqueue_qq(track: QqTrack, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().enqueue_qq(track)
}

#[tauri::command]
fn remove_from_queue(index: usize, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().remove_from_queue(index)
}

#[tauri::command]
fn move_queue_item(
    from: usize,
    to: usize,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.inner().move_queue_item(from, to)
}

#[tauri::command]
fn clear_persisted_playback_state(ctrl: State<'_, Arc<PlayerController>>) {
    ctrl.clear_persisted_state();
}

#[tauri::command]
fn play_index(
    index: usize,
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> PlayerSnapshot {
    with_lt_goto(ctrl.inner(), lt.inner(), |c| c.play_index(index, true))
}

#[tauri::command]
fn toggle_play(
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> PlayerSnapshot {
    let snap = ctrl.inner().toggle_play();
    let cmd = if snap.is_playing { "PLAY" } else { "PAUSE" };
    broadcast_lt_action(lt.inner(), ctrl.inner(), cmd, -1);
    snap
}

#[tauri::command]
fn next_track(
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> PlayerSnapshot {
    with_lt_goto(ctrl.inner(), lt.inner(), |c| c.next_track())
}

#[tauri::command]
fn prev_track(
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> PlayerSnapshot {
    with_lt_goto(ctrl.inner(), lt.inner(), |c| c.prev_track())
}

#[tauri::command]
fn seek_track(
    seconds: f64,
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> PlayerSnapshot {
    let snap = ctrl.seek(seconds);
    broadcast_lt_action(lt.inner(), ctrl.inner(), "SEEK", -1);
    snap
}

#[tauri::command]
fn set_volume(volume: f32, ctrl: State<'_, Arc<PlayerController>>) -> f32 {
    ctrl.set_volume(volume)
}

#[tauri::command]
fn set_crossfade(
    seconds: f32,
    ctrl: State<'_, Arc<PlayerController>>,
    guard: State<'_, Arc<GameGuard>>,
) -> f32 {
    let clamped = ctrl.set_crossfade(seconds);
    guard.set_default_crossfade(clamped);
    clamped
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

// ---------- Game Guard, Settings & Cache Commands ----------

#[tauri::command]
fn play_personal_fm(
    tracks: Vec<NeteaseTrack>,
    start_index: usize,
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> PlayerSnapshot {
    with_lt_queue_replaced(ctrl.inner(), lt.inner(), |c| {
        c.play_personal_fm(tracks, start_index)
    })
}

#[tauri::command]
fn fm_trash_current(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.inner().fm_trash_current()
}

#[tauri::command]
fn set_sleep_timer(
    mode: SleepTimerMode,
    minutes: Option<u32>,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.inner().set_sleep_timer(mode, minutes)
}

#[tauri::command]
fn list_audio_output_devices() -> Vec<AudioOutputDeviceInfo> {
    list_output_devices()
}

#[tauri::command]
fn get_local_track_cover(path: String) -> Option<String> {
    extract_local_track_cover_data_url(&path)
}

#[tauri::command]
fn get_app_settings(guard: State<'_, Arc<GameGuard>>) -> AppSettings {
    guard.get_settings()
}

#[tauri::command]
fn save_app_settings(
    app: AppHandle,
    settings: AppSettings,
    guard: State<'_, Arc<GameGuard>>,
    ctrl: State<'_, Arc<PlayerController>>,
    ncm: State<'_, Arc<NeteaseClient>>,
    qq: State<'_, Arc<QqClient>>,
) -> Result<AppSettings, AppError> {
    let prev = guard.get_settings();
    if prev.shortcuts != settings.shortcuts {
        shortcuts::apply_global_shortcuts(&app, &settings.shortcuts)
            .map_err(|e| AppError::InvalidInput(e.to_string()))?;
    }

    let prev_quality = ncm.preferred_quality();
    ncm.set_preferred_quality(&settings.audio_quality);
    qq.set_preferred_quality(&settings.audio_quality);
    if prev_quality != ncm.preferred_quality() {
        ctrl.invalidate_online_queue_paths();
    }

    if prev.audio_output_device != settings.audio_output_device {
        ctrl.switch_output_device(settings.audio_output_device.clone());
    }

    if prev.system_media_controls != settings.system_media_controls {
        ctrl.set_system_media_controls_enabled(settings.system_media_controls);
    }

    ctrl.set_crossfade(settings.default_crossfade_secs);
    ctrl.set_persist_enabled(settings.persist_playback_state);
    Ok(guard.update_settings(settings))
}

#[tauri::command]
fn import_custom_wallpaper(path: String) -> Result<wallpaper::WallpaperInfo, AppError> {
    Ok(wallpaper::import_wallpaper(&path)?)
}

#[tauri::command]
fn get_custom_wallpaper() -> Result<wallpaper::WallpaperInfo, AppError> {
    Ok(wallpaper::load_saved_wallpaper()?)
}

#[tauri::command]
fn clear_custom_wallpaper() -> Result<(), AppError> {
    Ok(wallpaper::clear_saved_wallpaper()?)
}

#[tauri::command]
async fn extract_cover_palette(
    cover_url: String,
) -> Result<wallpaper::cover_palette::CoverPaletteDto, AppError> {
    wallpaper::cover_palette::extract_remote_cover_palette(&cover_url).await
}

#[tauri::command]
fn get_platform_info(guard: State<'_, Arc<GameGuard>>) -> PlatformInfo {
    guard.platform_info()
}

#[tauri::command]
fn take_startup_warnings(
    ncm: State<'_, Arc<NeteaseClient>>,
    qq: State<'_, Arc<QqClient>>,
) -> Vec<String> {
    let mut warnings = ncm.take_startup_warnings();
    warnings.extend(qq.take_startup_warnings());
    warnings
}

#[tauri::command]
fn get_cache_stats() -> CacheStats {
    read_cache_stats()
}

#[tauri::command]
fn clear_audio_cache() -> CacheStats {
    clear_cache_files()
}

// ---------- NetEase Cloud Music Native Commands ----------

#[tauri::command]
async fn netease_qr_key(ncm: State<'_, Arc<NeteaseClient>>) -> Result<QrKeyInfo, AppError> {
    Ok(ncm.get_qr_key().await?)
}

#[tauri::command]
async fn netease_qr_check(
    unikey: String,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<QrCheckStatus, AppError> {
    Ok(ncm.check_qr_status(&unikey).await?)
}

#[tauri::command]
async fn netease_account(
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Option<NeteaseUser>, AppError> {
    Ok(ncm.get_account().await?)
}

#[tauri::command]
fn netease_logout(ncm: State<'_, Arc<NeteaseClient>>) {
    ncm.logout();
}

#[tauri::command]
async fn netease_daily_tracks(
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, AppError> {
    Ok(ncm.get_daily_tracks().await?)
}

#[tauri::command]
async fn netease_personal_fm(
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, AppError> {
    Ok(ncm.get_personal_fm().await?)
}

#[tauri::command]
async fn netease_recommend_playlists(
    limit: Option<i64>,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteasePlaylist>, AppError> {
    Ok(ncm.get_recommend_playlists(limit.unwrap_or(15)).await?)
}

#[tauri::command]
async fn netease_top_playlists(
    cat: String,
    limit: Option<i64>,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteasePlaylist>, AppError> {
    Ok(ncm.get_top_playlists(&cat, limit.unwrap_or(20)).await?)
}

#[tauri::command]
async fn netease_user_playlists(
    uid: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteasePlaylist>, AppError> {
    Ok(ncm.get_user_playlists(uid).await?)
}

#[tauri::command]
async fn netease_playlist_detail(
    id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<NeteasePlaylistDetail, AppError> {
    Ok(ncm.get_playlist_detail(id).await?)
}

#[tauri::command]
async fn netease_liked_ids(
    uid: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<i64>, AppError> {
    Ok(ncm.get_liked_ids(uid).await?)
}

#[tauri::command]
async fn netease_like_track(
    track_id: i64,
    like: bool,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<bool, AppError> {
    Ok(ncm.like_track(track_id, like).await?)
}

#[tauri::command]
async fn netease_playlist_add_track(
    playlist_id: i64,
    track_id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<bool, AppError> {
    Ok(ncm.playlist_add_track(playlist_id, track_id).await?)
}

#[tauri::command]
async fn netease_create_playlist(
    name: String,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<NeteasePlaylist, AppError> {
    Ok(ncm.create_playlist(&name).await?)
}

#[tauri::command]
async fn netease_search_songs(
    keywords: String,
    limit: Option<i64>,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, AppError> {
    Ok(ncm.search_songs(&keywords, limit.unwrap_or(30)).await?)
}

#[tauri::command]
async fn netease_search_all(
    keywords: String,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<NeteaseSearchAll, AppError> {
    Ok(ncm.search_all(&keywords).await?)
}

#[tauri::command]
async fn netease_subscribed_albums(
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseAlbumCard>, AppError> {
    Ok(ncm.get_subscribed_albums().await?)
}

#[tauri::command]
async fn netease_album_detail(
    album_id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<NeteaseAlbumDetail, AppError> {
    Ok(ncm.get_album_detail(album_id).await?)
}

#[tauri::command]
async fn netease_artist_detail(
    artist_id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<NeteaseArtistDetail, AppError> {
    Ok(ncm.get_artist_detail(artist_id).await?)
}

#[tauri::command]
async fn netease_lyric(
    track_id: i64,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<LyricLineDto>, AppError> {
    Ok(ncm.get_lyric(track_id).await?)
}

#[tauri::command]
async fn netease_user_record(
    uid: i64,
    week_only: bool,
    ncm: State<'_, Arc<NeteaseClient>>,
) -> Result<Vec<NeteaseTrack>, AppError> {
    Ok(ncm.get_user_record(uid, week_only).await?)
}

#[tauri::command]
fn netease_scrobble_status(ncm: State<'_, Arc<NeteaseClient>>) -> ScrobbleStatus {
    ncm.scrobble_status()
}

// ---------- QQ Music Native Commands ----------

#[tauri::command]
async fn qq_qr_init(qq: State<'_, Arc<QqClient>>) -> Result<QqQrInit, AppError> {
    Ok(qq.init_qr_login().await?)
}

#[tauri::command]
async fn qq_qr_check(
    qr_key: String,
    qq: State<'_, Arc<QqClient>>,
) -> Result<QqQrCheckStatus, AppError> {
    Ok(qq.check_qr_status(&qr_key).await?)
}

#[tauri::command]
async fn qq_wx_qr_init(qq: State<'_, Arc<QqClient>>) -> Result<QqQrInit, AppError> {
    Ok(qq.init_wx_qr_login().await?)
}

#[tauri::command]
async fn qq_wx_qr_check(
    qr_key: String,
    qq: State<'_, Arc<QqClient>>,
) -> Result<QqQrCheckStatus, AppError> {
    Ok(qq.check_wx_qr_status(&qr_key).await?)
}

#[tauri::command]
fn qq_account(qq: State<'_, Arc<QqClient>>) -> Option<QqUser> {
    qq.get_account()
}

#[tauri::command]
fn qq_logout(qq: State<'_, Arc<QqClient>>) {
    qq.logout();
}

#[tauri::command]
async fn qq_user_playlists(qq: State<'_, Arc<QqClient>>) -> Result<Vec<QqPlaylist>, AppError> {
    Ok(qq.get_user_playlists().await?)
}

#[tauri::command]
async fn qq_featured_playlists(
    category: Option<String>,
    limit: Option<i64>,
    qq: State<'_, Arc<QqClient>>,
) -> Result<Vec<QqPlaylist>, AppError> {
    Ok(qq
        .get_featured_playlists(category.as_deref(), limit.unwrap_or(12))
        .await?)
}

#[tauri::command]
async fn qq_playlist_detail(
    dissid: i64,
    qq: State<'_, Arc<QqClient>>,
) -> Result<QqPlaylistDetail, AppError> {
    Ok(qq.get_playlist_detail(dissid).await?)
}

#[tauri::command]
async fn qq_subscribed_albums(qq: State<'_, Arc<QqClient>>) -> Result<Vec<QqAlbumCard>, AppError> {
    Ok(qq.get_subscribed_albums().await?)
}

#[tauri::command]
async fn qq_album_detail(
    album_mid: String,
    qq: State<'_, Arc<QqClient>>,
) -> Result<QqAlbumDetail, AppError> {
    Ok(qq.get_album_detail(&album_mid).await?)
}

#[tauri::command]
async fn qq_artist_detail(
    singer_mid: String,
    qq: State<'_, Arc<QqClient>>,
) -> Result<QqArtistDetail, AppError> {
    Ok(qq.get_artist_detail(&singer_mid).await?)
}

#[tauri::command]
async fn qq_search_all(
    keywords: String,
    limit: Option<i64>,
    qq: State<'_, Arc<QqClient>>,
) -> Result<QqSearchAll, AppError> {
    Ok(qq.search_all(&keywords, limit.unwrap_or(25)).await?)
}

#[tauri::command]
async fn qq_lyric(
    song_id: i64,
    song_mid: String,
    title: String,
    qq: State<'_, Arc<QqClient>>,
) -> Result<Vec<LyricLineDto>, AppError> {
    Ok(qq.get_lyric(song_id, &song_mid, &title).await?)
}

#[tauri::command]
async fn qq_toplists(qq: State<'_, Arc<QqClient>>) -> Result<Vec<QqToplistCard>, AppError> {
    Ok(qq.get_toplists().await?)
}

#[tauri::command]
async fn qq_toplist_detail(
    top_id: i64,
    period: Option<String>,
    limit: Option<i64>,
    qq: State<'_, Arc<QqClient>>,
) -> Result<QqToplistDetail, AppError> {
    Ok(qq
        .get_toplist_detail(top_id, period.as_deref(), limit.unwrap_or(100))
        .await?)
}

#[tauri::command]
async fn qq_like_track(
    song_id: i64,
    like: bool,
    qq: State<'_, Arc<QqClient>>,
) -> Result<bool, AppError> {
    Ok(qq.like_track(song_id, like).await?)
}

#[tauri::command]
async fn qq_playlist_add_track(
    dir_id: i64,
    song_id: i64,
    qq: State<'_, Arc<QqClient>>,
) -> Result<bool, AppError> {
    Ok(qq.modify_playlist_song(dir_id, song_id, true).await?)
}

#[tauri::command]
async fn qq_playlist_remove_track(
    dir_id: i64,
    song_id: i64,
    qq: State<'_, Arc<QqClient>>,
) -> Result<bool, AppError> {
    Ok(qq.modify_playlist_song(dir_id, song_id, false).await?)
}

#[tauri::command]
async fn qq_daily_tracks(qq: State<'_, Arc<QqClient>>) -> Result<QqPlaylistDetail, AppError> {
    Ok(qq.get_daily_tracks().await?)
}

#[tauri::command]
async fn qq_fav_playlist(
    dissid: i64,
    fav: bool,
    qq: State<'_, Arc<QqClient>>,
) -> Result<bool, AppError> {
    Ok(qq.fav_playlist(dissid, fav).await?)
}

#[tauri::command]
async fn qq_fav_album(
    album_mid: String,
    fav: bool,
    qq: State<'_, Arc<QqClient>>,
) -> Result<bool, AppError> {
    Ok(qq.fav_album(&album_mid, fav).await?)
}

// ---------- NetEase Listen Together (一起听) Commands ----------

#[tauri::command]
fn listen_together_state(lt: State<'_, Arc<ListenTogetherManager>>) -> ListenTogetherState {
    lt.snapshot()
}

#[tauri::command]
async fn listen_together_create(
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> Result<ListenTogetherState, AppError> {
    Ok(lt.inner().create_room(Arc::clone(ctrl.inner())).await?)
}

#[tauri::command]
async fn listen_together_join(
    invite_input: String,
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> Result<ListenTogetherState, AppError> {
    Ok(lt
        .inner()
        .join_room(invite_input, Arc::clone(ctrl.inner()))
        .await?)
}

#[tauri::command]
async fn listen_together_attach(
    ctrl: State<'_, Arc<PlayerController>>,
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> Result<ListenTogetherState, AppError> {
    Ok(lt
        .inner()
        .attach_existing_room(Arc::clone(ctrl.inner()))
        .await?)
}

#[tauri::command]
async fn listen_together_leave(
    lt: State<'_, Arc<ListenTogetherManager>>,
) -> Result<ListenTogetherState, AppError> {
    Ok(lt.inner().leave_room().await)
}

// ---------- Privacy-First Update Checker Commands ----------

#[tauri::command]
fn get_app_version() -> String {
    updater::current_app_version()
}

#[tauri::command]
async fn check_for_updates(
    force: bool,
    guard: State<'_, Arc<GameGuard>>,
) -> Result<Option<updater::UpdateCheckResult>, AppError> {
    Ok(updater::check_for_updates(force, guard.inner()).await?)
}

#[tauri::command]
fn open_release_page(url: String) -> Result<(), AppError> {
    Ok(updater::open_official_release_page(&url)?)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        tray::show_or_recreate_main_window(app);
    }));

    let log_plugin = tauri_plugin_log::Builder::new()
        .targets([
            Target::new(TargetKind::Stderr),
            Target::new(TargetKind::LogDir {
                file_name: Some("idle-music-box".into()),
            }),
        ])
        .max_file_size(2 * 1024 * 1024)
        .rotation_strategy(RotationStrategy::KeepOne)
        .level(log::LevelFilter::Info)
        .level_for("reqwest", log::LevelFilter::Warn)
        .level_for("hyper", log::LevelFilter::Warn)
        .level_for("hyper_util", log::LevelFilter::Warn)
        .level_for("rustls", log::LevelFilter::Warn)
        .level_for("tao", log::LevelFilter::Warn)
        .level_for("wry", log::LevelFilter::Warn)
        .build();

    let app = builder
        .plugin(log_plugin)
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let _ = storage::audio_cache::sweep_stale_part_files();
            let shutdown = ShutdownSignal::new();
            let netease =
                Arc::new(NeteaseClient::new().map_err(|e| std::io::Error::other(e.to_string()))?);
            let qq = Arc::new(QqClient::new().map_err(|e| std::io::Error::other(e.to_string()))?);
            let guard = GameGuard::start(app.handle().clone(), shutdown.clone());
            let initial_settings = guard.get_settings();
            netease.set_preferred_quality(&initial_settings.audio_quality);
            qq.set_preferred_quality(&initial_settings.audio_quality);

            let media_controls = SystemMediaBridge::start(
                app.handle().clone(),
                initial_settings.system_media_controls,
            );
            let controller = PlayerController::new(
                app.handle().clone(),
                Arc::clone(&netease),
                Arc::clone(&qq),
                media_controls,
                shutdown,
                initial_settings.persist_playback_state,
                initial_settings.audio_output_device.clone(),
            )
            .map_err(|e| std::io::Error::other(e.to_string()))?;
            controller.set_crossfade(initial_settings.default_crossfade_secs);

            let listen_together =
                ListenTogetherManager::new(app.handle().clone(), Arc::clone(&netease));

            app.manage(netease);
            app.manage(qq);
            app.manage(Arc::clone(&controller));
            app.manage(listen_together);
            app.manage(guard);
            tray::setup_tray(app.handle())?;
            tray::show_or_recreate_main_window(app.handle());
            controller.sync_tray_tooltip();
            if let Err(e) =
                shortcuts::apply_global_shortcuts(app.handle(), &initial_settings.shortcuts)
            {
                log::warn!("Custom global shortcuts failed ({e}); applying defaults");
                let _ = shortcuts::apply_global_shortcuts(
                    app.handle(),
                    &shortcuts::GlobalShortcutsConfig::default(),
                );
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_player_state,
            add_local_files,
            play_netease_queue,
            play_qq_queue,
            play_personal_fm,
            fm_trash_current,
            set_sleep_timer,
            list_audio_output_devices,
            get_local_track_cover,
            play_next_netease,
            play_next_qq,
            enqueue_netease,
            enqueue_qq,
            remove_from_queue,
            move_queue_item,
            clear_persisted_playback_state,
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
            get_app_settings,
            save_app_settings,
            import_custom_wallpaper,
            get_custom_wallpaper,
            clear_custom_wallpaper,
            extract_cover_palette,
            get_platform_info,
            take_startup_warnings,
            get_cache_stats,
            clear_audio_cache,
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
            netease_search_all,
            netease_subscribed_albums,
            netease_album_detail,
            netease_artist_detail,
            netease_lyric,
            netease_user_record,
            netease_scrobble_status,
            qq_qr_init,
            qq_qr_check,
            qq_wx_qr_init,
            qq_wx_qr_check,
            qq_account,
            qq_logout,
            qq_user_playlists,
            qq_featured_playlists,
            qq_playlist_detail,
            qq_subscribed_albums,
            qq_album_detail,
            qq_artist_detail,
            qq_search_all,
            qq_lyric,
            qq_toplists,
            qq_toplist_detail,
            qq_like_track,
            qq_playlist_add_track,
            qq_playlist_remove_track,
            qq_daily_tracks,
            qq_fav_playlist,
            qq_fav_album,
            listen_together_state,
            listen_together_create,
            listen_together_join,
            listen_together_attach,
            listen_together_leave,
            get_app_version,
            check_for_updates,
            open_release_page,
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
        RunEvent::ExitRequested { api, code, .. } if code.is_none() => {
            api.prevent_exit();
        }
        RunEvent::Exit => {
            if let Some(guard) = app_handle.try_state::<Arc<GameGuard>>() {
                guard.shutdown();
            }
            if let Some(lt) = app_handle.try_state::<Arc<ListenTogetherManager>>() {
                lt.shutdown();
            }
            if let Some(ctrl) = app_handle.try_state::<Arc<PlayerController>>() {
                ctrl.shutdown();
            }
        }
        #[cfg(target_os = "macos")]
        RunEvent::Reopen {
            has_visible_windows,
            ..
        } if !has_visible_windows => {
            tray::show_or_recreate_main_window(app_handle);
        }
        _ => {}
    });
}
