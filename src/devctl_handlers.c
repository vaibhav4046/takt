/*
 * Takt (/dev/takt0) — QNX 8.0 io_devctl() & io_close_ocb() Handlers
 *
 * Enforces:
 *   - ConnectClientInfoExt() kernel-verified caller PID/UID/GID identity
 *   - UID ACL protection on DCMD_TAKT_SET_POLICY & DCMD_TAKT_FORCE_MODE
 *   - Burns-Davis AMC HI/LO admission + Blanco RTNS 2026 slack certification
 *   - Zero-allocation INT8 inference + #![no_std] Rust / C11 safety core
 *   - Monotonic slog2 + TraceEvent audit logging
 *   - Automatic SHM slot reclamation on client crash (slay -9)
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifdef __QNXNTO__
#define _QNX_SOURCE
#else
#define _POSIX_C_SOURCE 200809L
#endif

#include "takt_internal.h"

#include <errno.h>
#include <stdlib.h>
#include <string.h>

#ifdef __QNXNTO__
#include <sys/neutrino.h>
#endif

void takt_init_default_policies(takt_state_t *st) {
    for (uint32_t s = 0u; s < TAKT_MAX_SLOTS; ++s) {
        takt_guard_policy_t *p = &st->policies[s];
        memset(p, 0, sizeof(*p));
        p->slot_id = s;
        p->action_dim = 4u;
        p->max_sensor_age_us = 20000u;    /* 20 ms stale epoch threshold */
        p->ood_abs_sum_limit = 3600u;     /* Max L1 norm on 32x int8 inputs */
        p->allowed_policy_uid = 0u;       /* Root-only policy mutation by default */
        p->deadline_budget_us = 5000u;    /* 5 ms QEMU-safe default; CLI tightens per target */

        /* Default safe envelope: [steer_mrad, brake_milli, knee_torque_mNm, accel_milli] */
        p->action_min_milli[0] = -450;    p->action_max_milli[0] = 450;
        p->action_min_milli[1] = 0;       p->action_max_milli[1] = 1000;
        p->action_min_milli[2] = -120000; p->action_max_milli[2] = 120000;
        p->action_min_milli[3] = -500;    p->action_max_milli[3] = 500;

        p->uncertainty_margin_milli[0] = 25;
        p->uncertainty_margin_milli[1] = 20;
        p->uncertainty_margin_milli[2] = 5000;
        p->uncertainty_margin_milli[3] = 25;

        p->max_rate_delta_milli[0] = 250;
        p->max_rate_delta_milli[1] = 600;
        p->max_rate_delta_milli[2] = 50000;
        p->max_rate_delta_milli[3] = 400;

        /* Sha (2001) Simplex HAC verified safe baseline: straight + firm brake + 0 torque */
        p->hac_safe_action_milli[0] = 0;
        p->hac_safe_action_milli[1] = 800;
        p->hac_safe_action_milli[2] = 0;
        p->hac_safe_action_milli[3] = -200;
    }
}

