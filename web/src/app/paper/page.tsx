import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

const REFERENCES = [
  {
    id: "[1]",
    citation:
      "Barak Or (May 2026), 'Silent Failures in Physical AI: A Literature Review of Runtime Action Authorization for Autonomous Systems', arXiv:2606.00090.",
    role: "Runtime action authorization, stale-sensor checks, and safe-set projection.",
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
    role: "Dual-criticality HI/LO Adaptive Mixed-Criticality mode switching.",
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
    role: "Flat memory-mapped model layout and compile-time pre-planned tensor arena.",
  },
  {
    id: "[6]",
    citation: "Lui Sha (IEEE Software, July 2001), 'Using Simplicity to Control Complexity'.",
    role: "Simplex architecture fallback from neural policy to deterministic safe baseline.",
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
    <div className="min-h-screen bg-black pb-24 pt-10 text-[#f5f5f7]">
      <article className="mx-auto max-w-[960px] space-y-12 px-5 sm:px-8">
        <header className="rounded-[28px] bg-[#1d1d1f] p-8 sm:p-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs font-medium uppercase tracking-widest text-[#86868b]">
              Technical Whitepaper · QNX OS 8.0
            </span>
            <a href="/whitepaper.tex" download className="pill-primary h-[40px] px-5 text-xs font-normal">
              Download whitepaper.tex
            </a>
          </div>
          <h1 className="type-heading-lg mt-5 text-white">
            Takt: Deterministic AI Inference and Safety Guardrails Inside QNX 8.0
          </h1>
          <p className="type-lead mt-4 max-w-[780px] text-[#86868b]">
            Isolating neural network inference, shared-memory IPC, and physical action limits inside a
            dedicated QNX resource manager with zero allocation on the hot path.
          </p>
        </header>

        <section className="mx-auto max-w-[780px] space-y-5">
          <h2 className="type-card-heading text-white">1. Summary</h2>
          <p className="type-body text-[#86868b] leading-relaxed">
            Autonomous machines run fast balance and braking loops alongside slower reasoning tasks.
            When safety checks live inside the same memory space as client apps, memory corruption or
            CPU starvation can silently stall or bypass actuator limits. Takt moves both model
            execution and runtime safety authorization behind <code className="text-[#f5f5f7]">/dev/takt0</code>,
            keeping model weights and policy limits unreachable from untrusted processes.
          </p>
          <div className="grid gap-4 pt-2 sm:grid-cols-2">
            <div className="rounded-[24px] border border-[#2c2c2e] bg-[#161617] p-5">
              <div className="text-xs font-medium text-[#f5f5f7]">Integer-Only Compute</div>
              <div className="mt-2 font-mono text-xs text-[#86868b]">
                acc_i32 = bias_i32 + sum((a_i8 - Z_a) * w_i8)
              </div>
              <p className="mt-2 text-xs text-[#86868b]">
                Runs pure integer arithmetic with dyadic rescaling and zero floating-point inner-loop ops.
              </p>
            </div>
            <div className="rounded-[24px] border border-[#2c2c2e] bg-[#161617] p-5">
              <div className="text-xs font-medium text-[#f5f5f7]">Runtime Action Safety</div>
              <div className="mt-2 font-mono text-xs text-[#86868b]">
                G_rob(a_t) = I[q_t(a_t) &lt;= 0], a~ = Pi(a_t)
              </div>
              <p className="mt-2 text-xs text-[#86868b]">
                Evaluates worst-case margins inside strict C11 runtime (takt_safety_c11.c, verified bit-exact against #![no_std] core_rust/) and triggers Simplex fallback on hard faults.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-[28px] border border-[#2c2c2e] bg-[#1d1d1f] p-8 sm:p-10 space-y-6">
          <div>
            <h2 className="type-card-heading text-white">2. Verified QNX OS 8.0 Benchmarks</h2>
            <p className="mt-1 text-sm text-[#86868b]">
              Environment: {VERIFIED_HOST_EVIDENCE.environment}. Internal QNX 8.0 configuration benchmarks only.
            </p>
          </div>

          <div className="overflow-x-auto rounded-[20px] border border-[#2c2c2e] bg-black p-5">
            <table className="w-full border-collapse font-mono text-xs">
              <thead>
                <tr className="border-b border-[#2c2c2e] text-left text-[#86868b]">
                  <th className="py-2.5 pr-4">Configuration</th>
                  <th className="py-2.5 pr-4">Footprint</th>
                  <th className="py-2.5 pr-4">Median (p50)</th>
                  <th className="py-2.5 pr-4">Tail (p99)</th>
                  <th className="py-2.5">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2c2c2e]/60 text-[#f5f5f7]">
                {models.map((m) => (
                  <tr key={m.model}>
                    <td className="py-3 pr-4 font-semibold">{m.model} (bare compute)</td>
                    <td className="py-3 pr-4">
                      {m.taktBytes.toLocaleString()} B ({m.arenaBytes} B arena)
                    </td>
                    <td className="py-3 pr-4 text-[#f5f5f7]">{m.p50Ns} ns</td>
                    <td className="py-3 pr-4">{m.p99Ns} ns</td>
                    <td className="py-3 text-[#00d959]">
                      {m.maxDiffPyVsCSimdQ8}-diff INT32 ({(m.argmaxAgreement * 100).toFixed(1)}% argmax)
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-3 pr-4 font-semibold">/dev/takt0 IPC (LO Contention)</td>
                  <td className="py-3 pr-4">Full MsgSend + Guard</td>
                  <td className="py-3 pr-4">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p50Us} us
                  </td>
                  <td className="py-3 pr-4">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p99Us} us
                  </td>
                  <td className="py-3 text-[#86868b]">
                    0 shed ({qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.agentSent.toLocaleString()} LO)
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold">/dev/takt0 IPC (HI Isolated + tracelogger)</td>
                  <td className="py-3 pr-4">Full MsgSend + Guard</td>
                  <td className="py-3 pr-4 text-[#00d959]">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us
                  </td>
                  <td className="py-3 pr-4 text-[#00d959]">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p99Us} us
                  </td>
                  <td className="py-3 text-[#2997ff]">
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString()} /{" "}
                    {qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentSent.toLocaleString()} LO shed (proof3_kernel_trace.txt)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="mx-auto max-w-[780px] space-y-4">
          <h2 className="type-card-heading text-white">3. References</h2>
          <div className="divide-y divide-[#2c2c2e]">
            {REFERENCES.map((ref) => (
              <div key={ref.id} className="py-4 first:pt-1 last:pb-0">
                <div className="text-sm font-medium text-[#f5f5f7]">
                  <span className="mr-2 font-mono text-[#2997ff]">{ref.id}</span>
                  {ref.citation}
                </div>
                <div className="mt-1 text-xs text-[#86868b]">{ref.role}</div>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
