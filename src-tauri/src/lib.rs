mod audio;
mod state;
mod tray;

use std::sync::Arc;

use state::{PlayMode, PlayerController, PlayerSnapshot};
use tauri::{AppHandle, Manager, RunEvent, State, WindowEvent};

#[tauri::command]
fn get_player_state(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.snapshot()
}

#[tauri::command]
fn add_local_files(
    paths: Vec<String>,
    ctrl: State<'_, Arc<PlayerController>>,
) -> PlayerSnapshot {
    ctrl.add_local_files(paths)
}

#[tauri::command]
fn play_index(index: usize, ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.play_index(index, true)
}

#[tauri::command]
fn toggle_play(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.toggle_play()
}

#[tauri::command]
fn next_track(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.next_track()
}

#[tauri::command]
fn prev_track(ctrl: State<'_, Arc<PlayerController>>) -> PlayerSnapshot {
    ctrl.prev_track()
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
    ctrl.set_play_mode(mode)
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let controller = PlayerController::new(app.handle().clone())
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e.to_string()))?;
            app.manage(controller);
            tray::setup_tray(app.handle())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_player_state,
            add_local_files,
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
