"use client";

import Link from "next/link";
import { useState } from "react";

interface CodelabStep {
  id: number;
  title: string;
  duration: string;
  qnxApi: string;
  why: string;
  command: string;
  expectedOutput: string;
  troubleshoot: string;
}

const PREREQS = [
  "QNX SDP 8.0 (Free QNX Everywhere)",
  "x86_64 QEMU or Raspberry Pi 5 (aarch64le)",
  "Python 3 (numpy, onnx, onnxruntime)",
];

const STEPS: CodelabStep[] = [
  {
    id: 1,
    title: "Initialize QNX SDP 8.0 Environment",
    duration: "3 min",
    qnxApi: "QNX_HOST · QNX_TARGET · qcc 12.2.0",
    why: "Exports the QNX SDP 8.0 cross-compiler sysroot so qcc targets Neutrino x86_64 and ARM64 ELF binaries directly.",
    command: "source ~/qnx800/qnxsdp-env.sh && qcc -V",
    expectedOutput: "targets available in gcc_ntox86_64 and gcc_ntoaarch64le",
    troubleshoot: "If qcc is missing, verify ~/qnx800/qnxsdp-env.sh exists from QNX Everywhere and re-source in the current shell.",
  },
  {
    id: 2,
    title: "Compile ONNX Policies & Verify Bit Parity",
    duration: "4 min",
    qnxApi: "onnx2takt · SRDHM/RDBPOT INT8 · nm -u (0 malloc)",
    why: "Lowers offline .onnx graphs into flat 32-byte aligned INT8 .takt arenas with zero dynamic heap symbols in hot-path objects.",
    command: "python3 tools/onnx2takt.py && python3 tools/verify_parity.py",
    expectedOutput: "0-diff across 4,600 vectors | SHA-256 manifest verified",
    troubleshoot: "If nm -u flags an allocator symbol or gcc is missing, install build-essential and re-run make host.",
  },
  {
    id: 3,
    title: "Build taktd Service & Clients (x86_64 + ARM64)",
    duration: "5 min",
    qnxApi: "resmgr_attach() · shm_create_handle() · procmgr_ability() · ClockCycles()",
    why: "Links the /dev/takt0 QNX resource manager with mlockall() pinned arenas, ConnectClientInfoExt() ACLs, and zero-copy SHM.",
    command: "make -j4 qnx-x86 USE_RUST_CORE=0 && make -j4 qnx-aarch64 USE_RUST_CORE=0",
    expectedOutput: "Built build/qnx_x86_64/taktd + clients + build/qnx_aarch64le/taktd",
    troubleshoot: "Keep -j4 on 16 GB hosts; set USE_RUST_CORE=0 unless x86_64-pc-nto-qnx800 Rust sysroot is installed.",
  },
  {
    id: 4,
    title: "Boot QNX OS 8.0 Target",
    duration: "4 min",
    qnxApi: "procnto-smp-instr · x86_64 QEMU KVM · /dev/takt0",
    why: "Boots the QNX 8.0 microkernel target under QEMU (/dev/kvm when available) with SSH forwarded on port 2222.",
    command: "./scripts/run_qemu.sh",
    expectedOutput: "QNX noname 8.0.0 x86pc x86_64 reachable on 127.0.0.1:2222",
    troubleshoot: "No KVM in VM? run_qemu.sh automatically falls back to QEMU TCG software emulation using the scalar/SSE path.",
  },
  {
    id: 5,
    title: "Run Live Verification Suite",
    duration: "6 min",
    qnxApi: "pidin mem · SCHED_FIFO P60 · ConnectClientInfoExt() · slog2 · ESRCH · tracelogger",
    why: "Executes all 7 hardware proofs on QNX 8.0: flat 84K heap, Priority-60 preemption, 50/50 guardrails, EACCES/EPERM, and 50 ms respawn.",
    command: "./scripts/verify.sh",
    expectedOutput: "proof1..proof7 + proof3_kernel_trace.txt saved (84K flat heap)",
    troubleshoot: "If base IFS omits aps or ham, taktd automatically uses SCHED_FIFO + RUNMASK and takt_watch supervisor.",
  },
  {
    id: 6,
    title: "Launch Bridge, MCP Server & Cron Ops",
    duration: "3 min",
    qnxApi: "takt_bridge :8765 · takt-mcp :8766/mcp · takt_cron",
    why: "Exposes the real-time QNX target cleanly to the non-RT WebSocket bridge, official MCP tool server, and proactive cron audits.",
    command: "python3 tools/takt_bridge.py & python3 mcp/takt_mcp_server.py --transport streamable-http --port 8766 & python3 tools/takt_cron.py --daemon --auto-mitigate",
    expectedOutput: "Bridge :8765 + MCP :8766/mcp + 5 cron checks active",
    troubleshoot: "Ensure ports 8765 and 8766 are free locally before starting the WebSocket bridge and MCP HTTP listener.",
  },
];