void takt_execute_bounded_infer(
    takt_state_t *st,
    uid_t client_uid,
    takt_infer_msg_t *msg,
    const int8_t *input_ptr,
    uint32_t input_len
) {
    uint64_t c_start = takt_now_cycles();
    msg->status = TAKT_OK;
    msg->verdict = TAKT_VERDICT_BLOCKED;
    msg->reason_mask = TAKT_REASON_NONE;

    if (msg->slot_id >= TAKT_MAX_SLOTS || !st->slots[msg->slot_id].loaded) {
        msg->status = TAKT_ERR_NO_MODEL;
        msg->amc_mode_after = st->amc.mode;
        return;
    }

    takt_engine_slot_t *slot = &st->slots[msg->slot_id];
    const takt_guard_policy_t *pol = &st->policies[msg->slot_id];

    /* 1. Burns-Davis AMC + Blanco RTNS 2026 admission certification gate */
    uint32_t job_wcet = (msg->criticality == TAKT_CRIT_HI) ? slot->hdr.wcet_hi_us : slot->hdr.wcet_lo_us;
    uint32_t slack_us = (st->amc.mode == TAKT_MODE_HI) ? 0u : st->amc.hi_deadline_us;
    if (!takt_amc_admit(&st->amc, msg->criticality, job_wcet, slack_us)) {
        msg->status = TAKT_ERR_SHED_LO;
        msg->verdict = TAKT_VERDICT_BLOCKED;
        msg->reason_mask = (st->amc.mode == TAKT_MODE_HI) ? TAKT_REASON_AMC_SHED_LO : TAKT_REASON_CERT_DENIED;
        msg->amc_mode_after = st->amc.mode;
        msg->cycles_total = takt_now_cycles() - c_start;
        msg->latency_ns = takt_cycles_to_ns(st, msg->cycles_total);
        msg->audit_seq = ++st->audit_seq;
        takt_telemetry_record(st, msg);
        takt_trace_marker(0x10u, msg->slot_id, msg->reason_mask);
        return;
    }

    /* 2. Compute input L1 norm for OOD detection (pure integer) */
    uint32_t abs_sum = 0u;
    for (uint32_t i = 0u; i < input_len; ++i) {
        int32_t v = (int32_t)input_ptr[i];
        abs_sum += (uint32_t)(v < 0 ? -v : v);
    }

    /* 3. Zero-allocation INT8 inference (Jacob et al. + TFLite Micro) */
    int8_t out_q8[TAKT_MAX_OUTPUT_DIM];
    int32_t proposed[TAKT_MAX_ACTION_DIM];
    memset(proposed, 0, sizeof(proposed));
    uint32_t simd_used = 0u;

    uint64_t c_inf0 = takt_now_cycles();
    int32_t rc = takt_engine_infer(slot, input_ptr, input_len, out_q8, proposed, &simd_used);
    uint64_t c_inf1 = takt_now_cycles();

    if (rc != TAKT_OK) {
        msg->status = rc;
        msg->verdict = TAKT_VERDICT_BLOCKED;
        msg->amc_mode_after = st->amc.mode;
        return;
    }

    /* Allow operator/adversarial override proposal while still timing real INT8 infer */
    if ((msg->flags & TAKT_FLAG_OVERRIDE_PROPOSAL) != 0u) {
        memcpy(proposed, msg->override_proposal_milli, sizeof(proposed));
    }

    uint64_t infer_ns = takt_cycles_to_ns(st, c_inf1 - c_inf0);
    uint32_t infer_us = (uint32_t)(infer_ns / 1000ULL);

    /* 4. Sensor freshness calculation */
    uint64_t now_us = (msg->now_timestamp_us > 0ULL) ? msg->now_timestamp_us : takt_now_monotonic_us();
    uint32_t age_us = 0u;
    if (msg->sensor_timestamp_us > 0ULL && now_us > msg->sensor_timestamp_us) {
        uint64_t diff = now_us - msg->sensor_timestamp_us;
        age_us = (diff > UINT32_MAX) ? UINT32_MAX : (uint32_t)diff;
    }

    /* 5. Runtime Action Authorization G_rob, Safe-Set Projection Pi_{A_safe} & Simplex HAC */
    takt_rust_guard_input_t g_in;
    memset(&g_in, 0, sizeof(g_in));
    g_in.action_dim = slot->hdr.output_dim;
    g_in.sensor_age_us = age_us;
    g_in.input_abs_sum = abs_sum;
    g_in.elapsed_infer_us = infer_us;
    g_in.client_uid = (uint32_t)client_uid;
    g_in.has_prev_action = st->has_prev_action[msg->slot_id];
    memcpy(g_in.proposed_milli, proposed, sizeof(proposed));
    memcpy(g_in.prev_authorized_milli, st->prev_actions[msg->slot_id], sizeof(proposed));

    takt_rust_guard_output_t g_out;
    uint64_t c_grd0 = takt_now_cycles();
    takt_guard_eval(pol, &g_in, &g_out);
    uint64_t c_grd1 = takt_now_cycles();

    /* Persist last authorized action for slew-rate envelope */
    memcpy(st->prev_actions[msg->slot_id], g_out.authorized_milli, sizeof(g_out.authorized_milli));
    st->has_prev_action[msg->slot_id] = 1u;

    /* 6. Burns-Davis post-job HI observation */
    uint64_t c_end = takt_now_cycles();
    uint64_t total_ns = takt_cycles_to_ns(st, c_end - c_start);
    if (msg->criticality == TAKT_CRIT_HI) {
        takt_amc_observe_hi(&st->amc, (uint32_t)(total_ns / 1000ULL));
    }

    msg->status = TAKT_OK;
    msg->verdict = g_out.verdict;
    msg->reason_mask = g_out.reason_mask;
    msg->amc_mode_after = st->amc.mode;
    msg->action_dim = slot->hdr.output_dim;
    msg->simd_used = simd_used;
    memcpy(msg->proposed_action_milli, proposed, sizeof(proposed));
    memcpy(msg->authorized_action_milli, g_out.authorized_milli, sizeof(g_out.authorized_milli));
    msg->robust_margin_q_milli = g_out.robust_margin_q_milli;
    msg->cycles_infer = c_inf1 - c_inf0;
    msg->cycles_guard = c_grd1 - c_grd0;
    msg->cycles_total = c_end - c_start;
    msg->latency_ns = total_ns;
    msg->audit_seq = ++st->audit_seq;

    takt_telemetry_record(st, msg);
    takt_trace_marker(0x20u + g_out.verdict, msg->cycles_total, g_out.reason_mask);

    if (g_out.verdict != TAKT_VERDICT_AUTHORIZED) {
        takt_audit_log(
            st,
            (g_out.verdict == TAKT_VERDICT_SIMPLEX_HAC) ? 2u : 1u,
            "AUDIT seq=%llu slot=%u uid=%u verdict=%u reason=0x%x q=%d mode=%u lat_ns=%llu",
            (unsigned long long)msg->audit_seq,
            msg->slot_id,
            (unsigned)client_uid,
            g_out.verdict,
            g_out.reason_mask,
            g_out.robust_margin_q_milli,
            msg->amc_mode_after,
            (unsigned long long)msg->latency_ns
        );
    }
}

