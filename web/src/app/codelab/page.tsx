"use client";

import { useState } from "react";

interface CodelabStep {
  id: number;
  title: string;
  duration: string;
  command: string;
  expectedOutput: string;
}

const STEPS: CodelabStep[] = [
  {
    id: 1,
    title: "Initialize QNX SDP 8.0 Environment",
    duration: "3 min",
    command: "source ~/qnx800/qnxsdp-env.sh && qcc -V",
    expectedOutput: "targets available in gcc_ntox86_64 and gcc_ntoaarch64le",
  },
  {
    id: 2,
    title: "Compile ONNX Policies & Verify Bit Parity",
    duration: "4 min",
    command: "python3 tools/onnx2takt.py && python3 tools/verify_parity.py",
    expectedOutput: "0-diff across 4,600 vectors | SHA-256 manifest verified",
  },
  {
    id: 3,
    title: "Build taktd Service & Clients (x86_64 + ARM64)",
    duration: "5 min",
    command: "make -j4 qnx-x86 USE_RUST_CORE=0 && make -j4 qnx-aarch64 USE_RUST_CORE=0",
    expectedOutput: "Built build/qnx_x86_64/taktd + clients + build/qnx_aarch64le/taktd",
  },
  {
    id: 4,
    title: "Boot QNX OS 8.0 Target",
    duration: "4 min",
    command: "./scripts/run_qemu.sh",
    expectedOutput: "QNX noname 8.0.0 x86pc x86_64 reachable on 127.0.0.1:2222",
  },
  {
    id: 5,
    title: "Run Live Verification Suite",
    duration: "6 min",
    command: "./scripts/verify.sh",
    expectedOutput: "proof1..proof7 + proof3_kernel_trace.txt saved (84K flat heap)",
  },
  {
    id: 6,
    title: "Launch Bridge, MCP Server & Cron Ops",
    duration: "3 min",
    command: "python3 tools/takt_bridge.py & python mcp/takt_mcp_server.py --transport streamable-http --port 8766 & python tools/takt_cron.py --daemon",
    expectedOutput: "Bridge :8765 + MCP :8766/mcp + 5 cron checks active",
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
    <div className="mx-auto max-w-[960px] space-y-5">
      <header className="panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-xs uppercase text-[#06B6D4]">
            QNX SDP 8.0 Codelab · 25 Min
          </span>
          <div className="flex items-center gap-3 font-mono text-xs">
            <a
              href="https://github.com/vaibhav4046/takt/blob/main/docs/codelab.md"
              target="_blank"
              rel="noreferrer"
              className="text-[#06B6D4] hover:underline"
            >
              GitHub Mirror ›
            </a>
            <span className="text-[#10B981]">
              {doneCount} / {STEPS.length} done
            </span>
          </div>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-[#E8EDF5]">Deploy Takt on QNX 8.0</h1>
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#090B0E]">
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
              className={`panel p-5 ${isDone ? "border-[#10B981]/50" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-3 font-mono text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#06B6D4]">{`Step 0${step.id}`}</span>
                    <span>{step.duration}</span>
                  </div>
                  <h2 className="mt-0.5 text-sm font-semibold text-[#E8EDF5]">{step.title}</h2>
                </div>

                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  aria-pressed={isDone}
                  className={`rounded border px-3 py-1 font-mono text-xs font-medium ${
                    isDone
                      ? "border-[#10B981] bg-[#10B981] text-[#090B0E]"
                      : "border-[#222833] bg-[#090B0E] text-[#E8EDF5] hover:border-[#06B6D4]"
                  }`}
                >
                  {isDone ? "Done" : "Mark Done"}
                </button>
              </div>

              <div className="mt-3 flex flex-col gap-2 rounded border border-[#222833] bg-[#090B0E] p-3">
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
                <div className="border-t border-[#222833] pt-1.5 font-mono text-[11px] text-[#10B981]">
                  {step.expectedOutput}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
