/*
 * Takt — Zero-Allocation Static-Arena INT8 Inference Engine
 *
 * Karpathy-minimal forward pass (< 180 LOC):
 *   - Loads flat zero-parse .takt binary into pre-allocated static slot buffer
 *     (TFLite Micro pattern, David et al. MLSys 2021, arXiv:2010.08678).
 *   - Executes pure integer-arithmetic-only dense layers (Jacob et al. CVPR 2018,
 *     arXiv:1712.05877) using runtime-dispatched AVX2 / SSE4.1 / Scalar kernels.
 *   - Converts quantized int8 outputs to fixed-point milli-units without floats.
 *
 * ZERO malloc / calloc / realloc / free calls anywhere in this translation unit.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#ifdef __QNXNTO__
#define _QNX_SOURCE
#else
#define _POSIX_C_SOURCE 200809L
#endif

#include "takt_abi.h"

#include <fcntl.h>
#include <string.h>
#include <unistd.h>

static uint32_t g_simd_backend = 0u;
static uint32_t g_simd_initialized = 0u;

static inline int32_t takt_dot_dispatch(
    const int8_t *a,
    const int8_t *b,
    uint32_t len,
    int32_t a_zp,
    int32_t b_zp,
    uint32_t backend
) {
#if defined(__x86_64__) || defined(_M_X64)
    if (backend == 2u) {
        return takt_dot_i8_avx2(a, b, len, a_zp, b_zp);
    }
    if (backend == 1u) {
        return takt_dot_i8_sse41(a, b, len, a_zp, b_zp);
    }
#else
    (void)backend;
#endif
    return takt_dot_i8_scalar(a, b, len, a_zp, b_zp);
}

int32_t takt_engine_load_buffer(
    takt_engine_slot_t *slot,
    const uint8_t *buf,
    uint32_t len,
    uint32_t criticality
) {
    if (!slot || !buf || len < sizeof(takt_model_hdr_t) || len > TAKT_MAX_MODEL_BYTES) {
        return TAKT_ERR_INVALID_MODEL;
    }

    takt_model_hdr_t hdr;
    memcpy(&hdr, buf, sizeof(hdr));

    if (hdr.magic != TAKT_MODEL_MAGIC || hdr.version != TAKT_MODEL_FORMAT_VER) {
        return TAKT_ERR_INVALID_MODEL;
    }
    if (hdr.num_layers == 0u || hdr.num_layers > TAKT_MAX_LAYERS) {
        return TAKT_ERR_INVALID_MODEL;
    }
    if (hdr.input_dim == 0u || hdr.input_dim > TAKT_MAX_INPUT_DIM) {
        return TAKT_ERR_INVALID_MODEL;
    }
    if (hdr.output_dim == 0u || hdr.output_dim > TAKT_MAX_OUTPUT_DIM) {
        return TAKT_ERR_INVALID_MODEL;
    }
    if (hdr.max_hidden_dim == 0u || hdr.max_hidden_dim > TAKT_MAX_HIDDEN_DIM) {
        return TAKT_ERR_ARENA_TOO_BIG;
    }
    if (hdr.total_file_bytes != len) {
        return TAKT_ERR_INVALID_MODEL;
    }

    size_t desc_end = sizeof(takt_model_hdr_t) + (size_t)hdr.num_layers * sizeof(takt_layer_desc_t);
    if (desc_end > len) {
        return TAKT_ERR_INVALID_MODEL;
    }

    takt_layer_desc_t layers[TAKT_MAX_LAYERS];
    memcpy(layers, buf + sizeof(takt_model_hdr_t), (size_t)hdr.num_layers * sizeof(takt_layer_desc_t));

    /* Validate every layer's tensor bounds and chain dimensions strictly upfront */
    uint32_t expected_in = hdr.input_dim;
    for (uint32_t l = 0u; l < hdr.num_layers; ++l) {
        const takt_layer_desc_t *ld = &layers[l];
        if (ld->in_dim != expected_in || ld->out_dim == 0u || ld->out_dim > TAKT_MAX_HIDDEN_DIM) {
            return TAKT_ERR_INVALID_MODEL;
        }
        uint64_t w_bytes = (uint64_t)ld->in_dim * (uint64_t)ld->out_dim;
        uint64_t b_bytes = (uint64_t)ld->out_dim * sizeof(int32_t);
        if ((uint64_t)ld->weights_offset + w_bytes > (uint64_t)len) {
            return TAKT_ERR_INVALID_MODEL;
        }
        if ((uint64_t)ld->bias_offset + b_bytes > (uint64_t)len) {
            return TAKT_ERR_INVALID_MODEL;
        }
        if ((ld->bias_offset & 3u) != 0u) {
            return TAKT_ERR_INVALID_MODEL;
        }
        if (ld->rshift_n < 0 || ld->rshift_n > 31) {
            return TAKT_ERR_INVALID_MODEL;
        }
        expected_in = ld->out_dim;
    }
    if (expected_in != hdr.output_dim) {
        return TAKT_ERR_INVALID_MODEL;
    }

    /* Commit into static slot memory (no dynamic allocation) */
    slot->loaded = 0u;
    memcpy(slot->model_buf, buf, len);
    slot->hdr = hdr;
    memcpy(slot->layers, layers, (size_t)hdr.num_layers * sizeof(takt_layer_desc_t));
    slot->model_size = len;
    slot->criticality = criticality;
    slot->loaded = 1u;

    if (!g_simd_initialized) {
        g_simd_backend = takt_simd_detect();
        g_simd_initialized = 1u;
    }
    return TAKT_OK;
}

