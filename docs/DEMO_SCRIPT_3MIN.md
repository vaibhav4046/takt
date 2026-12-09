# Takt (`/dev/takt0`) — 2:45 YouTube Demo Script & Shot List
**Strict Devpost Limit:** Under 3:00 (Target runtime: **2:45**, leaving a 15-second safety buffer).
**Audio/Music Rule:** Clean voiceover only (no third-party copyrighted music or trademarks).

---

## Shot-by-Shot Storyboard

| Time | Duration | Visual on Screen | Voiceover Script |
|---|---|---|---|
| **0:00 – 0:20** | 20s | Title card (`TAKT /dev/takt0`) transitioning to crisp 4-quadrant problem graphic (Starvation, Silent Failures, SHM Tampering, Crash Cascades). | "Physical AI has four runtime blockers: background agents starving safety loops, neural models commanding physically unsafe actions, cross-process tensor tampering, and crash cascades. Meet **Takt**—`/dev/takt0`—a deterministic, zero-allocation AI inference and OS-enforced action-guardrail resource manager built natively for QNX OS 8.0." |
| **0:20 – 0:45** | 25s | Split terminal: Left shows `python3 tools/onnx2takt.py` & `verify_parity.py` (`0` diff AVX2/SSE4.1/Scalar, `0` malloc symbols). Right shows `qcc -Vgcc_ntox86_64` + `qcc -Vgcc_ntoaarch64le` compiling `taktd`. | "Engineers train standard ONNX models offline—never confused with QNX OS—and compile them into flat, integer-only INT8 `.takt` binaries under 5 kilobytes. Every matrix multiply uses dyadic fixed-point rescaling with zero floats and zero heap allocations, proven bit-exact across scalar C, SSE4.1, and AVX2 assembly, and cross-compiled with `qcc` for both x86_64 and ARM64 QNX 8.0." |
| **0:45 – 1:15** | 30s | Live QNX 8.0 QEMU terminal: `uname -a`, `ls -l /dev/takt0`, `pidin -p taktd mem` before/after 10,000 inferences, then Proof 3 (`takt_safety_client` Priority 60 vs. `takt_agent_client` Priority 15 + CPU stress). | "Running live on QNX 8.0 QEMU, `/dev/takt0` pins its static tensor arena with `mlockall()` and drops ambient root rights via `procmgr_ability()`. Across 10,000 consecutive inferences, `pidin mem` stays completely flat. Under CPU contention, Priority-60 `SCHED_FIFO` inheritance and Burns-Davis `HI`/`LO` load shedding keep our hard real-time safety reflex bounded while demoting noisy Priority-15 agent work." |
| **1:15 – 1:45** | 30s | QNX QEMU terminal running `takt_cli --adversarial-50`, `traceprinter` kernel preemption excerpt (`proof3_kernel_trace.txt`), and Simplex switch diagram. | "Next, we inject 50 adversarial payloads: 185 Newton-meter torque overruns, 95-millisecond stale LiDAR epochs, steering boundary violations, and out-of-distribution inputs. Inside `/dev/takt0`'s zero-allocation C11 safety core—verified bit-exact against our `#![no_std]` Rust reference implementation—borderline actions are projected onto the conservative safe set, while stale or overrun frames atomically trigger our Simplex High-Assurance Controller, with every event logged to `slog2` and `tracelogger`." |
| **1:45 – 2:15** | 30s | QNX QEMU terminal running Proof 5 (`takt_cli --shm-acl-test`: `EACCES`/`EPERM`), Proof 6 (`slay -9 takt_agent_client` -> 0 leaked SHM), and Proof 7 (`slay -9 taktd` -> `ESRCH` -> `takt_watch` respawn & reconnect). | "For multi-tenant isolation, tensors move zero-copy via QNX `shm_create_handle()` scoped strictly per PID. When an unprivileged UID 1000 client tries to steal a handle or rewrite safety policy, `ConnectClientInfoExt()` rejects it with `EACCES` and `EPERM`. Killing the noisy agent mid-inference with `slay -9` reclaims its shared memory cleanly with zero missed safety beats. Even killing `taktd` itself delivers deterministic `ESRCH`, respawns `/dev/takt0` in 50 milliseconds, and reconnects seamlessly." |
| **2:15 – 2:45** | 30s | Browser showing Takt Telemetry Propagator (`/`) streaming live metrics + Operator Console (`/console`) testing "Command knee actuator to 185 Nm" with instant safe-set projection diff, ending on GitHub/Codelab card. | "Finally, our Vercel-ready telemetry propagator streams live `ClockCycles()` histograms and lets engineers stress-test guardrails interactively in the Operator Console, backed by a full IEEE-style whitepaper and a 25-minute QNX Codelab. Takt makes AI inference a certifiable QNX 8.0 microkernel primitive—open source under Apache 2.0." |

---

## Pre-Recording Verification Checklist
- [ ] Run `./scripts/verify.sh` once cleanly before recording so QEMU image, binaries, and `.takt` models are warmed in `/tmp/takt/`.
- [ ] Verify terminal font size is >= 16pt high-contrast dark theme (`#090B0E` background) so `uname -a`, `EPERM`, `ESRCH`, and `ClockCycles()` are crisp at 1080p.
- [ ] Keep total recording strictly <= 2:50 before uploading public to YouTube.
