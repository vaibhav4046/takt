"use client";

import Link from "next/link";
import { ClockCyclesOscilloscopeSVG } from "@/components/ClockCyclesOscilloscopeSVG";
import { TaktMicrokernelSchematicSVG } from "@/components/TaktMicrokernelSchematicSVG";
import { useTaktActions } from "@/components/TaktActionContext";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

const PROOF_ROWS = [
  {
    proof: "Proof 1 · Zero-Malloc Heap",
    result: "pidin mem flat at 84K before & after 10,000 runs",
    file: "docs/evidence/proof1_build_zeromalloc.log",
  },
  {
    proof: "Proof 2 · Bare INT8 Compute Parity",
    result: "743 ns (0.74 us) p50 · 0-diff AVX2/SSE4.1/Scalar (4,600 vecs)",
    file: "docs/evidence/proof2_parity.log",
  },
  {
    proof: "Proof 3 · End-to-End IPC & Kernel Trace",
    result: "31 us P60 p50 (vs 66 us) · 124,644/124,644 LO shed · tracelogger",
    file: "docs/evidence/proof3_kernel_trace.txt",
  },
  {
    proof: "Proof 4 · Adversarial Guardrails",
    result: "50 / 50 caught (25 safe-set projected + 25 Simplex HAC) in slog2",
    file: "docs/evidence/proof4_guardrails_50.log",
  },
  {
    proof: "Proof 5 · Capability SHM & UID ACLs",
    result: "Cross-UID SHM blocked EACCES (13) · policy tamper EPERM (1)",
    file: "docs/evidence/proof5_shm_acl_isolation.log",
  },
  {
    proof: "Proof 6 · Client Crash Isolation",
    result: "slay -9 agent reclaims SHM (1 -> 0) · 120/120 P60 beats OK",
    file: "docs/evidence/proof6_client_slay.log",
  },
  {
    proof: "Proof 7 · Server Crash & Respawn",
    result: "slay -9 taktd -> ESRCH -> 50 ms takt_watch respawn & reconnect",
    file: "docs/evidence/proof7_server_esrch_respawn.log",
  },
];

const VERTICALS = [
  {
    name: "Robotics",
    detail: "200 Hz balance/obstacle loops preempt background vision agents with torque clamping.",
  },
  {
    name: "Automotive",
    detail: "Isolates cockpit apps from braking & driver monitoring via shm_create_handle().",
  },
  {
    name: "Medical",
    detail: "558 ns waveform triage with fixed memory and Simplex HAC fallbacks.",
  },
  {
    name: "Industrial",
    detail: "Air-gapped PLC fault checks with 50 ms watchdog respawn and 24/7 cron ops.",
  },
];

export default function HomePage() {
  const { telemetry, highlightedSchematicNode, setHighlightedSchematicNode } = useTaktActions();

  return (
    <div className="space-y-6">
      {/* MINIMAL HERO */}
      <section className="panel p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#94A3B8]">
          <span className="text-[#10B981]">QNX OS 8.0 · Apache-2.0</span>
          <span>{VERIFIED_HOST_EVIDENCE.qnxUname}</span>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#E8EDF5] sm:text-3xl">
          Takt (<code className="text-[#06B6D4]">/dev/takt0</code>)
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#94A3B8]">
          Deterministic INT8 AI inference and OS-enforced safety guardrails inside QNX 8.0, paired
          with a non-real-time AssemblyAI voice, MCP, and cron operator plane.
        </p>

        {/* 4 Single-Look Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono">
          <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
            <div className="text-[10px] text-[#94A3B8]">BARE INT8 COMPUTE</div>
            <div className="mt-1 text-lg font-bold text-[#06B6D4]">743 ns</div>
          </div>
          <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
            <div className="text-[10px] text-[#94A3B8]">FULL /dev/takt0 IPC</div>
            <div className="mt-1 text-lg font-bold text-[#10B981]">31 us</div>
          </div>
          <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
            <div className="text-[10px] text-[#94A3B8]">HOT-PATH ALLOCS</div>
            <div className="mt-1 text-lg font-bold text-[#E8EDF5]">0</div>
          </div>
          <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
            <div className="text-[10px] text-[#94A3B8]">FAULTS INTERCEPTED</div>
            <div className="mt-1 text-lg font-bold text-[#10B981]">50 / 50</div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link
            href="/console"
            className="rounded border border-[#06B6D4] bg-[#06B6D4]/20 px-4 py-2 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/30"
          >
            Open Device Console
          </Link>
          <Link
            href="/codelab"
            className="rounded border border-[#222833] bg-[#090B0E] px-4 py-2 font-mono text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
          >
            25-Min Codelab
          </Link>
          <Link
            href="/paper"
            className="rounded border border-[#222833] bg-[#090B0E] px-4 py-2 font-mono text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
          >
            Whitepaper
          </Link>
        </div>
      </section>

      {/* INTERACTIVE SCHEMATIC */}
      <section id="schematic">
        <TaktMicrokernelSchematicSVG
          highlightedId={highlightedSchematicNode}
          onSelectNode={setHighlightedSchematicNode}
        />
      </section>

      {/* CLOCKCYCLES OSCILLOSCOPE */}
      <section>
        <ClockCyclesOscilloscopeSVG
          liveP50Ns={telemetry.p50Ns}
          liveP99Ns={telemetry.p99Ns}
          isLive={telemetry.connected}
        />
      </section>

      {/* 7 LIVE QNX PROOFS (COMPACT HAIRLINE TABLE — NO ORPHAN CARD) */}
      <section className="panel p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-mono text-sm font-semibold text-[#E8EDF5]">
            Verified QNX OS 8.0 Proofs
          </h2>
          <span className="font-mono text-[11px] text-[#94A3B8]">C11 runtime + core_rust ref</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs">
            <tbody className="divide-y divide-[#222833]">
              {PROOF_ROWS.map((row) => (
                <tr key={row.proof}>
                  <td className="py-2.5 pr-4 font-semibold text-[#06B6D4] whitespace-nowrap">
                    {row.proof}
                  </td>
                  <td className="py-2.5 pr-4 text-[#E8EDF5]">{row.result}</td>
                  <td className="py-2.5 text-right text-[11px] text-[#64748B] whitespace-nowrap">
                    {row.file}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* VERTICALS */}
      <section className="panel p-5 sm:p-6">
        <h2 className="mb-3 font-mono text-sm font-semibold text-[#E8EDF5]">Target Verticals</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {VERTICALS.map((v) => (
            <div key={v.name} className="rounded border border-[#222833] bg-[#090B0E] p-3.5">
              <div className="text-xs font-semibold text-[#E8EDF5]">{v.name}</div>
              <div className="mt-1 text-xs text-[#94A3B8]">{v.detail}</div>
            </div>
          ))}
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#222833] pt-4 text-xs text-[#64748B]">
        <span>QNX OS 8.0 QEMU (/dev/kvm, 2,894.6 MHz) · Zero cross-OS comparisons</span>
        <a
          href="https://github.com/vaibhav4046/takt"
          target="_blank"
          rel="noreferrer"
          className="font-mono text-[#06B6D4] hover:underline"
        >
          github.com/vaibhav4046/takt
        </a>
      </footer>
    </div>
  );
}
