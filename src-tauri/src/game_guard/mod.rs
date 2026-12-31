use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
#[cfg(target_os = "windows")]
use std::time::Duration;

use parking_lot::{Condvar, Mutex};
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
#[cfg(target_os = "windows")]
use tauri::Manager;

use crate::shortcuts::GlobalShortcutsConfig;
use crate::shutdown::ShutdownSignal;
#[cfg(target_os = "windows")]
use crate::tray;

fn default_true() -> bool {
    true
}

fn default_visual_mode() -> String {
    "full".to_string()
}

fn default_audio_quality() -> String {
    "exhigh".to_string()
}

fn default_theme_preset() -> String {
    "aurora".to_string()
}

fn default_wallpaper_dim() -> f32 {
    0.52
}

fn default_wallpaper_blur() -> f32 {
    8.0
}

fn default_holiday_decor_mode() -> String {
    "auto".to_string()
}

fn default_player_bar_style() -> String {
    "classic".to_string()
}

fn default_crossfade_secs() -> f32 {
    3.0
}

fn default_lyrics_stage_style() -> String {
    "editorial".to_string()
}

fn default_glass_opacity() -> f32 {
    0.42
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub auto_stealth_on_game: bool,
    pub detect_fullscreen: bool,
    pub game_processes: Vec<String>,
    #[serde(default = "default_crossfade_secs")]
    pub default_crossfade_secs: f32,
    #[serde(default = "default_true")]
    pub persist_playback_state: bool,
    #[serde(default = "default_visual_mode")]
    pub visual_mode: String,
    /// Opt-in aurora audio reactivity (strictly FALSE by default for calm visuals).
    #[serde(default)]
    pub aurora_audio_reactive: bool,
    /// Preferred NetEase audio quality (`standard` | `exhigh` | `lossless` | `hires`).
    #[serde(default = "default_audio_quality")]
    pub audio_quality: String,
    /// Visual theme preset (`aurora` | `vinyl_obsidian` | `album_glow` | `matte_slate` | `custom_wallpaper`).
    #[serde(default = "default_theme_preset")]
    pub theme_preset: String,
    /// Custom wallpaper dark scrim opacity (0.15..=0.85).
    #[serde(default = "default_wallpaper_dim")]
    pub wallpaper_dim: f32,
    /// Custom wallpaper Gaussian blur radius in px (0.0..=28.0).
    #[serde(default = "default_wallpaper_blur")]
    pub wallpaper_blur: f32,
    /// Accent color extracted from wallpaper or chosen manually (`#rrggbb`).
    #[serde(default)]
    pub wallpaper_accent: Option<String>,
    /// Seasonal holiday decoration mode (`auto` [Dec 20–Jan 3] | `always` | `off`).
    #[serde(default = "default_holiday_decor_mode")]
    pub holiday_decor_mode: String,
    /// Independent toggle for holiday snowfall Canvas particles (0fps when unfocused/lite).
    #[serde(default = "default_true")]
    pub holiday_snow_enabled: bool,
    /// Independent toggle for the in-window "小uu" music pet (enabled by default; 0 MB / 0% GPU in Stealth Mode).
    #[serde(default = "default_true")]
    pub pet_enabled: bool,
    /// Bottom PlayerBar layout style (`classic` | `floating` | `vinyl`).
    #[serde(default = "default_player_bar_style")]
    pub player_bar_style: String,
    /// Full-screen Lyrics Stage layout style (`editorial` | `vinyl` | `focus` | `coverflow`).
    #[serde(default = "default_lyrics_stage_style")]
    pub lyrics_stage_style: String,
    /// Translucent frosted glass opacity for top bar, floating player island & queue drawer (0.15..=0.95).
    #[serde(default = "default_glass_opacity")]
    pub glass_opacity: f32,
    /// Last application version acknowledged by the user in the What's New dialog (local only).
    #[serde(default)]
    pub last_seen_version: Option<String>,
    /// Preferred audio output device name (`None` = follow OS default device).
    #[serde(default)]
    pub audio_output_device: Option<String>,
    /// Publish Now Playing metadata & accept OS media center controls (Windows SMTC / macOS Now Playing).
    #[serde(default = "default_true")]
    pub system_media_controls: bool,
    /// Customizable global keyboard shortcuts (work in fullscreen games & Stealth Mode).
    #[serde(default)]
    pub shortcuts: GlobalShortcutsConfig,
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
            aurora_audio_reactive: false,
            audio_quality: default_audio_quality(),
            theme_preset: default_theme_preset(),
            wallpaper_dim: default_wallpaper_dim(),
            wallpaper_blur: default_wallpaper_blur(),
            wallpaper_accent: None,
            holiday_decor_mode: default_holiday_decor_mode(),
            holiday_snow_enabled: true,
            pet_enabled: true,
            player_bar_style: default_player_bar_style(),
            lyrics_stage_style: default_lyrics_stage_style(),
            glass_opacity: default_glass_opacity(),
            last_seen_version: None,
            audio_output_device: None,
            system_media_controls: true,
            shortcuts: GlobalShortcutsConfig::default(),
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

/// Pure state transition for one Game Guard polling tick (unit-testable across all OSes).
#[cfg(any(target_os = "windows", test))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct GuardTickState {
    pub was_in_game: bool,
    pub manual_wake_override: bool,
}

