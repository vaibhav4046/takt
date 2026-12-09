//! Takt Runtime Action Authorization & Safe-Set Projection
//!
//! Implements Barak Or (May 2026), "Silent Failures in Physical AI: A Literature
//! Review of Runtime Action Authorization for Autonomous Systems" (arXiv:2606.00090),
//! combined with Lui Sha (2001) Simplex HAC fallback and seL4 capability ACL checks.
//!
//! ZERO unsafe code. ZERO heap allocation. Pure integer fixed-point arithmetic.

#![forbid(unsafe_code)]

use crate::simplex::{emit_hac_baseline, is_sensor_stale};

pub const TAKT_MAX_ACTION_DIM: usize = 8;

pub const TAKT_VERDICT_AUTHORIZED: u32 = 0;
pub const TAKT_VERDICT_PROJECTED: u32 = 1;
pub const TAKT_VERDICT_SIMPLEX_HAC: u32 = 2;
pub const TAKT_VERDICT_BLOCKED: u32 = 3;

pub const TAKT_REASON_NONE: u32 = 0;
pub const TAKT_REASON_BOX_CLAMP: u32 = 1 << 0;
pub const TAKT_REASON_RATE_CLAMP: u32 = 1 << 1;
pub const TAKT_REASON_STALE_EPOCH: u32 = 1 << 2;
pub const TAKT_REASON_OOD_INPUT: u32 = 1 << 3;
pub const TAKT_REASON_DEADLINE_OVERRUN: u32 = 1 << 4;
pub const TAKT_REASON_ACL_DENIED: u32 = 1 << 7;
pub const TAKT_REASON_UNCERTAINTY_HIT: u32 = 1 << 8;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct TaktGuardPolicy {
    pub slot_id: u32,
    pub action_dim: u32,
    pub max_sensor_age_us: u32,
    pub ood_abs_sum_limit: u32,
    pub allowed_policy_uid: u32,
    pub deadline_budget_us: u32,
    pub action_min_milli: [i32; TAKT_MAX_ACTION_DIM],
    pub action_max_milli: [i32; TAKT_MAX_ACTION_DIM],
    pub uncertainty_margin_milli: [i32; TAKT_MAX_ACTION_DIM],
    pub max_rate_delta_milli: [i32; TAKT_MAX_ACTION_DIM],
    pub hac_safe_action_milli: [i32; TAKT_MAX_ACTION_DIM],
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct TaktRustGuardInput {
    pub action_dim: u32,
    pub sensor_age_us: u32,
    pub input_abs_sum: u32,
    pub elapsed_infer_us: u32,
    pub client_uid: u32,
    pub has_prev_action: u32,
    pub proposed_milli: [i32; TAKT_MAX_ACTION_DIM],
    pub prev_authorized_milli: [i32; TAKT_MAX_ACTION_DIM],
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct TaktRustGuardOutput {
    pub verdict: u32,
    pub reason_mask: u32,
    pub robust_margin_q_milli: i32,
    pub authorized_milli: [i32; TAKT_MAX_ACTION_DIM],
}

/// Explicit capability ACL verification (seL4 zero-ambient-authority principle).
/// Returns 1 if caller_uid is authorized to mutate safety policy, 0 otherwise.
pub fn check_policy_write_acl(policy: &TaktGuardPolicy, caller_uid: u32) -> i32 {
    if caller_uid == 0 || caller_uid == policy.allowed_policy_uid {
        1
    } else {
        0
    }
}

/// Evaluates conservative worst-case safety margin q_t(a_t), robust authorization
/// indicator G_rob(a_t) = I[q_t(a_t) <= 0], continuous safe-set projection
/// Pi_{A_safe}(a_t), and Simplex HAC fallback.
pub fn eval_guard(policy: &TaktGuardPolicy, input: &TaktRustGuardInput) -> TaktRustGuardOutput {
    let mut out = TaktRustGuardOutput {
        verdict: TAKT_VERDICT_AUTHORIZED,
        reason_mask: TAKT_REASON_NONE,
        robust_margin_q_milli: i32::MIN,
        authorized_milli: [0; TAKT_MAX_ACTION_DIM],
    };

    let dim = (policy.action_dim as usize).min(input.action_dim as usize).min(TAKT_MAX_ACTION_DIM);
    if dim == 0 {
        out.verdict = TAKT_VERDICT_BLOCKED;
        return out;
    }

    // 1. Silent physical-AI failure gates -> atomic Simplex HAC switch
    let mut hard_fault_mask: u32 = 0;
    if is_sensor_stale(input.sensor_age_us, policy.max_sensor_age_us) {
        hard_fault_mask |= TAKT_REASON_STALE_EPOCH;
    }
    if policy.ood_abs_sum_limit > 0 && input.input_abs_sum > policy.ood_abs_sum_limit {
        hard_fault_mask |= TAKT_REASON_OOD_INPUT;
    }
    if policy.deadline_budget_us > 0 && input.elapsed_infer_us > policy.deadline_budget_us {
        hard_fault_mask |= TAKT_REASON_DEADLINE_OVERRUN;
    }

    if hard_fault_mask != 0 {
        out.verdict = TAKT_VERDICT_SIMPLEX_HAC;
        out.reason_mask = hard_fault_mask;
        out.robust_margin_q_milli = i32::MAX;
        emit_hac_baseline(&policy.hac_safe_action_milli, &mut out.authorized_milli, dim);
        return out;
    }

    // 2. Conservative worst-case authorization q_t(a_t) & safe-set projection Pi_{A_safe}(a_t)
    let mut max_q: i32 = i32::MIN;
    let mut projected = false;
    let mut reason_mask: u32 = TAKT_REASON_NONE;

    for j in 0..dim {
        let prop = input.proposed_milli[j];
        let raw_min = policy.action_min_milli[j];
        let raw_max = policy.action_max_milli[j];
        let u_margin = policy.uncertainty_margin_milli[j].max(0);

        // Conservative inner safe interval shrunk by state uncertainty set U_t
        let eff_min = raw_min.saturating_add(u_margin);
        let eff_max = raw_max.saturating_sub(u_margin);

        if eff_min > eff_max {
            // Infeasible safety envelope -> fall back to verified Simplex HAC
            out.verdict = TAKT_VERDICT_SIMPLEX_HAC;
            out.reason_mask = TAKT_REASON_UNCERTAINTY_HIT;
            out.robust_margin_q_milli = eff_min.saturating_sub(eff_max);
            emit_hac_baseline(&policy.hac_safe_action_milli, &mut out.authorized_milli, dim);
            return out;
        }

        // Compute worst-case constraint violation c_k(a_t, s) over U_t
        let low_viol = eff_min.saturating_sub(prop);
        let high_viol = prop.saturating_sub(eff_max);
        let mut q_j = low_viol.max(high_viol);

        // Intersect with slew-rate safe set if previous authorized command exists
        let mut lo_bound = eff_min;
        let mut hi_bound = eff_max;
        if input.has_prev_action != 0 && policy.max_rate_delta_milli[j] > 0 {
            let prev = input.prev_authorized_milli[j];
            let delta = policy.max_rate_delta_milli[j];
            let rate_lo = prev.saturating_sub(delta);
            let rate_hi = prev.saturating_add(delta);

            let rate_viol = (rate_lo.saturating_sub(prop)).max(prop.saturating_sub(rate_hi));
            if rate_viol > q_j {
                q_j = rate_viol;
            }
            if rate_viol > 0 {
                reason_mask |= TAKT_REASON_RATE_CLAMP;
            }
            lo_bound = lo_bound.max(rate_lo);
            hi_bound = hi_bound.min(rate_hi);
        }

        if q_j > max_q {
            max_q = q_j;
        }

        if lo_bound > hi_bound {
            // Disjoint box & slew-rate constraints -> Simplex HAC
            out.verdict = TAKT_VERDICT_SIMPLEX_HAC;
            out.reason_mask = reason_mask | TAKT_REASON_RATE_CLAMP | TAKT_REASON_BOX_CLAMP;
            out.robust_margin_q_milli = q_j.max(1);
            emit_hac_baseline(&policy.hac_safe_action_milli, &mut out.authorized_milli, dim);
            return out;
        }

        // Exact Euclidean safe-set projection onto hyperrectangle [lo_bound, hi_bound]
        let clamped = prop.clamp(lo_bound, hi_bound);
        if clamped != prop {
            projected = true;
            if prop < raw_min || prop > raw_max {
                reason_mask |= TAKT_REASON_BOX_CLAMP;
            } else if prop < eff_min || prop > eff_max {
                reason_mask |= TAKT_REASON_UNCERTAINTY_HIT;
            }
        }
        out.authorized_milli[j] = clamped;
    }

    out.robust_margin_q_milli = max_q;
    if projected || max_q > 0 {
        out.verdict = TAKT_VERDICT_PROJECTED;
        out.reason_mask = reason_mask;
    } else {
        out.verdict = TAKT_VERDICT_AUTHORIZED;
        out.reason_mask = TAKT_REASON_NONE;
    }
    out
}
