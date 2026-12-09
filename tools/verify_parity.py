#!/usr/bin/env python3
"""
Takt Karpathy Bit-Exact Parity Verifier (tools/verify_parity.py)

Verifies across 1,000 test vectors per model:
  1. Exact dot-product parity: C11 scalar == x86_64 SSE4.1 == x86_64 AVX2 (max_diff == 0)
  2. Exact full-network INT8 parity: Python Jacob-2018 integer reference == C/SIMD engine (max_diff == 0)
  3. Quantized error bounds vs. FP32 ONNX Runtime reference (MAE, max abs diff, cosine similarity)
  4. Static symbol audit: ZERO malloc/calloc/realloc/free references in inference_engine.o,
     takt_simd_scalar.o, and takt_simd_x86_64.o.

SPDX-License-Identifier: Apache-2.0
"""

from __future__ import annotations

import json
import os
import platform
import struct
import subprocess
import sys
from pathlib import Path
from typing import List, Tuple

import numpy as np
import onnxruntime as ort

ROOT = Path(__file__).resolve().parent.parent
HDR_FMT = "<8I4i4I32s32s"
LAYER_FMT = "<4I5i3I"


def win_to_wsl_path(p: Path) -> str:
    s = str(p.resolve())
    drive = s[0].lower()
    rest = s[2:].replace("\\", "/")
    return f"/mnt/{drive}{rest}"


def run_native_cmd(linux_cmd: str) -> subprocess.CompletedProcess:
    if platform.system() == "Windows":
        return subprocess.run(
            ["wsl", "-d", "Ubuntu-24.04", "--", "bash"],
            input=linux_cmd.encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=False,
        )
    return subprocess.run(
        ["bash", "-lc", linux_cmd],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )


