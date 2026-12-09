# TAKT (`/dev/takt0`) — Master Engineering Specification

**Event:** QNX Global Hackathon (Deadline: Dec 15, 2026 @ 7:00 PM GMT)
**Primary Category:** Low-level Software ($4,000)
**Bonus Targets:** Best Use of QNX-Specific Technologies ($3,500) · Best Codelab / Tutorial ($3,500) · Grand Prize ($10,000)

## 1. Non-Negotiable Ground Rules
1. **QNX OS 8.0 vs. ONNX:** QNX OS 8.0 is the real-time microkernel OS (`qcc`, Neutrino IPC, Resource Managers). ONNX is the offline neural network model interchange format (`.onnx`). Takt compiles `.onnx` models offline via `tools/onnx2takt.py` into flat, integer-only, zero-allocation `.takt` binaries and runs them natively inside `/dev/takt0` on QNX 8.0.
2. **Host & Guest Budgets:** Cap all parallel builds at `-j4` (16 GB RAM host). Target QNX 8.0 QEMU runs in 512–1024 MB guest RAM with zero GPU passthrough. All `.takt` models stay well under 5 MB. Zero cloud dependencies in the QNX real-time path.
3. **QNX Non-Commercial License Compliance:** Never publish or claim comparative "QNX vs. Linux" OS benchmarks. Benchmark strictly internal Takt configurations inside QNX 8.0 (e.g., Prioritized + Isolated + Guardrailed vs. Unprioritized Contention on the same QNX 8.0 QEMU instance), explicitly disclosing KVM vs. TCG emulation timing caveats.
4. **Zero Hallucination & Human Authorization:** Never fabricate `qcc` outputs, `uname -a`, `ClockCycles()` numbers, or test logs. New public Apache-2.0 repo (never a fork). Pause for explicit human approval before `git push`, `vercel --prod`, or Devpost submission.

## 2. Four Exact Real-World Physical AI Problems Solved
1. **Mixed-Criticality Starvation & Latency Jitter:** Static `mlockall()`-pinned arena + integer-only INT8 GEMV + `SCHED_FIFO` priority inheritance + APS/core pinning + Burns-Davis `HI`/`LO` load shedding.
2. **Silent Physical-AI Failures & Unconstrained Unsafe Actions:** OS-isolated `#![no_std]` Rust (or strict C11) safety core enforcing monotonic sensor epoch bounds, worst-case authorization $G_{\text{rob}}(a_t)$, continuous safe-set projection $\Pi_{\mathcal{A}_t^{\text{safe}}}(a_t)$, and Lui Sha Simplex HAC fallback.
3. **Cross-Process Tensor Tampering & Zero-Copy Security Leaks:** Per-client capability-scoped `shm_create_handle()` zero-copy shared memory, `ConnectClientInfoExt()` UID/GID ACL enforcement, and `procmgr_ability()` least-privilege drop.
4. **Cascading Crash Failures & Blind Post-Incident Audits:** User-space resource manager isolation (`slay -9` client survivability with 0 missed Priority-60 beats), authentic `ESRCH` notification + HAM/`takt_watch` automatic respawn, and monotonic `slog2` + `TraceEvent` audit ledger.

## 3. Grounded Research Papers
1. Barak Or (May 2026), `arXiv:2606.00090` — Conservative runtime action authorization $q_t(a_t)$, $G_{\text{rob}}(a_t)$, safe-set projection $\Pi_{\mathcal{A}_t^{\text{safe}}}(a_t)$.
2. Blanco et al. (RTNS 2026), `arXiv:2610.29503` — Separation of performance optimization from HRT safety via deterministic admission certification gate.
3. Burns & Davis (2026, 14th Ed.) — Dual-criticality `HI`/`LO` Adaptive Mixed-Criticality (AMC) runtime mode switching.
4. Jacob et al. (CVPR 2018), `arXiv:1712.05877` — Integer-arithmetic-only affine INT8 quantization with dyadic fixed-point rescaling $M = 2^{-n} M_0$.
5. David et al. (MLSys 2021), `arXiv:2010.08678` — TensorFlow Lite Micro flat binary layout and compile-time pre-planned static tensor arena.
6. Lui Sha (IEEE Software 2001) — Simplex Architecture atomic switch from High-Performance Controller (HPC) to High-Assurance Controller (HAC).
7. Klein et al. (SOSP 2009) — seL4 capability security principle applied to microkernel zero-ambient-authority boundaries.

## 4. Patched Low-Level Fallback Rules
1. **SIMD `SIGILL` Prevention:** Runtime CPUID dispatch `AVX2 -> SSE4.1 -> C11 scalar`.
2. **QSTI `aps` / `ham` Fallback:** Probe `aps show` and `pidin | grep ham` live. If `aps` returns `ENOSYS`, enforce `SCHED_FIFO` + `ThreadCtl(_NTO_TCTL_RUNMASK)` + AMC `LO` shedding. If `ham` is absent, run `takt_watch` supervisor daemon using `procmgr_event_notify` / `waitpid`.
3. **Safety Core Dual-Implementation:** Primary `#![no_std]` Rust staticlib (`core_rust/`) for `x86_64-pc-nto-qnx800` + bit-identical strict C11 fallback (`src/safety/`, `-std=c11 -Wall -Wextra -Werror`) selectable via `USE_RUST_CORE=1|0` so builds succeed even without QNX's custom Rust target installed.
