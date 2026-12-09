/*
 * Takt (/dev/takt0) — Shared C11 ABI & Wire Protocol
 * Target OS: QNX OS 8.0 (Neutrino Microkernel)
 *
 * Zero-allocation, integer-only deterministic AI inference and
 * OS-enforced runtime action-guardrail resource manager.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifndef TAKT_ABI_H
#define TAKT_ABI_H

#include <stdint.h>
#include <stddef.h>

#ifdef __QNXNTO__
#include <devctl.h>
#include <sys/mman.h>
#endif

#ifdef __cplusplus
extern "C" {
#endif

#define TAKT_DEVICE_PATH          "/dev/takt0"
#define TAKT_ABI_VERSION          1u
#define TAKT_MODEL_MAGIC          0x544B4154u /* "TAKT" little-endian */
#define TAKT_MODEL_FORMAT_VER     1u

/* Static capacity bounds (pre-planned arenas, zero dynamic heap in hot path) */
#define TAKT_MAX_SLOTS            4u
#define TAKT_MAX_LAYERS           8u
#define TAKT_MAX_INPUT_DIM        128u
#define TAKT_MAX_OUTPUT_DIM       8u
#define TAKT_MAX_ACTION_DIM       8u
#define TAKT_MAX_HIDDEN_DIM       256u
#define TAKT_MAX_MODEL_BYTES      (4u * 1024u * 1024u) /* 4 MiB hard cap */
#define TAKT_MAX_SHM_CLIENTS      16u
#define TAKT_MAX_PATH_LEN         256u
#define TAKT_LAT_HIST_BUCKETS     16u

/* Criticality levels (Burns & Davis AMC 2026) */
typedef enum takt_criticality {
    TAKT_CRIT_LO = 0, /* Soft real-time / background agentic */
    TAKT_CRIT_HI = 1  /* Hard real-time / safety reflex */
} takt_criticality_t;

/* AMC system operating mode */
typedef enum takt_amc_mode {
    TAKT_MODE_LO = 0, /* Nominal: serve HI + admitted LO */
    TAKT_MODE_HI = 1  /* High-criticality: shed/demote LO, preserve HI WCET */
} takt_amc_mode_t;

/* Guardrail authorization verdict (Or 2026 arXiv:2606.00090 + Sha 2001 Simplex) */
typedef enum takt_verdict {
    TAKT_VERDICT_AUTHORIZED  = 0, /* G_rob(a_t) == 1, action passed unchanged */
    TAKT_VERDICT_PROJECTED   = 1, /* Pi_{A_safe}(a_t), safe-set projection applied */
    TAKT_VERDICT_SIMPLEX_HAC = 2, /* Simplex fallback to High-Assurance Controller */
    TAKT_VERDICT_BLOCKED     = 3  /* Rejected (shed LO, ACL violation, invalid) */
} takt_verdict_t;

/* Reason bitmask for audit ledger / slog2 / TraceEvent */
#define TAKT_REASON_NONE             0u
#define TAKT_REASON_BOX_CLAMP        (1u << 0) /* Action exceeded safe envelope */
#define TAKT_REASON_RATE_CLAMP       (1u << 1) /* Action delta exceeded slew rate */
#define TAKT_REASON_STALE_EPOCH      (1u << 2) /* Sensor epoch exceeded max_sensor_age_us */
#define TAKT_REASON_OOD_INPUT        (1u << 3) /* Input activation norm out-of-distribution */
#define TAKT_REASON_DEADLINE_OVERRUN (1u << 4) /* Inference exceeded C_i budget */
#define TAKT_REASON_AMC_SHED_LO      (1u << 5) /* LO job shed during HI criticality mode */
#define TAKT_REASON_CERT_DENIED      (1u << 6) /* Blanco RTNS 2026 SRT cert gate denied */
#define TAKT_REASON_ACL_DENIED       (1u << 7) /* ConnectClientInfoExt UID/GID check failed */
#define TAKT_REASON_UNCERTAINTY_HIT  (1u << 8) /* Conservative U_t margin triggered projection */

