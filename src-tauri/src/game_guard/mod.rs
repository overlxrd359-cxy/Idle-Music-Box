use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
#[cfg(target_os = "windows")]
use std::time::Duration;

use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
#[cfg(target_os = "windows")]
use tauri::Manager;

#[cfg(target_os = "windows")]
use crate::tray;

fn default_true() -> bool {
    true
}

fn default_visual_mode() -> String {
    "full".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub auto_stealth_on_game: bool,
    pub detect_fullscreen: bool,
    pub game_processes: Vec<String>,
    pub default_crossfade_secs: f32,
    #[serde(default = "default_true")]
    pub persist_playback_state: bool,
    #[serde(default = "default_visual_mode")]
    pub visual_mode: String,
    /// Opt-in startup update check (strictly FALSE by default: zero silent network requests).
    #[serde(default)]
    pub auto_check_updates: bool,
    /// Last update check timestamp in epoch ms (throttles opt-in auto check to once per 24h).
    #[serde(default)]
    pub last_update_check_ms: u64,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            auto_stealth_on_game: true,
            detect_fullscreen: true,
            game_processes: vec![
                "League of Legends.exe".into(),
                "VALORANT-Win64-Shipping.exe".into(),
                "cs2.exe".into(),
                "Cyberpunk2077.exe".into(),
                "GenshinImpact.exe".into(),
                "StarRail.exe".into(),
                "b1-Win64-Shipping.exe".into(),
                "r5apex.exe".into(),
                "dota2.exe".into(),
                "NarakaBladepoint.exe".into(),
            ],
            default_crossfade_secs: 3.0,
            persist_playback_state: true,
            visual_mode: default_visual_mode(),
            auto_check_updates: false,
            last_update_check_ms: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformInfo {
    pub os: String,
    pub game_guard_supported: bool,
    pub last_auto_stealth_reason: Option<String>,
}

pub struct GameGuard {
    settings: Mutex<AppSettings>,
    last_reason: Mutex<Option<String>>,
}

impl GameGuard {
    pub fn start(app: AppHandle) -> Arc<Self> {
        let initial = load_settings().unwrap_or_default();
        let guard = Arc::new(Self {
            settings: Mutex::new(initial),
            last_reason: Mutex::new(None),
        });

        #[cfg(target_os = "windows")]
        {
            let guard_clone = Arc::clone(&guard);
            std::thread::Builder::new()
                .name("idle-game-guard".into())
                .spawn(move || {
                    let mut was_in_game = false;
                    loop {
                        std::thread::sleep(Duration::from_secs(3));

                        let cfg = guard_clone.settings.lock().clone();
                        if !cfg.auto_stealth_on_game {
                            was_in_game = false;
                            continue;
                        }

                        // Only scan when the main WebView window is actually alive
                        if app.get_webview_window(tray::MAIN_WINDOW_LABEL).is_none() {
                            continue;
                        }

                        let reason = detect_windows_game(&cfg);
                        if let Some(r) = reason {
                            if !was_in_game {
                                log::info!("Game Guard triggered auto-stealth: {r}");
                                *guard_clone.last_reason.lock() = Some(r);
                                tray::enter_stealth_mode(&app);
                                was_in_game = true;
                            }
                        } else {
                            was_in_game = false;
                        }
                    }
                })
                .ok();
        }

        #[cfg(not(target_os = "windows"))]
        let _ = app;

        guard
    }

    pub fn get_settings(&self) -> AppSettings {
        self.settings.lock().clone()
    }

    pub fn update_settings(&self, next: AppSettings) -> AppSettings {
        let mut s = self.settings.lock();
        *s = next.clone();
        let _ = save_settings(&s);
        next
    }

    pub fn platform_info(&self) -> PlatformInfo {
        PlatformInfo {
            os: std::env::consts::OS.to_string(),
            game_guard_supported: cfg!(target_os = "windows"),
            last_auto_stealth_reason: self.last_reason.lock().clone(),
        }
    }
}

fn settings_path() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("idle-music-box");
    let _ = fs::create_dir_all(&dir);
    dir.join("settings.json")
}

fn load_settings() -> anyhow::Result<AppSettings> {
    let text = fs::read_to_string(settings_path())?;
    Ok(serde_json::from_str(&text)?)
}

fn save_settings(settings: &AppSettings) -> anyhow::Result<()> {
    let text = serde_json::to_string_pretty(settings)?;
    fs::write(settings_path(), text)?;
    Ok(())
}

#[cfg(target_os = "windows")]
fn detect_windows_game(cfg: &AppSettings) -> Option<String> {
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_RUNNING_D3D_FULL_SCREEN,
    };

    // 1. Check Direct3D exclusive / fullscreen game state
    if cfg.detect_fullscreen {
        let mut state: i32 = 0;
        let hr = unsafe { SHQueryUserNotificationState(&mut state) };
        if hr == 0 && state == QUNS_RUNNING_D3D_FULL_SCREEN {
            return Some("检测到全屏 Direct3D 游戏".into());
        }
    }

    // 2. Check configured game process list (covers windowed / borderless games)
    if !cfg.game_processes.is_empty() {
        let targets: Vec<String> = cfg
            .game_processes
            .iter()
            .map(|s| s.trim().to_lowercase())
            .filter(|s| !s.is_empty())
            .collect();

        if !targets.is_empty() {
            unsafe {
                let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
                if snap != INVALID_HANDLE_VALUE && !snap.is_null() {
                    let mut entry: PROCESSENTRY32W = std::mem::zeroed();
                    entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
                    if Process32FirstW(snap, &mut entry) != 0 {
                        loop {
                            let len = entry
                                .szExeFile
                                .iter()
                                .position(|&c| c == 0)
                                .unwrap_or(entry.szExeFile.len());
                            let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                            let lower = name.to_lowercase();
                            if targets.iter().any(|t| t == &lower) {
                                CloseHandle(snap);
                                return Some(format!("检测到游戏进程 {name}"));
                            }
                            if Process32NextW(snap, &mut entry) == 0 {
                                break;
                            }
                        }
                    }
                    CloseHandle(snap);
                }
            }
        }
    }

    None
}