export default function CodelabPage() {
  const [completed, setCompleted] = useState<Record<number, boolean>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const doneCount = Object.values(completed).filter(Boolean).length;
  const pct = Math.round((doneCount / STEPS.length) * 100);

  function toggleStep(id: number) {
    setCompleted((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function copyCommand(id: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="mx-auto max-w-[960px] space-y-6">
      <header className="panel p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-xs uppercase text-[#CCFF00]">
            QNX SDP 8.0 Codelab · 25 Min
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <a
              href="https://github.com/vaibhav4046/takt/blob/main/docs/codelab.md"
              target="_blank"
              rel="noreferrer"
              className="cta cta-ghost"
              style={{ height: 30, padding: "0 14px", fontSize: 12 }}
            >
              Markdown Mirror
            </a>
            <a
              href="https://github.com/vaibhav4046/takt/tree/main/docs/evidence"
              target="_blank"
              rel="noreferrer"
              className="text-white/70 hover:text-[#CCFF00]"
            >
              Evidence Logs →
            </a>
            <span className="text-[#10B981]">
              {doneCount} / {STEPS.length} done
            </span>
          </div>
        </div>

        <h1 className="serif mt-3 text-[clamp(32px,4.2vw,48px)] leading-tight text-white">
          Build /dev/takt0 on QNX 8.0
        </h1>

        <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px]">
          {PREREQS.map((req) => (
            <span
              key={req}
              className="rounded-full border border-[#262626] bg-black px-3 py-1 text-white/75"
            >
              {req}
            </span>
          ))}
        </div>

        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-black">
          <div
            className="h-full rounded-full bg-[#CCFF00] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      {doneCount === STEPS.length && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#CCFF00] bg-[#CCFF00] p-5 text-[#110e08]">
          <div>
            <div className="font-mono text-xs font-bold uppercase">Codelab Complete · 6 / 6</div>
            <div className="mt-0.5 text-sm font-medium">
              /dev/takt0 verified live on QNX 8.0 with MCP and proactive cron active.
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/console" className="cta cta-ink" style={{ height: 36, padding: "0 18px", fontSize: 13 }}>
              Open Console
            </Link>
            <Link
              href="/paper"
              className="cta"
              style={{ height: 36, padding: "0 18px", fontSize: 13, background: "transparent", borderColor: "#110e08", color: "#110e08" }}
            >
              Read Paper
            </Link>
          </div>
        </section>
      )}

      <div className="space-y-4">
        {STEPS.map((step) => {
          const isDone = Boolean(completed[step.id]);
          return (
            <section
              key={step.id}
              className={`panel p-5 ${isDone ? "border-[#CCFF00]/60" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-3 font-mono text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#CCFF00]">{`Step 0${step.id}`}</span>
                    <span>{step.duration}</span>
                  </div>
                  <h2 className="mt-0.5 text-base font-semibold text-[#E8EDF5]">{step.title}</h2>
                  <div className="mt-1 font-mono text-[11px] text-[#94A3B8]">{step.qnxApi}</div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  aria-pressed={isDone}
                  className={`rounded-full border px-3.5 py-1 font-mono text-xs font-medium ${
                    isDone
                      ? "border-[#CCFF00] bg-[#CCFF00] text-[#110e08]"
                      : "border-[#262626] bg-[#000000] text-[#E8EDF5] hover:border-[#CCFF00]"
                  }`}
                >
                  {isDone ? "Done" : "Mark Done"}
                </button>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-white/70">{step.why}</p>

              <div className="mt-3 flex flex-col gap-2 rounded border border-[#262626] bg-[#000000] p-3">
                <div className="flex items-center justify-between gap-3">
                  <code className="overflow-x-auto font-mono text-xs text-[#E8EDF5]">
                    $ {step.command}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyCommand(step.id, step.command)}
                    className="shrink-0 rounded border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 font-mono text-[11px] text-[#CCFF00] hover:border-[#CCFF00]"
                  >
                    {copiedId === step.id ? "Copied" : "Copy"}
                  </button>
                </div>
                <div className="border-t border-[#262626] pt-1.5 font-mono text-[11px] text-[#10B981]">
                  {step.expectedOutput}
                </div>
              </div>

              <details className="mt-2.5 font-mono text-[11px] text-[#94A3B8]">
                <summary className="cursor-pointer hover:text-[#CCFF00]">
                  Verify &amp; troubleshoot
                </summary>
                <p className="mt-1.5 rounded border border-[#262626] bg-black px-3 py-2 text-white/75">
                  {step.troubleshoot}
                </p>
              </details>
            </section>
          );
        })}
      </div>
    </div>
  );
}
