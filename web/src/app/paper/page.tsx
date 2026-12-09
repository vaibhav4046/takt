import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

const REFERENCES = [
  {
    id: "[1]",
    citation:
      "Barak Or (May 2026), 'Silent Failures in Physical AI: A Literature Review of Runtime Action Authorization for Autonomous Systems', arXiv:2606.00090.",
    role: "Conservative runtime authorization G_rob(a_t), stale-epoch checks, and safe-set projection Pi_{A_safe}(a_t).",
  },
  {
    id: "[2]",
    citation:
      "Francesco Giulio Blanco et al. (RTNS 2026), 'Hard and Soft Real-Time DNN Inference Scheduling on Heterogeneous Multi-Accelerator Systems via Reinforcement Learning', arXiv:2610.29503.",
    role: "Separation of optimization from deterministic runtime schedulability admission.",
  },
  {
    id: "[3]",
    citation:
      "Alan Burns & Robert I. Davis (2026, 14th Ed.), 'Mixed Criticality Systems — A Review', University of York.",
    role: "Dual-criticality HI/LO Adaptive Mixed-Criticality (AMC) mode switching.",
  },
  {
    id: "[4]",
    citation:
      "Benoit Jacob et al. (CVPR 2018), 'Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference', arXiv:1712.05877.",
    role: "Integer-only affine quantization, int32 accumulators, and dyadic fixed-point scaling.",
  },
  {
    id: "[5]",
    citation:
      "Robert David et al. (MLSys 2021), 'TensorFlow Lite Micro: Embedded Machine Learning on TinyML Systems', arXiv:2010.08678.",
    role: "Flat mmap model layout and compile-time pre-planned tensor arena.",
  },
  {
    id: "[6]",
    citation: "Lui Sha (IEEE Software, July 2001), 'Using Simplicity to Control Complexity'.",
    role: "Simplex architecture fallback from neural policy to deterministic HAC safe baseline.",
  },
  {
    id: "[7]",
    citation: "Gerwin Klein et al. (SOSP 2009), 'seL4: Formal Verification of an OS Kernel'.",
    role: "Zero-ambient-authority capability discipline applied via shm_create_handle() and procmgr_ability().",
  },
];

