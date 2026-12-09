"use client";

import { useState } from "react";

interface CodelabStep {
  id: string;
  duration: string;
  title: string;
  summary: string;
  commands: string;
  verifyHint: string;
}

const STEPS: CodelabStep[] = [
  {
    id: "step-1",
    duration: "3 min",
    title: "1. Source QNX SDP 8.0 & Run Preflight",
    summary:
      "Activate your QNX Everywhere SDP 8.0 environment so qcc, QNX_HOST, and QNX_TARGET are exported, then verify toolchain readiness.",
    commands: `source ~/qnx800/qnxsdp-env.sh
qcc -V
./scripts/setup_wsl_qnx.sh`,
    verifyHint: "Confirm qcc reports gcc_ntox86_64 and gcc_ntoaarch64le targets.",
  },
  {
    id: "step-2",
    duration: "4 min",
    title: "2. Compile Offline .onnx Models to Zero-Alloc .takt Binaries",
    summary:
      "Export standard ONNX graphs (reflex_safety.onnx & anomaly_triage.onnx), quantize via Jacob et al. (2018) dyadic fixed-point INT8, and verify 0-diff AVX2/SSE4.1/Scalar parity + 0 malloc symbols.",
    commands: `python3 tools/onnx2takt.py
python3 tools/verify_parity.py`,
    verifyHint: "Expect zero_heap_alloc_symbols_verified: true, max_diff_sse41: 0, max_diff_avx2: 0.",
  },
  {
    id: "step-3",
    duration: "3 min",
    title: "3. Verify #![no_std] Rust & Strict C11 Safety Core",
    summary:
      "Execute all 10 Rust guardrail/AMC/Simplex unit tests (including the 50/50 adversarial fault suite) and the host C11 integrated E2E check.",
    commands: `cd core_rust && cargo test --lib -- --nocapture && cargo build --release && cd ..
make host
./build/host/takt_e2e_test`,
    verifyHint: "Expect 10 passed; 0 failed and HOST_E2E_PASS caught=50/50 active_shm=0.",
  },
  {
    id: "step-4",
    duration: "4 min",
    title: "4. Cross-Compile /dev/takt0 for QNX OS 8.0 (x86_64 & aarch64le)",
    summary:
      "Build taktd, takt_cli, takt_safety_client, takt_agent_client, and takt_watch capped at -j4. Cross-verify ARM64 (Raspberry Pi 5 / SDV SoC).",
    commands: `make -j4 qnx-x86 USE_RUST_CORE=0
make -j4 qnx-aarch64 USE_RUST_CORE=0
file build/qnx_x86_64/taktd build/qnx_aarch64le/taktd`,
    verifyHint: "Both ELF binaries target QNX Neutrino with zero compiler warnings.",
  },
  {
    id: "step-5",
    duration: "6 min",
    title: "5. Boot QNX 8.0 QEMU & Execute All 7 Live Proofs",
    summary:
      "Boot QNX 8.0 QEMU using either the official QSTI package (com.qnx.qnx800.quickstart.qemu unpacked via ~/qnx800/images/qemu/unpack_qemu_image.sh) or mkqnximage from the QNX SDP 8.0 Quick Start Guide (default root/root, qnxuser/qnxuser), then run scripts/verify.sh to capture all 7 verbatim guest proofs.",
    commands: `# Terminal 1 — Option A (Official QSTI, auto-detects KVM vs. TCG & ~/qnx800/images/qemu/):
./scripts/run_qemu.sh

# Terminal 1 — Option B (Generate & boot directly via QNX SDP 8.0 mkqnximage):
source ~/qnx800/qnxsdp-env.sh
mkdir -p ~/qnx-qemu-work && cd ~/qnx-qemu-work
mkqnximage --type=qemu --arch=x86_64 --build --run
# Fetch IP in another terminal: mkqnximage --getip (root/root, qnxuser/qnxuser)

# Terminal 2 — Run all 7 live QNX 8.0 QEMU proofs:
source ~/qnx800/qnxsdp-env.sh
./scripts/verify.sh`,
    verifyHint:
      "Inspect docs/evidence/proof1..7_*.log for flat pidin mem, ClockCycles() preemption, 50/50 slog2info intercepts, EPERM/EACCES, slay -9 reclaim, and ESRCH respawn.",
  },
  {
    id: "step-6",
    duration: "2 min",
    title: "6. Connect Live Telemetry Propagator & Operator Console",
    summary:
      "Stream real-time /dev/takt0 metrics over WebSocket (ws://localhost:8765) into the Next.js mission-control dashboard.",
    commands: `python3 tools/takt_bridge.py
cd web && npm install && npm run dev`,
    verifyHint: "Open http://localhost:3000 to verify the green LIVE TELEMETRY BRIDGE indicator.",
  },
];

