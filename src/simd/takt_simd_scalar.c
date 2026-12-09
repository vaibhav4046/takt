/*
 * Takt — Portable C11 Scalar INT8 Reference Kernel & Jacob et al. Requantizer
 *
 * Implements integer-arithmetic-only GEMV dot product and fixed-point dyadic
 * rescaling M = 2^(-n) * M0 from Jacob et al. (CVPR 2018, arXiv:1712.05877).
 *
 * ZERO floating-point operations. ZERO dynamic heap allocation.
 * Bit-exact reference against x86_64 SSE4.1/AVX2 assembly and Python verifier.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#include "takt_abi.h"

#if (defined(__x86_64__) || defined(_M_X64)) && (defined(__GNUC__) || defined(__clang__))
#include <cpuid.h>
#endif

int32_t takt_dot_i8_scalar(
    const int8_t *a,
    const int8_t *b,
    uint32_t len,
    int32_t a_zp,
    int32_t b_zp
) {
    int32_t acc = 0;
    for (uint32_t i = 0; i < len; ++i) {
        int32_t da = (int32_t)a[i] - a_zp;
        int32_t db = (int32_t)b[i] - b_zp;
        acc += da * db;
    }
    return acc;
}

/*
 * Fixed-point dyadic rescaling (Jacob et al. CVPR 2018, Section 2.2):
 *   M = M0 * 2^(-n), where M0 in [2^30, 2^31 - 1] (Q31) and n >= 0.
 *
 * Step 1: Saturating Rounding Doubling High Multiply (SRDHM):
 *   prod = (int64_t)acc * (int64_t)mult_m0
 *   nudge = (prod >= 0) ? (1LL << 30) : (1LL - (1LL << 30))
 *   srdhm = (int32_t)((prod + nudge) / (1LL << 31))
 *   Note: using arithmetic right shift on signed 64-bit after symmetric rounding.
 *
 * Step 2: Rounding Divide By Power of Two (RDBPOT) by rshift_n >= 0:
 *   Matches gemmlowp / TFLite Micro bit-for-bit.
 */
static inline int32_t takt_srdhm_q31(int32_t a, int32_t b) {
    if (a == INT32_MIN && b == INT32_MIN) {
        return INT32_MAX;
    }
    int64_t ab_64 = (int64_t)a * (int64_t)b;
    int64_t nudge = (ab_64 >= 0) ? ((int64_t)1 << 30) : (1 - ((int64_t)1 << 30));
    /* Divide by 2^31 rounding toward nearest (ties away from zero / half-up match) */
    int64_t shifted = (ab_64 + nudge) / ((int64_t)1 << 31);
    if (shifted > INT32_MAX) {
        return INT32_MAX;
    }
    if (shifted < INT32_MIN) {
        return INT32_MIN;
    }
    return (int32_t)shifted;
}

static inline int32_t takt_rdbpot(int32_t x, int32_t exponent) {
    if (exponent <= 0) {
        return x;
    }
    if (exponent > 31) {
        return 0;
    }
    int32_t mask = (int32_t)(((uint32_t)1u << exponent) - 1u);
    int32_t remainder = x & mask;
    int32_t threshold = (mask >> 1) + ((x < 0) ? 1 : 0);
    int32_t quot = x >> exponent;
    if (remainder > threshold) {
        quot += 1;
    }
    return quot;
}

int8_t takt_requantize_i32_to_i8(
    int32_t acc,
    int32_t mult_m0,
    int32_t rshift_n,
    int32_t out_zp,
    uint32_t activation
) {
    int32_t high = takt_srdhm_q31(acc, mult_m0);
    int32_t scaled = takt_rdbpot(high, rshift_n);
    int32_t val = scaled + out_zp;

    /* Fused ReLU clamp directly in quantized int8 domain (Jacob et al. 2018) */
    int32_t min_val = (activation == TAKT_ACT_RELU) ? out_zp : -128;
    if (min_val < -128) {
        min_val = -128;
    }
    if (val < min_val) {
        val = min_val;
    }
    if (val > 127) {
        val = 127;
    }
    return (int8_t)val;
}

/*
 * Runtime CPUID feature detection for SIMD dispatch (0=scalar, 1=SSE4.1, 2=AVX2).
 * Checks OSXSAVE + XGETBV (XMM/YMM OS state) before advertising AVX2 so QEMU
 * without AVX2 host/OS support safely falls back to SSE4.1 or scalar C.
 */
uint32_t takt_simd_detect(void) {
#if (defined(__x86_64__) || defined(_M_X64)) && (defined(__GNUC__) || defined(__clang__))
    unsigned int eax = 0, ebx = 0, ecx = 0, edx = 0;
    if (!__get_cpuid(1, &eax, &ebx, &ecx, &edx)) {
        return 0u;
    }
    int has_sse41 = (ecx & (1u << 19)) != 0;
    int has_osxsave = (ecx & (1u << 27)) != 0;
    int has_avx = (ecx & (1u << 28)) != 0;

    if (has_osxsave && has_avx) {
        unsigned int xcr0_lo = 0, xcr0_hi = 0;
        __asm__ volatile("xgetbv" : "=a"(xcr0_lo), "=d"(xcr0_hi) : "c"(0));
        int os_ymm = (xcr0_lo & 0x6u) == 0x6u;
        if (os_ymm) {
            unsigned int eax7 = 0, ebx7 = 0, ecx7 = 0, edx7 = 0;
            if (__get_cpuid_count(7, 0, &eax7, &ebx7, &ecx7, &edx7)) {
                if ((ebx7 & (1u << 5)) != 0) {
                    return 2u; /* AVX2 */
                }
            }
        }
    }
    if (has_sse41) {
        return 1u; /* SSE4.1 */
    }
#endif
    return 0u; /* Portable C11 scalar fallback (e.g., aarch64le or basic QEMU CPU) */
}
