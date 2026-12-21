use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use crossbeam_channel::{bounded, Sender};
use souvlaki::{
    MediaControlEvent, MediaControls, MediaMetadata, MediaPlayback, MediaPosition, PlatformConfig,
};
use tauri::{AppHandle, Manager};

use crate::state::PlayerController;

#[derive(Debug, Clone)]
pub struct NowPlayingMeta {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub cover_url: Option<String>,
    pub duration_secs: f64,
}

enum MediaCmd {
    SetEnabled(bool),
    UpdateMetadata(NowPlayingMeta),
    UpdatePlayback {
        is_playing: bool,
        position_secs: f64,
    },
    Clear,
    Shutdown,
}

/// Cross-platform OS media controls bridge (Windows SMTC + macOS Now Playing).
///
/// Runs on a dedicated zero-polling worker thread (`idle-media-controls`) so the
/// platform `MediaControls` handle (and on Windows, a hidden `HWND_MESSAGE` window
/// that survives Stealth Mode WebView destruction) is owned and dropped cleanly on
/// one thread with zero `unsafe impl Send/Sync`.
pub struct SystemMediaBridge {
    tx: Sender<MediaCmd>,
    enabled: AtomicBool,
}

impl SystemMediaBridge {
    pub fn start(app: AppHandle, initially_enabled: bool) -> Arc<Self> {
        let (tx, rx) = bounded::<MediaCmd>(64);
        let bridge = Arc::new(Self {
            tx,
            enabled: AtomicBool::new(initially_enabled),
        });

        let _ = thread::Builder::new()
            .name("idle-media-controls".into())
            .spawn(move || {
                run_media_controls_thread(app, rx, initially_enabled);
            });

        bridge
    }

    pub fn set_enabled(&self, enabled: bool) {
        self.enabled.store(enabled, Ordering::Relaxed);
        let _ = self.tx.try_send(MediaCmd::SetEnabled(enabled));
    }

    pub fn update_metadata(&self, meta: NowPlayingMeta) {
        if !self.enabled.load(Ordering::Relaxed) {
            return;
        }
        let _ = self.tx.try_send(MediaCmd::UpdateMetadata(meta));
    }

    pub fn update_playback(&self, is_playing: bool, position_secs: f64) {
        if !self.enabled.load(Ordering::Relaxed) {
            return;
        }
        let _ = self.tx.try_send(MediaCmd::UpdatePlayback {
            is_playing,
            position_secs,
        });
    }

    pub fn clear(&self) {
        let _ = self.tx.try_send(MediaCmd::Clear);
    }

    pub fn shutdown(&self) {
        let _ = self.tx.try_send(MediaCmd::Shutdown);
    }
}

fn sanitize_cover_url(url: Option<&str>) -> Option<&str> {
    let trimmed = url?.trim();
    if trimmed.starts_with("https://") || trimmed.starts_with("http://") {
        Some(trimmed)
    } else {
        None
    }
}

#[cfg(windows)]
struct HiddenSmtcWindow {
    hwnd: *mut std::ffi::c_void,
}

#[cfg(windows)]
impl HiddenSmtcWindow {
    fn create() -> Option<Self> {
        use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
        use windows_sys::Win32::UI::WindowsAndMessaging::{CreateWindowExW, HWND_MESSAGE};

        let class_name: Vec<u16> = "STATIC\0".encode_utf16().collect();
        let window_name: Vec<u16> = "IdleMusicBoxSMTC\0".encode_utf16().collect();

        // SAFETY: Both strings are NUL-terminated UTF-16 slices live for the call duration;
        // `"STATIC"` is a predefined Win32 system class and `HWND_MESSAGE` creates a
        // zero-UI message-only window that remains valid during Stealth Mode.
        let hwnd = unsafe {
            let hinst = GetModuleHandleW(std::ptr::null());
            CreateWindowExW(
                0,
                class_name.as_ptr(),
                window_name.as_ptr(),
                0,
                0,
                0,
                0,
                0,
                HWND_MESSAGE,
                std::ptr::null_mut(),
                hinst,
                std::ptr::null(),
            )
        };
        if hwnd.is_null() {
            None
        } else {
            Some(Self { hwnd })
        }
    }
}

#[cfg(windows)]
impl Drop for HiddenSmtcWindow {
    fn drop(&mut self) {
        use windows_sys::Win32::UI::WindowsAndMessaging::DestroyWindow;
        if !self.hwnd.is_null() {
            // SAFETY: `self.hwnd` was created on this same thread by `CreateWindowExW`.
            unsafe {
                DestroyWindow(self.hwnd);
            }
        }
    }
}

