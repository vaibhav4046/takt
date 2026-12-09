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
    role: "Separation of optimization from deterministic runtime schedulability admission control.",
  },
  {
    id: "[3]",
    citation:
      "Alan Burns & Robert I. Davis (2026, 14th Ed.), 'Mixed Criticality Systems — A Review', University of York.",
    role: "Dual-criticality HI/LO Adaptive Mixed-Criticality (AMC) runtime mode switching and LO shedding.",
  },
  {
    id: "[4]",
    citation:
      "Benoit Jacob et al. (CVPR 2018), 'Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference', arXiv:1712.05877.",
    role: "Pure-integer affine quantization, int32 accumulators, and dyadic fixed-point rescaling M = 2^-n M_0.",
  },
  {
    id: "[5]",
    citation:
      "Robert David et al. (MLSys 2021), 'TensorFlow Lite Micro: Embedded Machine Learning on TinyML Systems', arXiv:2010.08678.",
    role: "Flat mmap binary layout and compile-time pre-planned zero-malloc static tensor arena.",
  },
  {
    id: "[6]",
    citation: "Lui Sha (IEEE Software, July 2001), 'Using Simplicity to Control Complexity'.",
    role: "Simplex architecture: atomic fallback from HPC neural policy to auditable HAC safe controller.",
  },
  {
    id: "[7]",
    citation: "Gerwin Klein et al. (SOSP 2009), 'seL4: Formal Verification of an OS Kernel'.",
    role: "Zero-ambient-authority capability discipline applied via shm_create_handle(), procmgr_ability(), and ConnectClientInfoExt().",
  },
];

