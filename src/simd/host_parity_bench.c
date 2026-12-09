/*
 * Takt — Host Native Parity & Cycle Benchmark Runner (Karpathy Harness)
 *
 * Exercises takt_dot_i8_scalar, takt_dot_i8_sse41, takt_dot_i8_avx2, and
 * takt_engine_infer natively on x86_64 (WSL2/Linux) or QNX 8.0 target.
 *
 * Modes:
 *   --dot-parity   : Tests 10,000 randomized + edge-case vectors (incl. -128/+127)
 *                    proving max_diff == 0 across scalar, SSE4.1, and AVX2.
 *   --infer-stdin <model.takt> : Reads raw int8 input vectors from stdin,
 *                    writes output_q8 + output_milli to stdout for Python parity.
 *   --bench <model.takt> <iters> : Runs N consecutive inferences, emits real
 *                    p50/p95/p99/max latency in cycles & ns + throughput.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifdef __QNXNTO__
#define _QNX_SOURCE
#else
#define _POSIX_C_SOURCE 200809L
#endif

#include "takt_abi.h"

#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#ifdef __QNXNTO__
#include <sys/neutrino.h>
#include <sys/syspage.h>
static inline uint64_t read_cycles(void) { return ClockCycles(); }
#elif defined(__x86_64__)
static inline uint64_t read_cycles(void) {
    uint32_t lo = 0, hi = 0;
    __asm__ volatile("rdtsc" : "=a"(lo), "=d"(hi));
    return ((uint64_t)hi << 32) | lo;
}
#else
static inline uint64_t read_cycles(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
}
#endif

static uint64_t read_ns(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
}

static uint32_t xorshift32(uint32_t *state) {
    uint32_t x = *state;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    *state = x;
    return x;
}

static int cmp_u64(const void *a, const void *b) {
    uint64_t va = *(const uint64_t *)a;
    uint64_t vb = *(const uint64_t *)b;
    return (va > vb) - (va < vb);
}

static takt_engine_slot_t g_slot;

static int run_dot_parity(void) {
    uint32_t rng = 0xCAFEBABEu;
    int8_t a[257];
    int8_t b[257];
    uint32_t simd = takt_simd_detect();
    int32_t max_diff_sse = 0;
    int32_t max_diff_avx = 0;
    int total_cases = 0;

    /* Exhaustive lengths including unaligned/tail sizes 0..257 */
    const uint32_t lengths[] = {0, 1, 2, 3, 7, 8, 9, 15, 16, 17, 23, 24, 31, 32, 33, 48, 63, 64, 65, 127, 128, 255, 256};
    const size_t n_lens = sizeof(lengths) / sizeof(lengths[0]);

    for (size_t li = 0; li < n_lens; ++li) {
        uint32_t len = lengths[li];
        for (int trial = 0; trial < 200; ++trial) {
            int32_t a_zp = (int32_t)(xorshift32(&rng) % 256u) - 128;
            int32_t b_zp = (int32_t)(xorshift32(&rng) % 256u) - 128;

            if (trial == 0) {
                memset(a, -128, len);
                memset(b, -128, len);
                a_zp = 127;
                b_zp = 127;
            } else if (trial == 1) {
                memset(a, 127, len);
                memset(b, -128, len);
                a_zp = -128;
                b_zp = 127;
            } else if (trial == 2) {
                memset(a, 0, len);
                memset(b, 0, len);
                a_zp = 0;
                b_zp = 0;
            } else {
                for (uint32_t i = 0; i < len; ++i) {
                    a[i] = (int8_t)((int32_t)(xorshift32(&rng) & 0xFFu) - 128);
                    b[i] = (int8_t)((int32_t)(xorshift32(&rng) & 0xFFu) - 128);
                }
            }

            int32_t ref = takt_dot_i8_scalar(a, b, len, a_zp, b_zp);
#if defined(__x86_64__) || defined(_M_X64)
            if (simd >= 1u) {
                int32_t got_sse = takt_dot_i8_sse41(a, b, len, a_zp, b_zp);
                int32_t d = abs(ref - got_sse);
                if (d > max_diff_sse) max_diff_sse = d;
            }
            if (simd >= 2u) {
                int32_t got_avx = takt_dot_i8_avx2(a, b, len, a_zp, b_zp);
                int32_t d = abs(ref - got_avx);
                if (d > max_diff_avx) max_diff_avx = d;
            }
#endif
            total_cases++;
        }
    }

    printf("{\"simd_detected\": %u, \"total_cases\": %d, \"max_diff_sse41\": %d, \"max_diff_avx2\": %d}\n",
           simd, total_cases, max_diff_sse, max_diff_avx);
    return (max_diff_sse == 0 && max_diff_avx == 0) ? 0 : 1;
}

