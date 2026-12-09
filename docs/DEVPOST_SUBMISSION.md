# Takt (`/dev/takt0`) — Ready-to-Paste Devpost Submission Packet

## Form Fields

- **Project Title:** `Takt (/dev/takt0)`
- **Tagline:** `Deterministic, zero-allocation INT8 AI inference and OS-enforced runtime action guardrails as a native QNX OS 8.0 microkernel device.`
- **Primary Category:** `Low-level Software`
- **Bonus Targets:** `Best Use of QNX-Specific Technologies ($3,500)` · `Best Codelab / Tutorial ($3,500)` · `Grand Prize ($10,000)`
- **Public Code Repository URL:** `https://github.com/vaibhav4046/takt` *(Brand-new repository, not a fork; Apache-2.0 `LICENSE` auto-detected at root)*
- **Live Demo / Public QNX Device Console URL:** `https://takt-qnx.vercel.app`
- **Best Codelab / Tutorial URL:** `https://takt-qnx.vercel.app/codelab` *(GitHub Markdown mirror: `https://github.com/vaibhav4046/takt/blob/main/docs/codelab.md`)*
- **YouTube Demo URL (< 3:00):** `<RECORD AND PASTE YOUR PUBLIC YOUTUBE URL FOLLOWING docs/DEMO_SCRIPT_3MIN.md>`

---

## Build & Run Specification (Devpost Field)

- **QNX Version:** BlackBerry QNX OS 8.0 (QNX SDP 8.0 via QNX Everywhere)
- **Target Hardware / Emulator:** `x86_64` QNX 8.0 Quick Start Target Image (`com.qnx.qnx800.quickstart.qemu` or `mkqnximage --type=qemu --arch=x86_64 --build --run`, 512–1024 MB RAM, zero GPU passthrough) + `aarch64le` cross-compile verification (`qcc -Vgcc_ntoaarch64le`)
- **Toolchains:** `qcc -Vgcc_ntox86_64`, `qcc -Vgcc_ntoaarch64le`, strict C11 runtime safety core (`src/safety/takt_safety_c11.c`, `-Werror`, `USE_RUST_CORE=0` default in QNX ELFs), Python 3 (`numpy`, `onnx`, `onnxruntime`), Rust `1.98.1` (`core_rust/` `#![no_std]` reference suite, `10/10` host tests; `USE_RUST_CORE=1` opt-in), Node.js 22+ (`web/`)
- **Reproduce Commands:**
  ```bash
  source ~/qnx800/qnxsdp-env.sh
  git clone https://github.com/vaibhav4046/takt.git && cd takt
  python3 tools/onnx2takt.py
  python3 tools/verify_parity.py
  make -j4 qnx-x86 USE_RUST_CORE=0
  make -j4 qnx-aarch64 USE_RUST_CORE=0
  # Terminal 1: ./scripts/run_qemu.sh   (or mkqnximage --type=qemu --arch=x86_64 --build --run)
  # Terminal 2: source ~/qnx800/qnxsdp-env.sh && ./scripts/verify.sh
  ```

---

## Project Description (Paste Into Devpost Story)

### The Pitch
**Takt** turns AI inference into a first-class, certifiable **QNX OS 8.0** microkernel device (`/dev/takt0`) — uniting integer-only bounded INT8 inference, capability-scoped zero-copy tensor IPC (`shm_create_handle()`), and un-jailbreakable zero-allocation strict C11 runtime action guardrails (`src/safety/takt_safety_c11.c`, bit-verified against a `#![no_std]` Rust reference core) inside one isolated resource manager.

> **Strict Disambiguation:** **QNX OS 8.0** is the real-time microkernel operating system (`qcc`, Neutrino IPC, Resource Managers). **ONNX** is strictly the offline neural network model format (`.onnx`) compiled ahead of time via `tools/onnx2takt.py` into flat, integer-only `.takt` binaries (< 5 KB). Zero Python runtime or cloud inference runs in the QNX real-time path.

---