export default function PaperPage() {
  const { qnxTargetMetrics, models } = VERIFIED_HOST_EVIDENCE;

  return (
    <article className="mx-auto max-w-[960px] space-y-8">
      <header className="panel p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="font-mono text-xs uppercase tracking-wider text-[#06B6D4]">
            Technical Whitepaper · QNX OS 8.0
          </span>
          <a
            href="/whitepaper.tex"
            download
            className="rounded border border-[#06B6D4] bg-[#06B6D4]/20 px-4 py-2 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/30"
          >
            Download IEEE LaTeX (.tex)
          </a>
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#E8EDF5] sm:text-3xl">
          Takt (/dev/takt0): Deterministic INT8 AI Inference and OS-Enforced Action Guardrails on QNX 8.0
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
          Isolating neural inference, shared-memory IPC, and physical action safety inside a QNX OS
          8.0 microkernel resource manager with zero hot-path heap allocation, strict C11 runtime
          enforcement verified bit-for-bit against a <code>#![no_std]</code> Rust reference core,
          and clear plane separation from operator voice/MCP tooling.
        </p>
      </header>

      <section className="panel p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-bold text-[#E8EDF5]">1. Architectural Formulation</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded border border-[#222833] bg-[#090B0E] p-4">
            <div className="font-mono text-xs font-semibold text-[#06B6D4]">Integer-Only Compute</div>
            <div className="mt-2 font-mono text-xs text-[#E8EDF5]">
              acc_i32 = bias_i32 + sum((a_i8 - Z_a) * w_i8)
            </div>
            <p className="mt-2 text-xs text-[#94A3B8]">
              Runs pure integer arithmetic with dyadic rescaling (0 floating-point ops inside inner loops).
            </p>
          </div>
          <div className="rounded border border-[#222833] bg-[#090B0E] p-4">
            <div className="font-mono text-xs font-semibold text-[#10B981]">Strict C11 + Rust Reference</div>
            <div className="mt-2 font-mono text-xs text-[#E8EDF5]">
              G_rob(a_t) = I[q_t(a_t) &lt;= 0], a~ = Pi(a_t)
            </div>
            <p className="mt-2 text-xs text-[#94A3B8]">
              QNX ELF links <code>src/safety/takt_safety_c11.c</code> (<code>-Werror</code>,{" "}
              <code>USE_RUST_CORE=0</code>), cross-verified against 10/10 host tests in{" "}
              <code>core_rust/</code>.
            </p>
          </div>
        </div>
      </section>

      <section className="panel p-6 sm:p-8 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#E8EDF5]">2. Verified QNX OS 8.0 Benchmarks</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {VERIFIED_HOST_EVIDENCE.environment}. Internal QNX 8.0 benchmarks only (zero cross-OS comparisons).
          </p>
        </div>

        <div className="overflow-x-auto rounded border border-[#222833] bg-[#090B0E] p-4">
          <table className="w-full border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b border-[#222833] text-left text-[#94A3B8]">
                <th className="py-2 pr-4">Layer / Configuration</th>
                <th className="py-2 pr-4">Footprint</th>
                <th className="py-2 pr-4">Median (p50)</th>
                <th className="py-2 pr-4">Tail (p99)</th>
                <th className="py-2">Verified Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222833]/60 text-[#E8EDF5]">
              {models.map((m) => (
                <tr key={m.model}>
                  <td className="py-2.5 pr-4 font-semibold">{m.model} (bare compute)</td>
                  <td className="py-2.5 pr-4">
                    {m.taktBytes.toLocaleString()} B ({m.arenaBytes} B arena)
                  </td>
                  <td className="py-2.5 pr-4 text-[#06B6D4]">{m.p50Ns} ns</td>
                  <td className="py-2.5 pr-4">{m.p99Ns} ns</td>
                  <td className="py-2.5 text-[#10B981]">
                    {m.maxDiffPyVsCSimdQ8}-diff INT32 ({(m.argmaxAgreement * 100).toFixed(1)}% argmax)
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2.5 pr-4 font-semibold">/dev/takt0 IPC (LO Contention)</td>
                <td className="py-2.5 pr-4">MsgSend + SHM + Guard</td>
                <td className="py-2.5 pr-4">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p50Us} us
                </td>
                <td className="py-2.5 pr-4">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p99Us} us
                </td>
                <td className="py-2.5 text-[#94A3B8]">
                  0 shed ({qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.agentSent.toLocaleString()} LO)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold">/dev/takt0 IPC (HI + tracelogger)</td>
                <td className="py-2.5 pr-4">MsgSend + SHM + Guard</td>
                <td className="py-2.5 pr-4 text-[#10B981]">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us
                </td>
                <td className="py-2.5 pr-4 text-[#10B981]">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p99Us} us
                </td>
                <td className="py-2.5 text-[#06B6D4]">
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString()} /{" "}
                  {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentSent.toLocaleString()} LO shed (proof3_kernel_trace.txt)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel p-6 sm:p-8 space-y-3">
        <h2 className="text-lg font-bold text-[#E8EDF5]">3. Grounded Literature</h2>
        <div className="divide-y divide-[#222833]">
          {REFERENCES.map((ref) => (
            <div key={ref.id} className="py-3 first:pt-1 last:pb-0">
              <div className="text-sm font-medium text-[#E8EDF5]">
                <span className="mr-2 font-mono text-[#06B6D4]">{ref.id}</span>
                {ref.citation}
              </div>
              <div className="mt-1 text-xs text-[#94A3B8]">{ref.role}</div>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
