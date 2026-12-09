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
    goal: "Verify latency isolation, flat heap usage, safety clamping, access permissions, kernel tracing, and auto-restart.",
    command: "./scripts/verify.sh",
    expectedOutput: "proof1..proof7 + proof3_kernel_trace.txt written verbatim under docs/evidence/ (pidin mem=84K->84K)",
  },
  {
    id: 6,
    title: "Connect Live Device Console",
    duration: "3 min",
    goal: "Stream live QNX /dev/takt0 telemetry to the Console web interface.",
    command: "python3 tools/takt_bridge.py",
    expectedOutput: "WebSocket listening on ws://127.0.0.1:8765",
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
    <div className="min-h-screen bg-black pb-24 pt-10 text-[#f5f5f7]">
      <div className="mx-auto max-w-[960px] space-y-8 px-5 sm:px-8">
        <header className="rounded-[28px] bg-[#1d1d1f] p-8 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs font-medium uppercase tracking-widest text-[#86868b]">
              QNX SDP 8.0 Setup Guide · 25 Minutes
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://github.com/vaibhav4046/takt/blob/main/docs/codelab.md"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[#2997ff] hover:underline"
              >
                GitHub Markdown Mirror ›
              </a>
              <span className="rounded-[980px] border border-[#333336] bg-black px-3.5 py-1 font-mono text-xs text-[#00d959]">
                {doneCount} / {STEPS.length} complete
              </span>
            </div>
          </div>
          <h1 className="type-heading mt-4 text-white">Deploy Takt on QNX 8.0.</h1>
          <p className="type-body mt-2 max-w-[680px] text-[#86868b]">
            Build the <code className="text-[#f5f5f7]">/dev/takt0</code> service from source and
            reproduce every latency, safety, and recovery measurement on live QNX hardware or QEMU.
          </p>
          <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-black">
            <div
              className="h-full rounded-full bg-[#0071e3] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </header>

        <div className="space-y-5">
          {STEPS.map((step) => {
            const isDone = Boolean(completed[step.id]);
            return (
              <section
                key={step.id}
                className={`rounded-[28px] border p-6 sm:p-8 transition-colors ${
                  isDone ? "border-[#00d959]/45 bg-[#161617]" : "border-[#2c2c2e] bg-[#161617]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3 text-xs text-[#86868b]">
                      <span className="font-mono font-semibold text-[#2997ff]">
                        Step 0{step.id}
                      </span>
                      <span>{step.duration}</span>
                    </div>
                    <h2 className="text-lg font-semibold text-white">{step.title}</h2>
                    <p className="text-sm text-[#86868b]">{step.goal}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    aria-pressed={isDone}
                    className={`h-[34px] rounded-[980px] px-4 text-xs font-medium transition-colors ${
                      isDone
                        ? "bg-[#00d959] text-black"
                        : "border border-[#6e6e73] bg-black text-[#f5f5f7] hover:border-white"
                    }`}
                  >
                    {isDone ? "Done" : "Mark Done"}
                  </button>
                </div>

                <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#2c2c2e] bg-black p-4">
                  <div className="flex items-center justify-between gap-3">
                    <code className="overflow-x-auto font-mono text-xs text-[#f5f5f7]">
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
                  <div className="border-t border-[#2c2c2e] pt-2.5 font-mono text-[11px] text-[#86868b]">
                    Output: <span className="text-[#00d959]">{step.expectedOutput}</span>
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
