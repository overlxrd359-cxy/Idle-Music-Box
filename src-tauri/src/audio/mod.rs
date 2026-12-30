pub mod decoder;
pub mod devices;
pub mod engine;
pub mod metadata;
pub mod resampler;

pub use devices::{list_output_devices, AudioOutputDeviceInfo};
pub use engine::{AudioCommand, AudioEnergy, AudioEngine, AudioEvent, PreloadTarget};
pub use metadata::{extract_local_track_cover_data_url, probe_local_track_metadata};

/// Domain error emitted by the self-contained `audio` module (keeps `audio/` free of
/// crate-internal dependencies while allowing `AppError` to classify audio failures by type).
#[derive(Debug, Clone, thiserror::Error, PartialEq, Eq)]
#[error("{0}")]
pub struct AudioError(pub String);