fn run_media_controls_thread(
    app: AppHandle,
    rx: crossbeam_channel::Receiver<MediaCmd>,
    initially_enabled: bool,
) {
    #[cfg(windows)]
    let hidden_win = HiddenSmtcWindow::create();
    #[cfg(windows)]
    let hwnd = hidden_win.as_ref().map(|w| w.hwnd);

    #[cfg(not(windows))]
    let hwnd: Option<*mut std::ffi::c_void> = None;

    let config = PlatformConfig {
        dbus_name: "com.idlemusicbox.app",
        display_name: "Idle Music Box",
        hwnd,
    };

    let mut controls = match MediaControls::new(config) {
        Ok(c) => c,
        Err(e) => {
            log::warn!("System media controls unavailable on this session: {e}");
            return;
        }
    };

    let app_evt = app.clone();
    if let Err(e) = controls.attach(move |event| {
        handle_media_event(&app_evt, event);
    }) {
        log::warn!("Failed to attach OS media controls event handler: {e}");
    }

    let mut enabled = initially_enabled;
    let mut last_meta: Option<NowPlayingMeta> = None;
    let mut last_playing = false;
    let mut last_pos_secs = 0.0f64;

    if !enabled {
        let _ = controls.set_playback(MediaPlayback::Stopped);
        let _ = controls.set_metadata(MediaMetadata::default());
    }

    while let Ok(cmd) = rx.recv() {
        match cmd {
            MediaCmd::Shutdown => {
                let _ = controls.set_playback(MediaPlayback::Stopped);
                let _ = controls.detach();
                break;
            }
            MediaCmd::SetEnabled(next) => {
                enabled = next;
                if !enabled {
                    let _ = controls.set_playback(MediaPlayback::Stopped);
                    let _ = controls.set_metadata(MediaMetadata::default());
                } else if let Some(ref meta) = last_meta {
                    apply_metadata(&mut controls, meta);
                    apply_playback(&mut controls, last_playing, last_pos_secs);
                }
            }
            MediaCmd::Clear => {
                last_meta = None;
                last_playing = false;
                last_pos_secs = 0.0;
                let _ = controls.set_playback(MediaPlayback::Stopped);
                let _ = controls.set_metadata(MediaMetadata::default());
            }
            MediaCmd::UpdateMetadata(meta) => {
                last_meta = Some(meta.clone());
                if enabled {
                    apply_metadata(&mut controls, &meta);
                }
            }
            MediaCmd::UpdatePlayback {
                is_playing,
                position_secs,
            } => {
                last_playing = is_playing;
                last_pos_secs = position_secs;
                if enabled {
                    apply_playback(&mut controls, is_playing, position_secs);
                }
            }
        }
    }
}

fn apply_metadata(controls: &mut MediaControls, meta: &NowPlayingMeta) {
    let duration = if meta.duration_secs > 0.5 && meta.duration_secs.is_finite() {
        Some(Duration::from_secs_f64(meta.duration_secs))
    } else {
        None
    };
    let _ = controls.set_metadata(MediaMetadata {
        title: Some(meta.title.as_str()),
        artist: Some(meta.artist.as_str()),
        album: Some(meta.album.as_str()),
        cover_url: sanitize_cover_url(meta.cover_url.as_deref()),
        duration,
    });
}

fn apply_playback(controls: &mut MediaControls, is_playing: bool, position_secs: f64) {
    let progress = if position_secs.is_finite() && position_secs >= 0.0 {
        Some(MediaPosition(Duration::from_secs_f64(position_secs)))
    } else {
        None
    };
    let playback = if is_playing {
        MediaPlayback::Playing { progress }
    } else {
        MediaPlayback::Paused { progress }
    };
    let _ = controls.set_playback(playback);
}

fn handle_media_event(app: &AppHandle, event: MediaControlEvent) {
    let Some(ctrl) = app.try_state::<Arc<PlayerController>>() else {
        return;
    };
    match event {
        MediaControlEvent::Play => {
            if !ctrl.snapshot().is_playing {
                ctrl.inner().toggle_play();
                ctrl.emit_state_if_window_alive(app);
            }
        }
        MediaControlEvent::Pause | MediaControlEvent::Stop => {
            if ctrl.snapshot().is_playing {
                ctrl.inner().toggle_play();
                ctrl.emit_state_if_window_alive(app);
            }
        }
        MediaControlEvent::Toggle => {
            ctrl.inner().toggle_play();
            ctrl.emit_state_if_window_alive(app);
        }
        MediaControlEvent::Next => {
            ctrl.inner().next_track();
            ctrl.emit_state_if_window_alive(app);
        }
        MediaControlEvent::Previous => {
            ctrl.inner().prev_track();
            ctrl.emit_state_if_window_alive(app);
        }
        MediaControlEvent::SetPosition(MediaPosition(pos)) => {
            ctrl.inner().seek(pos.as_secs_f64());
            ctrl.emit_state_if_window_alive(app);
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_cover_url_allows_http_and_rejects_data_urls() {
        assert_eq!(
            sanitize_cover_url(Some("https://p1.music.126.net/a.jpg")),
            Some("https://p1.music.126.net/a.jpg")
        );
        assert_eq!(sanitize_cover_url(Some("data:image/jpeg;base64,abc")), None);
        assert_eq!(sanitize_cover_url(Some("")), None);
        assert_eq!(sanitize_cover_url(None), None);
    }
}