/* Status codes */
typedef enum takt_status {
    TAKT_OK                 = 0,
    TAKT_ERR_INVALID_ARG    = -1,
    TAKT_ERR_INVALID_MODEL  = -2,
    TAKT_ERR_NO_MODEL       = -3,
    TAKT_ERR_SHED_LO        = -4,
    TAKT_ERR_DEADLINE       = -5,
    TAKT_ERR_EPERM          = -6,
    TAKT_ERR_SHM_FULL       = -7,
    TAKT_ERR_SHM_BAD_HANDLE = -8,
    TAKT_ERR_ARENA_TOO_BIG  = -9
} takt_status_t;

/* Activation type fused into INT8 saturating requantization (Jacob et al. CVPR 2018) */
typedef enum takt_activation {
    TAKT_ACT_NONE = 0,
    TAKT_ACT_RELU = 1
} takt_activation_t;

/*
 * Flat binary .takt model header (zero-parse mmap compatible, TFLite Micro pattern)
 * Total fixed header size: 128 bytes. Followed immediately by num_layers * takt_layer_desc_t,
 * then 32-byte aligned int8 weight blobs and int32 bias vectors.
 */
typedef struct takt_model_hdr {
    uint32_t magic;            /* TAKT_MODEL_MAGIC */
    uint32_t version;          /* TAKT_MODEL_FORMAT_VER */
    uint32_t num_layers;       /* <= TAKT_MAX_LAYERS */
    uint32_t input_dim;        /* <= TAKT_MAX_INPUT_DIM */
    uint32_t output_dim;       /* <= TAKT_MAX_OUTPUT_DIM */
    uint32_t max_hidden_dim;   /* <= TAKT_MAX_HIDDEN_DIM */
    uint32_t arena_bytes;      /* Pre-planned ping-pong activation bytes */
    uint32_t total_file_bytes; /* Total file length for bounds check */
    int32_t  input_scale_q16;  /* Q16.16 fixed-point scale for diagnostics */
    int32_t  input_zp;         /* int8 input zero-point */
    int32_t  output_scale_q16; /* Q16.16 fixed-point scale: action_milli = ((q - zp) * scale_milli) >> 16 */
    int32_t  output_zp;        /* int8 output zero-point */
    uint32_t wcet_lo_us;       /* Profiled C(LO) WCET in microseconds */
    uint32_t wcet_hi_us;       /* Profiled C(HI) WCET in microseconds */
    uint32_t model_kind;       /* 1 = reflex_safety, 2 = anomaly_triage */
    uint32_t reserved;
    uint8_t  sha256[32];       /* SHA-256 of payload after header */
    char     name[32];         /* Null-terminated ASCII identifier */
} takt_model_hdr_t;

/*
 * Per-layer descriptor for integer-arithmetic-only GEMV (Jacob et al. CVPR 2018):
 *   acc_i32 = bias[o] + sum_k ( (int32)x[k] - in_zp ) * ( (int32)W[o, k] - w_zp )
 *   scaled  = srdhm(acc_i32, mult_m0) >> rshift_n   (rounding right shift)
 *   y[o]    = clamp_i8(scaled + out_zp, act_min, 127)
 */
typedef struct takt_layer_desc {
    uint32_t in_dim;
    uint32_t out_dim;
    uint32_t weights_offset; /* Byte offset from start of .takt file (32B aligned) */
    uint32_t bias_offset;    /* Byte offset from start of .takt file (4B aligned) */
    int32_t  mult_m0;        /* Fixed-point multiplier M0 in [2^30, 2^31 - 1] */
    int32_t  rshift_n;       /* Right shift n >= 0 */
    int32_t  in_zp;          /* Input zero-point in [-128, 127] */
    int32_t  w_zp;           /* Weight zero-point (0 for symmetric weights) */
    int32_t  out_zp;         /* Output zero-point in [-128, 127] */
    uint32_t activation;     /* takt_activation_t */
    uint32_t reserved0;
    uint32_t reserved1;
} takt_layer_desc_t;

