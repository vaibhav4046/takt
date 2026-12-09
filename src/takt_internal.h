/*
 * Takt (/dev/takt0) — Internal Resource Manager State Header
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifndef TAKT_INTERNAL_H
#define TAKT_INTERNAL_H

#include "takt_abi.h"

#include <pthread.h>
#include <sys/types.h>

#ifdef __QNXNTO__
#include <sys/iofunc.h>
#include <sys/dispatch.h>
#include <sys/slog2.h>
#else
#ifndef EOK
#define EOK 0
#endif
#endif

#define TAKT_LAT_RING_SIZE 1024u

typedef struct takt_shm_slot {
    uint32_t in_use;
    uint32_t slot_id;
    pid_t    owner_pid;
    uid_t    owner_uid;
    int      fd;
    uint64_t handle;
    size_t   mapped_bytes;
    takt_shm_tensor_page_t *page;
} takt_shm_slot_t;

typedef struct takt_state {
    pthread_mutex_t lock;
    uint64_t cycles_per_sec;
    uint64_t audit_seq;
    uint32_t simd_backend;
    uint32_t aps_active;

    /* Pre-allocated static model + guardrail slots (zero heap allocation!) */
    takt_engine_slot_t   slots[TAKT_MAX_SLOTS];
    takt_guard_policy_t  policies[TAKT_MAX_SLOTS];
    int32_t              prev_actions[TAKT_MAX_SLOTS][TAKT_MAX_ACTION_DIM];
    uint32_t             has_prev_action[TAKT_MAX_SLOTS];

    /* Burns-Davis + Blanco RTNS 2026 AMC controller */
    takt_rust_amc_state_t amc;

    /* Capability-scoped zero-copy SHM slots */
    takt_shm_slot_t shm_slots[TAKT_MAX_SHM_CLIENTS];

    /* Fixed-size telemetry ring (zero malloc!) */
    takt_telemetry_t telem;
    uint64_t lat_ring[TAKT_LAT_RING_SIZE];
    uint32_t lat_ring_pos;
    uint32_t lat_ring_count;

#ifdef __QNXNTO__
    slog2_buffer_t slog_buf;
#endif
} takt_state_t;

extern takt_state_t g_takt;

/* telemetry.c */
void     takt_telemetry_init(takt_state_t *st);
uint64_t takt_now_cycles(void);
uint64_t takt_now_monotonic_us(void);
uint64_t takt_cycles_to_ns(const takt_state_t *st, uint64_t cycles);
void     takt_telemetry_record(takt_state_t *st, const takt_infer_msg_t *msg);
void     takt_telemetry_snapshot(takt_state_t *st, takt_telemetry_t *out);
void     takt_audit_log(takt_state_t *st, uint32_t severity, const char *fmt, ...);
void     takt_trace_marker(uint32_t code, uint64_t d1, uint64_t d2);

/* shm_ipc.c */
int      takt_shm_create_for_client(
             takt_state_t *st,
             pid_t client_pid,
             uid_t client_uid,
             takt_shm_slot_req_t *req
         );
takt_shm_slot_t *takt_shm_find_owned(
             takt_state_t *st,
             pid_t client_pid,
             uid_t client_uid,
             uint32_t slot_id
         );
void     takt_shm_reclaim_pid(takt_state_t *st, pid_t client_pid);
void     takt_shm_cleanup_all(takt_state_t *st);

/* devctl_handlers.c */
void     takt_init_default_policies(takt_state_t *st);
void     takt_execute_bounded_infer(
             takt_state_t *st,
             uid_t client_uid,
             takt_infer_msg_t *msg,
             const int8_t *input_ptr,
             uint32_t input_len
         );

#ifdef __QNXNTO__
int      takt_io_devctl(resmgr_context_t *ctp, io_devctl_t *msg, RESMGR_OCB_T *ocb);
int      takt_io_close_ocb(resmgr_context_t *ctp, void *reserved, RESMGR_OCB_T *ocb);
#endif

#endif /* TAKT_INTERNAL_H */