#[cfg(any(target_os = "windows", test))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GuardAction {
    None,
    TriggerAutoStealth,
}

#[cfg(any(target_os = "windows", test))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GuardLoopMode {
    Exit,
    ParkUntilNotified,
    PollAfterInterval,
}

#[cfg(any(target_os = "windows", test))]
pub fn evaluate_guard_loop_mode(
    auto_stealth_enabled: bool,
    window_alive: bool,
    shutdown_triggered: bool,
) -> GuardLoopMode {
    if shutdown_triggered {
        GuardLoopMode::Exit
    } else if !auto_stealth_enabled || !window_alive {
        GuardLoopMode::ParkUntilNotified
    } else {
        GuardLoopMode::PollAfterInterval
    }
}

#[cfg(any(target_os = "windows", test))]
pub fn evaluate_guard_step(
    state: GuardTickState,
    game_detected: bool,
) -> (GuardTickState, GuardAction) {
    if game_detected {
        if state.manual_wake_override {
            // Respect user's explicit wake-up during the current game session.
            (
                GuardTickState {
                    was_in_game: true,
                    manual_wake_override: true,
                },
                GuardAction::None,
            )
        } else if !state.was_in_game {
            (
                GuardTickState {
                    was_in_game: true,
                    manual_wake_override: false,
                },
                GuardAction::TriggerAutoStealth,
            )
        } else {
            (state, GuardAction::None)
        }
    } else {
        // No game active: re-arm auto-stealth for the next game session.
        (
            GuardTickState {
                was_in_game: false,
                manual_wake_override: false,
            },
            GuardAction::None,
        )
    }
}

pub struct GameGuard {
    settings: Mutex<AppSettings>,
    settings_cvar: Condvar,
    last_reason: Mutex<Option<String>>,
    manual_wake_override: AtomicBool,
    shutdown: ShutdownSignal,
}

