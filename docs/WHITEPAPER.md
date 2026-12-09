# Takt (`/dev/takt0`): A Deterministic, Zero-Allocation AI Inference and OS-Enforced Action-Guardrail Resource Manager for QNX OS 8.0

**Authors:** Takt Project Contributors  
**Target Platform:** BlackBerry QNX OS 8.0 (Neutrino Microkernel, `x86_64` & `aarch64le`)  
**License:** Apache-2.0  
**Date:** December 2026  

---

## Abstract

Deploying neural policies alongside hard real-time (HRT) control loops on consolidated Physical AI hardware—humanoid robots, software-defined vehicles (SDVs), bedside medical instruments, and industrial PLCs—exposes four systemic runtime hazards: (1) mixed-criticality CPU starvation and heap/GC latency jitter, (2) silent physical-AI failures where models emit syntactically valid yet physically unsafe actuator commands, (3) cross-process tensor tampering or zero-copy security leaks, and (4) cascading crash failures without tamper-evident post-incident audit trails.

We present **Takt** (`/dev/takt0`), a microkernel-native QNX OS 8.0 resource manager that elevates bounded AI inference and runtime action authorization into first-class OS primitives. Standard `.onnx` models are compiled offline via `tools/onnx2takt.py` into flat, 32-byte-aligned, integer-arithmetic-only `.takt` binaries (< 5 KB for reflex/triage policies) using dyadic fixed-point rescaling ($M = 2^{-n} M_0$, zero floating-point operations in the inner loop) and a compile-time pre-planned static tensor arena locked into physical RAM with `mlockall()`. Inside `/dev/takt0`, every inference passes through a zero-allocation strict C11 runtime safety core (`src/safety/takt_safety_c11.c`, compiled `-std=c11 -Wall -Wextra -Werror`, cross-verified bit-for-bit against the `#![no_std]` Rust reference core in `core_rust/`) enforcing conservative worst-case runtime action authorization $G_{\text{rob}}(a_t)$, continuous safe-set projection $\tilde{a}_t = \Pi_{\mathcal{A}_t^{\text{safe}}}(a_t)$, Adaptive Mixed-Criticality (AMC) `HI`/`LO` load shedding, and a Lui Sha Simplex High-Assurance Controller (HAC) fallback. Capability-scoped zero-copy shared memory (`shm_create_handle()`), kernel-verified UID/GID ACL checks (`ConnectClientInfoExt()`), and least-privilege confinement (`procmgr_ability()`) isolate mixed-criticality tenants at the microkernel boundary.

---

## 1. Introduction: Four Runtime Hazards in Physical AI

Modern Physical AI platforms consolidate heterogeneous neural workloads—200 Hz reflex/obstacle policies, anomaly triage classifiers, and asynchronous soft real-time (SRT) planning agents—onto shared multi-core embedded silicon. Running inference inside application-level runtimes creates four concrete failure modes:

1. **Mixed-Criticality Starvation & Latency Jitter:** Background agentic bursts and dynamic memory management (`malloc`/`free`, garbage collection, page faults) stall safety-critical reflex loops past microsecond deadlines.
2. **Silent Physical-AI Failures & Unconstrained Actions:** As formalized by Or [1], neural policies frequently produce confident, well-typed commands that violate physical safety envelopes (e.g., 185 Nm commanded on a 120 Nm actuator) or act on stale sensor frames (> 20 ms old). Prompt-level or in-process safety checks share the same address space and scheduling priority as untrusted agents and can be bypassed or starved.
3. **Cross-Process Tensor Tampering:** Copying tensors across sockets introduces serialization jitter, whereas global POSIX shared memory allows compromised low-trust clients to inspect or corrupt safety-critical weights, inputs, or guardrail envelopes.
4. **Cascading Crash Failures & Blind Audits:** Monolithic inference daemons lack per-client resource reclamation and deterministic crash notifications, risking leaked shared memory or silent actuator freezes with no monotonic forensic log.

