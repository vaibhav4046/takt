/*
 * Takt — Hand-Tuned x86_64 SIMD INT8 Dot Product Kernels (SSE4.1 & AVX2)
 *
 * Computes:
 *   int32_t takt_dot_i8_{sse41,avx2}(
 *       const int8_t *a,   // %rdi
 *       const int8_t *b,   // %rsi
 *       uint32_t len,      // %edx
 *       int32_t a_zp,      // %ecx
 *       int32_t b_zp       // %r8d
 *   );
 *
 * Exact arithmetic:
 *   acc = sum_{i=0}^{len-1} ((int32_t)a[i] - a_zp) * ((int32_t)b[i] - b_zp)
 *
 * Overflow proof:
 *   a[i], a_zp in [-128, 127] => da in [-255, 255] (exact in int16_t)
 *   b[i], b_zp in [-128, 127] => db in [-255, 255] (exact in int16_t)
 *   pmaddwd / vpmaddwd computes pairs da[2k]*db[2k] + da[2k+1]*db[2k+1]
 *   in [-130050, 130050] (exact in int32_t), accumulated via paddd/vpaddd.
 *   100% BIT-EXACT match with takt_dot_i8_scalar across all int8 edge cases.
 *
 * SysV AMD64 ABI (QNX OS 8.0 x86_64 & Linux x86_64).
 * ZERO floating-point instructions. ZERO stack frames. ZERO heap calls.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

.intel_syntax noprefix
.text

/* =========================================================================
 * SSE4.1 Kernel: 8 int8 elements per iteration (pmovsxbw + psubw + pmaddwd)
 * ========================================================================= */
.global takt_dot_i8_sse41
.type takt_dot_i8_sse41, @function
.p2align 4
takt_dot_i8_sse41:
    pxor    xmm0, xmm0              /* xmm0 = 4 x int32 accumulator = {0} */
    xor     eax, eax                /* eax = scalar tail / final sum */
    test    edx, edx
    jz      .Lsse_done

    /* Broadcast a_zp (ecx) and b_zp (r8d) into 8 x int16 lanes */
    movd    xmm4, ecx
    pshuflw xmm4, xmm4, 0x00
    punpcklqdq xmm4, xmm4           /* xmm4 = 8 x (int16)a_zp */

    movd    xmm5, r8d
    pshuflw xmm5, xmm5, 0x00
    punpcklqdq xmm5, xmm5           /* xmm5 = 8 x (int16)b_zp */

    mov     r9d, edx
    shr     r9d, 3                  /* r9d = len / 8 */
    jz      .Lsse_tail

.p2align 4
.Lsse_loop8:
    pmovsxbw xmm1, qword ptr [rdi]  /* load 8 int8 -> 8 int16 */
    pmovsxbw xmm2, qword ptr [rsi]  /* load 8 int8 -> 8 int16 */
    psubw   xmm1, xmm4              /* da = a - a_zp */
    psubw   xmm2, xmm5              /* db = b - b_zp */
    pmaddwd xmm1, xmm2              /* 4 x int32 pair products */
    paddd   xmm0, xmm1              /* accumulate */
    add     rdi, 8
    add     rsi, 8
    dec     r9d
    jnz     .Lsse_loop8

    /* Horizontal sum of 4 x int32 in xmm0 -> eax */
    pshufd  xmm1, xmm0, 0x4E        /* swap high/low 64-bit halves */
    paddd   xmm0, xmm1
    pshufd  xmm1, xmm0, 0xB1        /* swap adjacent 32-bit lanes */
    paddd   xmm0, xmm1
    movd    eax, xmm0

.Lsse_tail:
    and     edx, 7
    jz      .Lsse_done

.Lsse_tail_loop:
    movsx   r10d, byte ptr [rdi]
    movsx   r11d, byte ptr [rsi]
    sub     r10d, ecx
    sub     r11d, r8d
    imul    r10d, r11d
    add     eax, r10d
    inc     rdi
    inc     rsi
    dec     edx
    jnz     .Lsse_tail_loop

.Lsse_done:
    ret
.size takt_dot_i8_sse41, .-takt_dot_i8_sse41


/* =========================================================================
 * AVX2 Kernel: 16 int8 elements per iteration (vpmovsxbw + vpsubw + vpmaddwd)
 * ========================================================================= */
.global takt_dot_i8_avx2
.type takt_dot_i8_avx2, @function
.p2align 4
takt_dot_i8_avx2:
    vpxor   ymm0, ymm0, ymm0        /* ymm0 = 8 x int32 accumulator = {0} */
    xor     eax, eax
    test    edx, edx
    jz      .Lavx_done

    /* Broadcast a_zp (ecx) and b_zp (r8d) into 16 x int16 lanes */
    vmovd   xmm4, ecx
    vpbroadcastw ymm4, xmm4         /* ymm4 = 16 x (int16)a_zp */

    vmovd   xmm5, r8d
    vpbroadcastw ymm5, xmm5         /* ymm5 = 16 x (int16)b_zp */

    mov     r9d, edx
    shr     r9d, 4                  /* r9d = len / 16 */
    jz      .Lavx_tail

.p2align 4
.Lavx_loop16:
    vpmovsxbw ymm1, xmmword ptr [rdi] /* load 16 int8 -> 16 int16 */
    vpmovsxbw ymm2, xmmword ptr [rsi] /* load 16 int8 -> 16 int16 */
    vpsubw  ymm1, ymm1, ymm4          /* da = a - a_zp */
    vpsubw  ymm2, ymm2, ymm5          /* db = b - b_zp */
    vpmaddwd ymm1, ymm1, ymm2         /* 8 x int32 pair products */
    vpaddd  ymm0, ymm0, ymm1          /* accumulate */
    add     rdi, 16
    add     rsi, 16
    dec     r9d
    jnz     .Lavx_loop16

    /* Horizontal sum of 8 x int32 in ymm0 -> eax */
    vextracti128 xmm1, ymm0, 1
    vpaddd  xmm0, xmm0, xmm1
    vpshufd xmm1, xmm0, 0x4E
    vpaddd  xmm0, xmm0, xmm1
    vpshufd xmm1, xmm0, 0xB1
    vpaddd  xmm0, xmm0, xmm1
    vmovd   eax, xmm0

.Lavx_tail:
    and     edx, 15
    jz      .Lavx_done

.Lavx_tail_loop:
    movsx   r10d, byte ptr [rdi]
    movsx   r11d, byte ptr [rsi]
    sub     r10d, ecx
    sub     r11d, r8d
    imul    r10d, r11d
    add     eax, r10d
    inc     rdi
    inc     rsi
    dec     edx
    jnz     .Lavx_tail_loop

.Lavx_done:
    vzeroupper
    ret
.size takt_dot_i8_avx2, .-takt_dot_i8_avx2

.section .note.GNU-stack,"",@progbits
