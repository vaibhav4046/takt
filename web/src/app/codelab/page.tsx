"use client";

import { useState } from "react";

interface CodelabStep {
  id: number;
  title: string;
  duration: string;
  goal: string;
  command: string;
  expectedOutput: string;
}

const STEPS: CodelabStep[] = [
  {
    id: 1,
    title: "Initialize QNX SDP 8.0 Environment",
    duration: "3 min",
    goal: "Set QNX_HOST and QNX_TARGET environment variables for cross-compilation.",
    command: "source ~/qnx800/qnxsdp-env.sh && qcc -V",
    expectedOutput: "targets available in gcc_ntox86_64 and gcc_ntoaarch64le",
  },
  {
    id: 2,
    title: "Compile ONNX Policies into Integer Models",
    duration: "4 min",
    goal: "Export compact .takt binaries with compile-time working memory sizing.",
    command: "python3 tools/onnx2takt.py && python3 tools/verify_parity.py",
    expectedOutput: "0-diff across 4,600 randomized INT8/AVX2 vectors | SHA-256 verified",
  },
  {
    id: 3,
    title: "Build taktd Service & Clients",
    duration: "5 min",
    goal: "Cross-compile the strict C11 runtime safety core (USE_RUST_CORE=0) and link /dev/takt0 for x86_64 and ARM64.",
    command: "make -j4 qnx-x86 USE_RUST_CORE=0 && make -j4 qnx-aarch64 USE_RUST_CORE=0",
    expectedOutput: "Built build/qnx_x86_64/{taktd,takt_watch,takt_cli,takt_safety_client,takt_agent_client} + aarch64le",
  },
  {
    id: 4,
    title: "Start QNX OS 8.0 Target",
    duration: "4 min",
    goal: "Boot the mkqnximage VM or QNX 8.0 QSTI QEMU image via KVM or TCG emulation.",
    command: "./scripts/run_qemu.sh",
    expectedOutput: "QNX noname 8.0.0 x86pc x86_64 reachable on 127.0.0.1:2222",
  },
  {
    id: 5,
    title: "Run Live Microkernel Verification Suite",
    duration: "6 min",
    goal: "Verify latency isolation, flat memory usage, safety clamping, access permissions, kernel tracing, and auto-restart.",
    command: "./scripts/verify.sh",
    expectedOutput: "proof1..proof7 + proof3_kernel_trace.txt written verbatim under docs/evidence/ (pidin mem=84K->84K)",
  },
  {
    id: 6,
    title: "Launch Bridge, MCP Server & 24/7 Cron Ops",
    duration: "3 min",
    goal: "Connect live telemetry, external MCP agents, and proactive cron checks to Device Console.",
    command: "python3 tools/takt_bridge.py & python mcp/takt_mcp_server.py --transport streamable-http --port 8766 & python tools/takt_cron.py --daemon",
    expectedOutput: "Bridge ws://127.0.0.1:8765 + MCP http://127.0.0.1:8766/mcp + 5 proactive cron checks active",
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="font-mono text-xs uppercase tracking-wider text-[#06B6D4]">
            QNX SDP 8.0 Setup Guide · 25 Minutes
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/vaibhav4046/takt/blob/main/docs/codelab.md"
              target="_blank"
              rel="noreferrer"
              className="font-mono text-xs text-[#06B6D4] hover:underline"
            >
              GitHub Markdown Mirror ›
            </a>
            <span className="rounded border border-[#222833] bg-[#090B0E] px-3 py-1 font-mono text-xs text-[#10B981]">
              {doneCount} / {STEPS.length} complete
            </span>
          </div>
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#E8EDF5] sm:text-3xl">
          Deploy Takt on QNX 8.0.
        </h1>
        <p className="mt-2 max-w-[680px] text-sm text-[#94A3B8]">
          Build the <code className="text-[#E8EDF5]">/dev/takt0</code> service from source and
          reproduce every latency, safety, and recovery measurement on live QNX hardware or QEMU.
        </p>
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[#090B0E]">
          <div
            className="h-full rounded-full bg-[#06B6D4] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      <div className="space-y-4">
        {STEPS.map((step) => {
          const isDone = Boolean(completed[step.id]);
          return (
            <section
              key={step.id}
              className={`panel p-5 sm:p-6 ${isDone ? "border-[#10B981]/50" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3 font-mono text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#06B6D4]">Step 0{step.id}</span>
                    <span>{step.duration}</span>
                  </div>
                  <h2 className="text-base font-semibold text-[#E8EDF5]">{step.title}</h2>
                  <p className="text-xs text-[#94A3B8]">{step.goal}</p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  aria-pressed={isDone}
                  className={`rounded border px-3 py-1.5 font-mono text-xs font-medium ${
                    isDone
                      ? "border-[#10B981] bg-[#10B981] text-[#090B0E]"
                      : "border-[#222833] bg-[#090B0E] text-[#E8EDF5] hover:border-[#06B6D4]"
                  }`}
                >
                  {isDone ? "Done" : "Mark Done"}
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 rounded border border-[#222833] bg-[#090B0E] p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <code className="overflow-x-auto font-mono text-xs text-[#E8EDF5]">
                    $ {step.command}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyCommand(step.id, step.command)}
                    className="shrink-0 rounded border border-[#222833] bg-[#11151B] px-2.5 py-1 font-mono text-[11px] text-[#06B6D4] hover:border-[#06B6D4]"
                  >
                    {copiedId === step.id ? "Copied" : "Copy"}
                  </button>
                </div>
                <div className="border-t border-[#222833] pt-2 font-mono text-[11px] text-[#94A3B8]">
                  Output: <span className="text-[#10B981]">{step.expectedOutput}</span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