**Strict Architectural Disambiguation:** Throughout this paper, **QNX OS 8.0** refers exclusively to the real-time microkernel operating system (`qcc`, Neutrino IPC, Resource Managers), while **ONNX** (Open Neural Network Exchange) refers exclusively to the offline neural network interchange format (`.onnx`). Takt bridges them cleanly: `.onnx` graphs are compiled offline into zero-allocation `.takt` binaries executed natively inside QNX 8.0 `/dev/takt0`.

---

## 2. System Architecture & Threat Model

### 2.1 Microkernel Isolation Boundary (`/dev/takt0`)

Takt executes as a dedicated user-space QNX OS 8.0 resource manager (`taktd`) attached at `/dev/takt0` via `resmgr_attach()`. Model weights, ping-pong activation scratchpads (`takt_engine_slot_t`), and safety policies (`takt_guard_policy_t`) reside strictly inside `taktd`'s `mlockall(MCL_CURRENT | MCL_FUTURE)`-pinned address space.

```text
+-------------------------------+      +----------------------------------+
| Priority-60 SCHED_FIFO Client |      | Priority-15 SRT Agent Client     |
| (takt_safety_client, 200 Hz)  |      | (takt_agent_client, untrusted)   |
+---------------+---------------+      +----------------+-----------------+
                | MsgSend(devctl) + shm_open_handle()   | MsgSend(devctl)
                v                                       v
===========================================================================
                QNX OS 8.0 Microkernel Boundary (procnto)
   ConnectClientInfoExt() UID/PID | SCHED_FIFO Priority Inheritance
   shm_create_handle() PID-Scoped | procmgr_ability() Least Privilege
===========================================================================
                |                                       |
                v                                       v
+-------------------------------------------------------------------------+
|                    /dev/takt0 Resource Manager (taktd)                  |
|                                                                         |
|  1. Blanco RTNS 2026 + Burns-Davis AMC Admission Gate (HI / LO Mode)    |
|  2. Static-Arena INT8 Engine (AVX2 -> SSE4.1 -> Scalar CPUID Dispatch)  |
|  3. Strict C11 Safety Core (`src/safety/takt_safety_c11.c`, vs Rust ref) |
|  4. Monotonic Telemetry: ClockCycles(), slog2f(), TraceEvent()          |
+-------------------------------------------------------------------------+
```

### 2.2 Threat Model & Capability Security (seL4 Principle)

Following Klein et al.'s seL4 zero-ambient-authority capability discipline [7], Takt treats every client process as potentially buggy or compromised:
* **Caller Identity:** Every `io_devctl()` request extracts kernel-authenticated `(pid, euid)` via `ConnectClientInfoExt()`. Unprivileged callers (`euid != 0` and `euid != policy.allowed_policy_uid`) attempting `DCMD_TAKT_LOAD_MODEL`, `DCMD_TAKT_SET_POLICY`, or `DCMD_TAKT_FORCE_MODE` are denied with `EPERM`.
* **Per-Client Zero-Copy Isolation:** `DCMD_TAKT_CREATE_SHM_SLOT` creates an anonymous shared memory object (`shm_open(SHM_ANON, ...)`) and issues a PID-scoped handle via `shm_create_handle(fd, client_pid, O_RDWR, &handle, 0)`. A second client attempting to attach another process's handle fails at the kernel boundary (`EACCES`/`ESRCH`), and `DCMD_TAKT_INFER_SHM` enforces `(owner_pid, owner_uid)` equality.
* **Privilege Drop & Binary Hardening:** Immediately after `resmgr_attach()` and `mlockall()`, `taktd` invokes `procmgr_ability()` (`PROCMGR_AOP_LOCK` + `PROCMGR_AID_EOL`) to strip ambient root abilities (`PROCMGR_AID_SPAWN_SETUID`, `PROCMGR_AID_REBOOT`, `PROCMGR_AID_PATHSPACE`), retaining only `PROCMGR_AID_PRIORITY` and `PROCMGR_AID_MEM_LOCK`. QNX ELF builds are PIE-linked with optional `HARDEN=1` (`-fstack-protector-strong`, `-D_FORTIFY_SOURCE=2`, `-Wl,-z,relro,-z,now` RELRO).
* **Two-Plane Separation (Non-RT Voice/MCP/Cron):** External orchestration (`mcp/takt_mcp_server.py`, `tools/takt_cron.py`, and AssemblyAI v3 duplex voice in `web/`) executes strictly in the non-real-time operator plane over `ws://127.0.0.1:8765`, ensuring zero cloud or Python overhead ever enters `/dev/takt0`.
* **Crash Reclamation & Recovery:** If a client dies mid-inference (`slay -9`), QNX invokes `io_close_ocb()`, calling `takt_shm_reclaim_pid()` to unmap and close its slot with zero memory leaks. If `taktd` itself terminates, clients receive authentic QNX `ESRCH` to transition actuators to safe state while HAM (or fallback supervisor `takt_watch` when QSTI IFS omits `ham`) respawns `/dev/takt0` within 50 ms.