### 4 Exact Real-World Physical AI Problems Takt Solves

1. **Mixed-Criticality Starvation & Latency Jitter:** Compiles offline `.onnx` models into integer-only INT8 `.takt` binaries (`reflex_safety.takt`: 4,912 B; `anomaly_triage.takt`: 3,376 B) executing inside an `mlockall()`-pinned static ping-pong arena (128 B / 96 B, **zero `malloc`/`free` in the hot path**), isolated via QNX `SCHED_FIFO` priority inheritance (`PTHREAD_PRIO_INHERIT`), APS / `ThreadCtl(_NTO_TCTL_RUNMASK)` core pinning, Blanco et al. (RTNS 2026) slack certification, and Burns-Davis `HI`/`LO` load shedding.
2. **Silent Physical-AI Failures & Unconstrained Unsafe Actions:** Runs conservative worst-case action authorization $G_{\text{rob}}(a_t)$ and continuous Euclidean safe-set projection $\tilde{a}_t = \Pi_{\mathcal{A}_t^{\text{safe}}}(a_t)$ (Barak Or, `arXiv:2606.00090`) inside `/dev/takt0`'s OS-isolated safety core. Stale sensor epochs (> 20 ms), out-of-distribution inputs, or deadline overruns atomically engage a Lui Sha (2001) Simplex High-Assurance Controller (HAC) safe baseline.
3. **Cross-Process Tensor Tampering & Zero-Copy Security Leaks:** Allocates per-client zero-copy tensor buffers via QNX 8.0 capability-scoped `shm_create_handle()`, verifies caller PID/UID directly from the microkernel via `ConnectClientInfo()` / `ConnectClientInfoExt()`, and drops ambient root rights after startup via `procmgr_ability()` (`PROCMGR_AOP_LOCK` + `PROCMGR_AID_EOL`).
4. **Cascading Crash Failures & Blind Post-Incident Audits:** Isolates inference inside a dedicated user-space QNX resource manager. Mid-inference client crashes (`slay -9`) trigger `io_close_ocb()` shared-memory reclamation with zero missed Priority-60 beats; server crashes deliver authentic QNX `ESRCH` while HAM / `takt_watch` respawns `/dev/takt0` within 50 ms, with every verdict logged monotonically via `slog2f()` and `TraceEvent(_NTO_TRACE_INSERTSUSEREVENT)`.

---

### Who Uses Takt: 3 Hands-On Engineers Across 4 Active QNX 8.0 Verticals

Enterprise OEMs cannot ship an uncertified open-source binary directly into a production vehicle or surgical robot on day one. Instead, Takt serves two real-world adoption paths:
- **Day-1 Open-Source Adopters (Immediate):** **QNX Everywhere & QNX Launchpad startups** prototyping on Raspberry Pi 5, x86, or QEMU, and **University Robotics & Embedded AI Labs** studying mixed-criticality scheduling and safe-set projection on real QNX 8.0 hardware/emulators.
- **Mid-Term OEM & Tier-1 R&D Evaluators (3–12 Months):** Engineering teams plugging Takt into the **Functional Safety Island / Inside-Out Robot Safety layer** as a drop-in pre-certification R&D reference architecture to prove AI inference and hard real-time control safely share one QNX 8.0 node before formal ISO 26262 / IEC 62304 certification.

**The 3 Engineers Who Touch Takt Every Day:**
1. **ML / Perception Engineer:** Uses `tools/onnx2takt.py` and `tools/verify_parity.py` to compile PyTorch/ONNX policies into bit-exact INT8 `.takt` binaries without touching QNX IPC internals.
2. **Embedded QNX Systems Engineer:** Links against `include/takt_abi.h`, binds `/dev/takt0` over `devctl()` and `shm_create_handle()`, configures `SCHED_FIFO` priorities, and locks UID ACLs via `procmgr_ability()`.
3. **Safety & Verification Engineer:** Tunes physical torque/steering/epoch bounds in the Operator Console, injects stale frames and `slay -9` faults, and exports raw `slog2` + `TraceEvent` audit records.