impl GameGuard {
    pub fn start(app: AppHandle, shutdown: ShutdownSignal) -> Arc<Self> {
        let initial = load_settings().unwrap_or_default();
        let guard = Arc::new(Self {
            settings: Mutex::new(initial),
            settings_cvar: Condvar::new(),
            last_reason: Mutex::new(None),
            manual_wake_override: AtomicBool::new(false),
            shutdown,
        });

        #[cfg(target_os = "windows")]
        {
            let guard_clone = Arc::clone(&guard);
            std::thread::Builder::new()
                .name("idle-game-guard".into())
                .spawn(move || {
                    let mut was_in_game = false;
                    loop {
                        if guard_clone.shutdown.is_triggered() {
                            break;
                        }
                        let cfg = {
                            let mut s = guard_clone.settings.lock();
                            // Park with zero wakeups while auto-stealth is off OR main window is in Stealth Mode.
                            loop {
                                let window_alive =
                                    app.get_webview_window(tray::MAIN_WINDOW_LABEL).is_some();
                                match evaluate_guard_loop_mode(
                                    s.auto_stealth_on_game,
                                    window_alive,
                                    guard_clone.shutdown.is_triggered(),
                                ) {
                                    GuardLoopMode::Exit => break,
                                    GuardLoopMode::ParkUntilNotified => {
                                        if !s.auto_stealth_on_game {
                                            was_in_game = false;
                                            guard_clone
                                                .manual_wake_override
                                                .store(false, Ordering::Release);
                                        }
                                        guard_clone.settings_cvar.wait(&mut s);
                                    }
                                    GuardLoopMode::PollAfterInterval => {
                                        // Wait up to 3s on condvar so shutdown/disable wakes in 0ms.
                                        guard_clone
                                            .settings_cvar
                                            .wait_for(&mut s, Duration::from_secs(3));
                                        break;
                                    }
                                }
                            }
                            if guard_clone.shutdown.is_triggered() {
                                break;
                            }
                            if !s.auto_stealth_on_game
                                || app.get_webview_window(tray::MAIN_WINDOW_LABEL).is_none()
                            {
                                continue;
                            }
                            s.clone()
                        };

                        let reason = detect_windows_game(&cfg);
                        let manual = guard_clone.manual_wake_override.load(Ordering::Acquire);
                        let (next_state, action) = evaluate_guard_step(
                            GuardTickState {
                                was_in_game,
                                manual_wake_override: manual,
                            },
                            reason.is_some(),
                        );

                        was_in_game = next_state.was_in_game;
                        guard_clone
                            .manual_wake_override
                            .store(next_state.manual_wake_override, Ordering::Release);

                        if action == GuardAction::TriggerAutoStealth {
                            if let Some(r) = reason {
                                log::info!("Game Guard triggered auto-stealth: {r}");
                                *guard_clone.last_reason.lock() = Some(r);
                                tray::enter_stealth_mode(&app);
                            }
                        }
                    }
                })
                .ok();
        }

        #[cfg(not(target_os = "windows"))]
        let _ = app;

        guard
    }

    /// Called whenever the user explicitly opens or wakes the main window (tray click,
    /// global hotkey, or re-launching the desktop shortcut). Prevents Game Guard from
    /// immediately kicking the window back into stealth while the current game is running.
    pub fn mark_manual_wake(&self) {
        self.manual_wake_override.store(true, Ordering::Release);
    }

    /// Wake the Game Guard condvar once the main WebView window is alive again.
    pub fn notify_window_alive(&self) {
        self.settings_cvar.notify_one();
    }

    pub fn get_settings(&self) -> AppSettings {
        self.settings.lock().clone()
    }

    pub fn update_settings(&self, mut next: AppSettings) -> AppSettings {
        next.glass_opacity = if next.glass_opacity.is_finite() {
            next.glass_opacity.clamp(0.15, 0.95)
        } else {
            default_glass_opacity()
        };
        let mut s = self.settings.lock();
        *s = next.clone();
        if let Err(e) = save_settings(&s) {
            log::warn!("Failed to persist app settings: {e}");
        }
        self.settings_cvar.notify_one();
        next
    }

    /// Persist crossfade duration changes made directly from the PlayerBar / LyricsStage popover
    /// so `0.0s` (or any custom duration) survives app restarts and subsequent settings saves.
    pub fn set_default_crossfade(&self, seconds: f32) -> f32 {
        let clamped = if seconds.is_finite() {
            seconds.clamp(0.0, 8.0)
        } else {
            default_crossfade_secs()
        };
        let mut s = self.settings.lock();
        if (s.default_crossfade_secs - clamped).abs() > f32::EPSILON {
            s.default_crossfade_secs = clamped;
            if let Err(e) = save_settings(&s) {
                log::warn!("Failed to persist crossfade setting: {e}");
            }
        }
        clamped
    }