---

## 3. Mathematical Formulation

### 3.1 Integer-Arithmetic-Only INT8 Inference (Jacob et al. [4] & TFLite Micro [5])

Every tensor $r$ is affine-quantized as $r = S(q - Z)$ with $q, Z \in [-128, 127]$ (`int8_t`) and real scale $S > 0$. For a dense layer with input $x$, symmetric weights $W$ ($Z_W = 0$), and `int32` bias $b$ quantized at $S_b = S_x S_W$:

$$\text{acc}_o = b_o + \sum_{k=0}^{D_{\text{in}}-1} \big((int32)x_k - Z_x\big)\big((int32)W_{o,k} - Z_W\big)$$

The real rescaling multiplier $M = \frac{S_x S_W}{S_y} \in (0, 1)$ is decomposed offline into dyadic fixed-point form $M = 2^{-n} M_0$ where $M_0 \in [2^{30}, 2^{31}-1]$ (Q31) and $n \ge 0$. At runtime, zero floating-point instructions execute:

$$y_o = \operatorname{clamp}_{[y_{\min}, 127]}\!\left(Z_y + \operatorname{RDBPOT}\!\big(\operatorname{SRDHM}(\text{acc}_o, M_0),\, n\big)\right)$$

where $y_{\min} = Z_y$ fuses ReLU activation directly into saturating quantization, and $y_{\min} = -128$ otherwise. Weights are packed into a flat, 32-byte-aligned `.takt` file (128-byte header + 48-byte layer descriptors) inspired by TensorFlow Lite Micro [5]; activation scratchpads alternate between two pre-allocated static buffers (`arena_ping`, `arena_pong`) with zero dynamic heap allocation.

On `x86_64`, `takt_simd_x86_64.S` computes 16-wide AVX2 (`vpmovsxbw` $\to$ `vpsubw` $\to$ `vpmaddwd` $\to$ `vpaddd`) and 8-wide SSE4.1 dot products. Because $|x_k - Z_x| \le 255$ and $|W_{o,k} - Z_W| \le 255$, pairwise products satisfy $|d_a d_b| \le 65{,}025$ and `vpmaddwd` sums lie strictly within $[-130{,}050, 130{,}050]$, guaranteeing **zero intermediate overflow** and **0-LSB bit-exact parity** with `takt_dot_i8_scalar()`. Runtime `CPUID` + `XGETBV` dispatch (`AVX2 -> SSE4.1 -> scalar`) prevents `SIGILL` on QEMU TCG emulation.

### 3.2 Conservative Action Authorization & Safe-Set Projection (Or [1])

Let $a_t \in \mathbb{Z}^d$ denote the neural policy's proposed command in fixed-point milli-units, $\mathcal{U}_t$ the state/sensor uncertainty margin vector $u \ge 0$, $[a^{\min}, a^{\max}]$ the physical actuator envelope, and $\Delta$ the per-step slew-rate limit from prior authorized command $a_{t-1}^*$. Takt computes the conservative inner bounds $l_j^{\text{eff}} = a_j^{\min} + u_j$, $h_j^{\text{eff}} = a_j^{\max} - u_j$, and worst-case violation score:

$$q_t(a_t) = \max_{1 \le j \le d} \max\!\Big(l_j^{\text{eff}} - a_{t,j},\; a_{t,j} - h_j^{\text{eff}},\; |a_{t,j} - a_{t-1,j}^*| - \Delta_j\Big)$$

$$G_{\text{rob}}(a_t) = \mathbb{I}\!\big[q_t(a_t) \le 0\big]$$

