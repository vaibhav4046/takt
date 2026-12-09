//! Takt Simplex Architecture High-Assurance Controller (HAC)
//!
//! Implements Lui Sha (IEEE Software, July 2001), "Using Simplicity to Control Complexity".
//! Provides atomic fallback to a formally auditable deterministic safe baseline whenever
//! the Complex Subsystem (INT8 neural inference) violates timing, freshness, or safety bounds.
//!
//! ZERO unsafe code. ZERO heap allocation.

#![forbid(unsafe_code)]

use crate::guard::TAKT_MAX_ACTION_DIM;

/// Monotonic sensor freshness verifier: rejects stale frames exceeding policy max_sensor_age_us.
#[inline]
pub fn is_sensor_stale(sensor_age_us: u32, max_sensor_age_us: u32) -> bool {
    max_sensor_age_us > 0 && sensor_age_us > max_sensor_age_us
}

/// Atomically writes the verified High-Assurance Controller (HAC) safe command vector.
#[inline]
pub fn emit_hac_baseline(
    hac_safe: &[i32; TAKT_MAX_ACTION_DIM],
    dst: &mut [i32; TAKT_MAX_ACTION_DIM],
    dim: usize,
) {
    let n = dim.min(TAKT_MAX_ACTION_DIM);
    for j in 0..n {
        dst[j] = hac_safe[j];
    }
    for j in n..TAKT_MAX_ACTION_DIM {
        dst[j] = 0;
    }
}
