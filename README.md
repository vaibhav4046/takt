# Takt (`/dev/takt0`) — Deterministic AI Inference & OS-Enforced Action Guardrails for QNX OS 8.0

> **Takt turns AI inference into a first-class, certifiable QNX OS 8.0 microkernel device (`/dev/takt0`) — guaranteeing integer-only bounded INT8 inference, capability-scoped zero-copy tensor IPC (`shm_create_handle()`), and un-jailbreakable `#![no_std]` Rust / strict C11 runtime action guardrails that survive client crashes and CPU starvation.**

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-06B6D4.svg)](LICENSE)
[![Target: QNX OS 8.0](https://img.shields.io/badge/Target-QNX%20OS%208.0%20(x86__64%20%7C%20aarch64le)-10B981.svg)](#build--run-on-qnx-os-80)
[![Zero Hot-Path Malloc](https://img.shields.io/badge/Hot--Path%20Heap%20Allocs-0%20Verified-10B981.svg)](#verified-host-evidence)

---

## Four Exact Physical AI Problems Takt Solves

Takt eliminates the four runtime blockers preventing robotics, automotive SDV, medical device, and industrial PLC teams from consolidating AI workloads onto real-time control hardware:

1. **Mixed-Criticality Starvation & Latency Jitter:** Compiles offline `.onnx` models into flat, integer-only INT8 `.takt` binaries (< 5 KB) running inside an `mlockall()`-pinned static tensor arena (zero `malloc`/`free` in the hot path), protected by QNX `SCHED_FIFO` priority inheritance, APS / `ThreadCtl(_NTO_TCTL_RUNMASK)` isolation, Blanco RTNS 2026 slack certification, and Burns-Davis `HI`/`LO` load shedding.
2. **Silent Physical-AI Failures & Unconstrained Unsafe Actions:** Runs conservative worst-case action authorization $G_{\text{rob}}(a_t)$ and continuous safe-set projection $\tilde{a}_t = \Pi_{\mathcal{A}_t^{\text{safe}}}(a_t)$ (Or 2026, `arXiv:2606.00090`) inside `/dev/takt0`'s OS-isolated safety core. Stale sensor epochs (> 20 ms), out-of-distribution inputs, or deadline overruns atomically trigger a Lui Sha (2001) Simplex High-Assurance Controller (HAC) safe baseline.
3. **Cross-Process Tensor Tampering & Zero-Copy Security Leaks:** Allocates per-client zero-copy tensor buffers via QNX 8.0 capability-scoped `shm_create_handle()`, verifies caller PID/UID directly from the microkernel via `ConnectClientInfoExt()`, and drops ambient root privileges after startup via `procmgr_ability()`.
4. **Cascading Crash Failures & Blind Post-Incident Audits:** Isolates inference inside a dedicated user-space resource manager. Mid-flight client crashes (`slay -9`) reclaim shared memory via `io_close_ocb` with zero missed Priority-60 beats; server crashes deliver authentic QNX `ESRCH` while HAM / `takt_watch` respawns `/dev/takt0` in 50 ms, with every verdict logged monotonically via `slog2` and `TraceEvent`.

> **Clear Disambiguation:** **QNX OS 8.0** is the target real-time microkernel operating system (`qcc`, Neutrino IPC, Resource Managers). **ONNX** is strictly the offline neural network model format (`.onnx`) compiled ahead of time via `tools/onnx2takt.py` into `.takt` INT8 binaries. No Python runtime or cloud dependency runs in the QNX real-time path.

---

## Who Uses Takt: 3 Hands-On Engineers Across 4 Active QNX 8.0 Verticals

Enterprise OEMs do not drop an uncertified open-source binary straight into a production car or surgical robot on day one—safety regulations forbid it. Instead, **two distinct groups adopt Takt**:
- **Day-1 Open-Source Adopters (Immediate):** **QNX Everywhere / QNX Launchpad startups** prototyping on Raspberry Pi 5, x86, or QEMU, and **University Robotics & Embedded AI Labs** needing a real QNX 8.0 mixed-criticality and safe-set projection harness.
- **Mid-Term OEM & Tier-1 R&D Evaluators (3–12 Months):** Engineering teams using Takt as a **drop-in pre-certification R&D reference architecture** inside the Functional Safety Island / Inside-Out Robot Safety layer to prove mixed-criticality AI safely shares one QNX 8.0 node before committing budget to formal ISO 26262 / IEC 62304 certification.

### The 3 Engineers Who Touch Takt Every Day
1. **ML / Perception Engineer:** Runs `tools/onnx2takt.py` and `tools/verify_parity.py` to compile a PyTorch/ONNX policy into a compact, bit-exact INT8 `.takt` binary without learning QNX IPC internals.
2. **Embedded QNX Systems Engineer:** Links against `include/takt_abi.h`, binds `/dev/takt0` over `devctl()` and `shm_create_handle()`, configures `SCHED_FIFO` priorities, and locks UID ACLs via `procmgr_ability()`.
3. **Safety & Verification Engineer:** Defines physical torque/steering/epoch bounds, stress-tests stale sensor frames and `slay -9` faults in the Operator Console, and exports raw `slog2` + `TraceEvent` evidence logs for safety case reviews.

### 4 Commercial QNX 8.0 Verticals Mapped to Takt

| Industry Vertical | Active QNX 8.0 Ecosystem Context | Hands-On Users | Concrete Takt Role |
|---|---|---|---|
| **Robotics & Humanoids** | QNX OS for Safety 8.0 + NVIDIA IGX Thor, Apex.OS on QNX 8.0, Kawada NEXTAGE | Robotics Systems Architects, Control Engineers, Functional Safety Leads | Run 200 Hz obstacle/balance reflexes alongside background planning agents without stalling motors or violating torque envelopes. |
| **Automotive & Mobility (SDV / ADAS)** | BMW Neue Klasse, Vector/QNX Alloy Kore, Horizon Journey 6, NVIDIA DRIVE AGX Thor | ADAS Middleware Engineers, Cockpit/Domain Consolidation Teams | Isolate untrusted cockpit voice/agent apps from driver-monitoring or braking inference on one SoC via `shm_create_handle()` & UID ACLs. |
| **Medical Devices** | 9 of top 10 medical OEMs, Kinova + QNX surgical robotics | Embedded Medical Firmware Engineers, Verification & Regulatory QA | Zero-allocation bedside waveform/alarm triage with monotonic `slog2` audit trails and deterministic Simplex HAC baselines. |
| **Industrial Automation & Edge AI** | Factory PLCs, AMRs, air-gapped QNX + edge accelerators (e.g., Hailo-8) | OT/PLC Firmware Engineers, Industrial Edge Architects | Local predictive maintenance & fault detection with hard cycle deadlines and sub-second `ESRCH` / `takt_watch` respawn. |

---

## Architecture Overview

```text
  Priority-60 SCHED_FIFO Reflex         Priority-15 Untrusted Agent
  (takt_safety_client, 200 Hz)          (takt_agent_client, SRT/LO)
               |                                     |
               | MsgSend(devctl) + shm_open_handle() | MsgSend(devctl)
               v                                     v
  ======================== QNX OS 8.0 Microkernel ========================
   ConnectClientInfoExt() | shm_create_handle() | procmgr_ability()
   SCHED_FIFO Priority Inheritance | APS / ThreadCtl(_NTO_TCTL_RUNMASK)
  ========================================================================
               |                                     |
               v                                     v
  +----------------------------------------------------------------------+
  |                   /dev/takt0 Resource Manager (taktd)                |
  |                                                                      |
  |  [1] AMC & RTNS 2026 Gate  -> Burns-Davis HI/LO shedding             |
  |  [2] Static INT8 Engine    -> AVX2 -> SSE4.1 -> C11 Scalar (0 malloc)|
  |  [3] Safety Core           -> #![no_std] Rust / C11 G_rob + Pi_safe  |
  |  [4] Simplex HAC Switch    -> Deterministic safe baseline on fault   |
  |  [5] Audit Telemetry       -> ClockCycles(), slog2f(), TraceEvent()  |
  +----------------------------------------------------------------------+
```

---

## Evidence of QNX OS 8.0 Use

| Repository File | Function(s) | QNX OS 8.0 Native API / Toolchain Feature | Verification Proof Target |
|---|---|---|---|
| [`src/main.c`](src/main.c) | `main`, `configure_qnx_isolation`, `drop_ambient_privileges` | `resmgr_attach("/dev/takt0")`, `dispatch_create()`, `mlockall()`, `procmgr_ability()`, `SchedCtl(SCHED_APS_QUERY_PARMS)`, `ThreadCtl(_NTO_TCTL_RUNMASK)`, `PTHREAD_PRIO_INHERIT` | `docs/evidence/env_probe.log`, `proof1_build_zeromalloc.log` |
| [`src/devctl_handlers.c`](src/devctl_handlers.c) | `takt_io_devctl`, `takt_io_close_ocb`, `fetch_client_creds` | `io_devctl_t`, `__DIOT`/`__DIOF`/`__DIOTF`, `ConnectClientInfoExt()`, `ClientInfoExtFree()`, `iofunc_close_ocb_default()` | `docs/evidence/gate1_skeleton.log`, `proof4_guardrails_50.log`, `proof5_shm_acl_isolation.log` |
| [`src/shm_ipc.c`](src/shm_ipc.c) | `takt_shm_create_for_client`, `takt_shm_reclaim_pid` | `shm_open(SHM_ANON)`, `shm_create_handle(fd, client_pid, ...)`, `mmap()`/`munmap()` per-PID reclamation | `docs/evidence/proof5_shm_acl_isolation.log`, `proof6_client_slay.log` |
| [`src/telemetry.c`](src/telemetry.c) | `takt_telemetry_init`, `takt_now_cycles`, `takt_audit_log`, `takt_trace_marker` | `ClockCycles()`, `SYSPAGE_ENTRY(qtime)->cycles_per_sec`, `slog2_register()`, `slog2f()`, `TraceEvent()` | `docs/evidence/proof3_preemption_amc.log`, `proof4_guardrails_50.log` |
| [`src/clients/takt_safety_client.c`](src/clients/takt_safety_client.c) | `main` | `sched_setscheduler(SCHED_FIFO, prio=60)`, `ClockCycles()`, `devctl()`, authentic `ESRCH` safe-state & reconnect | `docs/evidence/proof3_preemption_amc.log`, `proof7_server_esrch_respawn.log` |
| [`src/clients/takt_cli.c`](src/clients/takt_cli.c) | `cmd_shm_acl_test`, `cmd_adversarial_50`, `cmd_bench_10k` | `shm_open_handle()`, `devctl()`, cross-UID `EPERM`/`EACCES` proof | `docs/evidence/proof1_build_zeromalloc.log`, `proof4_guardrails_50.log`, `proof5_shm_acl_isolation.log` |
| [`Makefile`](Makefile) & [`core_rust/.cargo/config.toml`](core_rust/.cargo/config.toml) | `qnx-x86`, `qnx-aarch64` | `qcc -Vgcc_ntox86_64`, `qcc -Vgcc_ntoaarch64le`, `x86_64-pc-nto-qnx800` / `aarch64-unknown-nto-qnx800` | `docs/evidence/env_probe.log` |

---

## Verified Host Evidence (Captured Verbatim on x86_64 AVX2)

> **QNX Non-Commercial License Notice:** Zero QNX-vs-Linux OS comparisons are performed or claimed anywhere in this repository. All target benchmarks compare internal Takt configurations strictly within QNX OS 8.0.

Captured verbatim in [`docs/evidence/01_host_parity_and_simd.json`](docs/evidence/01_host_parity_and_simd.json) and [`docs/evidence/host_eval_summary.json`](docs/evidence/host_eval_summary.json):

| Check | Result |
|---|---|
| `tools/onnx2takt.py` (`reflex_safety` & `anomaly_triage`) | `17,650 B -> 4,912 B` (`.takt`, 128 B static arena) · `11,792 B -> 3,376 B` (`.takt`, 96 B static arena) |
| Static hot-path `malloc`/`calloc`/`realloc`/`free` audit (`nm -u`) | **`0` allocator symbols** in `inference_engine.o`, `takt_simd_scalar.o`, `takt_simd_x86_64.o`, `takt_safety_c11.o` |
| Dot-product SIMD parity (`4,600` edge + random vectors) | **`max_diff_sse41 = 0`**, **`max_diff_avx2 = 0`** vs C11 scalar |
| Full-network INT8 parity (`1,000` vectors/model) | **`0` max diff** (Python INT8 reference vs C11/AVX2); MAE vs FP32 ONNX Runtime = `0.006021` (`reflex_safety`) / `0.011760` (`anomaly_triage`) |
| Host x86_64 AVX2 10,000-iter throughput (`reflex_safety`) | `p50 = 784 ns` (`2,186 cycles`), `p99 = 1,353 ns`, **`1,075,596.5 infer/s`** |
| `#![no_std]` Rust Safety Core (`cargo test --lib`) | **`10/10 passed`** (including 50/50 adversarial suite) + release staticlib built cleanly |
| Integrated C11 + AVX2 E2E Pipeline (`./build/host/takt_e2e_test`) | **`HOST_E2E_PASS`**: `50/50` adversarial caught (`25` projected, `25` Simplex HAC), `LO` shed verified, `0` leaked SHM |

---

## Build & Run on QNX OS 8.0

* **QNX Version:** QNX OS 8.0 (QNX SDP 8.0 via QNX Everywhere)
* **Targets:** `x86_64` (QNX 8.0 QSTI QEMU, 512–1024 MB RAM, zero GPU) + `aarch64le` cross-compile check (Raspberry Pi 5 / automotive SoCs)
* **Toolchains:** `qcc -Vgcc_ntox86_64`, `qcc -Vgcc_ntoaarch64le`, Python 3 (`numpy`, `onnx`, `onnxruntime`), optional Rust `x86_64-pc-nto-qnx800`, Node.js 22+ for `web/`

```bash
# 1. Source QNX SDP 8.0 environment
source ~/qnx800/qnxsdp-env.sh
./scripts/setup_wsl_qnx.sh

# 2. Compile offline .onnx models -> .takt INT8 binaries & verify bit-exact parity
python3 tools/onnx2takt.py
python3 tools/verify_parity.py

# 3. Cross-compile Takt for QNX OS 8.0 x86_64 and aarch64le (-j4 cap)
make -j4 qnx-x86 USE_RUST_CORE=0
make -j4 qnx-aarch64 USE_RUST_CORE=0

# 4. Boot QNX OS 8.0 QEMU (Terminal 1) and run all 7 live proofs (Terminal 2)
QNX_IMG=~/qnx800/qsti/qnx800-x86_64.img ./scripts/run_qemu.sh
./scripts/verify.sh

# 5. Optional: Launch Telemetry Bridge + Web Operator Console
python3 tools/takt_bridge.py
cd web && npm install && npm run dev
```

---

## Documentation & Deliverables

* **Master Spec:** [`docs/SPEC.md`](docs/SPEC.md)
* **Technical Whitepaper (7 Grounded Papers):** [`docs/WHITEPAPER.md`](docs/WHITEPAPER.md) · [`docs/whitepaper.tex`](docs/whitepaper.tex)
* **Official-Format 25-Minute QNX Codelab:** [`docs/codelab.md`](docs/codelab.md)
* **2:45 YouTube Demo Storyboard:** [`docs/DEMO_SCRIPT_3MIN.md`](docs/DEMO_SCRIPT_3MIN.md)
* **Vercel Telemetry Propagator & Guardrail Console:** [`web/`](web/)
* **Independent 9-Judge + Karpathy Audit Ledger:** [`JUDGING_LEDGER.md`](JUDGING_LEDGER.md)

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