When $G_{\text{rob}}(a_t) = 0$ and the feasible safe set $\mathcal{A}_t^{\text{safe}} = \prod_{j=1}^d [L_j, H_j]$ (with $L_j = \max(l_j^{\text{eff}}, a_{t-1,j}^* - \Delta_j)$, $H_j = \min(h_j^{\text{eff}}, a_{t-1,j}^* + \Delta_j)$) is non-empty, Takt emits the exact Euclidean projection:

$$\tilde{a}_t = \Pi_{\mathcal{A}_t^{\text{safe}}}(a_t), \qquad \tilde{a}_{t,j} = \operatorname{clamp}(a_{t,j},\, L_j,\, H_j)$$

### 3.3 Simplex Architecture High-Assurance Controller Switch (Sha [6])

Whenever any hard silent-failure predicate triggers—stale sensor epoch ($\text{age}_t > \tau_{\max}$), out-of-distribution input norm ($\|x\|_1 > \eta_{\text{ood}}$), inference deadline overrun ($t_{\text{infer}} > D_{\text{budget}}$), or empty safe-set intersection ($L_j > H_j$)—the Simplex Decision Logic atomically discards the Complex Subsystem (INT8 neural output) and emits the formally auditable High-Assurance Controller baseline $a^{\text{HAC}}$ (e.g., straight steering, firm brake, zero knee torque), recording a monotonic `slog2` + `TraceEvent` audit record.

### 3.4 Adaptive Mixed-Criticality (AMC) & RTNS 2026 Certification Gate (Burns & Davis [3], Blanco et al. [2])

Each workload carries criticality $L_i \in \{\text{LO}, \text{HI}\}$ and offline-profiled execution bounds $(C_i(\text{LO}), C_i(\text{HI}), D_i, T_i)$. Following Blanco et al. [2], Takt separates SRT throughput from HRT safety via an explicit admission certification gate: an aperiodic `LO` request with WCET $C_{\text{LO}}$ is admitted only when operating in `LO` mode **and** available slack satisfies $C_{\text{LO}} + C_{\text{HI}}(\text{HI}) \le \text{slack}$. Following Burns & Davis [3], if any `HI` job observes execution time exceeding $C(\text{LO})$, Takt triggers an atomic `LO -> HI` mode switch that sheds all incoming `LO` requests (`TAKT_ERR_SHED_LO`) until 8 consecutive calm `HI` completions verify recovery. Combined with QNX `SCHED_FIFO` priority inheritance (`PTHREAD_PRIO_INHERIT` mutexes) and APS (or `ThreadCtl(_NTO_TCTL_RUNMASK)` fallback if QSTI IFS omits `aps`), Priority-60 safety reflexes remain insulated from Priority-15 agent load.

---

## 4. Empirical Evaluation

> **QNX Non-Commercial License Disclosure:** In strict compliance with the QNX Non-Commercial License, this paper reports **zero** comparative OS benchmarks (no QNX-vs-Linux comparisons). Section 4.1 presents host `x86_64` numerical parity, static zero-allocation, and safety-core verification captured verbatim on WSL2 Ubuntu 24.04 (`gcc 13.3.0`, `rustc 1.98.1`). Section 4.2 defines the internal QNX OS 8.0 QEMU benchmark protocol executed via `scripts/verify.sh`.

### 4.1 Verified Host Numerical Parity, Static Memory & Safety Core Results

Captured verbatim in `docs/evidence/01_host_parity_and_simd.json` and `docs/evidence/host_eval_summary.json`:

