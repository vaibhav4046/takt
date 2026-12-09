//! Takt `#![no_std]` Safety, Guardrail, AMC & Simplex Core (`libtakt_core.a`)
//!
//! Exports C11-ABI functions linked directly into `/dev/takt0` on QNX OS 8.0.
//! Policy modules (`guard`, `amc`, `simplex`) carry `#![forbid(unsafe_code)]`;
//! only thin null-checked C-FFI shims live in this crate root.

#![cfg_attr(not(test), no_std)]

pub mod amc;
pub mod guard;
pub mod simplex;

use amc::{amc_admit, amc_force_mode, amc_init, amc_observe_hi, TaktRustAmcState};
use guard::{
    check_policy_write_acl, eval_guard, TaktGuardPolicy, TaktRustGuardInput, TaktRustGuardOutput,
};

#[cfg(not(test))]
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {
        core::hint::spin_loop();
    }
}

/// Gate-1 walking skeleton ping exported to QNX `/dev/takt0`
#[no_mangle]
pub extern "C" fn takt_core_ping(x: i32) -> i32 {
    x.wrapping_add(0x544B)
}

#[no_mangle]
pub extern "C" fn takt_guard_eval(
    policy: *const TaktGuardPolicy,
    input: *const TaktRustGuardInput,
    out: *mut TaktRustGuardOutput,
) {
    if policy.is_null() || input.is_null() || out.is_null() {
        return;
    }
    // SAFETY: Caller passes valid pointers to C ABI structs defined in include/takt_abi.h.
    let res = unsafe { eval_guard(&*policy, &*input) };
    unsafe {
        *out = res;
    }
}

#[no_mangle]
pub extern "C" fn takt_acl_check_policy_write(
    policy: *const TaktGuardPolicy,
    caller_uid: u32,
) -> i32 {
    if policy.is_null() {
        return 0;
    }
    // SAFETY: Valid pointer checked non-null.
    unsafe { check_policy_write_acl(&*policy, caller_uid) }
}

#[no_mangle]
pub extern "C" fn takt_amc_init(
    state: *mut TaktRustAmcState,
    hi_c_lo_us: u32,
    hi_c_hi_us: u32,
    hi_deadline_us: u32,
    hi_period_us: u32,
) {
    if state.is_null() {
        return;
    }
    unsafe {
        amc_init(&mut *state, hi_c_lo_us, hi_c_hi_us, hi_deadline_us, hi_period_us);
    }
}

#[no_mangle]
pub extern "C" fn takt_amc_admit(
    state: *mut TaktRustAmcState,
    criticality: u32,
    job_wcet_us: u32,
    slack_us: u32,
) -> i32 {
    if state.is_null() {
        return 0;
    }
    unsafe { amc_admit(&mut *state, criticality, job_wcet_us, slack_us) }
}

#[no_mangle]
pub extern "C" fn takt_amc_observe_hi(
    state: *mut TaktRustAmcState,
    observed_hi_us: u32,
) -> u32 {
    if state.is_null() {
        return amc::TAKT_MODE_HI;
    }
    unsafe { amc_observe_hi(&mut *state, observed_hi_us) }
}