int32_t takt_engine_load_file(
    takt_engine_slot_t *slot,
    const char *path,
    uint32_t criticality
) {
    if (!slot || !path || path[0] == '\0') {
        return TAKT_ERR_INVALID_ARG;
    }

    int fd = open(path, O_RDONLY);
    if (fd < 0) {
        return TAKT_ERR_INVALID_MODEL;
    }

    /* Read directly into static slot->model_buf (zero temporary heap buffer) */
    uint32_t total = 0u;
    for (;;) {
        if (total >= TAKT_MAX_MODEL_BYTES) {
            uint8_t extra = 0;
            ssize_t r = read(fd, &extra, 1);
            close(fd);
            if (r > 0) {
                return TAKT_ERR_INVALID_MODEL; /* File exceeds static cap */
            }
            break;
        }
        ssize_t n = read(fd, slot->model_buf + total, TAKT_MAX_MODEL_BYTES - total);
        if (n < 0) {
            close(fd);
            return TAKT_ERR_INVALID_MODEL;
        }
        if (n == 0) {
            close(fd);
            break;
        }
        total += (uint32_t)n;
    }

    /* Validate in-place using a temporary stack copy of header/layers */
    if (total < sizeof(takt_model_hdr_t)) {
        return TAKT_ERR_INVALID_MODEL;
    }

    /* Reuse load_buffer validation safely (memcpy into self avoided via helper check) */
    takt_model_hdr_t hdr;
    memcpy(&hdr, slot->model_buf, sizeof(hdr));
    if (hdr.magic != TAKT_MODEL_MAGIC || hdr.version != TAKT_MODEL_FORMAT_VER ||
        hdr.total_file_bytes != total || hdr.num_layers == 0u || hdr.num_layers > TAKT_MAX_LAYERS ||
        hdr.input_dim == 0u || hdr.input_dim > TAKT_MAX_INPUT_DIM ||
        hdr.output_dim == 0u || hdr.output_dim > TAKT_MAX_OUTPUT_DIM ||
        hdr.max_hidden_dim == 0u || hdr.max_hidden_dim > TAKT_MAX_HIDDEN_DIM) {
        return TAKT_ERR_INVALID_MODEL;
    }

    size_t desc_end = sizeof(takt_model_hdr_t) + (size_t)hdr.num_layers * sizeof(takt_layer_desc_t);
    if (desc_end > total) {
        return TAKT_ERR_INVALID_MODEL;
    }
    memcpy(slot->layers, slot->model_buf + sizeof(takt_model_hdr_t),
           (size_t)hdr.num_layers * sizeof(takt_layer_desc_t));

    uint32_t expected_in = hdr.input_dim;
    for (uint32_t l = 0u; l < hdr.num_layers; ++l) {
        const takt_layer_desc_t *ld = &slot->layers[l];
        uint64_t w_bytes = (uint64_t)ld->in_dim * (uint64_t)ld->out_dim;
        uint64_t b_bytes = (uint64_t)ld->out_dim * sizeof(int32_t);
        if (ld->in_dim != expected_in || ld->out_dim == 0u || ld->out_dim > TAKT_MAX_HIDDEN_DIM ||
            (uint64_t)ld->weights_offset + w_bytes > (uint64_t)total ||
            (uint64_t)ld->bias_offset + b_bytes > (uint64_t)total ||
            (ld->bias_offset & 3u) != 0u || ld->rshift_n < 0 || ld->rshift_n > 31) {
            return TAKT_ERR_INVALID_MODEL;
        }
        expected_in = ld->out_dim;
    }
    if (expected_in != hdr.output_dim) {
        return TAKT_ERR_INVALID_MODEL;
    }

    slot->hdr = hdr;
    slot->model_size = total;
    slot->criticality = criticality;
    slot->loaded = 1u;

    if (!g_simd_initialized) {
        g_simd_backend = takt_simd_detect();
        g_simd_initialized = 1u;
    }
    return TAKT_OK;
}