    pub fn shutdown(&self) {
        self.shutdown.trigger();
        self.settings_cvar.notify_all();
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
    crate::storage::fs::app_data_dir().join("settings.json")
}

fn load_settings() -> anyhow::Result<AppSettings> {
    load_settings_from(&settings_path())
}

fn load_settings_from(path: &Path) -> anyhow::Result<AppSettings> {
    let text = fs::read_to_string(path)?;
    Ok(serde_json::from_str(&text)?)
}

fn save_settings(settings: &AppSettings) -> anyhow::Result<()> {
    save_settings_to(&settings_path(), settings)
}

fn save_settings_to(path: &Path, settings: &AppSettings) -> anyhow::Result<()> {
    let text = serde_json::to_string_pretty(settings)?;
    crate::storage::fs::write_atomic_private(path, text.as_bytes())?;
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
        // SAFETY: `&mut state` is a valid, aligned out-pointer for `SHQueryUserNotificationState`
        // for the duration of this synchronous Win32 call.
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
            // SAFETY: `CreateToolhelp32Snapshot` returns a valid handle or `INVALID_HANDLE_VALUE`;
            // `PROCESSENTRY32W` is zero-initialized with `dwSize` set per Win32 contract, and `snap`
            // is always closed via `CloseHandle` on every exit path.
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn guard_triggers_stealth_on_new_game_but_respects_manual_wake() {
        let init = GuardTickState {
            was_in_game: false,
            manual_wake_override: false,
        };

        // 1. Game starts while window is open -> triggers auto-stealth once
        let (s1, act1) = evaluate_guard_step(init, true);
        assert_eq!(act1, GuardAction::TriggerAutoStealth);
        assert!(s1.was_in_game);

        // 2. Subsequent tick while same game runs -> does not re-trigger
        let (_s2, act2) = evaluate_guard_step(s1, true);
        assert_eq!(act2, GuardAction::None);

        // 3. User entered stealth manually before game (was_in_game=false), then wakes window during game
        let manual_woke = GuardTickState {
            was_in_game: false,
            manual_wake_override: true,
        };
        let (s3, act3) = evaluate_guard_step(manual_woke, true);
        assert_eq!(act3, GuardAction::None);
        assert!(s3.was_in_game);
        assert!(s3.manual_wake_override);

        // 4. Game exits -> override clears and auto-stealth re-arms
        let (s4, act4) = evaluate_guard_step(s3, false);
        assert_eq!(act4, GuardAction::None);
        assert!(!s4.was_in_game);
        assert!(!s4.manual_wake_override);

        // 5. Next game starts -> auto-stealth triggers cleanly again
        let (_, act5) = evaluate_guard_step(s4, true);
        assert_eq!(act5, GuardAction::TriggerAutoStealth);
    }

    #[test]
    fn default_settings_disable_audio_reactive_aurora_and_auto_update() {
        let s = AppSettings::default();
        assert!(!s.aurora_audio_reactive);
        assert!(!s.auto_check_updates);
        assert_eq!(s.holiday_decor_mode, "auto");
        assert!(s.holiday_snow_enabled);
        assert!(s.pet_enabled);
        assert_eq!(s.player_bar_style, "classic");
        assert_eq!(s.lyrics_stage_style, "editorial");
    }

    #[test]
    fn legacy_settings_json_without_holiday_fields_deserializes_with_defaults() {
        let legacy = r#"{
            "autoStealthOnGame": true,
            "detectFullscreen": true,
            "gameProcesses": ["cs2.exe"],
            "defaultCrossfadeSecs": 3.0
        }"#;
        let parsed: AppSettings = serde_json::from_str(legacy).expect("valid legacy settings");
        assert_eq!(parsed.holiday_decor_mode, "auto");
        assert!(parsed.holiday_snow_enabled);
        assert!(parsed.pet_enabled);
        assert_eq!(parsed.player_bar_style, "classic");
        assert_eq!(parsed.lyrics_stage_style, "editorial");
    }

    #[test]
    fn zero_crossfade_round_trips_through_persisted_settings_without_reverting() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join("settings.json");

        let s = AppSettings {
            default_crossfade_secs: 0.0,
            glass_opacity: 0.24,
            ..Default::default()
        };
        save_settings_to(&path, &s).unwrap();

        let reloaded = load_settings_from(&path).unwrap();
        assert_eq!(reloaded.default_crossfade_secs, 0.0);
        assert!((reloaded.glass_opacity - 0.24).abs() < 1e-6);
    }

    #[test]
    fn guard_loop_mode_parks_when_disabled_or_in_stealth_and_exits_on_shutdown() {
        assert_eq!(
            evaluate_guard_loop_mode(true, true, true),
            GuardLoopMode::Exit
        );
        assert_eq!(
            evaluate_guard_loop_mode(false, true, false),
            GuardLoopMode::ParkUntilNotified
        );
        assert_eq!(
            evaluate_guard_loop_mode(true, false, false),
            GuardLoopMode::ParkUntilNotified
        );
        assert_eq!(
            evaluate_guard_loop_mode(true, true, false),
            GuardLoopMode::PollAfterInterval
        );
    }
}