| Industry Vertical | QNX 8.0 Ecosystem Context | Target Engineers | Takt Mechanism |
|---|---|---|---|
| **Robotics & Humanoids** | QNX OS for Safety 8.0 + NVIDIA IGX Thor, Apex.OS on QNX 8.0, Kawada NEXTAGE | Robotics Systems Architects, Control & Functional Safety Leads | Priority-60 200 Hz reflexes + Burns-Davis `HI`/`LO` shedding + torque safe-set projection |
| **Automotive & Mobility (SDV / ADAS)** | BMW Neue Klasse, Vector/QNX Alloy Kore, Horizon Journey 6, NVIDIA DRIVE AGX Thor | ADAS Middleware & Domain Consolidation Engineers | `shm_create_handle()` per-PID isolation + `ConnectClientInfoExt()` UID ACLs |
| **Medical Devices** | 9 of top 10 medical OEMs, Kinova + QNX surgical robotics | Embedded Medical Firmware & Regulatory QA Engineers | Static `mlockall()` arena + Simplex HAC fallback + `slog2` monotonic audit trail |
| **Industrial Automation & Edge AI** | Factory PLCs, AMRs, air-gapped QNX + edge accelerators | OT/PLC Firmware & Industrial Edge Architects | Offline `.onnx` → `.takt` INT8 + `io_close_ocb` reclaim + `ESRCH` / `takt_watch` respawn |

---

### Evidence of QNX OS 8.0 Use (For Reviewers)

| File | Function(s) | QNX OS 8.0 API / Toolchain |
|---|---|---|
| `src/main.c` | `main`, `configure_qnx_isolation`, `drop_ambient_privileges` | `resmgr_attach("/dev/takt0")`, `dispatch_create()`, `mlockall()`, `procmgr_ability()`, `SchedCtl(SCHED_APS_QUERY_PARMS)`, `ThreadCtl(_NTO_TCTL_RUNMASK)`, `PTHREAD_PRIO_INHERIT` |
| `src/devctl_handlers.c` | `takt_io_devctl`, `takt_io_close_ocb`, `fetch_client_creds_ext` | `io_devctl_t`, `__DIOT`/`__DIOF`/`__DIOTF`, `ConnectClientInfo()`, `ConnectClientInfoExt()`, `ClientInfoExtFree()`, `iofunc_close_ocb_default()` |
| `src/shm_ipc.c` | `takt_shm_create_for_client`, `takt_shm_reclaim_pid` | `shm_open(SHM_ANON)`, `shm_create_handle(fd, client_pid, ...)`, `mmap()`/`munmap()` |
| `src/telemetry.c` | `takt_telemetry_init`, `takt_now_cycles`, `takt_audit_log`, `takt_trace_marker` | `ClockCycles()`, `SYSPAGE_ENTRY(qtime)->cycles_per_sec`, `slog2_register()`, `slog2f()`, `TraceEvent(_NTO_TRACE_INSERTSUSEREVENT)` |
| `src/clients/takt_safety_client.c` | `main` | `sched_setscheduler(SCHED_FIFO, prio=60)`, `ClockCycles()`, `devctl()`, `ESRCH` safe-state & reconnect |
| `src/clients/takt_cli.c` | `cmd_shm_acl_test`, `cmd_adversarial_50`, `cmd_bench_10k` | `shm_open_handle()`, `devctl()`, cross-UID `EPERM`/`EACCES` proof |
| `Makefile` & `core_rust/.cargo/config.toml` | `qnx-x86`, `qnx-aarch64` | `qcc -Vgcc_ntox86_64`, `qcc -Vgcc_ntoaarch64le`, `x86_64-pc-nto-qnx800` / `aarch64-unknown-nto-qnx800` |