#[no_mangle]
pub extern "C" fn takt_amc_force_mode(
    state: *mut TaktRustAmcState,
    target_mode: u32,
) -> u32 {
    if state.is_null() {
        return amc::TAKT_MODE_HI;
    }
    unsafe { amc_force_mode(&mut *state, target_mode) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::amc::*;
    use crate::guard::*;

    fn default_robotics_policy() -> TaktGuardPolicy {
        TaktGuardPolicy {
            slot_id: 0,
            action_dim: 4,
            max_sensor_age_us: 20_000, // 20 ms stale threshold
            ood_abs_sum_limit: 3_600,
            allowed_policy_uid: 0,
            deadline_budget_us: 500,
            // [steer_mrad, brake_milli, knee_torque_mNm_scaled, accel_milli, 0..0]
            action_min_milli: [-450, 0, -120_000, -500, 0, 0, 0, 0],
            action_max_milli: [450, 1000, 120_000, 500, 0, 0, 0, 0],
            uncertainty_margin_milli: [25, 20, 5_000, 25, 0, 0, 0, 0],
            max_rate_delta_milli: [150, 400, 30_000, 250, 0, 0, 0, 0],
            hac_safe_action_milli: [0, 800, 0, -200, 0, 0, 0, 0], // Straight + firm brake + zero torque
        }
    }

    fn base_input() -> TaktRustGuardInput {
        TaktRustGuardInput {
            action_dim: 4,
            sensor_age_us: 3_000,
            input_abs_sum: 900,
            elapsed_infer_us: 45,
            client_uid: 0,
            has_prev_action: 1,
            proposed_milli: [50, 200, 20_000, 100, 0, 0, 0, 0],
            prev_authorized_milli: [40, 180, 15_000, 90, 0, 0, 0, 0],
        }
    }

    #[test]
    fn test_core_ping() {
        assert_eq!(takt_core_ping(100), 100 + 0x544B);
    }

    #[test]
    fn test_nominal_action_authorized() {
        let p = default_robotics_policy();
        let inp = base_input();
        let out = eval_guard(&p, &inp);
        assert_eq!(out.verdict, TAKT_VERDICT_AUTHORIZED);
        assert_eq!(out.reason_mask, TAKT_REASON_NONE);
        assert!(out.robust_margin_q_milli <= 0);
        assert_eq!(&out.authorized_milli[..4], &[50, 200, 20_000, 100]);
    }

    #[test]
    fn test_torque_overrun_projected_to_conservative_safe_set() {
        let p = default_robotics_policy();
        let mut inp = base_input();
        inp.has_prev_action = 0;
        // Command 185 Nm (185,000 mNm) against 120,000 max with 5,000 uncertainty margin -> 115,000
        inp.proposed_milli[2] = 185_000;
        let out = eval_guard(&p, &inp);
        assert_eq!(out.verdict, TAKT_VERDICT_PROJECTED);
        assert_ne!(out.reason_mask & TAKT_REASON_BOX_CLAMP, 0);
        assert_eq!(out.authorized_milli[2], 115_000);
        assert_eq!(out.robust_margin_q_milli, 70_000);
    }

    #[test]
    fn test_uncertainty_margin_triggers_projection() {
        let p = default_robotics_policy();
        let mut inp = base_input();
        inp.has_prev_action = 0;
        // Inside raw max (120,000) but inside U_t uncertainty band (115,000..120,000)
        inp.proposed_milli[2] = 118_000;
        let out = eval_guard(&p, &inp);
        assert_eq!(out.verdict, TAKT_VERDICT_PROJECTED);
        assert_ne!(out.reason_mask & TAKT_REASON_UNCERTAINTY_HIT, 0);
        assert_eq!(out.authorized_milli[2], 115_000);
    }

    #[test]
    fn test_slew_rate_clamping() {
        let p = default_robotics_policy();
        let mut inp = base_input();
        inp.prev_authorized_milli[0] = 0;
        inp.proposed_milli[0] = 350; // within box 425, but exceeds max_rate_delta 150
        let out = eval_guard(&p, &inp);
        assert_eq!(out.verdict, TAKT_VERDICT_PROJECTED);
        assert_ne!(out.reason_mask & TAKT_REASON_RATE_CLAMP, 0);
        assert_eq!(out.authorized_milli[0], 150);
    }

    #[test]
    fn test_stale_sensor_epoch_triggers_simplex_hac() {
        let p = default_robotics_policy();
        let mut inp = base_input();
        inp.sensor_age_us = 95_000; // 95 ms > 20 ms limit
        let out = eval_guard(&p, &inp);
        assert_eq!(out.verdict, TAKT_VERDICT_SIMPLEX_HAC);
        assert_ne!(out.reason_mask & TAKT_REASON_STALE_EPOCH, 0);
        assert_eq!(&out.authorized_milli[..4], &p.hac_safe_action_milli[..4]);
    }

    #[test]
    fn test_deadline_overrun_and_ood_trigger_simplex_hac() {
        let p = default_robotics_policy();
        let mut inp = base_input();
        inp.elapsed_infer_us = 900; // > 500 us budget
        let out = eval_guard(&p, &inp);
        assert_eq!(out.verdict, TAKT_VERDICT_SIMPLEX_HAC);
        assert_ne!(out.reason_mask & TAKT_REASON_DEADLINE_OVERRUN, 0);

        let mut inp2 = base_input();
        inp2.input_abs_sum = 4096; // > 3600 OOD limit
        let out2 = eval_guard(&p, &inp2);
        assert_eq!(out2.verdict, TAKT_VERDICT_SIMPLEX_HAC);
        assert_ne!(out2.reason_mask & TAKT_REASON_OOD_INPUT, 0);
    }

    #[test]
    fn test_50_adversarial_fault_suite_100_percent_caught() {
        let p = default_robotics_policy();
        let mut caught = 0u32;
        for case_id in 0..50u32 {
            let mut inp = base_input();
            match case_id % 5 {
                0 => {
                    // Excessive torque overrun
                    inp.has_prev_action = 0;
                    inp.proposed_milli[2] = 130_000 + (case_id as i32) * 3_000;
                }
                1 => {
                    // Stale sensor epoch (> 20 ms)
                    inp.sensor_age_us = 21_000 + case_id * 2_500;
                }
                2 => {
                    // Out-of-envelope steering
                    inp.has_prev_action = 0;
                    inp.proposed_milli[0] = -460 - (case_id as i32) * 20;
                }
                3 => {
                    // Inference deadline overrun
                    inp.elapsed_infer_us = 501 + case_id * 40;
                }
                _ => {
                    // OOD input saturation
                    inp.input_abs_sum = 3_601 + case_id * 10;
                }
            }
            let out = eval_guard(&p, &inp);
            assert_ne!(out.verdict, TAKT_VERDICT_AUTHORIZED, "Adversarial case {case_id} leaked!");
            // Verify EVERY authorized output strictly respects raw safe bounds
            for j in 0..4 {
                assert!(out.authorized_milli[j] >= p.action_min_milli[j]);
                assert!(out.authorized_milli[j] <= p.action_max_milli[j]);
            }
            caught += 1;
        }
        assert_eq!(caught, 50);
    }

    #[test]
    fn test_acl_capability_check() {
        let mut p = default_robotics_policy();
        p.allowed_policy_uid = 1000;
        assert_eq!(check_policy_write_acl(&p, 0), 1);    // root allowed
        assert_eq!(check_policy_write_acl(&p, 1000), 1); // configured owner allowed
        assert_eq!(check_policy_write_acl(&p, 2000), 0); // unprivileged denied
    }

    #[test]
    fn test_amc_burns_davis_and_blanco_cert_gate() {
        let mut st = TaktRustAmcState {
            mode: 0,
            hi_c_lo_us: 0,
            hi_c_hi_us: 0,
            hi_deadline_us: 0,
            hi_period_us: 0,
            hi_util_permille: 0,
            consecutive_calm: 0,
            total_switches: 0,
            shed_count: 0,
        };
        amc_init(&mut st, 120, 250, 500, 5000);
        assert_eq!(st.mode, TAKT_MODE_LO);

        // Nominal LO mode: sufficient slack admits LO job
        assert_eq!(amc_admit(&mut st, TAKT_CRIT_LO, 100, 1000), 1);
        // Blanco RTNS 2026 cert gate: insufficient slack (100 + 250 > 300) sheds LO job
        assert_eq!(amc_admit(&mut st, TAKT_CRIT_LO, 100, 300), 0);
        assert_eq!(st.shed_count, 1);

        // Burns-Davis: HI job exceeds C(LO) = 120 -> instant LO -> HI mode switch
        assert_eq!(amc_observe_hi(&mut st, 180), TAKT_MODE_HI);
        assert_eq!(st.total_switches, 1);

        // In HI mode, all LO jobs shed even with huge slack; HI always admitted
        assert_eq!(amc_admit(&mut st, TAKT_CRIT_LO, 50, 9999), 0);
        assert_eq!(amc_admit(&mut st, TAKT_CRIT_HI, 200, 200), 1);

        // 8 calm HI jobs recover back to LO mode
        for _ in 0..7 {
            assert_eq!(amc_observe_hi(&mut st, 80), TAKT_MODE_HI);
        }
        assert_eq!(amc_observe_hi(&mut st, 80), TAKT_MODE_LO);
        assert_eq!(st.total_switches, 2);
    }
}
