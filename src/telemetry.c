/*
 * Takt (/dev/takt0) — Deterministic Telemetry, ClockCycles, slog2 & TraceEvent
 *
 * Zero dynamic heap allocation. Uses static 1024-sample ring buffer and
 * insertion-sorted stack snapshot for exact p50/p95/p99/max reporting.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifdef __QNXNTO__
#define _QNX_SOURCE
#else
#define _POSIX_C_SOURCE 200809L
#endif

#include "takt_internal.h"

#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#include <time.h>

#ifdef __QNXNTO__
#include <sys/neutrino.h>
#include <sys/syspage.h>
#include <sys/trace.h>
#endif

uint64_t takt_now_cycles(void) {
#ifdef __QNXNTO__
    return ClockCycles();
#elif defined(__x86_64__)
    uint32_t lo = 0u, hi = 0u;
    __asm__ volatile("rdtsc" : "=a"(lo), "=d"(hi));
    return ((uint64_t)hi << 32) | (uint64_t)lo;
#else
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
#endif
}

uint64_t takt_now_monotonic_us(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000ULL + (uint64_t)ts.tv_nsec / 1000ULL;
}

uint64_t takt_cycles_to_ns(const takt_state_t *st, uint64_t cycles) {
    uint64_t cps = (st && st->cycles_per_sec > 0ULL) ? st->cycles_per_sec : 1000000000ULL;
    /* Split multiplication to avoid uint64 overflow on long intervals */
    uint64_t sec = cycles / cps;
    uint64_t rem = cycles % cps;
    return sec * 1000000000ULL + (rem * 1000000000ULL) / cps;
}

void takt_telemetry_init(takt_state_t *st) {
    memset(&st->telem, 0, sizeof(st->telem));
    st->telem.abi_version = TAKT_ABI_VERSION;
    st->telem.min_cycles = UINT64_MAX;
    st->telem.arena_bytes_static = (uint64_t)sizeof(st->slots);
    st->telem.heap_allocs_hotpath = 0u;

#ifdef __QNXNTO__
    st->cycles_per_sec = SYSPAGE_ENTRY(qtime)->cycles_per_sec;
    if (st->cycles_per_sec == 0ULL) {
        st->cycles_per_sec = 1000000000ULL;
    }

    slog2_buffer_set_config_t cfg;
    memset(&cfg, 0, sizeof(cfg));
    cfg.buffer_set_name = "taktd";
    cfg.num_buffers = 1;
    cfg.verbosity_level = SLOG2_INFO;
    cfg.buffer_config[0].buffer_name = "takt_audit";
    cfg.buffer_config[0].num_pages = 4;
    slog2_register(&cfg, &st->slog_buf, 0);
#else
    st->cycles_per_sec = 2500000000ULL;
#endif
    st->telem.cycles_per_sec = st->cycles_per_sec;
    st->lat_ring_pos = 0u;
    st->lat_ring_count = 0u;
}

static uint32_t log2_bucket(uint64_t cyc) {
    uint32_t b = 0u;
    uint64_t v = cyc >> 8; /* Bucket 0: < 256 cycles */
    while (v > 0ULL && b < (TAKT_LAT_HIST_BUCKETS - 1u)) {
        v >>= 1;
        b++;
    }
    return b;
}

