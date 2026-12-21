use std::collections::HashSet;
use std::sync::Arc;

use anyhow::Result;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::error::AppError;
use crate::state::PlayerController;
use crate::tray;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GlobalShortcutsConfig {
    #[serde(default = "default_play_pause")]
    pub play_pause: String,
    #[serde(default = "default_next_track")]
    pub next_track: String,
    #[serde(default = "default_prev_track")]
    pub prev_track: String,
    #[serde(default = "default_toggle_stealth")]
    pub toggle_stealth: String,
}

fn default_play_pause() -> String {
    "Alt+Shift+P".to_string()
}

fn default_next_track() -> String {
    "Alt+Shift+ArrowRight".to_string()
}

fn default_prev_track() -> String {
    "Alt+Shift+ArrowLeft".to_string()
}

fn default_toggle_stealth() -> String {
    "Alt+Shift+H".to_string()
}

impl Default for GlobalShortcutsConfig {
    fn default() -> Self {
        Self {
            play_pause: default_play_pause(),
            next_track: default_next_track(),
            prev_track: default_prev_track(),
            toggle_stealth: default_toggle_stealth(),
        }
    }
}

/// Parse a human-readable shortcut combo such as `"Alt+Shift+P"`, `"Ctrl+Alt+ArrowRight"`, `"F8"`.
pub fn parse_shortcut_str(raw: &str) -> Result<Shortcut> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::InvalidInput("快捷键不能为空".into()).into());
    }

    let mut mods = Modifiers::empty();
    let mut key_code: Option<Code> = None;

    for token in trimmed.split('+').map(str::trim).filter(|s| !s.is_empty()) {
        match token.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => mods |= Modifiers::CONTROL,
            "alt" | "option" => mods |= Modifiers::ALT,
            "shift" => mods |= Modifiers::SHIFT,
            "meta" | "super" | "cmd" | "command" | "win" => mods |= Modifiers::SUPER,
            other => {
                if key_code.is_some() {
                    return Err(AppError::InvalidInput(format!("快捷键包含多个主键：{raw}")).into());
                }
                key_code = Some(parse_key_code(other).ok_or_else(|| {
                    AppError::InvalidInput(format!(
                        "不支持的按键：{token}（请使用字母、数字、方向键或功能键）"
                    ))
                })?);
            }
        }
    }

    let code = key_code.ok_or_else(|| AppError::InvalidInput(format!("快捷键缺少主键：{raw}")))?;
    let is_fn_key = matches!(
        code,
        Code::F1
            | Code::F2
            | Code::F3
            | Code::F4
            | Code::F5
            | Code::F6
            | Code::F7
            | Code::F8
            | Code::F9
            | Code::F10
            | Code::F11
            | Code::F12
    );
    if mods.is_empty() && !is_fn_key {
        return Err(AppError::InvalidInput(format!(
            "全局快捷键「{raw}」至少需要搭配一个修饰键（Alt / Ctrl / Shift / Super）或使用 F1–F12"
        ))
        .into());
    }

    let opt_mods = if mods.is_empty() { None } else { Some(mods) };
    Ok(Shortcut::new(opt_mods, code))
}

fn parse_key_code(token: &str) -> Option<Code> {
    match token {
        "a" | "keya" => Some(Code::KeyA),
        "b" | "keyb" => Some(Code::KeyB),
        "c" | "keyc" => Some(Code::KeyC),
        "d" | "keyd" => Some(Code::KeyD),
        "e" | "keye" => Some(Code::KeyE),
        "f" | "keyf" => Some(Code::KeyF),
        "g" | "keyg" => Some(Code::KeyG),
        "h" | "keyh" => Some(Code::KeyH),
        "i" | "keyi" => Some(Code::KeyI),
        "j" | "keyj" => Some(Code::KeyJ),
        "k" | "keyk" => Some(Code::KeyK),
        "l" | "keyl" => Some(Code::KeyL),
        "m" | "keym" => Some(Code::KeyM),
        "n" | "keyn" => Some(Code::KeyN),
        "o" | "keyo" => Some(Code::KeyO),
        "p" | "keyp" => Some(Code::KeyP),
        "q" | "keyq" => Some(Code::KeyQ),
        "r" | "keyr" => Some(Code::KeyR),
        "s" | "keys" => Some(Code::KeyS),
        "t" | "keyt" => Some(Code::KeyT),
        "u" | "keyu" => Some(Code::KeyU),
        "v" | "keyv" => Some(Code::KeyV),
        "w" | "keyw" => Some(Code::KeyW),
        "x" | "keyx" => Some(Code::KeyX),
        "y" | "keyy" => Some(Code::KeyY),
        "z" | "keyz" => Some(Code::KeyZ),
        "0" | "digit0" => Some(Code::Digit0),
        "1" | "digit1" => Some(Code::Digit1),
        "2" | "digit2" => Some(Code::Digit2),
        "3" | "digit3" => Some(Code::Digit3),
        "4" | "digit4" => Some(Code::Digit4),
        "5" | "digit5" => Some(Code::Digit5),
        "6" | "digit6" => Some(Code::Digit6),
        "7" | "digit7" => Some(Code::Digit7),
        "8" | "digit8" => Some(Code::Digit8),
        "9" | "digit9" => Some(Code::Digit9),
        "arrowup" | "up" => Some(Code::ArrowUp),
        "arrowdown" | "down" => Some(Code::ArrowDown),
        "arrowleft" | "left" => Some(Code::ArrowLeft),
        "arrowright" | "right" => Some(Code::ArrowRight),
        "space" => Some(Code::Space),
        "bracketleft" | "[" => Some(Code::BracketLeft),
        "bracketright" | "]" => Some(Code::BracketRight),
        "minus" | "-" => Some(Code::Minus),
        "equal" | "=" => Some(Code::Equal),
        "comma" | "," => Some(Code::Comma),
        "period" | "." => Some(Code::Period),
        "slash" | "/" => Some(Code::Slash),
        "f1" => Some(Code::F1),
        "f2" => Some(Code::F2),
        "f3" => Some(Code::F3),
        "f4" => Some(Code::F4),
        "f5" => Some(Code::F5),
        "f6" => Some(Code::F6),
        "f7" => Some(Code::F7),
        "f8" => Some(Code::F8),
        "f9" => Some(Code::F9),
        "f10" => Some(Code::F10),
        "f11" => Some(Code::F11),
        "f12" => Some(Code::F12),
        _ => None,
    }
}

