use std::fs;
use std::path::PathBuf;

use crate::storage::fs::{app_data_dir, write_atomic_private};

use super::types::PersistedPlaybackState;

pub(crate) fn playback_state_path() -> PathBuf {
    app_data_dir().join("playback_state.json")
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