/* Guardrail policy configured per model slot (immutable to non-authorized UIDs) */
typedef struct takt_guard_policy {
    uint32_t slot_id;
    uint32_t action_dim;
    uint32_t max_sensor_age_us;
    uint32_t ood_abs_sum_limit;
    uint32_t allowed_policy_uid; /* 0 = root only */
    uint32_t deadline_budget_us;
    int32_t  action_min_milli[TAKT_MAX_ACTION_DIM];
    int32_t  action_max_milli[TAKT_MAX_ACTION_DIM];
    int32_t  uncertainty_margin_milli[TAKT_MAX_ACTION_DIM];
    int32_t  max_rate_delta_milli[TAKT_MAX_ACTION_DIM];
    int32_t  hac_safe_action_milli[TAKT_MAX_ACTION_DIM];
} takt_guard_policy_t;

/* Load model devctl payload */
typedef struct takt_load_model_req {
    uint32_t slot_id;
    uint32_t criticality; /* takt_criticality_t */
    char     model_path[TAKT_MAX_PATH_LEN];
} takt_load_model_req_t;

/* Bounded inference devctl request/response (in-place _DIOTF) */
typedef struct takt_infer_msg {
    /* Request fields */
    uint32_t slot_id;
    uint32_t criticality;         /* takt_criticality_t */
    uint32_t input_len;           /* <= TAKT_MAX_INPUT_DIM */
    uint32_t flags;               /* bit 0: has_override_proposal (for adversarial testing) */
    uint64_t sensor_timestamp_us; /* Monotonic sensor capture timestamp */
    uint64_t now_timestamp_us;    /* Current monotonic timestamp (or 0 -> kernel reads clock) */
    int8_t   input_q8[TAKT_MAX_INPUT_DIM];
    int32_t  override_proposal_milli[TAKT_MAX_ACTION_DIM]; /* Optional external agent proposal */

    /* Response fields */
    int32_t  status;              /* takt_status_t */
    uint32_t verdict;             /* takt_verdict_t */
    uint32_t reason_mask;         /* TAKT_REASON_* bitmask */
    uint32_t amc_mode_after;      /* takt_amc_mode_t */
    uint32_t action_dim;
    uint32_t simd_used;           /* 0 = scalar, 1 = SSE4.1, 2 = AVX2 */
    int32_t  proposed_action_milli[TAKT_MAX_ACTION_DIM];
    int32_t  authorized_action_milli[TAKT_MAX_ACTION_DIM];
    int32_t  robust_margin_q_milli; /* q_t(a_t) from arXiv:2606.00090 (<=0 means safe) */
    uint64_t cycles_infer;
    uint64_t cycles_guard;
    uint64_t cycles_total;
    uint64_t latency_ns;
    uint64_t audit_seq;
} takt_infer_msg_t;

#define TAKT_FLAG_OVERRIDE_PROPOSAL (1u << 0)

/* Capability-scoped zero-copy SHM slot creation (QNX shm_create_handle) */
typedef struct takt_shm_slot_req {
    uint32_t slot_id;
    uint32_t tensor_bytes;
    uint32_t client_pid;     /* Filled/verified via ConnectClientInfoExt */
    uint32_t status;
    uint64_t shm_handle;     /* Opaque QNX shm_handle_t cast to uint64_t */
} takt_shm_slot_req_t;

/* Zero-copy SHM tensor layout mapped into both client and /dev/takt0 */
typedef struct takt_shm_tensor_page {
    uint32_t magic;
    uint32_t owner_uid;
    uint32_t owner_pid;
    uint32_t input_len;
    uint64_t sensor_timestamp_us;
    uint64_t seq;
    int8_t   input_q8[TAKT_MAX_INPUT_DIM];
    int32_t  authorized_action_milli[TAKT_MAX_ACTION_DIM];
    uint32_t verdict;
    uint32_t reason_mask;
    uint64_t latency_ns;
} takt_shm_tensor_page_t;

/* Force/query AMC criticality mode */
typedef struct takt_mode_req {
    uint32_t target_mode; /* takt_amc_mode_t */
    uint32_t reset_stats;
    uint32_t current_mode;
    int32_t  status;
} takt_mode_req_t;

