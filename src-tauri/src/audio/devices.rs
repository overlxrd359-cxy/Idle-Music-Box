use anyhow::Result;
use cpal::traits::{DeviceTrait, HostTrait};
use serde::Serialize;

use super::AudioError;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioOutputDeviceInfo {
    pub name: String,
    pub is_default: bool,
}

/// Enumerate available system audio output devices with the default device sorted first.
pub fn list_output_devices() -> Vec<AudioOutputDeviceInfo> {
    let host = cpal::default_host();
    let default_name = host
        .default_output_device()
        .and_then(|dev| dev.name().ok())
        .map(|s| s.trim().to_string());

    let mut devices: Vec<AudioOutputDeviceInfo> = Vec::new();
    if let Ok(iter) = host.output_devices() {
        for dev in iter {
            let Ok(raw_name) = dev.name() else {
                continue;
            };
            let name = raw_name.trim().to_string();
            if name.is_empty() || devices.iter().any(|d| d.name == name) {
                continue;
            }
            let is_default = default_name.as_deref() == Some(name.as_str());
            devices.push(AudioOutputDeviceInfo { name, is_default });
        }
    }

    devices.sort_by(|a, b| b.is_default.cmp(&a.is_default).then(a.name.cmp(&b.name)));
    devices
}

/// Pick the requested output device by name, falling back smoothly to the OS default device.
pub fn resolve_output_device(preferred_name: Option<&str>) -> Result<(cpal::Device, String)> {
    let host = cpal::default_host();

    if let Some(wanted) = preferred_name.map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(iter) = host.output_devices() {
            for dev in iter {
                if let Ok(name) = dev.name() {
                    if name.trim() == wanted {
                        return Ok((dev, name.trim().to_string()));
                    }
                }
            }
        }
        log::warn!(
            "Preferred audio output device '{}' not found; falling back to system default",
            wanted
        );
    }

    let default_dev = host
        .default_output_device()
        .ok_or_else(|| AudioError("未找到可用的音频输出设备".into()))?;
    let resolved_name = default_dev
        .name()
        .unwrap_or_else(|_| "系统默认设备".to_string())
        .trim()
        .to_string();
    Ok((default_dev, resolved_name))
}