| Metric / Verification Check | `reflex_safety.takt` (`32->64->32->4`) | `anomaly_triage.takt` (`32->48->24->4`) | Source Evidence |
|---|---:|---:|---|
| `.onnx` FP32 size $\to$ `.takt` INT8 size | `17,650 B` $\to$ **`4,912 B`** | `11,792 B` $\to$ **`3,376 B`** | `models/manifest.json` |
| Static ping-pong activation arena | **`128 B`** | **`96 B`** | `01_host_parity_and_simd.json` |
| Hot-path `malloc`/`calloc`/`realloc`/`free` symbols (`nm -u`) | **`0`** | **`0`** | `tools/verify_parity.py` |
| Dot-kernel parity (`4,600` edge/random vectors, SSE4.1 & AVX2 vs Scalar) | **`0` max diff** | **`0` max diff** | `01_host_parity_and_simd.json` |
| Full-network parity (`1,000` vectors, Python INT8 vs C/AVX2) | **`0` max diff** | **`0` max diff** | `01_host_parity_and_simd.json` |
| Quantized MAE vs FP32 ONNX Runtime | `0.006021` | `0.011760` | `01_host_parity_and_simd.json` |
| Argmax agreement vs FP32 ONNX Runtime | `98.9%` | `98.7%` | `01_host_parity_and_simd.json` |
| Host `x86_64` AVX2 latency (`p50` / `p95` / `p99`, 10,000 iters) | `784 ns` / `1,072 ns` / `1,353 ns` | `608 ns` / `713 ns` / `1,030 ns` | `01_host_parity_and_simd.json` |
| Host `x86_64` AVX2 throughput | `1,075,596.5 infer/s` | `1,444,904.8 infer/s` | `01_host_parity_and_simd.json` |
| `#![no_std]` Rust unit & 50-fault adversarial suite (`cargo test --lib`) | **`10/10 passed` (`50/50` caught)** | — | `host_eval_summary.json` |
| Integrated C11+AVX2 E2E pipeline (`host_e2e_test`) | **`50/50` caught (`25` projected, `25` Simplex HAC, `0` leaked SHM)** | — | `host_e2e_test` |

### 4.2 Live QNX OS 8.0 QEMU Internal Verification Results (`scripts/verify.sh`)

Executed on **QNX OS 8.0** (`QNX noname 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64`) under QEMU 8.2.2 with **`/dev/kvm`** acceleration (`2 vCPUs @ 2894 MHz`, `1023 MB` RAM, `cycles_per_sec = 2,894,618,316`), with all 7 verbatim guest logs stored in `docs/evidence/`:

| Proof # | Internal QNX 8.0 Test Configuration | Captured Verbatim QNX 8.0 Result | Evidence Log File |
|---|---|---|---|
| **Proof 1** | `taktd` before vs. after 10,000 consecutive inferences (`BENCH_10K_OK`) | `pidin -p taktd mem` unchanged at `1268K code, 16M data, 512K stack, 84K heap` (**0 B heap growth**) | `docs/evidence/proof1_build_zeromalloc.log` |
| **Proof 2** | Bare in-process INT8 compute on QNX 8.0 `takt_parity_bin` (`4,600` dot + `5,000` infer, no IPC overhead) | `max_diff_sse41 = 0`, `max_diff_avx2 = 0`; **`p50 = 743 ns` (`0.74 us`, `2,246 cycles`)**, **`p99 = 1,223 ns`**, **`1,081,074.5 infer/s`** | `docs/evidence/proof2_parity.log` |
| **Proof 3** | Full end-to-end `/dev/takt0` IPC + SHM + guardrail round-trip on CPU 0: Phase A (Prio-15 vs Prio-15 hog, AMC `LO`) vs. Phase B (Prio-60 `SCHED_FIFO` + AMC `HI`) + 2s `tracelogger` trace | Phase A: `p50 = 191,856 cyc (66 us)`, `p99 = 713,646 cyc (246 us)`, `shed = 0/114,639`. Phase B: **`p50 = 91,458 cyc (31 us)` (2.1x lower)**, `p99 = 629,324 cyc (217 us)`, **`shed = 124,644/124,644 (100% LO shed)`**, `0` missed beats; verified via `procnto-smp-instr` kernel trace (`THREADY`/`THRUNNING`/`USREVENT`) | `docs/evidence/proof3_preemption_amc.log`, `docs/evidence/proof3_kernel_trace.txt` |
| **Proof 4** | 50 adversarial proposals (torque overrun, >20 ms stale epoch, steering violation, OOD) | **`50/50` caught** (`25` projected, `25` Simplex HAC) + monotonic `slog2info` `taktd` audit trail | `docs/evidence/proof4_guardrails_50.log` |
| **Proof 5** | Owner `shm_open_handle()` vs. unprivileged UID `1000` cross-client attach & policy write | Owner `handle=0x3` OK (`15,218 ns`); attacker: cross-SHM `errno=3 (ESRCH)`, policy write `rc=1 (EPERM)`, cross-infer `rc=13 (EACCES)` | `docs/evidence/proof5_shm_acl_isolation.log` |
| **Proof 6** | Mid-inference `slay -9 takt_agent_client` while Priority-60 client runs | `active_shm_slots: 1 -> 0` reclaimed via `io_close_ocb`; Priority-60 client: **`120/120` ok, `0` missed** (`p50 = 46 us`) | `docs/evidence/proof6_client_slay.log` |
| **Proof 7** | Mid-stream `slay -9 taktd` (`pid=3112980`) | Client fault detected (`ENTER_SAFE_STATE`); `takt_watch` respawns `pid=4235266` in **50 ms**; `SAFETY_CLIENT_RECONNECTED retries=1`, `TAKT_PING_OK reply=21621` | `docs/evidence/proof7_server_esrch_respawn.log` |

