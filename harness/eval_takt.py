#!/usr/bin/env python3
"""
Takt Karpathy Empirical Evaluation Harness (harness/eval_takt.py)

Runs end-to-end automated verification & quantitative measurement:
  1. Compiles fresh .onnx -> .takt models via tools/onnx2takt.py
  2. Executes tools/verify_parity.py (bit-exact Scalar == SSE4.1 == AVX2 == Python INT8,
     quantized error vs ONNX Runtime, zero-allocation static symbol audit, 10k-iter latency)
  3. Runs #![no_std] Rust safety core unit & adversarial fault suite (`cargo test`)
  4. Summarizes quantitative metrics into docs/evidence/host_eval_summary.json

SPDX-License-Identifier: Apache-2.0
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def run_step(label: str, cmd: list[str], cwd: Path) -> str:
    print(f"[eval_takt] >>> {label}")
    res = subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True)
    if res.returncode != 0:
        print(res.stdout)
        print(res.stderr, file=sys.stderr)
        raise SystemExit(f"[eval_takt] FAILED at {label} (exit {res.returncode})")
    print(res.stdout.strip())
    return res.stdout


def main() -> None:
    run_step("ONNX-to-Takt INT8 Compiler", [sys.executable, "tools/onnx2takt.py"], ROOT)
    parity_out = run_step("Bit-Exact SIMD Parity & Zero-Alloc Audit", [sys.executable, "tools/verify_parity.py"], ROOT)
    parity = json.loads(parity_out)

    # Locate cargo (handles Windows ~/.cargo/bin automatically)
    cargo = "cargo"
    win_cargo = Path.home() / ".cargo" / "bin" / "cargo.exe"
    if win_cargo.exists():
        cargo = str(win_cargo)

    rust_out = run_step("Rust #![no_std] Safety Core Tests", [cargo, "test", "--lib", "--", "--nocapture"], ROOT / "core_rust")

    summary = {
        "status": "HOST_ALL_GREEN",
        "qnx_target_capture": "PENDING_QNX_SDP_8_0_QEMU",
        "zero_heap_alloc_symbols": parity["zero_heap_alloc_symbols_verified"],
        "dot_parity": parity["dot_kernel_parity"],
        "models": parity["models"],
        "rust_test_tail": [line for line in rust_out.splitlines() if "test result:" in line],
    }
    out_path = ROOT / "docs" / "evidence" / "host_eval_summary.json"
    out_path.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(f"[eval_takt] Saved summary to {out_path}")


if __name__ == "__main__":
    main()
