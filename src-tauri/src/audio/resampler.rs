/// Lightweight stateful stereo linear/cubic resampler.
/// Converts arbitrary source sample rates (e.g., 44.1kHz, 96kHz) to the output device rate
/// without fixed-frame buffering latency or EOF boundary stalls.
pub struct StereoResampler {
    src_rate: u32,
    dst_rate: u32,
    step: f64,
    frac: f64,
    /// Interleaved stereo input queue: [L0, R0, L1, R1, ...]
    input: Vec<f32>,
    /// Current read frame index in `input`
    read_frame: usize,
    /// Last output frame for smooth continuity across chunks
    prev_frame: [f32; 2],
}

impl StereoResampler {
    pub fn new(src_rate: u32, dst_rate: u32) -> Self {
        let step = if dst_rate == 0 {
            1.0
        } else {
            src_rate as f64 / dst_rate as f64
        };
        Self {
            src_rate,
            dst_rate,
            step,
            frac: 0.0,
            input: Vec::with_capacity(8192),
            read_frame: 0,
            prev_frame: [0.0, 0.0],
        }
    }

    pub fn reset(&mut self) {
        self.input.clear();
        self.read_frame = 0;
        self.frac = 0.0;
        self.prev_frame = [0.0, 0.0];
    }

    /// Push interleaved stereo samples into the resampler.
    pub fn push_stereo(&mut self, samples: &[f32]) {
        if self.read_frame > 0 {
            let consumed = self.read_frame * 2;
            if consumed >= self.input.len() {
                self.input.clear();
            } else {
                self.input.drain(0..consumed);
            }
            self.read_frame = 0;
        }
        self.input.extend_from_slice(samples);
    }

    /// Pull up to `max_frames` resampled stereo frames into `out` (interleaved L, R).
    /// Returns the number of stereo frames written.
    pub fn pull_stereo(&mut self, out: &mut [f32], max_frames: usize) -> usize {
        let total_in_frames = self.input.len() / 2;
        if total_in_frames == 0 || max_frames == 0 {
            return 0;
        }

        // Fast path: identical sample rate
        if self.src_rate == self.dst_rate {
            let avail = total_in_frames.saturating_sub(self.read_frame);
            let to_copy = avail.min(max_frames);
            let start = self.read_frame * 2;
            let end = start + to_copy * 2;
            out[..to_copy * 2].copy_from_slice(&self.input[start..end]);
            if to_copy > 0 {
                self.prev_frame = [out[(to_copy - 1) * 2], out[(to_copy - 1) * 2 + 1]];
            }
            self.read_frame += to_copy;
            return to_copy;
        }

        let mut written = 0;
        while written < max_frames {
            let idx = self.read_frame;
            // Need at least idx and idx + 1 for linear interpolation
            if idx + 1 >= total_in_frames {
                break;
            }

            let t = self.frac as f32;
            let l0 = self.input[idx * 2];
            let r0 = self.input[idx * 2 + 1];
            let l1 = self.input[(idx + 1) * 2];
            let r1 = self.input[(idx + 1) * 2 + 1];

            // Use 4-point Catmull-Rom when neighbors exist, otherwise linear
            let (l, r) = if idx >= 1 && idx + 2 < total_in_frames {
                let lm1 = self.input[(idx - 1) * 2];
                let rm1 = self.input[(idx - 1) * 2 + 1];
                let l2 = self.input[(idx + 2) * 2];
                let r2 = self.input[(idx + 2) * 2 + 1];
                (
                    catmull_rom(lm1, l0, l1, l2, t),
                    catmull_rom(rm1, r0, r1, r2, t),
                )
            } else {
                (l0 + (l1 - l0) * t, r0 + (r1 - r0) * t)
            };

            out[written * 2] = l;
            out[written * 2 + 1] = r;
            self.prev_frame = [l, r];
            written += 1;

            self.frac += self.step;
            let advance = self.frac.floor() as usize;
            if advance > 0 {
                self.read_frame += advance;
                self.frac -= advance as f64;
            }
        }

        written
    }
}

#[inline]
fn catmull_rom(y0: f32, y1: f32, y2: f32, y3: f32, t: f32) -> f32 {
    let t2 = t * t;
    let t3 = t2 * t;
    0.5 * ((2.0 * y1)
        + (-y0 + y2) * t
        + (2.0 * y0 - 5.0 * y1 + 4.0 * y2 - y3) * t2
        + (-y0 + 3.0 * y1 - 3.0 * y2 + y3) * t3)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identical_rate_fast_path_copies_frames_without_distortion() {
        let mut r = StereoResampler::new(48_000, 48_000);
        let input = [0.25, -0.25, 0.5, -0.5, 0.75, -0.75];
        r.push_stereo(&input);

        let mut out = [0.0f32; 6];
        let frames = r.pull_stereo(&mut out, 3);
        assert_eq!(frames, 3);
        assert_eq!(out, input);
        assert_eq!(r.pull_stereo(&mut out, 3), 0);
    }

    #[test]
    fn resampler_preserves_dc_signal_when_upsampling_and_downsampling() {
        // 44.1kHz -> 48kHz upsample
        let mut up = StereoResampler::new(44_100, 48_000);
        let mut dc_in = Vec::with_capacity(200);
        for _ in 0..100 {
            dc_in.push(0.6);
            dc_in.push(-0.4);
        }
        up.push_stereo(&dc_in);
        let mut out = vec![0.0f32; 300];
        let written = up.pull_stereo(&mut out, 150);
        assert!(written > 100);
        for i in 0..written {
            assert!((out[i * 2] - 0.6).abs() < 1e-4, "L drifted at {i}");
            assert!((out[i * 2 + 1] + 0.4).abs() < 1e-4, "R drifted at {i}");
        }

        // 96kHz -> 48kHz downsample
        let mut down = StereoResampler::new(96_000, 48_000);
        down.push_stereo(&dc_in);
        let mut out_down = vec![0.0f32; 200];
        let written_down = down.pull_stereo(&mut out_down, 100);
        assert!((48..=52).contains(&written_down));
        for i in 0..written_down {
            assert!((out_down[i * 2] - 0.6).abs() < 1e-4);
            assert!((out_down[i * 2 + 1] + 0.4).abs() < 1e-4);
        }
    }

    #[test]
    fn reset_clears_buffered_state() {
        let mut r = StereoResampler::new(44_100, 48_000);
        r.push_stereo(&[0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
        r.reset();
        let mut out = [0.0f32; 8];
        assert_eq!(r.pull_stereo(&mut out, 4), 0);
    }

    #[test]
    fn catmull_rom_interpolates_endpoints_accurately() {
        assert!((catmull_rom(0.0, 1.0, 2.0, 3.0, 0.0) - 1.0).abs() < 1e-6);
        assert!((catmull_rom(0.0, 1.0, 2.0, 3.0, 1.0) - 2.0).abs() < 1e-6);
        assert!((catmull_rom(0.0, 1.0, 2.0, 3.0, 0.5) - 1.5).abs() < 1e-6);
    }
}
