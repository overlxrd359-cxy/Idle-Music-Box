use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

const FADE_OUT_WINDOW_SECS: f64 = 3.0;
const MAX_SLEEP_MINUTES: u32 = 240;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SleepTimerMode {
    Off,
    Countdown,
    AfterTrack,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum SleepTimerTickAction {
    None,
    /// Apply temporary linear fade-out multiplier (`0.0..=1.0`) to user volume during final 3 seconds.
    FadeVolume {
        multiplier: f32,
    },
    /// Countdown expired: pause playback, restore original user volume, and reset timer to Off.
    TriggerPause {
        restore_volume: f32,
    },
}

pub struct SleepTimerState {
    mode: SleepTimerMode,
    deadline: Option<Instant>,
    saved_volume: Option<f32>,
}

impl SleepTimerState {
    pub fn new() -> Self {
        Self {
            mode: SleepTimerMode::Off,
            deadline: None,
            saved_volume: None,
        }
    }

    pub fn mode(&self) -> SleepTimerMode {
        self.mode
    }

    pub fn set_off(&mut self) -> Option<f32> {
        self.mode = SleepTimerMode::Off;
        self.deadline = None;
        self.saved_volume.take()
    }

    pub fn set_countdown_minutes(&mut self, minutes: u32, now: Instant) -> Option<f32> {
        let clamped = minutes.clamp(1, MAX_SLEEP_MINUTES);
        self.mode = SleepTimerMode::Countdown;
        self.deadline = Some(now + Duration::from_secs(clamped as u64 * 60));
        self.saved_volume.take()
    }

    pub fn set_after_track(&mut self) -> Option<f32> {
        self.mode = SleepTimerMode::AfterTrack;
        self.deadline = None;
        self.saved_volume.take()
    }

    pub fn remaining_secs(&self, now: Instant) -> Option<u64> {
        if self.mode != SleepTimerMode::Countdown {
            return None;
        }
        let deadline = self.deadline?;
        if deadline <= now {
            Some(0)
        } else {
            Some(deadline.saturating_duration_since(now).as_secs().max(1))
        }
    }

    /// Evaluate sleep countdown state on each ticker iteration.
    pub fn tick(&mut self, now: Instant, current_volume: f32) -> SleepTimerTickAction {
        if self.mode != SleepTimerMode::Countdown {
            return SleepTimerTickAction::None;
        }
        let Some(deadline) = self.deadline else {
            self.mode = SleepTimerMode::Off;
            return SleepTimerTickAction::None;
        };

        if now >= deadline {
            let restore = self.saved_volume.take().unwrap_or(current_volume);
            self.mode = SleepTimerMode::Off;
            self.deadline = None;
            return SleepTimerTickAction::TriggerPause {
                restore_volume: restore,
            };
        }

        let rem = deadline.saturating_duration_since(now).as_secs_f64();
        if rem <= FADE_OUT_WINDOW_SECS {
            let base = *self.saved_volume.get_or_insert(current_volume);
            let mult = (rem / FADE_OUT_WINDOW_SECS).clamp(0.0, 1.0) as f32;
            return SleepTimerTickAction::FadeVolume {
                multiplier: (base * mult).clamp(0.0, 1.0),
            };
        }

        SleepTimerTickAction::None
    }

    /// Returns `true` if `AfterTrack` mode is armed and should pause at the current track's end.
    pub fn consume_after_track_trigger(&mut self) -> bool {
        if self.mode == SleepTimerMode::AfterTrack {
            self.mode = SleepTimerMode::Off;
            self.deadline = None;
            self.saved_volume = None;
            true
        } else {
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn countdown_fades_over_final_three_seconds_and_restores_volume_on_trigger() {
        let start = Instant::now();
        let mut timer = SleepTimerState::new();
        timer.set_countdown_minutes(1, start);
        assert_eq!(timer.mode(), SleepTimerMode::Countdown);
        assert_eq!(timer.remaining_secs(start), Some(60));

        // 30s in: no action
        assert_eq!(
            timer.tick(start + Duration::from_secs(30), 0.8),
            SleepTimerTickAction::None
        );

        // 58.5s in (1.5s remaining): half volume fade
        match timer.tick(start + Duration::from_millis(58_500), 0.8) {
            SleepTimerTickAction::FadeVolume { multiplier } => {
                assert!((multiplier - 0.4).abs() < 0.02);
            }
            other => panic!("expected FadeVolume, got {other:?}"),
        }

        // 60s in: trigger pause and restore original 0.8 volume
        assert_eq!(
            timer.tick(start + Duration::from_secs(60), 0.1),
            SleepTimerTickAction::TriggerPause {
                restore_volume: 0.8
            }
        );
        assert_eq!(timer.mode(), SleepTimerMode::Off);
        assert_eq!(timer.remaining_secs(start + Duration::from_secs(61)), None);
    }

    #[test]
    fn after_track_triggers_once_and_resets_to_off() {
        let mut timer = SleepTimerState::new();
        timer.set_after_track();
        assert_eq!(timer.mode(), SleepTimerMode::AfterTrack);
        assert!(timer.consume_after_track_trigger());
        assert_eq!(timer.mode(), SleepTimerMode::Off);
        assert!(!timer.consume_after_track_trigger());
    }
}