int32_t takt_engine_infer(
    takt_engine_slot_t *slot,
    const int8_t *input_q8,
    uint32_t input_len,
    int8_t *output_q8,
    int32_t *output_milli,
    uint32_t *simd_used_out
) {
    if (!slot || !slot->loaded) {
        return TAKT_ERR_NO_MODEL;
    }
    if (!input_q8 || input_len != slot->hdr.input_dim) {
        return TAKT_ERR_INVALID_ARG;
    }

    if (!g_simd_initialized) {
        g_simd_backend = takt_simd_detect();
        g_simd_initialized = 1u;
    }
    uint32_t backend = g_simd_backend;
    if (simd_used_out) {
        *simd_used_out = backend;
    }

    /* Copy input into static ping arena */
    memcpy(slot->arena_ping, input_q8, input_len);
    int8_t *cur_in = slot->arena_ping;
    int8_t *cur_out = slot->arena_pong;

    for (uint32_t l = 0u; l < slot->hdr.num_layers; ++l) {
        const takt_layer_desc_t *ld = &slot->layers[l];
        const int8_t *weights = (const int8_t *)(slot->model_buf + ld->weights_offset);
        const int32_t *biases = (const int32_t *)(slot->model_buf + ld->bias_offset);

        for (uint32_t o = 0u; o < ld->out_dim; ++o) {
            const int8_t *w_row = weights + (size_t)o * (size_t)ld->in_dim;
            int32_t dot = takt_dot_dispatch(cur_in, w_row, ld->in_dim, ld->in_zp, ld->w_zp, backend);
            int32_t acc = dot + biases[o];
            cur_out[o] = takt_requantize_i32_to_i8(
                acc, ld->mult_m0, ld->rshift_n, ld->out_zp, ld->activation
            );
        }

        /* Swap ping/pong static scratchpads */
        int8_t *tmp = cur_in;
        cur_in = cur_out;
        cur_out = tmp;
    }

    /* cur_in now holds the final layer output (int8) */
    uint32_t out_dim = slot->hdr.output_dim;
    if (output_q8) {
        memcpy(output_q8, cur_in, out_dim);
    }
    if (output_milli) {
        int64_t scale_q16 = (int64_t)slot->hdr.output_scale_q16;
        int64_t out_zp = (int64_t)slot->hdr.output_zp;
        for (uint32_t o = 0u; o < out_dim; ++o) {
            /* Fixed-point conversion to milli-units: ((q - zp) * scale_q16 * 1000) >> 16 */
            int64_t diff = (int64_t)cur_in[o] - out_zp;
            int64_t scaled = (diff * scale_q16 * 1000LL);
            int64_t rounded = (scaled >= 0) ? ((scaled + 32768LL) >> 16) : -((-scaled + 32768LL) >> 16);
            output_milli[o] = (int32_t)rounded;
        }
    }

    return TAKT_OK;
}