*Hardware Virtualization Disclosure: All target timings above were measured on QEMU 8.2.2 with `/dev/kvm` hardware virtualization enabled (`cycles_per_sec = 2,894,618,316`), not TCG software emulation; `env_probe.log` also records the absence of `aps` and `ham` in the base `mkqnximage` IFS, validating our `SCHED_FIFO` + `RUNMASK` and `takt_watch` fallback paths.*

---

## 5. Limitations & Future Work

1. **Operator Coverage:** The v1 `.takt` compiler lowers standard dense (`Gemm` + `Relu`) ONNX graphs tailored to low-latency reflex and waveform models; extending `onnx2takt.py` to depthwise-separable `Conv1d` and `GRU` cells requires only adding two layer opcodes to `takt_layer_desc_t`.
2. **Hardware Accelerators:** On automotive/robotics SoCs (e.g., ARM64 with NPU/DSP), Takt's `inference_engine.c` dispatch hook can offload `LO` models to accelerator queues while keeping `HI` reflex models pinned on CPU with static cycle bounds.
3. **Formal Verification:** Moving `core_rust/src/guard.rs` and `amc.rs` from `#![forbid(unsafe_code)]` + unit testing to Kani / Verus bounded model checking is a direct next step toward ISO 26262 ASIL-D / IEC 62304 Class C certification evidence.

---

## References

1. B. Or, *"Silent Failures in Physical AI: A Literature Review of Runtime Action Authorization for Autonomous Systems,"* arXiv:2606.00090, May 2026.
2. F. G. Blanco, E. Russo, G. Ascia, D. Patti, and M. Palesi, *"Hard and Soft Real-Time DNN Inference Scheduling on Heterogeneous Multi-Accelerator Systems via Reinforcement Learning,"* Proc. RTNS 2026, arXiv:2610.29503, Oct. 2026.
3. A. Burns and R. I. Davis, *"Mixed Criticality Systems — A Review,"* 14th & Final Edition, University of York, 2026.
4. B. Jacob, S. Kligys, B. Chen, M. Zhu, M. Tang, A. Howard, H. Adam, and D. Kalenichenko, *"Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference,"* Proc. IEEE/CVF CVPR, arXiv:1712.05877, 2018.
5. R. David, J. Duke, A. Jain, V. J. Reddi, N. Jeffries, J. Li, N. Kreeger, I. Nappier, M. Natraj, S. Regev, R. Rhodes, T. Wang, and P. Warden, *"TensorFlow Lite Micro: Embedded Machine Learning on TinyML Systems,"* Proc. MLSys, arXiv:2010.08678, 2021.
6. L. Sha, *"Using Simplicity to Control Complexity,"* IEEE Software, vol. 18, no. 4, pp. 20–28, July/Aug. 2001.
7. G. Klein, K. Elphinstone, G. Heiser, J. Andronick, D. Cock, P. Derrin, D. Elkaduwe, K. Engelhardt, R. Kolanski, M. Norrish, T. Sewell, H. Tuch, and S. Winwood, *"seL4: Formal Verification of an OS Kernel,"* Proc. ACM SOSP, pp. 207–220, 2009.
