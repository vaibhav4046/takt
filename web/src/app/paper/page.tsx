"use client";

import { ClockCyclesOscilloscopeSVG } from "@/components/ClockCyclesOscilloscopeSVG";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

const EV = "https://github.com/vaibhav4046/takt/blob/main/docs/evidence/";

const TRACEPRINTER_EXCERPT = `t:0x93b3f36b2 CPU:00 KER_CALL        :MSG_SENDV/11       coid:0x00000003 msg[0]:"" (0x00100106)
t:0x93b3f454e CPU:00 COMM            :SND_MESSAGE        rcvid:0x00000001 pid:741397
t:0x93b3f530c CPU:00 THREAD          :THRUNNING          pid:741397 tid:1
t:0x93b3f6362 CPU:00 COMM            :REC_MESSAGE        rcvid:0x00000001 pid:741397
t:0x93b3f6ac8 CPU:00 KER_EXIT        :MSG_RECEIVEV/14    rcvid:0x00000001 rmsg[0]:"" (0x00100106)
t:0x93b4034e4 CPU:00 KER_CALL        :CONNECT_CLIENT_INFO/42 scoid:0x00010001 ngroups:0
t:0x93b404104 CPU:00 KER_EXIT        :CONNECT_CLIENT_INFO/42 ret_val:0x00000000 info->nd:0
t:0x93b40822c CPU:00 USREVENT        :EVENT:32          , d0:0x00002cfe d1:0x00000000
t:0x93b408f62 CPU:00 KER_CALL        :MSG_REPLYV/15      rcvid:0x00000001 status:0x00000000
t:0x93b4096c8 CPU:00 KER_EXIT        :MSG_REPLYV/15      ret_val:0 empty:0x00000000`;

const REFERENCES = [
  {
    id: "[1]",
    citation:
      "Barak Or (May 2026), 'Silent Failures in Physical AI: A Literature Review of Runtime Action Authorization for Autonomous Systems', arXiv:2606.00090.",
  },
  {
    id: "[2]",
    citation:
      "Francesco Giulio Blanco et al. (RTNS 2026), 'Hard and Soft Real-Time DNN Inference Scheduling on Heterogeneous Multi-Accelerator Systems via Reinforcement Learning', arXiv:2610.29503.",
  },
  {
    id: "[3]",
    citation:
      "Alan Burns & Robert I. Davis (2026, 14th Ed.), 'Mixed Criticality Systems — A Review', University of York.",
  },
  {
    id: "[4]",
    citation:
      "Benoit Jacob et al. (CVPR 2018), 'Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference', arXiv:1712.05877.",
  },
  {
    id: "[5]",
    citation:
      "Robert David et al. (MLSys 2021), 'TensorFlow Lite Micro: Embedded Machine Learning on TinyML Systems', arXiv:2010.08678.",
  },
  {
    id: "[6]",
    citation: "Lui Sha (IEEE Software, July 2001), 'Using Simplicity to Control Complexity'.",
  },
  {
    id: "[7]",
    citation: "Gerwin Klein et al. (SOSP 2009), 'seL4: Formal Verification of an OS Kernel'.",
  },
];

