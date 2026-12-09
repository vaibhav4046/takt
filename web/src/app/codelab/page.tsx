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
    title: "Source QNX SDP 8.0 Toolchain",
    duration: "3 min",
    goal: "Initialize QNX_HOST and QNX_TARGET environment variables for qcc cross-compilation.",
    command: "source ~/qnx800/qnxsdp-env.sh && qcc -V",
    expectedOutput: "cc: targets available in .../gcc_ntox86_64 and gcc_ntoaarch64le",
  },
  {
    id: 2,
    title: "Compile ONNX Policies into Static .takt Binaries",
    duration: "4 min",
    goal: "Export INT8 affine-quantized models with compile-time pre-planned tensor arenas.",
    command: "python3 tools/onnx2takt.py && python3 tools/verify_parity.py",
    expectedOutput: "0-diff across 4,600 randomized INT8/AVX2 vectors | SHA-256 manifest emitted",
  },
  {
    id: 3,
    title: "Build taktd Resource Manager & #![no_std] Core",
    duration: "5 min",
    goal: "Cross-compile Rust libtakt_core.a and link taktd, takt_watch, and test clients (capped -j4).",
    command: "make -j4 qnx",
    expectedOutput: "Built build/x86_64/taktd, takt_watch, takt_cli, takt_safety_client, takt_agent_client",
  },
  {
    id: 4,
    title: "Boot QNX OS 8.0 QEMU Target",
    duration: "4 min",
    goal: "Launch QNX 8.0 x86_64 Quick Start Target Image with KVM acceleration or TCG fallback.",
    command: "QNX_IMG=~/qnx800/qsti/qnx800-x86_64.img ./scripts/run_qemu.sh",
    expectedOutput: "QNX noname 8.0.0 x86pc x86_64 reachable on 127.0.0.1:2222",
  },
  {
    id: 5,
    title: "Execute All 7 Live Microkernel Proofs",
    duration: "6 min",
    goal: "Run preemption, zero-malloc, 50-fault guardrail, EACCES SHM, and slay -9 respawn proofs.",
    command: "./scripts/verify.sh",
    expectedOutput: "proof1..proof7 written verbatim under docs/evidence/ (pidin mem=84K->84K)",
  },
  {
    id: 6,
    title: "Stream Telemetry to Guardrail Lab",
    duration: "3 min",
    goal: "Bridge live /dev/takt0 ring output over localhost WebSocket to the web console.",
    command: "python3 tools/takt_bridge.py",
    expectedOutput: "WebSocket listening on ws://127.0.0.1:8765 -> telemetry streaming live",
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
      // ignore clipboard errors in restricted contexts
    }
  }

  return (
    <div className="min-h-screen bg-black pb-24 pt-10 text-[#f5f5f7]">
      <div className="mx-auto max-w-[1050px] space-y-8 px-5 sm:px-10">
        {/* Codelab Header */}
        <header className="rounded-[28px] bg-[#1d1d1f] p-8 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-xs uppercase tracking-widest text-[#2997ff]">
              Official QNX 8.0 Tutorial · 25 Minutes
            </span>
            <span className="rounded-[980px] border border-[#333336] bg-black px-3.5 py-1 font-mono text-xs text-[#00d959]">
              Progress: {doneCount}/{STEPS.length} ({pct}%)
            </span>
          </div>
          <h1 className="type-heading mt-4 text-white">
            Build &amp; Verify /dev/takt0 on QNX SDP 8.0 QEMU.
          </h1>
          <p className="type-body mt-2 text-[#86868b]">
            Step-by-step hands-on guide to compiling ONNX policies into zero-malloc{" "}
            <code className="text-[#f5f5f7]">.takt</code> arenas and reproducing all 7 microkernel
            proofs on QNX OS 8.0.
          </p>
          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-black">
            <div
              className="h-full rounded-full bg-[#0071e3] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </header>

        {/* Steps */}
        <div className="space-y-5">
          {STEPS.map((step) => {
            const isDone = Boolean(completed[step.id]);
            return (
              <section
                key={step.id}
                className={`rounded-[28px] border p-6 sm:p-8 transition-colors ${
                  isDone ? "border-[#00d959]/50 bg-[#161617]" : "border-[#333336] bg-[#161617]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-[#2997ff]">
                        STEP 0{step.id}
                      </span>
                      <span className="font-mono text-xs text-[#86868b]">{step.duration}</span>
                    </div>
                    <h2 className="text-lg font-semibold text-white">{step.title}</h2>
                    <p className="text-sm text-[#86868b]">{step.goal}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    aria-pressed={isDone}
                    className={`h-[36px] rounded-[980px] px-4 text-xs font-medium transition-colors ${
                      isDone
                        ? "bg-[#00d959] text-black"
                        : "border border-[#6e6e73] bg-black text-[#f5f5f7] hover:border-[#f5f5f7]"
                    }`}
                  >
                    {isDone ? "Completed" : "Mark Complete"}
                  </button>
                </div>

                <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#333336] bg-black p-4">
                  <div className="flex items-center justify-between gap-3">
                    <code className="overflow-x-auto font-mono text-xs text-[#67e8f9]">
                      $ {step.command}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyCommand(step.id, step.command)}
                      className="shrink-0 rounded-[980px] border border-[#333336] bg-[#1d1d1f] px-3 py-1 text-[11px] text-[#f5f5f7] hover:border-[#2997ff]"
                    >
                      {copiedId === step.id ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div className="border-t border-[#333336] pt-2.5 font-mono text-[11px] text-[#86868b]">
                    Expected: <span className="text-[#00d959]">{step.expectedOutput}</span>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