/* Live telemetry snapshot for CLI, verify.sh, and Vercel Propagator */
typedef struct takt_telemetry {
    uint32_t abi_version;
    uint32_t amc_mode;
    uint32_t simd_backend;        /* 0=scalar, 1=SSE4.1, 2=AVX2 */
    uint32_t active_models;
    uint32_t active_shm_slots;
    uint32_t heap_allocs_hotpath; /* Guaranteed 0 */
    uint64_t cycles_per_sec;
    uint64_t total_inferences;
    uint64_t hi_inferences;
    uint64_t lo_inferences;
    uint64_t lo_shed_count;
    uint64_t verdict_authorized;
    uint64_t verdict_projected;
    uint64_t verdict_simplex_hac;
    uint64_t verdict_blocked;
    uint64_t acl_denied_count;
    uint64_t hi_deadline_misses;
    uint64_t arena_bytes_static;
    uint64_t min_cycles;
    uint64_t max_cycles;
    uint64_t p50_cycles;
    uint64_t p95_cycles;
    uint64_t p99_cycles;
    /* Power-of-2 cycle histogram buckets */
    uint64_t lat_hist[TAKT_LAT_HIST_BUCKETS];
} takt_telemetry_t;

/* QNX devctl() command codes (class 'T' = 0x54) */
#define TAKT_DCMD_CLASS 0x54

#ifdef __QNXNTO__
#define DCMD_TAKT_LOAD_MODEL       __DIOT(TAKT_DCMD_CLASS, 1, takt_load_model_req_t)
#define DCMD_TAKT_INFER_BOUNDED    __DIOTF(TAKT_DCMD_CLASS, 2, takt_infer_msg_t)
#define DCMD_TAKT_SET_POLICY       __DIOT(TAKT_DCMD_CLASS, 3, takt_guard_policy_t)
#define DCMD_TAKT_GET_TELEMETRY    __DIOF(TAKT_DCMD_CLASS, 4, takt_telemetry_t)
#define DCMD_TAKT_FORCE_MODE       __DIOTF(TAKT_DCMD_CLASS, 5, takt_mode_req_t)
#define DCMD_TAKT_CREATE_SHM_SLOT  __DIOTF(TAKT_DCMD_CLASS, 6, takt_shm_slot_req_t)
#define DCMD_TAKT_INFER_SHM        __DIOTF(TAKT_DCMD_CLASS, 7, takt_infer_msg_t)
#define DCMD_TAKT_PING             __DIOTF(TAKT_DCMD_CLASS, 8, int32_t)
#else
#define DCMD_TAKT_LOAD_MODEL       0x5401u
#define DCMD_TAKT_INFER_BOUNDED    0x5402u
#define DCMD_TAKT_SET_POLICY       0x5403u
#define DCMD_TAKT_GET_TELEMETRY    0x5404u
#define DCMD_TAKT_FORCE_MODE       0x5405u
#define DCMD_TAKT_CREATE_SHM_SLOT  0x5406u
#define DCMD_TAKT_INFER_SHM        0x5407u
#define DCMD_TAKT_PING             0x5408u
#endif

/* Gate-1 walking skeleton ping exported by safety core */
int32_t takt_core_ping(int32_t x);

/* =========================================================================
 * Rust #![no_std] Core C-FFI Signatures (core_rust/src/lib.rs -> libtakt_core.a)
 * ========================================================================= */

typedef struct takt_rust_guard_input {
    uint32_t action_dim;
    uint32_t sensor_age_us;
    uint32_t input_abs_sum;
    uint32_t elapsed_infer_us;
    uint32_t client_uid;
    uint32_t has_prev_action;
    int32_t  proposed_milli[TAKT_MAX_ACTION_DIM];
    int32_t  prev_authorized_milli[TAKT_MAX_ACTION_DIM];
} takt_rust_guard_input_t;

typedef struct takt_rust_guard_output {
    uint32_t verdict;     /* takt_verdict_t */
    uint32_t reason_mask; /* TAKT_REASON_* */
    int32_t  robust_margin_q_milli;
    int32_t  authorized_milli[TAKT_MAX_ACTION_DIM];
} takt_rust_guard_output_t;

typedef struct takt_rust_amc_state {
    uint32_t mode;            /* takt_amc_mode_t */
    uint32_t hi_c_lo_us;      /* HI task C(LO) threshold */
    uint32_t hi_c_hi_us;      /* HI task C(HI) bound */
    uint32_t hi_deadline_us;  /* HI task deadline D_i */
    uint32_t hi_period_us;    /* HI task period T_i */
    uint32_t hi_util_permille;/* Reserved HI utilization in permille */
    uint32_t consecutive_calm;/* Calm HI jobs before LO recovery */
    uint32_t total_switches;
    uint32_t shed_count;
} takt_rust_amc_state_t;