void takt_telemetry_record(takt_state_t *st, const takt_infer_msg_t *msg) {
    st->telem.total_inferences++;
    if (msg->criticality == TAKT_CRIT_HI) {
        st->telem.hi_inferences++;
    } else {
        st->telem.lo_inferences++;
    }

    switch (msg->verdict) {
        case TAKT_VERDICT_AUTHORIZED:  st->telem.verdict_authorized++;  break;
        case TAKT_VERDICT_PROJECTED:   st->telem.verdict_projected++;   break;
        case TAKT_VERDICT_SIMPLEX_HAC: st->telem.verdict_simplex_hac++; break;
        default:                       st->telem.verdict_blocked++;     break;
    }

    if ((msg->reason_mask & TAKT_REASON_DEADLINE_OVERRUN) != 0u &&
        msg->criticality == TAKT_CRIT_HI) {
        st->telem.hi_deadline_misses++;
    }

    if (msg->cycles_total > 0ULL) {
        if (msg->cycles_total < st->telem.min_cycles) {
            st->telem.min_cycles = msg->cycles_total;
        }
        if (msg->cycles_total > st->telem.max_cycles) {
            st->telem.max_cycles = msg->cycles_total;
        }
        st->telem.lat_hist[log2_bucket(msg->cycles_total)]++;
        st->lat_ring[st->lat_ring_pos] = msg->cycles_total;
        st->lat_ring_pos = (st->lat_ring_pos + 1u) % TAKT_LAT_RING_SIZE;
        if (st->lat_ring_count < TAKT_LAT_RING_SIZE) {
            st->lat_ring_count++;
        }
    }
}

/* Simple non-allocating shellsort on stack copy (<= 1024 uint64s) */
static void sort_u64(uint64_t *arr, uint32_t n) {
    for (uint32_t gap = n / 2u; gap > 0u; gap /= 2u) {
        for (uint32_t i = gap; i < n; ++i) {
            uint64_t tmp = arr[i];
            uint32_t j = i;
            while (j >= gap && arr[j - gap] > tmp) {
                arr[j] = arr[j - gap];
                j -= gap;
            }
            arr[j] = tmp;
        }
    }
}

void takt_telemetry_snapshot(takt_state_t *st, takt_telemetry_t *out) {
    *out = st->telem;
    out->amc_mode = st->amc.mode;
    out->lo_shed_count = st->amc.shed_count;
    out->simd_backend = st->simd_backend;

    uint32_t active_m = 0u;
    for (uint32_t i = 0u; i < TAKT_MAX_SLOTS; ++i) {
        if (st->slots[i].loaded) active_m++;
    }
    out->active_models = active_m;

    uint32_t active_s = 0u;
    for (uint32_t i = 0u; i < TAKT_MAX_SHM_CLIENTS; ++i) {
        if (st->shm_slots[i].in_use) active_s++;
    }
    out->active_shm_slots = active_s;

    if (out->min_cycles == UINT64_MAX) {
        out->min_cycles = 0ULL;
    }

    if (st->lat_ring_count > 0u) {
        uint64_t tmp[TAKT_LAT_RING_SIZE];
        uint32_t n = st->lat_ring_count;
        memcpy(tmp, st->lat_ring, (size_t)n * sizeof(uint64_t));
        sort_u64(tmp, n);
        out->p50_cycles = tmp[(n * 50u) / 100u];
        out->p95_cycles = tmp[(n * 95u) / 100u];
        out->p99_cycles = tmp[(n * 99u) / 100u];
    }
}

void takt_audit_log(takt_state_t *st, uint32_t severity, const char *fmt, ...) {
    char buf[256];
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(buf, sizeof(buf), fmt, ap);
    va_end(ap);

#ifdef __QNXNTO__
    if (st && st->slog_buf != NULL) {
        uint8_t qnx_sev = (severity >= 2u) ? SLOG2_ERROR :
                          (severity == 1u) ? SLOG2_WARNING : SLOG2_INFO;
        slog2f(st->slog_buf, 0x544Bu, qnx_sev, "%s", buf);
    }
#else
    (void)st;
    (void)severity;
    fprintf(stderr, "[takt_audit] %s\n", buf);
#endif
}

void takt_trace_marker(uint32_t code, uint64_t d1, uint64_t d2) {
#ifdef __QNXNTO__
    TraceEvent(_NTO_TRACE_INSERTSUSEREVENT, (int)code, (int)(d1 & 0xFFFFFFFFu), (int)(d2 & 0xFFFFFFFFu));
#else
    (void)code;
    (void)d1;
    (void)d2;
#endif
}