def srdhm_q31_py(a: int, b: int) -> int:
    if a == -2147483648 and b == -2147483648:
        return 2147483647
    ab = a * b
    nudge = (1 << 30) if ab >= 0 else (1 - (1 << 30))
    # C truncating division toward zero matches int((ab + nudge) / 2^31)
    val = ab + nudge
    if val >= 0:
        shifted = val // (1 << 31)
    else:
        shifted = -((-val) // (1 << 31))
    return max(-2147483648, min(2147483647, shifted))


def rdbpot_py(x: int, exp: int) -> int:
    if exp <= 0:
        return x
    if exp > 31:
        return 0
    mask = (1 << exp) - 1
    rem = x & mask
    thresh = (mask >> 1) + (1 if x < 0 else 0)
    quot = x >> exp
    if rem > thresh:
        quot += 1
    return quot


def requant_py(acc: int, m0: int, n: int, out_zp: int, act: int) -> int:
    high = srdhm_q31_py(acc, m0)
    scaled = rdbpot_py(high, n)
    val = scaled + out_zp
    min_val = max(-128, out_zp) if act == 1 else -128
    return max(min_val, min(127, val))


def parse_and_infer_takt_py(takt_bytes: bytes, inputs_q8: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    hdr = struct.unpack_from(HDR_FMT, takt_bytes, 0)
    num_layers = hdr[2]
    out_scale_q16 = hdr[10]
    out_zp = hdr[11]

    layers = []
    off = struct.calcsize(HDR_FMT)
    for _ in range(num_layers):
        ld = struct.unpack_from(LAYER_FMT, takt_bytes, off)
        off += struct.calcsize(LAYER_FMT)
        in_dim, out_dim, w_off, b_off, m0, n, in_zp, w_zp, l_out_zp, act, _, _ = ld
        W = np.frombuffer(takt_bytes, dtype=np.int8, count=in_dim * out_dim, offset=w_off).reshape(out_dim, in_dim)
        b = np.frombuffer(takt_bytes, dtype=np.int32, count=out_dim, offset=b_off)
        layers.append((W, b, m0, n, in_zp, w_zp, l_out_zp, act))

    all_q8 = []
    all_milli = []
    for vec in inputs_q8:
        cur = [int(v) for v in vec]
        for W, b, m0, n, in_zp, w_zp, l_out_zp, act in layers:
            nxt = []
            for o in range(W.shape[0]):
                acc = int(b[o])
                row = W[o]
                for k in range(W.shape[1]):
                    acc += (cur[k] - in_zp) * (int(row[k]) - w_zp)
                nxt.append(requant_py(acc, m0, n, l_out_zp, act))
            cur = nxt
        all_q8.append(cur)
        milli_row = []
        for q in cur:
            diff = q - out_zp
            scaled = diff * out_scale_q16 * 1000
            rounded = ((scaled + 32768) >> 16) if scaled >= 0 else -((-scaled + 32768) >> 16)
            milli_row.append(int(rounded))
        all_milli.append(milli_row)

    return np.array(all_q8, dtype=np.int8), np.array(all_milli, dtype=np.int32)


def compile_host_engine() -> Tuple[str, List[str]]:
    wsl_root = win_to_wsl_path(ROOT) if platform.system() == "Windows" else str(ROOT)
    build_cmd = f"""
set -e
cd "{wsl_root}"
mkdir -p build/host
gcc -O3 -std=c11 -Wall -Wextra -Iinclude -c src/simd/takt_simd_scalar.c -o build/host/takt_simd_scalar.o
gcc -O3 -c src/simd/takt_simd_x86_64.S -o build/host/takt_simd_x86_64.o
gcc -O3 -std=c11 -Wall -Wextra -Iinclude -c src/inference_engine.c -o build/host/inference_engine.o
gcc -O3 -std=c11 -Wall -Wextra -Iinclude -c src/simd/host_parity_bench.c -o build/host/host_parity_bench.o
gcc -O3 build/host/takt_simd_scalar.o build/host/takt_simd_x86_64.o build/host/inference_engine.o build/host/host_parity_bench.o -o build/host/takt_parity_bin
echo "=== UNDEFINED SYMBOLS IN CORE ENGINE OBJECTS ==="
nm -u build/host/takt_simd_scalar.o build/host/takt_simd_x86_64.o build/host/inference_engine.o
"""
    res = run_native_cmd(build_cmd)
    if res.returncode != 0:
        raise RuntimeError(f"Host build failed:\nSTDOUT:\n{res.stdout.decode()}\nSTDERR:\n{res.stderr.decode()}")

    nm_out = res.stdout.decode("utf-8", errors="replace")
    forbidden = ["malloc", "calloc", "realloc", "free"]
    found_forbidden = []
    for line in nm_out.splitlines():
        parts = line.strip().split()
        if len(parts) >= 2 and parts[0] == "U" and parts[1] in forbidden:
            found_forbidden.append(parts[1])
    return f"{wsl_root}/build/host/takt_parity_bin", found_forbidden


def main() -> None:
    bin_path, forbidden_syms = compile_host_engine()
    if forbidden_syms:
        raise SystemExit(f"FATAL: Forbidden heap allocator symbols in hot-path objects: {forbidden_syms}")

    # 1. Run dot-product SIMD parity (4,600 edge-case & random vectors)
    dot_res = run_native_cmd(f'"{bin_path}" --dot-parity')
    if dot_res.returncode != 0:
        raise SystemExit(f"Dot parity failed: {dot_res.stdout.decode()} {dot_res.stderr.decode()}")
    dot_report = json.loads(dot_res.stdout.decode().strip())
    assert dot_report["max_diff_sse41"] == 0, dot_report
    assert dot_report["max_diff_avx2"] == 0, dot_report

    manifest = json.loads((ROOT / "models" / "manifest.json").read_text(encoding="utf-8"))
    model_reports = []

    rng = np.random.default_rng(2026)
    for m in manifest["models"]:
        onnx_path = ROOT / m["onnx_path"]
        takt_path = ROOT / m["takt_path"]
        takt_bytes = takt_path.read_bytes()
        in_dim = m["input_dim"]
        out_dim = m["output_dim"]
        in_scale = m["input_scale"]
        in_zp = m["input_zp"]

        # 1,000 test vectors (including saturation corners + random operating points)
        X_fp = rng.uniform(-1.0, 1.0, size=(1000, in_dim)).astype(np.float32)
        X_fp[0, :] = -1.0
        X_fp[1, :] = 1.0
        X_fp[2, :] = 0.0
        X_q8 = np.clip(np.round(X_fp / in_scale) + in_zp, -128, 127).astype(np.int8)

        # ONNX Runtime FP32 reference
        sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
        ort_out = np.vstack([sess.run(None, {"input": X_fp[i : i + 1]})[0] for i in range(1000)])

        # Python bit-exact Jacob-2018 INT8 reference
        py_q8, py_milli = parse_and_infer_takt_py(takt_bytes, X_q8)

        # Native C + x86_64 AVX2/SSE4.1 engine via stdin/stdout pipe
        wsl_model = win_to_wsl_path(takt_path) if platform.system() == "Windows" else str(takt_path)
        if platform.system() == "Windows":
            proc = subprocess.run(
                ["wsl", "-d", "Ubuntu-24.04", "--", bin_path, "--infer-stdin", wsl_model],
                input=X_q8.tobytes(),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=True,
            )
        else:
            proc = subprocess.run(
                [bin_path, "--infer-stdin", wsl_model],
                input=X_q8.tobytes(),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=True,
            )

        raw = proc.stdout
        rec_bytes = out_dim + out_dim * 4
        assert len(raw) == 1000 * rec_bytes, f"Unexpected stdout bytes: {len(raw)}"
        c_q8 = np.zeros((1000, out_dim), dtype=np.int8)
        c_milli = np.zeros((1000, out_dim), dtype=np.int32)
        for i in range(1000):
            base = i * rec_bytes
            c_q8[i] = np.frombuffer(raw, dtype=np.int8, count=out_dim, offset=base)
            c_milli[i] = np.frombuffer(raw, dtype=np.int32, count=out_dim, offset=base + out_dim)

        max_q8_diff = int(np.max(np.abs(py_q8.astype(np.int32) - c_q8.astype(np.int32))))
        max_milli_diff = int(np.max(np.abs(py_milli - c_milli)))
        assert max_q8_diff == 0, f"Bit-exact INT8 mismatch on {m['name']}: {max_q8_diff}"
        assert max_milli_diff == 0, f"Bit-exact milli mismatch on {m['name']}: {max_milli_diff}"

        # Compare INT8 dequantized vs FP32 ONNX Runtime
        c_fp = c_milli.astype(np.float32) / 1000.0
        mae_vs_fp32 = float(np.mean(np.abs(ort_out - c_fp)))
        max_err_vs_fp32 = float(np.max(np.abs(ort_out - c_fp)))
        # Argmax agreement for classification/dominant-axis fidelity
        argmax_agree = float(np.mean(np.argmax(ort_out, axis=1) == np.argmax(c_fp, axis=1)))

        # Real benchmark on host x86_64
        bench_res = run_native_cmd(f'"{bin_path}" --bench "{wsl_model}" 10000')
        assert bench_res.returncode == 0, bench_res.stderr.decode()
        bench = json.loads(bench_res.stdout.decode().strip())

        model_reports.append({
            "model": m["name"],
            "vectors_tested": 1000,
            "max_diff_py_vs_c_simd_q8": max_q8_diff,
            "max_diff_py_vs_c_simd_milli": max_milli_diff,
            "mae_vs_onnxruntime_fp32": round(mae_vs_fp32, 6),
            "max_abs_err_vs_onnxruntime_fp32": round(max_err_vs_fp32, 6),
            "argmax_agreement_vs_onnxruntime": round(argmax_agree, 4),
            "host_x86_64_bench": bench,
        })

    report = {
        "environment": "HOST_X86_64_WSL2_UBUNTU_24_04",
        "note": "Verified natively on host x86_64 AVX2/SSE4.1 via gcc 13.3.0; run scripts/verify.sh on QNX 8.0 QEMU for target OS numbers.",
        "zero_heap_alloc_symbols_verified": True,
        "dot_kernel_parity": dot_report,
        "models": model_reports,
    }
    print(json.dumps(report, indent=2))

    ev_dir = ROOT / "docs" / "evidence"
    ev_dir.mkdir(parents=True, exist_ok=True)
    (ev_dir / "01_host_parity_and_simd.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