export default function PaperPage() {
  const { qnxTargetMetrics, models } = VERIFIED_HOST_EVIDENCE;

  return (
    <article className="mx-auto max-w-[960px] space-y-6">
      <header className="panel p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="font-mono text-xs uppercase tracking-wider text-[#CCFF00]">
            Technical Whitepaper · QNX OS 8.0
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/whitepaper.tex"
              download
              className="cta font-mono font-semibold"
              style={{ height: 34, padding: "0 18px", fontSize: 12 }}
            >
              Download LaTeX (.tex)
            </a>
            <a
              href="https://github.com/vaibhav4046/takt/blob/main/docs/WHITEPAPER.md"
              target="_blank"
              rel="noreferrer"
              className="cta cta-ghost font-mono"
              style={{ height: 34, padding: "0 18px", fontSize: 12 }}
            >
              Markdown on GitHub
            </a>
          </div>
        </div>
        <h1 className="serif mt-4 text-[clamp(30px,4vw,44px)] leading-tight text-white">
          Takt (/dev/takt0): Deterministic INT8 AI Inference and Safety Guardrails for QNX 8.0
        </h1>
        <p className="mt-2.5 text-sm text-[#94A3B8]">
          Zero-allocation strict C11 runtime (<code>src/safety/takt_safety_c11.c</code>, verified
          against <code>core_rust/</code>), capability shared memory, and separated non-RT operator tooling.
        </p>
      </header>

      <section className="panel grid gap-4 p-6 sm:grid-cols-2">
        <div className="rounded border border-[#262626] bg-[#000000] p-4">
          <div className="font-mono text-xs font-semibold text-[#CCFF00]">Integer-Only Compute</div>
          <div className="mt-2 font-mono text-sm text-[#E8EDF5]">
            accₒ = bₒ + Σ (xₖ − Zₓ)·wₒ,ₖ
          </div>
          <div className="mt-1 font-mono text-xs text-[#94A3B8]">
            yₒ = clamp(Zᵧ + RDBPOT(SRDHM(accₒ, M₀), n))
          </div>
        </div>
        <div className="rounded border border-[#262626] bg-[#000000] p-4">
          <div className="font-mono text-xs font-semibold text-[#10B981]">Runtime Action Safety</div>
          <div className="mt-2 font-mono text-sm text-[#E8EDF5]">
            G_rob(aₜ) = 𝟙[qₜ(aₜ) ≤ 0],  ãₜ = Π(aₜ)
          </div>
          <div className="mt-1 font-mono text-xs text-[#94A3B8]">
            Enforces safe-set bounds or switches atomically to Simplex HAC.
          </div>
        </div>
      </section>

      <ClockCyclesOscilloscopeSVG liveP50Ns={743} liveP99Ns={1223} isLive={false} />

      <section className="panel p-6">
        <h2 className="mb-3 font-mono text-sm font-semibold text-[#E8EDF5]">
          Verified QNX OS 8.0 Benchmarks ({VERIFIED_HOST_EVIDENCE.environment})
        </h2>
        <div className="overflow-x-auto rounded border border-[#262626] bg-[#000000] p-4">
          <table className="w-full border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b border-[#262626] text-left text-[#94A3B8]">
                <th className="py-2 pr-4">Layer</th>
                <th className="py-2 pr-4">Size / Path</th>
                <th className="py-2 pr-4">p50</th>
                <th className="py-2 pr-4">p99</th>
                <th className="py-2 pr-4">Outcome</th>
                <th className="py-2 text-right">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262626]/60 text-[#E8EDF5]">
              {models.map((m) => (
                <tr key={m.model}>
                  <td className="py-2 pr-4 font-semibold">{m.model} (bare compute)</td>
                  <td className="py-2 pr-4">
                    {m.taktBytes.toLocaleString("en-US")} B ({m.arenaBytes} B)
                  </td>
                  <td className="py-2 pr-4 text-[#CCFF00]">{m.p50Ns} ns</td>
                  <td className="py-2 pr-4">{m.p99Ns} ns</td>
                  <td className="py-2 pr-4 text-[#10B981]">0-diff INT32</td>
                  <td className="py-2 text-right">
                    <a
                      href={`${EV}proof2_parity.log`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#CCFF00] hover:underline"
                    >
                      proof2_parity.log →
                    </a>
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2 pr-4 font-semibold">/dev/takt0 IPC (LO Contention)</td>
                <td className="py-2 pr-4">MsgSend + Guard</td>
                <td className="py-2 pr-4">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p50Us} us
                </td>
                <td className="py-2 pr-4">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p99Us} us
                </td>
                <td className="py-2 pr-4 text-[#94A3B8]">
                  0 /{" "}
                  {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.agentSent.toLocaleString(
                    "en-US"
                  )}{" "}
                  shed
                </td>
                <td className="py-2 text-right">
                  <a
                    href={`${EV}proof3_preemption_amc.log`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#CCFF00] hover:underline"
                  >
                    proof3_preemption_amc.log →
                  </a>
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-semibold">/dev/takt0 IPC (HI + tracelogger)</td>
                <td className="py-2 pr-4">MsgSend + Guard</td>
                <td className="py-2 pr-4 text-[#10B981]">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us
                </td>
                <td className="py-2 pr-4 text-[#10B981]">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p99Us} us
                </td>
                <td className="py-2 pr-4 text-[#CCFF00]">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString(
                    "en-US"
                  )}{" "}
                  shed · traceprinter
                </td>
                <td className="py-2 text-right">
                  <a
                    href={`${EV}proof3_kernel_trace.txt`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#CCFF00] hover:underline"
                  >
                    proof3_kernel_trace.txt →
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono">
          <h2 className="text-sm font-semibold text-[#E8EDF5]">
            Verbatim QNX 8.0 Kernel Trace (traceprinter · procnto-smp-instr)
          </h2>
          <a
            href={`${EV}proof3_kernel_trace.txt`}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-[#CCFF00] hover:underline"
          >
            Full 16,746-line capture →
          </a>
        </div>
        <pre className="overflow-x-auto rounded border border-[#262626] bg-black p-4 font-mono text-[11px] leading-relaxed text-[#10B981]">
          {TRACEPRINTER_EXCERPT}
        </pre>
      </section>

      <section className="panel p-6">
        <h2 className="mb-3 font-mono text-sm font-semibold text-[#E8EDF5]">References</h2>
        <div className="divide-y divide-[#262626] text-xs">
          {REFERENCES.map((ref) => (
            <div key={ref.id} className="py-2.5 text-[#E8EDF5]">
              <span className="mr-2 font-mono text-[#CCFF00]">{ref.id}</span>
              {ref.citation}
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-[#262626] pt-4 text-xs text-[#94A3B8]">
        QNX Non-Commercial License disclosure: benchmarks compare Takt configurations strictly inside QNX OS 8.0 on QEMU KVM (2 vCPUs at 2,894 MHz); zero cross-OS comparisons.
      </footer>
    </article>
  );
}
