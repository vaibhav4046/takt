//! Takt Adaptive Mixed-Criticality (AMC) & RTNS 2026 Certification Gate
//!
//! Implements:
//!   - Alan Burns & Robert I. Davis (2026, 14th Ed.), "Mixed Criticality Systems":
//!     Dual-criticality HI/LO mode switching — immediately sheds LO jobs when any HI
//!     inference exceeds its nominal C(LO) execution envelope.
//!   - Blanco et al. (RTNS 2026, arXiv:2610.29503):
//!     Deterministic runtime schedulability certification gate separating SRT
//!     throughput optimization from hard real-time safety guarantees.
//!
//! ZERO unsafe code. ZERO heap allocation.

#![forbid(unsafe_code)]

pub const TAKT_CRIT_LO: u32 = 0;
pub const TAKT_CRIT_HI: u32 = 1;

pub const TAKT_MODE_LO: u32 = 0;
pub const TAKT_MODE_HI: u32 = 1;

const CALM_RECOVERY_WINDOW: u32 = 8;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct TaktRustAmcState {
    pub mode: u32,
    pub hi_c_lo_us: u32,
    pub hi_c_hi_us: u32,
    pub hi_deadline_us: u32,
    pub hi_period_us: u32,
    pub hi_util_permille: u32,
    pub consecutive_calm: u32,
    pub total_switches: u32,
    pub shed_count: u32,
}

pub fn amc_init(
    state: &mut TaktRustAmcState,
    hi_c_lo_us: u32,
    hi_c_hi_us: u32,
    hi_deadline_us: u32,
    hi_period_us: u32,
) {
    let period = if hi_period_us == 0 { 5000 } else { hi_period_us };
    let util = ((hi_c_hi_us as u64).saturating_mul(1000) / (period as u64)).min(1000) as u32;
    state.mode = TAKT_MODE_LO;
    state.hi_c_lo_us = hi_c_lo_us;
    state.hi_c_hi_us = hi_c_hi_us.max(hi_c_lo_us);
    state.hi_deadline_us = hi_deadline_us;
    state.hi_period_us = period;
    state.hi_util_permille = util;
    state.consecutive_calm = 0;
    state.total_switches = 0;
    state.shed_count = 0;
}

/// Blanco RTNS 2026 + Burns-Davis Admission Gate.
/// Returns 1 if admitted, 0 if shed.
pub fn amc_admit(
    state: &mut TaktRustAmcState,
    criticality: u32,
    job_wcet_us: u32,
    slack_us: u32,
) -> i32 {
    // HI-criticality jobs are NEVER shed by the admission gate
    if criticality == TAKT_CRIT_HI {
        return 1;
    }

    // Burns-Davis AMC rule: in HI mode, shed all LO inference immediately
    if state.mode == TAKT_MODE_HI {
        state.shed_count = state.shed_count.saturating_add(1);
        return 0;
    }

    // Blanco RTNS 2026 certification gate: ensure remaining slack strictly covers
    // this LO job plus the full worst-case HI execution envelope C(HI)
    let required = job_wcet_us.saturating_add(state.hi_c_hi_us);
    if slack_us < required {
        state.shed_count = state.shed_count.saturating_add(1);
        return 0;
    }

    1
}

/// Observes actual HI execution time and updates AMC operating mode.
/// Returns the resulting operating mode (TAKT_MODE_LO or TAKT_MODE_HI).
pub fn amc_observe_hi(state: &mut TaktRustAmcState, observed_hi_us: u32) -> u32 {
    if observed_hi_us > state.hi_c_lo_us {
        if state.mode != TAKT_MODE_HI {
            state.mode = TAKT_MODE_HI;
            state.total_switches = state.total_switches.saturating_add(1);
        }
        state.consecutive_calm = 0;
    } else if state.mode == TAKT_MODE_HI {
        state.consecutive_calm = state.consecutive_calm.saturating_add(1);
        if state.consecutive_calm >= CALM_RECOVERY_WINDOW {
            state.mode = TAKT_MODE_LO;
            state.consecutive_calm = 0;
            state.total_switches = state.total_switches.saturating_add(1);
        }
    }
    state.mode
}

pub fn amc_force_mode(state: &mut TaktRustAmcState, target_mode: u32) -> u32 {
    let clamped = if target_mode == TAKT_MODE_HI {
        TAKT_MODE_HI
    } else {
        TAKT_MODE_LO
    };
    if state.mode != clamped {
        state.mode = clamped;
        state.total_switches = state.total_switches.saturating_add(1);
    }
    state.consecutive_calm = 0;
    state.mode
}