export default function CodelabPage() {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const completedCount = Object.values(done).filter(Boolean).length;

  const copyCommands = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="panel flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="font-mono text-xs uppercase tracking-wider text-[#06B6D4]">
            Official QNX Codelab Format · ~22 Minutes · QNX SDP 8.0 + QEMU QSTI
          </div>
          <h1 className="text-2xl font-bold text-[#E8EDF5]">
            Building <code className="text-[#06B6D4]">/dev/takt0</code>: Deterministic INT8 AI on QNX OS 8.0
          </h1>
          <p className="text-xs text-[#8B95A7]">
            Hands-on guide covering offline ONNX-to-INT8 compilation, least-privilege QNX resource managers,{" "}
            <code className="text-[#E8EDF5]">shm_create_handle()</code> zero-copy isolation, and all 7 QEMU proofs.
          </p>
        </div>

        <div className="shrink-0 rounded border border-[#222833] bg-[#090B0E] px-4 py-3 text-center font-mono">
          <div className="text-[10px] uppercase text-[#8B95A7]">Progress</div>
          <div className="mt-0.5 text-lg font-bold text-[#10B981]">
            {completedCount}/{STEPS.length}
          </div>
        </div>
      </header>

      <div className="space-y-4">
        {STEPS.map((step) => {
          const isDone = !!done[step.id];
          return (
            <section
              key={step.id}
              className={`panel p-5 takt-transition ${isDone ? "border-[#10B981]/60" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => setDone((prev) => ({ ...prev, [step.id]: !prev[step.id] }))}
                    className="mt-1 h-4 w-4 accent-[#10B981]"
                  />
                  <div>
                    <h2 className="text-base font-semibold text-[#E8EDF5]">{step.title}</h2>
                    <p className="mt-1 text-xs text-[#8B95A7]">{step.summary}</p>
                  </div>
                </label>
                <span className="rounded border border-[#222833] bg-[#090B0E] px-2 py-0.5 font-mono text-[11px] text-[#06B6D4]">
                  {step.duration}
                </span>
              </div>

              <div className="relative mt-4">
                <button
                  type="button"
                  onClick={() => copyCommands(step.id, step.commands)}
                  className="takt-transition absolute right-2 top-2 rounded border border-[#222833] bg-[#161B23] px-2.5 py-1 font-mono text-[10px] text-[#E8EDF5] hover:border-[#06B6D4]"
                >
                  {copiedId === step.id ? "Copied" : "Copy"}
                </button>
                <pre className="overflow-x-auto rounded border border-[#222833] bg-[#090B0E] p-3.5 pr-16 font-mono text-xs text-[#E8EDF5]">
                  {step.commands}
                </pre>
              </div>

              <div className="mt-3 rounded border border-[#06B6D4]/30 bg-[#06B6D4]/5 px-3 py-2 font-mono text-[11px] text-[#06B6D4]">
                Verify: {step.verifyHint}
              </div>
            </section>
          );
        })}
      </div>

      <section className="panel p-5">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F59E0B]">
          QSTI Troubleshooting Notes
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-[#8B95A7]">
          <li>
            <strong className="text-[#E8EDF5]">APS absent in QSTI IFS:</strong> If{" "}
            <code className="text-[#E8EDF5]">aps show</code> returns <code className="text-[#E8EDF5]">ENOSYS</code>,{" "}
            <code className="text-[#E8EDF5]">taktd</code> automatically falls back to{" "}
            <code className="text-[#E8EDF5]">SCHED_FIFO</code> priority inheritance +{" "}
            <code className="text-[#E8EDF5]">ThreadCtl(_NTO_TCTL_RUNMASK)</code> core pinning.
          </li>
          <li>
            <strong className="text-[#E8EDF5]">HAM absent in QSTI IFS:</strong>{" "}
            <code className="text-[#E8EDF5]">takt_watch</code> monitors{" "}
            <code className="text-[#E8EDF5]">taktd</code> via <code className="text-[#E8EDF5]">waitpid()</code> and
            respawns <code className="text-[#E8EDF5]">/dev/takt0</code> within 50 ms on{" "}
            <code className="text-[#E8EDF5]">slay -9</code>.
          </li>
          <li>
            <strong className="text-[#E8EDF5]">QEMU TCG Emulation:</strong> Runtime CPUID dispatch drops cleanly from
            AVX2 to SSE4.1 or C11 scalar to prevent <code className="text-[#E8EDF5]">SIGILL</code>.
          </li>
        </ul>
      </section>
    </div>
  );
}