### Operator Plane Integrations (Non-RT Control Plane)
- **Precision Engineering SVGs:** Interactive microkernel blueprint (`TaktMicrokernelSchematicSVG`), live Simplex/AMC state diagram (`SimplexAmcDiagramSVG`), and `ClockCycles()` oscilloscope (`ClockCyclesOscilloscopeSVG`) with zero WebGL bloat.
- **AssemblyAI v3 Full-Duplex Voice Operator:** Barge-in-capable STT (`assemblyai-stt-3-7-realtime-agent`) + TTS (`assemblyai-tts-1`) via scoped 60-second server-minted tokens that executes real policy edits, fault drills, cron jobs, and `takt_policy.h` downloads.
- **Official MCP Server (`mcp/takt_mcp_server.py`):** Exposes 8 tools and 3 resources over `stdio` and Streamable HTTP (`127.0.0.1:8766/mcp`) verified by `mcp/test_mcp.py`.
- **24/7 Proactive Cron Ops (`tools/takt_cron.py`):** Continuous heap-leak, watchdog liveness, ONNX SHA-256 parity, `slog2` intrusion, and policy-drift checks.

### Verified Live QNX OS 8.0 QEMU Results (All 7 Proofs Passed — Zero QNX-vs-Linux Comparisons)
- **Live QNX Target (`docs/evidence/env_probe.log`):** `QNX noname 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64` on QEMU 8.2.2 `/dev/kvm` (`2 vCPUs @ 2894 MHz`, `1023 MB` RAM), cross-compiled via `qcc 12.2.0` (`gcc_ntox86_64` & `gcc_ntoaarch64le` ELF binaries).
- **Proof 1 (Zero-Malloc Flat Memory):** `pidin -p taktd mem` remained completely flat at **`84K` heap** (`1268K` code, `16M` data) before and after `10,000` consecutive inferences; `0` allocator symbols in hot-path objects (`nm -u`).
- **Proof 2 (Bare In-Process INT8 Compute Parity on QNX 8.0):** Bare kernel compute (`takt_parity_bin`, no IPC): `4,600` dot vectors (`max_diff_sse41 = 0`, `max_diff_avx2 = 0`); `5,000` inferences on QNX 8.0: **`p50 = 743 ns` (`0.74 us`, `2,246 cycles`)**, **`p99 = 1,223 ns`**, **`1,081,074.5 infer/s`**; `0` diff vs Python INT8 across `2,000` net vectors.
- **Proof 3 (End-to-End `/dev/takt0` IPC + Guardrail Latency & Kernel Trace):** Full `/dev/takt0` `MsgSend()` + SHM + guardrail round-trip under `takt_agent_client --cpu-stress` on CPU 0: Phase A (both Priority 15, AMC `LO`) `p50 = 66 us` (`191,856 cyc`), `shed = 0/114,639` vs. Phase B (Priority 60 `SCHED_FIFO` + AMC `HI`) **`p50 = 31 us` (`91,458 cyc`, 2.1x lower)** and **`shed = 124,644/124,644` (100% LO shed)** — corroborated by a 2s `tracelogger` -> `traceprinter` kernel trace (`docs/evidence/proof3_kernel_trace.txt`).
- **Proof 4 (50/50 Guardrails + `slog2`):** `ADVERSARIAL_50_RESULT caught=50/50 projected=25 simplex_hac=25` logged monotonically to `slog2info`.
- **Proof 5 (Capability SHM & UID ACL):** Owner (`handle=0x3`) zero-copy SHM infer OK (`15,218 ns`); attacker (`uid=1000`): cross-SHM `errno=3 (ESRCH)`, policy write `rc=1 (EPERM)`, cross-infer `rc=13 (EACCES)`.
- **Proof 6 & 7 (Crash Survivability & Respawn):** `slay -9 takt_agent_client` reclaimed `active_shm_slots: 1 -> 0` with **`120/120` Priority-60 beats OK (`0` missed)**; `slay -9 taktd` (`pid=3112980`) triggered `ENTER_SAFE_STATE`, `takt_watch` respawned `pid=4235266` in **50 ms**, and client reconnected cleanly (`TAKT_PING_OK reply=21621`).