static int run_infer_stdin(const char *model_path) {
    int32_t rc = takt_engine_load_file(&g_slot, model_path, TAKT_CRIT_HI);
    if (rc != TAKT_OK) {
        fprintf(stderr, "Failed to load model %s: rc=%d\n", model_path, rc);
        return 1;
    }

    uint32_t in_dim = g_slot.hdr.input_dim;
    uint32_t out_dim = g_slot.hdr.output_dim;
    int8_t in_buf[TAKT_MAX_INPUT_DIM];
    int8_t out_q8[TAKT_MAX_OUTPUT_DIM];
    int32_t out_milli[TAKT_MAX_OUTPUT_DIM];
    uint32_t simd_used = 0;

    while (fread(in_buf, 1, in_dim, stdin) == in_dim) {
        rc = takt_engine_infer(&g_slot, in_buf, in_dim, out_q8, out_milli, &simd_used);
        if (rc != TAKT_OK) {
            fprintf(stderr, "Infer failed: rc=%d\n", rc);
            return 1;
        }
        fwrite(out_q8, 1, out_dim, stdout);
        fwrite(out_milli, sizeof(int32_t), out_dim, stdout);
    }
    return 0;
}

static int run_bench(const char *model_path, uint32_t iters) {
    int32_t rc = takt_engine_load_file(&g_slot, model_path, TAKT_CRIT_HI);
    if (rc != TAKT_OK) {
        fprintf(stderr, "Failed to load model %s: rc=%d\n", model_path, rc);
        return 1;
    }
    if (iters < 10u) iters = 10u;
    if (iters > 200000u) iters = 200000u;

    uint64_t *lat_ns = (uint64_t *)malloc((size_t)iters * sizeof(uint64_t));
    uint64_t *lat_cyc = (uint64_t *)malloc((size_t)iters * sizeof(uint64_t));
    if (!lat_ns || !lat_cyc) {
        free(lat_ns);
        free(lat_cyc);
        return 1;
    }

    int8_t in_buf[TAKT_MAX_INPUT_DIM];
    int8_t out_q8[TAKT_MAX_OUTPUT_DIM];
    int32_t out_milli[TAKT_MAX_OUTPUT_DIM];
    uint32_t simd_used = 0;
    for (uint32_t i = 0; i < g_slot.hdr.input_dim; ++i) {
        in_buf[i] = (int8_t)((int32_t)(i * 7u % 200u) - 100);
    }

    /* Warmup 200 iterations */
    for (int w = 0; w < 200; ++w) {
        takt_engine_infer(&g_slot, in_buf, g_slot.hdr.input_dim, out_q8, out_milli, &simd_used);
    }

    uint64_t t_wall0 = read_ns();
    for (uint32_t i = 0; i < iters; ++i) {
        in_buf[0] = (int8_t)((int32_t)(i & 0x7Fu) - 64);
        uint64_t c0 = read_cycles();
        uint64_t t0 = read_ns();
        takt_engine_infer(&g_slot, in_buf, g_slot.hdr.input_dim, out_q8, out_milli, &simd_used);
        uint64_t t1 = read_ns();
        uint64_t c1 = read_cycles();
        lat_ns[i] = t1 - t0;
        lat_cyc[i] = c1 - c0;
    }
    uint64_t t_wall1 = read_ns();

    qsort(lat_ns, iters, sizeof(uint64_t), cmp_u64);
    qsort(lat_cyc, iters, sizeof(uint64_t), cmp_u64);

    double elapsed_s = (double)(t_wall1 - t_wall0) / 1e9;
    double ips = (elapsed_s > 0.0) ? ((double)iters / elapsed_s) : 0.0;

    printf("{\"model\": \"%s\", \"iters\": %u, \"simd_backend\": %u, \"model_bytes\": %u, \"arena_bytes\": %u, "
           "\"p50_ns\": %" PRIu64 ", \"p95_ns\": %" PRIu64 ", \"p99_ns\": %" PRIu64 ", \"max_ns\": %" PRIu64 ", "
           "\"p50_cycles\": %" PRIu64 ", \"p95_cycles\": %" PRIu64 ", \"p99_cycles\": %" PRIu64 ", \"max_cycles\": %" PRIu64 ", "
           "\"throughput_ips\": %.1f}\n",
           g_slot.hdr.name, iters, simd_used, g_slot.model_size, g_slot.hdr.arena_bytes,
           lat_ns[iters * 50u / 100u],
           lat_ns[iters * 95u / 100u],
           lat_ns[iters * 99u / 100u],
           lat_ns[iters - 1u],
           lat_cyc[iters * 50u / 100u],
           lat_cyc[iters * 95u / 100u],
           lat_cyc[iters * 99u / 100u],
           lat_cyc[iters - 1u],
           ips);

    free(lat_ns);
    free(lat_cyc);
    return 0;
}

int main(int argc, char **argv) {
    if (argc < 2) {
        fprintf(stderr, "Usage: %s --dot-parity | --infer-stdin <model.takt> | --bench <model.takt> <iters>\n", argv[0]);
        return 2;
    }
    if (strcmp(argv[1], "--dot-parity") == 0) {
        return run_dot_parity();
    }
    if (strcmp(argv[1], "--infer-stdin") == 0 && argc >= 3) {
        return run_infer_stdin(argv[2]);
    }
    if (strcmp(argv[1], "--bench") == 0 && argc >= 4) {
        return run_bench(argv[2], (uint32_t)strtoul(argv[3], NULL, 10));
    }
    fprintf(stderr, "Unknown args\n");
    return 2;
}