/* Evaluates G_rob, safe-set projection Pi_{A_safe}, and Simplex HAC switch */
void takt_guard_eval(
    const takt_guard_policy_t *policy,
    const takt_rust_guard_input_t *input,
    takt_rust_guard_output_t *out
);

/* Checks UID capability ACL for mutating safety policies (seL4 principle) */
int32_t takt_acl_check_policy_write(
    const takt_guard_policy_t *policy,
    uint32_t caller_uid
);

/* Initializes AMC + RTNS 2026 schedulability state */
void takt_amc_init(
    takt_rust_amc_state_t *state,
    uint32_t hi_c_lo_us,
    uint32_t hi_c_hi_us,
    uint32_t hi_deadline_us,
    uint32_t hi_period_us
);

/* Blanco RTNS 2026 + Burns-Davis admission gate: returns 1 if admitted, 0 if shed */
int32_t takt_amc_admit(
    takt_rust_amc_state_t *state,
    uint32_t criticality,
    uint32_t job_wcet_us,
    uint32_t slack_us
);

/* Post-job AMC update: triggers LO -> HI switch if HI execution exceeds C(LO) */
uint32_t takt_amc_observe_hi(
    takt_rust_amc_state_t *state,
    uint32_t observed_hi_us
);

/* Explicit operator mode transition */
uint32_t takt_amc_force_mode(
    takt_rust_amc_state_t *state,
    uint32_t target_mode
);

/* =========================================================================
 * C / SIMD Assembly Inference Engine Signatures
 * ========================================================================= */

/* Scalar reference INT8 dot product (portable C11, bit-exact reference) */
int32_t takt_dot_i8_scalar(
    const int8_t *a,
    const int8_t *b,
    uint32_t len,
    int32_t a_zp,
    int32_t b_zp
);

/* Hand-tuned x86_64 SIMD INT8 dot product (takt_simd_x86_64.S) */
#if defined(__x86_64__) || defined(_M_X64)
int32_t takt_dot_i8_sse41(
    const int8_t *a,
    const int8_t *b,
    uint32_t len,
    int32_t a_zp,
    int32_t b_zp
);
int32_t takt_dot_i8_avx2(
    const int8_t *a,
    const int8_t *b,
    uint32_t len,
    int32_t a_zp,
    int32_t b_zp
);
#endif

/* Fixed-point dyadic requantization: Jacob et al. CVPR 2018 (zero float) */
int8_t takt_requantize_i32_to_i8(
    int32_t acc,
    int32_t mult_m0,
    int32_t rshift_n,
    int32_t out_zp,
    uint32_t activation
);

/* Runtime SIMD dispatcher (0=scalar, 1=SSE4.1, 2=AVX2) */
uint32_t takt_simd_detect(void);

/* Pre-planned static arena inference engine */
typedef struct takt_engine_slot {
    uint32_t loaded;
    uint32_t criticality;
    uint32_t model_size;
    takt_model_hdr_t hdr;
    takt_layer_desc_t layers[TAKT_MAX_LAYERS];
    /* Statically allocated weight & activation arena (zero malloc!) */
    uint8_t  model_buf[TAKT_MAX_MODEL_BYTES] __attribute__((aligned(32)));
    int8_t   arena_ping[TAKT_MAX_HIDDEN_DIM] __attribute__((aligned(32)));
    int8_t   arena_pong[TAKT_MAX_HIDDEN_DIM] __attribute__((aligned(32)));
} takt_engine_slot_t;

int32_t takt_engine_load_buffer(
    takt_engine_slot_t *slot,
    const uint8_t *buf,
    uint32_t len,
    uint32_t criticality
);

int32_t takt_engine_load_file(
    takt_engine_slot_t *slot,
    const char *path,
    uint32_t criticality
);

int32_t takt_engine_infer(
    takt_engine_slot_t *slot,
    const int8_t *input_q8,
    uint32_t input_len,
    int8_t *output_q8,
    int32_t *output_milli,
    uint32_t *simd_used_out
);

#ifdef __cplusplus
}
#endif

#endif /* TAKT_ABI_H */
