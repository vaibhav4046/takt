import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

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
          <a
            href="/whitepaper.tex"
            download
            className="rounded border border-[#CCFF00] bg-[#CCFF00]/20 px-4 py-1.5 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#CCFF00]/30"
          >
            Download LaTeX (.tex)
          </a>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-[#E8EDF5]">
          Takt (/dev/takt0): Deterministic INT8 AI Inference and Safety Guardrails for QNX 8.0
        </h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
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
                <th className="py-2">Outcome</th>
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
                  <td className="py-2 text-[#10B981]">0-diff INT32</td>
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
                <td className="py-2 text-[#94A3B8]">
                  0 /{" "}
                  {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.agentSent.toLocaleString(
                    "en-US"
                  )}{" "}
                  shed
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
                <td className="py-2 text-[#CCFF00]">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString(
                    "en-US"
                  )}{" "}
                  shed · traceprinter
                </td>
              </tr>
            </tbody>
          </table>
        </div>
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
    </article>
  );
}