#ifdef __QNXNTO__

/* Control-plane credential check using ConnectClientInfoExt (supports unlimited supplementary groups) */
static int fetch_client_creds_ext(resmgr_context_t *ctp, pid_t *pid_out, uid_t *uid_out) {
    struct _client_info *cinfo = NULL;
    if (ConnectClientInfoExt(ctp->info.scoid, &cinfo, 0) != 0 || !cinfo) {
        return EACCES;
    }
    *pid_out = ctp->info.pid;
    *uid_out = cinfo->cred.euid;
    ClientInfoExtFree(&cinfo);
    return EOK;
}

/* Zero-allocation hot-path credential check using stack-allocated struct _client_info */
static int fetch_client_creds_hotpath(resmgr_context_t *ctp, pid_t *pid_out, uid_t *uid_out) {
    struct _client_info cinfo;
    if (ConnectClientInfo(ctp->info.scoid, &cinfo, 0) != 0) {
        return EACCES;
    }
    *pid_out = ctp->info.pid;
    *uid_out = cinfo.cred.euid;
    return EOK;
}

int takt_io_close_ocb(resmgr_context_t *ctp, void *reserved, RESMGR_OCB_T *ocb) {
    pthread_mutex_lock(&g_takt.lock);
    takt_shm_reclaim_pid(&g_takt, ctp->info.pid);
    pthread_mutex_unlock(&g_takt.lock);
    return iofunc_close_ocb_default(ctp, reserved, ocb);
}

