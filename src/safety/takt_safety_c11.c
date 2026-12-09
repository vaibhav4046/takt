/*
 * Takt — Strict C11 Safety, Guardrail, AMC & Simplex Core Fallback
 *
 * Bit-identical C11 mirror of core_rust/ (for QNX 8.0 targets where the custom
 * Rust x86_64-pc-nto-qnx800 toolchain is unavailable per docs/SPEC.md Sec. 4).
 *
 * Implements:
 *   - Barak Or (May 2026, arXiv:2606.00090): conservative G_rob & Pi_{A_safe}
 *   - Burns & Davis (2026, 14th Ed.): AMC HI/LO mode switching
 *   - Blanco et al. (RTNS 2026, arXiv:2610.29503): SRT admission cert gate
 *   - Lui Sha (IEEE Software 2001): Simplex HAC atomic fallback
 *   - Klein et al. (SOSP 2009): seL4 capability UID ACL check
 *
 * ZERO malloc/free. ZERO floating-point. Strict -std=c11 -Wall -Wextra -Werror.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#include "takt_abi.h"

#include <limits.h>
#include <string.h>

#define TAKT_AMC_CALM_RECOVERY_WINDOW 8u

static inline int32_t sat_add_i32(int32_t a, int32_t b) {
    int64_t r = (int64_t)a + (int64_t)b;
    if (r > INT32_MAX) return INT32_MAX;
    if (r < INT32_MIN) return INT32_MIN;
    return (int32_t)r;
}

static inline int32_t sat_sub_i32(int32_t a, int32_t b) {
    int64_t r = (int64_t)a - (int64_t)b;
    if (r > INT32_MAX) return INT32_MAX;
    if (r < INT32_MIN) return INT32_MIN;
    return (int32_t)r;
}

static inline void emit_hac_baseline(
    const int32_t hac_safe[TAKT_MAX_ACTION_DIM],
    int32_t dst[TAKT_MAX_ACTION_DIM],
    uint32_t dim
) {
    uint32_t n = (dim < TAKT_MAX_ACTION_DIM) ? dim : TAKT_MAX_ACTION_DIM;
    for (uint32_t j = 0u; j < n; ++j) {
        dst[j] = hac_safe[j];
    }
    for (uint32_t j = n; j < TAKT_MAX_ACTION_DIM; ++j) {
        dst[j] = 0;
    }
}

int32_t takt_core_ping(int32_t x) {
    return (int32_t)((uint32_t)x + 0x544Bu);
}

int32_t takt_acl_check_policy_write(
    const takt_guard_policy_t *policy,
    uint32_t caller_uid
) {
    if (!policy) {
        return 0;
    }
    return (caller_uid == 0u || caller_uid == policy->allowed_policy_uid) ? 1 : 0;
}

void takt_guard_eval(
    const takt_guard_policy_t *policy,
    const takt_rust_guard_input_t *input,
    takt_rust_guard_output_t *out
) {
    if (!policy || !input || !out) {
        return;
    }

    memset(out, 0, sizeof(*out));
    out->verdict = TAKT_VERDICT_AUTHORIZED;
    out->reason_mask = TAKT_REASON_NONE;
    out->robust_margin_q_milli = INT32_MIN;

    uint32_t dim = policy->action_dim;
    if (input->action_dim < dim) dim = input->action_dim;
    if (dim > TAKT_MAX_ACTION_DIM) dim = TAKT_MAX_ACTION_DIM;
    if (dim == 0u) {
        out->verdict = TAKT_VERDICT_BLOCKED;
        return;
    }

    uint32_t hard_fault = 0u;
    if (policy->max_sensor_age_us > 0u && input->sensor_age_us > policy->max_sensor_age_us) {
        hard_fault |= TAKT_REASON_STALE_EPOCH;
    }
    if (policy->ood_abs_sum_limit > 0u && input->input_abs_sum > policy->ood_abs_sum_limit) {
        hard_fault |= TAKT_REASON_OOD_INPUT;
    }
    if (policy->deadline_budget_us > 0u && input->elapsed_infer_us > policy->deadline_budget_us) {
        hard_fault |= TAKT_REASON_DEADLINE_OVERRUN;
    }

    if (hard_fault != 0u) {
        out->verdict = TAKT_VERDICT_SIMPLEX_HAC;
        out->reason_mask = hard_fault;
        out->robust_margin_q_milli = INT32_MAX;
        emit_hac_baseline(policy->hac_safe_action_milli, out->authorized_milli, dim);
        return;
    }

    int32_t max_q = INT32_MIN;
    int projected = 0;
    uint32_t reason_mask = TAKT_REASON_NONE;

    for (uint32_t j = 0u; j < dim; ++j) {
        int32_t prop = input->proposed_milli[j];
        int32_t raw_min = policy->action_min_milli[j];
        int32_t raw_max = policy->action_max_milli[j];
        int32_t u_margin = (policy->uncertainty_margin_milli[j] > 0)
                               ? policy->uncertainty_margin_milli[j]
                               : 0;

        int32_t eff_min = sat_add_i32(raw_min, u_margin);
        int32_t eff_max = sat_sub_i32(raw_max, u_margin);

        if (eff_min > eff_max) {
            out->verdict = TAKT_VERDICT_SIMPLEX_HAC;
            out->reason_mask = TAKT_REASON_UNCERTAINTY_HIT;
            out->robust_margin_q_milli = sat_sub_i32(eff_min, eff_max);
            emit_hac_baseline(policy->hac_safe_action_milli, out->authorized_milli, dim);
            return;
        }

        int32_t low_viol = sat_sub_i32(eff_min, prop);
        int32_t high_viol = sat_sub_i32(prop, eff_max);
        int32_t q_j = (low_viol > high_viol) ? low_viol : high_viol;

        int32_t lo_bound = eff_min;
        int32_t hi_bound = eff_max;
        if (input->has_prev_action != 0u && policy->max_rate_delta_milli[j] > 0) {
            int32_t prev = input->prev_authorized_milli[j];
            int32_t delta = policy->max_rate_delta_milli[j];
            int32_t rate_lo = sat_sub_i32(prev, delta);
            int32_t rate_hi = sat_add_i32(prev, delta);

            int32_t r_lo_v = sat_sub_i32(rate_lo, prop);
            int32_t r_hi_v = sat_sub_i32(prop, rate_hi);
            int32_t rate_viol = (r_lo_v > r_hi_v) ? r_lo_v : r_hi_v;
            if (rate_viol > q_j) q_j = rate_viol;
            if (rate_viol > 0) reason_mask |= TAKT_REASON_RATE_CLAMP;
            if (rate_lo > lo_bound) lo_bound = rate_lo;
            if (rate_hi < hi_bound) hi_bound = rate_hi;
        }

        if (q_j > max_q) max_q = q_j;

        if (lo_bound > hi_bound) {
            out->verdict = TAKT_VERDICT_SIMPLEX_HAC;
            out->reason_mask = reason_mask | TAKT_REASON_RATE_CLAMP | TAKT_REASON_BOX_CLAMP;
            out->robust_margin_q_milli = (q_j > 1) ? q_j : 1;
            emit_hac_baseline(policy->hac_safe_action_milli, out->authorized_milli, dim);
            return;
        }

        int32_t clamped = prop;
        if (clamped < lo_bound) clamped = lo_bound;
        if (clamped > hi_bound) clamped = hi_bound;

        if (clamped != prop) {
            projected = 1;
            if (prop < raw_min || prop > raw_max) {
                reason_mask |= TAKT_REASON_BOX_CLAMP;
            } else if (prop < eff_min || prop > eff_max) {
                reason_mask |= TAKT_REASON_UNCERTAINTY_HIT;
            }
        }
        out->authorized_milli[j] = clamped;
    }

    out->robust_margin_q_milli = max_q;
    if (projected || max_q > 0) {
        out->verdict = TAKT_VERDICT_PROJECTED;
        out->reason_mask = reason_mask;
    } else {
        out->verdict = TAKT_VERDICT_AUTHORIZED;
        out->reason_mask = TAKT_REASON_NONE;
    }
}

void takt_amc_init(
    takt_rust_amc_state_t *state,
    uint32_t hi_c_lo_us,
    uint32_t hi_c_hi_us,
    uint32_t hi_deadline_us,
    uint32_t hi_period_us
) {
    if (!state) return;
    uint32_t period = (hi_period_us == 0u) ? 5000u : hi_period_us;
    uint64_t util = ((uint64_t)hi_c_hi_us * 1000ULL) / (uint64_t)period;
    if (util > 1000ULL) util = 1000ULL;
    state->mode = TAKT_MODE_LO;
    state->hi_c_lo_us = hi_c_lo_us;
    state->hi_c_hi_us = (hi_c_hi_us > hi_c_lo_us) ? hi_c_hi_us : hi_c_lo_us;
    state->hi_deadline_us = hi_deadline_us;
    state->hi_period_us = period;
    state->hi_util_permille = (uint32_t)util;
    state->consecutive_calm = 0u;
    state->total_switches = 0u;
    state->shed_count = 0u;
}

int32_t takt_amc_admit(
    takt_rust_amc_state_t *state,
    uint32_t criticality,
    uint32_t job_wcet_us,
    uint32_t slack_us
) {
    if (!state) return 0;
    if (criticality == TAKT_CRIT_HI) {
        return 1;
    }
    if (state->mode == TAKT_MODE_HI) {
        if (state->shed_count < UINT32_MAX) state->shed_count++;
        return 0;
    }
    uint64_t required = (uint64_t)job_wcet_us + (uint64_t)state->hi_c_hi_us;
    if ((uint64_t)slack_us < required) {
        if (state->shed_count < UINT32_MAX) state->shed_count++;
        return 0;
    }
    return 1;
}

uint32_t takt_amc_observe_hi(
    takt_rust_amc_state_t *state,
    uint32_t observed_hi_us
) {
    if (!state) return TAKT_MODE_HI;
    if (observed_hi_us > state->hi_c_lo_us) {
        if (state->mode != TAKT_MODE_HI) {
            state->mode = TAKT_MODE_HI;
            if (state->total_switches < UINT32_MAX) state->total_switches++;
        }
        state->consecutive_calm = 0u;
    } else if (state->mode == TAKT_MODE_HI) {
        state->consecutive_calm++;
        if (state->consecutive_calm >= TAKT_AMC_CALM_RECOVERY_WINDOW) {
            state->mode = TAKT_MODE_LO;
            state->consecutive_calm = 0u;
            if (state->total_switches < UINT32_MAX) state->total_switches++;
        }
    }
    return state->mode;
}

uint32_t takt_amc_force_mode(
    takt_rust_amc_state_t *state,
    uint32_t target_mode
) {
    if (!state) return TAKT_MODE_HI;
    uint32_t clamped = (target_mode == TAKT_MODE_HI) ? TAKT_MODE_HI : TAKT_MODE_LO;
    if (state->mode != clamped) {
        state->mode = clamped;
        if (state->total_switches < UINT32_MAX) state->total_switches++;
    }
    state->consecutive_calm = 0u;
    return state->mode;
}
