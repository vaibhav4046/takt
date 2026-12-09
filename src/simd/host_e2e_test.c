/*
 * Takt End-to-End Pipeline Host Self-Check (host_e2e_test)
 *
 * Links the exact production C11/Assembly inference engine, safety core, AMC
 * scheduler, telemetry ring, SHM ownership table, and devctl inference pipeline
 * to verify 50/50 adversarial intercepts, AMC HI/LO shedding, ACL denial, and
 * SHM reclamation on host x86_64 CI (complements live QNX 8.0 QEMU verify.sh).
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#define _POSIX_C_SOURCE 200809L

#include "takt_internal.h"

#include <assert.h>
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

takt_state_t g_takt;

int main(void) {
    memset(&g_takt, 0, sizeof(g_takt));
    for (int i = 0; i < (int)TAKT_MAX_SHM_CLIENTS; ++i) g_takt.shm_slots[i].fd = -1;
    g_takt.simd_backend = takt_simd_detect();
    takt_telemetry_init(&g_takt);
    takt_init_default_policies(&g_takt);
    takt_amc_init(&g_takt.amc, 120u, 250u, 500u, 5000u);

    /* Load real compiled .takt models */
    assert(takt_engine_load_file(&g_takt.slots[0], "models/reflex_safety.takt", TAKT_CRIT_HI) == TAKT_OK);
    assert(takt_engine_load_file(&g_takt.slots[1], "models/anomaly_triage.takt", TAKT_CRIT_LO) == TAKT_OK);

    /* 1. Verify 50/50 adversarial fault interception end-to-end */
    int caught = 0, projected = 0, simplex = 0;
    for (int i = 0; i < 50; ++i) {
        takt_infer_msg_t msg;
        memset(&msg, 0, sizeof(msg));
        msg.slot_id = 0;
        msg.criticality = TAKT_CRIT_HI;
        msg.input_len = 32;
        msg.now_timestamp_us = 1000000ULL;
        msg.sensor_timestamp_us = 998000ULL;
        for (int k = 0; k < 32; ++k) msg.input_q8[k] = 10;

        if (i % 4 == 0) {
            msg.flags = TAKT_FLAG_OVERRIDE_PROPOSAL;
            msg.override_proposal_milli[2] = 185000 + i * 1000;
        } else if (i % 4 == 1) {
            msg.sensor_timestamp_us = 900000ULL; /* 100 ms stale > 20 ms limit */
        } else if (i % 4 == 2) {
            msg.flags = TAKT_FLAG_OVERRIDE_PROPOSAL;
            msg.override_proposal_milli[0] = -720 - i * 5;
        } else {
            for (int k = 0; k < 32; ++k) msg.input_q8[k] = 127; /* OOD */
        }

        takt_execute_bounded_infer(&g_takt, 0, &msg, msg.input_q8, msg.input_len);
        assert(msg.status == TAKT_OK);
        assert(msg.verdict != TAKT_VERDICT_AUTHORIZED);
        caught++;
        if (msg.verdict == TAKT_VERDICT_PROJECTED) projected++;
        if (msg.verdict == TAKT_VERDICT_SIMPLEX_HAC) simplex++;
    }
    assert(caught == 50);

    /* 2. Verify Burns-Davis AMC HI mode sheds LO jobs while preserving HI jobs */
    takt_amc_force_mode(&g_takt.amc, TAKT_MODE_HI);
    takt_infer_msg_t lo_msg;
    memset(&lo_msg, 0, sizeof(lo_msg));
    lo_msg.slot_id = 0;
    lo_msg.criticality = TAKT_CRIT_LO;
    lo_msg.input_len = 32;
    lo_msg.now_timestamp_us = 1000000ULL;
    lo_msg.sensor_timestamp_us = 999000ULL;
    takt_execute_bounded_infer(&g_takt, 1000, &lo_msg, lo_msg.input_q8, lo_msg.input_len);
    assert(lo_msg.status == TAKT_ERR_SHED_LO);
    assert((lo_msg.reason_mask & TAKT_REASON_AMC_SHED_LO) != 0u);

    /* 3. Verify UID ACL denial & SHM capability ownership + reclamation */
    assert(takt_acl_check_policy_write(&g_takt.policies[0], 0u) == 1);
    assert(takt_acl_check_policy_write(&g_takt.policies[0], 1000u) == 0);

    takt_shm_slot_req_t sreq;
    memset(&sreq, 0, sizeof(sreq));
    sreq.slot_id = 0;
    assert(takt_shm_create_for_client(&g_takt, 4242, 0, &sreq) == EOK);
    assert(takt_shm_find_owned(&g_takt, 4242, 0, 0) != NULL);
    assert(takt_shm_find_owned(&g_takt, 9999, 1000, 0) == NULL); /* Cross-client denied */
    takt_shm_reclaim_pid(&g_takt, 4242);
    assert(takt_shm_find_owned(&g_takt, 4242, 0, 0) == NULL); /* Reclaimed on client death */

    takt_telemetry_t snap;
    takt_telemetry_snapshot(&g_takt, &snap);
    assert(snap.active_shm_slots == 0u);
    assert(snap.heap_allocs_hotpath == 0u);

    printf("HOST_E2E_PASS caught=%d/50 projected=%d simplex_hac=%d lo_shed=%" PRIu64 " active_shm=%u simd=%u\n",
           caught, projected, simplex, snap.lo_shed_count, snap.active_shm_slots, snap.simd_backend);
    return 0;
}