export default function PaperPage() {
  const { qnxTargetMetrics, models } = VERIFIED_HOST_EVIDENCE;

  return (
    <div className="min-h-screen bg-black pb-24 pt-10 text-[#f5f5f7]">
      <article className="mx-auto max-w-[1050px] space-y-10 px-5 sm:px-10">
        {/* Hero Header */}
        <header className="rounded-[28px] bg-[#1d1d1f] p-8 sm:p-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-xs uppercase tracking-widest text-[#2997ff]">
              Technical Whitepaper · QNX OS 8.0
            </span>
            <a href="/whitepaper.tex" download className="pill-primary text-xs font-normal">
              Download IEEE LaTeX (.tex)
            </a>
          </div>
          <h1 className="type-heading-lg mt-5 text-white">
            Takt: A Microkernel-Native Deterministic AI Inference &amp; Action-Guardrail Resource
            Manager for QNX 8.0
          </h1>
          <p className="type-lead mt-4 text-[#86868b]">
            Turning integer-only INT8 inference and Physical AI safety enforcement into an isolated
            QNX resource manager (<code className="text-white">/dev/takt0</code>) with zero
            allocation on the hot path and verified survivability across process crashes.
          </p>
        </header>

        {/* Abstract & Core Formulation */}
        <section className="rounded-[28px] border border-[#333336] bg-[#161617] p-8 sm:p-10 space-y-5">
          <h2 className="type-card-heading text-white">1. Abstract &amp; Architectural Thesis</h2>
          <p className="type-body text-[#86868b] leading-relaxed">
            Safety-critical autonomous systems increasingly combine high-frequency reflexive control
            loops with background AI reasoning workloads on consolidated System-on-Chip hardware.
            Embedding runtime safety checks inside client application memory leaves the safety
            boundary vulnerable to heap corruption, priority inversion, and silent sensor staleness.
            Takt elevates AI execution to an isolated QNX OS 8.0 resource manager exposing{" "}
            <code className="text-[#f5f5f7]">/dev/takt0</code> over typed{" "}
            <code className="text-[#f5f5f7]">devctl()</code> operations and capability-scoped{" "}
            <code className="text-[#f5f5f7]">shm_create_handle()</code> memory.
          </p>
          <div className="grid gap-4 pt-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#333336] bg-black p-5">
              <div className="font-mono text-xs text-[#67e8f9]">Integer-Only Kernel Math</div>
              <div className="mt-2 font-mono text-sm text-[#f5f5f7]">
                acc_i32 = bias_i32 + sum((a_i8 - Z_a) * w_i8)
              </div>
              <p className="mt-2 text-xs text-[#86868b]">
                Zero floating-point ops in the hot loop via Jacob et al. dyadic fixed-point rescaling
                and CPUID-dispatched AVX2 / SSE4.1 / scalar paths.
              </p>
            </div>
            <div className="rounded-2xl border border-[#333336] bg-black p-5">
              <div className="font-mono text-xs text-[#00d959]">Runtime Action Authorization</div>
              <div className="mt-2 font-mono text-sm text-[#f5f5f7]">
                G_rob(a_t) = I[q_t(a_t) &lt;= 0], a~ = Pi(a_t)
              </div>
              <p className="mt-2 text-xs text-[#86868b]">
                Conservative worst-case margin over bounded state uncertainty U_t inside
                #![no_std] libtakt_core.a with atomic Simplex HAC takeover on hard faults.
              </p>
            </div>
          </div>
        </section>

        {/* Grounded QNX 8.0 Empirical Evaluation Table */}
        <section className="rounded-[28px] border border-[#333336] bg-[#1d1d1f] p-8 sm:p-10 space-y-6">
          <div>
            <h2 className="type-card-heading text-white">
              2. Verified Live QNX OS 8.0 QEMU Benchmarks
            </h2>
            <p className="mt-1 text-sm text-[#86868b]">
              Hardware: {VERIFIED_HOST_EVIDENCE.environment}. Strictly internal QNX 8.0
              configuration benchmarks (zero cross-OS comparisons).
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#333336] bg-black p-5">
            <table className="w-full border-collapse font-mono text-xs">
              <thead>
                <tr className="border-b border-[#333336] text-left text-[#86868b]">
                  <th className="py-2.5 pr-4">Model / Proof</th>
                  <th className="py-2.5 pr-4">Size (.takt)</th>
                  <th className="py-2.5 pr-4">Median (p50)</th>
                  <th className="py-2.5 pr-4">Tail (p99)</th>
                  <th className="py-2.5">Parity / Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#333336]/60 text-[#f5f5f7]">
                {models.map((m) => (
                  <tr key={m.model}>
                    <td className="py-3 pr-4 font-semibold">{m.model}</td>
                    <td className="py-3 pr-4">
                      {m.taktBytes.toLocaleString()} B ({m.arenaBytes} B arena)
                    </td>
                    <td className="py-3 pr-4 text-[#67e8f9]">{m.p50Ns} ns</td>
                    <td className="py-3 pr-4">{m.p99Ns} ns</td>
                    <td className="py-3 text-[#00d959]">
                      {m.maxDiffPyVsCSimdQ8}-diff INT32 ({(m.argmaxAgreement * 100).toFixed(1)}%
                      argmax)
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-3 pr-4 font-semibold">CPU-0 Contention (LO)</td>
                  <td className="py-3 pr-4">-</td>
                  <td className="py-3 pr-4">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p50Us} us
                  </td>
                  <td className="py-3 pr-4">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p99Us} us
                  </td>
                  <td className="py-3 text-[#86868b]">
                    0 shed ({qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.agentSent.toLocaleString()}{" "}
                    LO)
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold">CPU-0 Isolated (HI Mode)</td>
                  <td className="py-3 pr-4">-</td>
                  <td className="py-3 pr-4 text-[#00d959]">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us
                  </td>
                  <td className="py-3 pr-4 text-[#00d959]">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p99Us} us
                  </td>
                  <td className="py-3 text-[#2997ff]">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString()}{" "}
                    /{" "}
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentSent.toLocaleString()}{" "}
                    LO shed
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Grounded References */}
        <section className="rounded-[28px] border border-[#333336] bg-[#161617] p-8 sm:p-10 space-y-4">
          <h2 className="type-card-heading text-white">3. Foundational Literature</h2>
          <div className="divide-y divide-[#333336]">
            {REFERENCES.map((ref) => (
              <div key={ref.id} className="py-4 first:pt-1 last:pb-0">
                <div className="text-sm font-medium text-[#f5f5f7]">
                  <span className="mr-2 font-mono text-[#2997ff]">{ref.id}</span>
                  {ref.citation}
                </div>
                <div className="mt-1 text-xs text-[#86868b]">
                  Takt implementation: {ref.role}
                </div>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