int takt_io_devctl(resmgr_context_t *ctp, io_devctl_t *msg, RESMGR_OCB_T *ocb) {
    int sts = iofunc_devctl_default(ctp, msg, ocb);
    if (sts != _RESMGR_DEFAULT) {
        return sts;
    }

    pid_t client_pid = 0;
    uid_t client_uid = (uid_t)-1;
    int is_hotpath = (msg->i.dcmd == DCMD_TAKT_INFER_BOUNDED ||
                      msg->i.dcmd == DCMD_TAKT_INFER_SHM ||
                      msg->i.dcmd == DCMD_TAKT_PING);
    int cred_rc = is_hotpath ? fetch_client_creds_hotpath(ctp, &client_pid, &client_uid)
                             : fetch_client_creds_ext(ctp, &client_pid, &client_uid);
    if (cred_rc != EOK) {
        return EACCES;
    }

    void *data = _DEVCTL_DATA(msg->i);
    int nbytes = 0;
    int ret_err = EOK;

    pthread_mutex_lock(&g_takt.lock);

    switch (msg->i.dcmd) {
        case DCMD_TAKT_PING: {
            int32_t *val = (int32_t *)data;
            *val = takt_core_ping(*val);
            nbytes = (int)sizeof(int32_t);
            break;
        }

        case DCMD_TAKT_LOAD_MODEL: {
            takt_load_model_req_t *req = (takt_load_model_req_t *)data;
            if (client_uid != 0u) {
                g_takt.telem.acl_denied_count++;
                takt_audit_log(&g_takt, 2u, "ACL_DENY LOAD_MODEL pid=%d uid=%u", (int)client_pid, (unsigned)client_uid);
                ret_err = EPERM;
                break;
            }
            if (req->slot_id >= TAKT_MAX_SLOTS) {
                ret_err = EINVAL;
                break;
            }
            req->model_path[TAKT_MAX_PATH_LEN - 1u] = '\0';
            int32_t rc = takt_engine_load_file(&g_takt.slots[req->slot_id], req->model_path, req->criticality);
            if (rc != TAKT_OK) {
                ret_err = EINVAL;
            } else {
                g_takt.has_prev_action[req->slot_id] = 0u;
                takt_audit_log(&g_takt, 0u, "MODEL_LOADED slot=%u path=%s bytes=%u",
                               req->slot_id, req->model_path, g_takt.slots[req->slot_id].model_size);
            }
            break;
        }

        case DCMD_TAKT_SET_POLICY: {
            takt_guard_policy_t *req = (takt_guard_policy_t *)data;
            if (req->slot_id >= TAKT_MAX_SLOTS) {
                ret_err = EINVAL;
                break;
            }
            if (!takt_acl_check_policy_write(&g_takt.policies[req->slot_id], (uint32_t)client_uid)) {
                g_takt.telem.acl_denied_count++;
                takt_audit_log(&g_takt, 2u, "ACL_DENY SET_POLICY pid=%d uid=%u slot=%u",
                               (int)client_pid, (unsigned)client_uid, req->slot_id);
                ret_err = EPERM;
                break;
            }
            g_takt.policies[req->slot_id] = *req;
            takt_audit_log(&g_takt, 0u, "POLICY_UPDATED slot=%u uid=%u max_age_us=%u",
                           req->slot_id, (unsigned)client_uid, req->max_sensor_age_us);
            break;
        }

        case DCMD_TAKT_INFER_BOUNDED: {
            takt_infer_msg_t *im = (takt_infer_msg_t *)data;
            if (im->input_len > TAKT_MAX_INPUT_DIM) {
                ret_err = EINVAL;
                break;
            }
            takt_execute_bounded_infer(&g_takt, client_uid, im, im->input_q8, im->input_len);
            nbytes = (int)sizeof(takt_infer_msg_t);
            break;
        }

        case DCMD_TAKT_CREATE_SHM_SLOT: {
            takt_shm_slot_req_t *sreq = (takt_shm_slot_req_t *)data;
            ret_err = takt_shm_create_for_client(&g_takt, client_pid, client_uid, sreq);
            nbytes = (int)sizeof(takt_shm_slot_req_t);
            break;
        }

        case DCMD_TAKT_INFER_SHM: {
            takt_infer_msg_t *im = (takt_infer_msg_t *)data;
            takt_shm_slot_t *shm = takt_shm_find_owned(&g_takt, client_pid, client_uid, im->slot_id);
            if (!shm || !shm->page) {
                g_takt.telem.acl_denied_count++;
                takt_audit_log(&g_takt, 2u, "SHM_DENY pid=%d uid=%u slot=%u",
                               (int)client_pid, (unsigned)client_uid, im->slot_id);
                ret_err = EACCES;
                break;
            }
            uint32_t in_len = shm->page->input_len;
            if (in_len > TAKT_MAX_INPUT_DIM) {
                ret_err = EINVAL;
                break;
            }
            im->sensor_timestamp_us = shm->page->sensor_timestamp_us;
            takt_execute_bounded_infer(&g_takt, client_uid, im, shm->page->input_q8, in_len);
            /* Zero-copy writeback directly to client's capability-scoped page */
            memcpy(shm->page->authorized_action_milli, im->authorized_action_milli,
                   sizeof(shm->page->authorized_action_milli));
            shm->page->verdict = im->verdict;
            shm->page->reason_mask = im->reason_mask;
            shm->page->latency_ns = im->latency_ns;
            shm->page->seq = im->audit_seq;
            nbytes = (int)sizeof(takt_infer_msg_t);
            break;
        }

        case DCMD_TAKT_GET_TELEMETRY: {
            takt_telemetry_t *tout = (takt_telemetry_t *)data;
            takt_telemetry_snapshot(&g_takt, tout);
            nbytes = (int)sizeof(takt_telemetry_t);
            break;
        }

        case DCMD_TAKT_FORCE_MODE: {
            takt_mode_req_t *mreq = (takt_mode_req_t *)data;
            if (client_uid != 0u) {
                g_takt.telem.acl_denied_count++;
                ret_err = EPERM;
                break;
            }
            mreq->current_mode = takt_amc_force_mode(&g_takt.amc, mreq->target_mode);
            if (mreq->reset_stats) {
                g_takt.telem.min_cycles = UINT64_MAX;
                g_takt.telem.max_cycles = 0ULL;
                g_takt.lat_ring_count = 0u;
                g_takt.lat_ring_pos = 0u;
            }
            mreq->status = TAKT_OK;
            takt_audit_log(&g_takt, 1u, "AMC_FORCE_MODE mode=%u uid=%u", mreq->current_mode, (unsigned)client_uid);
            nbytes = (int)sizeof(takt_mode_req_t);
            break;
        }

        default:
            ret_err = ENOSYS;
            break;
    }

    pthread_mutex_unlock(&g_takt.lock);

    if (ret_err != EOK) {
        return ret_err;
    }

    memset(&msg->o, 0, sizeof(msg->o));
    msg->o.nbytes = nbytes;
    return _RESMGR_PTR(ctp, &msg->o, sizeof(msg->o) + (size_t)nbytes);
}

#endif /* __QNXNTO__ */
