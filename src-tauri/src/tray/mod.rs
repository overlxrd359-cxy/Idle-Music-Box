use std::sync::Arc;

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::window::Color;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::game_guard::GameGuard;
use crate::netease::ListenTogetherManager;
use crate::state::PlayerController;

pub const MAIN_WINDOW_LABEL: &str = "main";
pub const TRAY_ID: &str = "idle-tray";
pub const DEFAULT_TRAY_TOOLTIP: &str = "Idle Music Box · 潜行极轻音乐盒";

/// Update the system tray hover tooltip on discrete playback changes (zero polling).
pub fn update_tray_tooltip(app: &AppHandle, text: &str) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(text));
    }
}

/// Completely destroy the WebView window to reclaim all browser engine RAM & GPU resources.
/// Audio playback, queue state, and system tray continue uninterrupted in Rust.
pub fn enter_stealth_mode(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(MAIN_WINDOW_LABEL) {
        if let Some(ctrl) = app.try_state::<Arc<PlayerController>>() {
            ctrl.increment_stealth_count();
        }
        let _ = win.destroy();
    }
}

/// Show the main window if alive, or recreate the WebView from scratch and hydrate state.
pub fn show_or_recreate_main_window(app: &AppHandle) {
    if let Some(guard) = app.try_state::<Arc<GameGuard>>() {
        guard.mark_manual_wake();
    }

    if let Some(win) = app.get_webview_window(MAIN_WINDOW_LABEL) {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        if let Some(guard) = app.try_state::<Arc<GameGuard>>() {
            guard.notify_window_alive();
        }
        return;
    }

    let mut builder =
        WebviewWindowBuilder::new(app, MAIN_WINDOW_LABEL, WebviewUrl::App("index.html".into()))
            .title("Idle Music Box")
            .inner_size(1160.0, 760.0)
            .min_inner_size(900.0, 620.0)
            .center()
            .resizable(true)
            .transparent(false)
            .background_color(Color(9, 10, 15, 255));

    #[cfg(target_os = "macos")]
    {
        builder = builder
            .decorations(true)
            .title_bar_style(tauri::TitleBarStyle::Overlay)
            .hidden_title(true);
    }

    #[cfg(not(target_os = "macos"))]
    {
        builder = builder.decorations(false).shadow(true);
    }

    match builder.build() {
        Ok(win) => {
            let _ = win.set_focus();
            if let Some(guard) = app.try_state::<Arc<GameGuard>>() {
                guard.notify_window_alive();
            }
        }
        Err(e) => log::error!("Failed to recreate main WebView window: {e}"),
    }
}

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_i = MenuItem::with_id(app, "show", "打开 Idle Music Box", true, None::<&str>)?;
    let stealth_i = MenuItem::with_id(
        app,
        "stealth",
        "进入潜行模式 (销毁界面)",
        true,
        None::<&str>,
    )?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let toggle_i = MenuItem::with_id(app, "toggle", "播放 / 暂停", true, None::<&str>)?;
    let prev_i = MenuItem::with_id(app, "prev", "上一首", true, None::<&str>)?;
    let next_i = MenuItem::with_id(app, "next", "下一首", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit_i = MenuItem::with_id(app, "quit", "彻底退出", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &show_i, &stealth_i, &sep1, &toggle_i, &prev_i, &next_i, &sep2, &quit_i,
        ],
    )?;

    let mut tray_builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .tooltip(DEFAULT_TRAY_TOOLTIP)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => show_or_recreate_main_window(app),
            "stealth" => enter_stealth_mode(app),
            "toggle" => {
                if let Some(ctrl) = app.try_state::<Arc<PlayerController>>() {
                    ctrl.toggle_play();
                    ctrl.emit_state_if_window_alive(app);
                }
            }
            "prev" => {
                if let Some(ctrl) = app.try_state::<Arc<PlayerController>>() {
                    ctrl.prev_track();
                    ctrl.emit_state_if_window_alive(app);
                }
            }
            "next" => {
                if let Some(ctrl) = app.try_state::<Arc<PlayerController>>() {
                    ctrl.next_track();
                    ctrl.emit_state_if_window_alive(app);
                }
            }
            "quit" => {
                if let Some(lt) = app.try_state::<Arc<ListenTogetherManager>>() {
                    lt.shutdown_sync();
                }
                if let Some(ctrl) = app.try_state::<Arc<PlayerController>>() {
                    ctrl.save_persisted_now();
                }
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_or_recreate_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        tray_builder = tray_builder.icon(icon.clone());
    }

    tray_builder.build(app)?;
    Ok(())
}