pub struct ParsedShortcuts {
    pub play_pause: Shortcut,
    pub next_track: Shortcut,
    pub prev_track: Shortcut,
    pub toggle_stealth: Shortcut,
}

/// Validate all 4 custom global shortcuts and ensure none collide with each other.
pub fn validate_shortcuts_config(cfg: &GlobalShortcutsConfig) -> Result<ParsedShortcuts> {
    let play_pause = parse_shortcut_str(&cfg.play_pause)?;
    let next_track = parse_shortcut_str(&cfg.next_track)?;
    let prev_track = parse_shortcut_str(&cfg.prev_track)?;
    let toggle_stealth = parse_shortcut_str(&cfg.toggle_stealth)?;

    let mut seen = HashSet::new();
    for (label, sc) in [
        ("播放/暂停", play_pause),
        ("下一首", next_track),
        ("上一首", prev_track),
        ("潜行/唤出窗口", toggle_stealth),
    ] {
        if !seen.insert(sc) {
            return Err(AppError::InvalidInput(format!(
                "快捷键冲突：「{label}」与其他全局快捷键重复"
            ))
            .into());
        }
    }

    Ok(ParsedShortcuts {
        play_pause,
        next_track,
        prev_track,
        toggle_stealth,
    })
}

/// Unregister any previous global shortcuts and apply the validated user config + hardware media keys.
pub fn apply_global_shortcuts(app: &AppHandle, cfg: &GlobalShortcutsConfig) -> Result<()> {
    let parsed = validate_shortcuts_config(cfg)?;
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();

    let sc_play = parsed.play_pause;
    let sc_next = parsed.next_track;
    let sc_prev = parsed.prev_track;
    let sc_stealth = parsed.toggle_stealth;

    // Hardware media keys remain active in Stealth Mode regardless of custom combos.
    let media_play = Shortcut::new(None, Code::MediaPlayPause);
    let media_next = Shortcut::new(None, Code::MediaTrackNext);
    let media_prev = Shortcut::new(None, Code::MediaTrackPrevious);

    for sc in [
        sc_play, sc_next, sc_prev, sc_stealth, media_play, media_next, media_prev,
    ] {
        let _ = gs.on_shortcut(sc, move |app_handle, shortcut, event| {
            if event.state != ShortcutState::Pressed {
                return;
            }
            if let Some(ctrl) = app_handle.try_state::<Arc<PlayerController>>() {
                if shortcut == &sc_play || shortcut == &media_play {
                    ctrl.inner().toggle_play();
                    ctrl.emit_state_if_window_alive(app_handle);
                } else if shortcut == &sc_next || shortcut == &media_next {
                    ctrl.inner().next_track();
                    ctrl.emit_state_if_window_alive(app_handle);
                } else if shortcut == &sc_prev || shortcut == &media_prev {
                    ctrl.inner().prev_track();
                    ctrl.emit_state_if_window_alive(app_handle);
                } else if shortcut == &sc_stealth {
                    if app_handle
                        .get_webview_window(tray::MAIN_WINDOW_LABEL)
                        .is_some()
                    {
                        tray::enter_stealth_mode(app_handle);
                    } else {
                        tray::show_or_recreate_main_window(app_handle);
                    }
                }
            }
        });
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_default_and_custom_shortcuts_and_rejects_bare_letters() {
        let def = GlobalShortcutsConfig::default();
        assert!(validate_shortcuts_config(&def).is_ok());
        assert!(parse_shortcut_str("Ctrl+Alt+Space").is_ok());
        assert!(parse_shortcut_str("F9").is_ok());
        assert!(parse_shortcut_str("P").is_err());
        assert!(parse_shortcut_str("Alt+Shift").is_err());
    }

    #[test]
    fn detects_duplicate_shortcut_conflicts() {
        let dup = GlobalShortcutsConfig {
            play_pause: "Alt+Shift+P".into(),
            next_track: "Alt+Shift+P".into(),
            ..Default::default()
        };
        assert!(validate_shortcuts_config(&dup).is_err());
    }
}
