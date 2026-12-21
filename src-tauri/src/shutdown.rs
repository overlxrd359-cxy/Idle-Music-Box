use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

/// Lightweight cooperative shutdown coordinator shared by background threads and tasks.
#[derive(Clone)]
pub struct ShutdownSignal {
    flag: Arc<AtomicBool>,
}

impl ShutdownSignal {
    pub fn new() -> Self {
        Self {
            flag: Arc::new(AtomicBool::new(false)),
        }
    }

    pub fn trigger(&self) {
        self.flag.store(true, Ordering::SeqCst);
    }

    pub fn is_triggered(&self) -> bool {
        self.flag.load(Ordering::Relaxed)
    }
}

impl Default for ShutdownSignal {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shutdown_signal_transitions_atomically() {
        let sig = ShutdownSignal::new();
        let clone = sig.clone();
        assert!(!sig.is_triggered());
        assert!(!clone.is_triggered());

        sig.trigger();
        assert!(sig.is_triggered());
        assert!(clone.is_triggered());
    }
}
