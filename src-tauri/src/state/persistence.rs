use std::fs;
use std::path::PathBuf;

use crate::netease::session_store::write_atomic_private;

use super::types::PersistedPlaybackState;

pub(crate) fn playback_state_path() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("idle-music-box");
    if let Err(e) = fs::create_dir_all(&dir) {
        log::warn!("Failed to create playback state dir: {e}");
    }
    dir.join("playback_state.json")
}

pub(crate) fn load_persisted_state() -> anyhow::Result<PersistedPlaybackState> {
    let text = fs::read_to_string(playback_state_path())?;
    Ok(serde_json::from_str(&text)?)
}

pub(crate) fn save_persisted_state(payload: &PersistedPlaybackState) {
    match serde_json::to_vec(payload) {
        Ok(bytes) => {
            if let Err(e) = write_atomic_private(&playback_state_path(), &bytes) {
                log::warn!("Failed to persist playback state atomically: {e}");
            }
        }
        Err(e) => log::warn!("Failed to serialize playback state: {e}"),
    }
}

pub(crate) fn remove_persisted_state() {
    let path = playback_state_path();
    if path.exists() {
        if let Err(e) = fs::remove_file(&path) {
            log::warn!("Failed to delete persisted playback state: {e}");
        }
    }
}
