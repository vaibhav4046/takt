import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

const REFERENCES = [
  {
    id: "[1]",
    citation:
      'B. Or, "Silent Failures in Physical AI: A Literature Review of Runtime Action Authorization for Autonomous Systems," arXiv:2606.00090, May 2026.',
    usedFor: "Conservative worst-case margin q_t(a_t), G_rob(a_t), and safe-set projection Pi_{A_safe}(a_t).",
  },
  {
    id: "[2]",
    citation:
      'F. G. Blanco et al., "Hard and Soft Real-Time DNN Inference Scheduling on Heterogeneous Multi-Accelerator Systems via Reinforcement Learning," RTNS 2026, arXiv:2610.29503.',
    usedFor: "Deterministic admission certification gate separating SRT throughput from HRT WCET envelopes.",
  },
  {
    id: "[3]",
    citation:
      'A. Burns and R. I. Davis, "Mixed Criticality Systems — A Review," 14th & Final Edition, University of York, 2026.',
    usedFor: "Dual-criticality HI/LO Adaptive Mixed-Criticality (AMC) mode switching & LO load shedding.",
  },
  {
    id: "[4]",
    citation:
      'B. Jacob et al., "Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference," CVPR 2018, arXiv:1712.05877.',
    usedFor: "Affine INT8 quantization, int32 accumulators, and dyadic fixed-point rescaling M = 2^-n * M0.",
  },
  {
    id: "[5]",
    citation:
      'R. David et al., "TensorFlow Lite Micro: Embedded Machine Learning on TinyML Systems," MLSys 2021, arXiv:2010.08678.',
    usedFor: "Zero-parse flat binary serialization (< 2 KB metadata) and compile-time static tensor arena.",
  },
  {
    id: "[6]",
    citation: 'L. Sha, "Using Simplicity to Control Complexity," IEEE Software, vol. 18, no. 4, July 2001.',
    usedFor: "Simplex Architecture atomic fallback from neural HPC to deterministic High-Assurance Controller.",
  },
  {
    id: "[7]",
    citation: 'G. Klein et al., "seL4: Formal Verification of an OS Kernel," ACM SOSP, 2009.',
    usedFor: "Zero-ambient-authority capability boundaries via shm_create_handle(), procmgr_ability(), and UID ACLs.",
  },
];

export default function WhitepaperPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <header className="panel flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-start">
        <div className="space-y-2">
          <div className="font-mono text-xs uppercase tracking-wider text-[#06B6D4]">
            Technical Whitepaper · QNX OS 8.0 Low-Level Software
          </div>
          <h1 className="text-2xl font-bold leading-snug text-[#E8EDF5]">
            Takt (<code className="text-[#06B6D4]">/dev/takt0</code>): Deterministic, Zero-Allocation AI Inference and
            OS-Enforced Action Guardrails for QNX OS 8.0
          </h1>
          <p className="text-xs text-[#8B95A7]">
            Takt Project Contributors · Apache-2.0 · December 2026 · Zero QNX-vs-Linux OS Comparisons
          </p>
        </div>
        <a
          href="/whitepaper.tex"
          download="takt_qnx8_whitepaper.tex"
          className="takt-transition shrink-0 rounded border border-[#06B6D4]/70 bg-[#06B6D4]/15 px-3.5 py-2 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/25"
        >
          Download IEEE LaTeX (.tex)
        </a>
      </header>

      <section className="panel space-y-3 p-6">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wider text-[#06B6D4]">
          Abstract
        </h2>
        <p className="text-sm leading-relaxed text-[#E8EDF5]/90">
          Running neural policies alongside 200 Hz physical control loops exposes four runtime hazards: mixed-criticality
          starvation and heap jitter, silent unsafe actions, cross-process tensor tampering, and cascading crash
          failures. Takt elevates bounded INT8 AI inference and runtime action authorization into a first-class QNX OS
          8.0 microkernel resource manager (<code className="text-[#06B6D4]">/dev/takt0</code>). Standard offline{" "}
          <code className="text-[#E8EDF5]">.onnx</code> models compile into flat, 32-byte-aligned{" "}
          <code className="text-[#E8EDF5]">.takt</code> binaries executed inside an{" "}
          <code className="text-[#E8EDF5]">mlockall()</code>-pinned static arena with zero dynamic heap allocation,
          guarded by an isolated <code className="text-[#E8EDF5]">#![no_std]</code> Rust (and bit-identical strict C11)
          safety core.
        </p>
      </section>

      <section className="panel space-y-4 p-6">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wider text-[#06B6D4]">
          Core Mathematical Formulation
        </h2>

        <div className="space-y-3 font-mono text-xs">
          <div className="rounded border border-[#222833] bg-[#090B0E] p-4">
            <div className="text-[#8B95A7]">1. Integer-Arithmetic-Only GEMV &amp; Dyadic Requantization [4, 5]</div>
            <div className="mt-2 text-sm text-[#E8EDF5]">
              acc_o = b_o + sum_k (x_k - Z_x)(W_ok - Z_W)
            </div>
            <div className="mt-1 text-sm text-[#06B6D4]">
              y_o = clamp(Z_y + RDBPOT(SRDHM(acc_o, M_0), n), y_min, 127),  M = 2^(-n) * M_0
            </div>
          </div>

          <div className="rounded border border-[#222833] bg-[#090B0E] p-4">
            <div className="text-[#8B95A7]">2. Conservative Action Authorization &amp; Safe-Set Projection [1]</div>
            <div className="mt-2 text-sm text-[#E8EDF5]">
              q_t(a_t) = max_j max(l_j^eff - a_tj, a_tj - h_j^eff, |a_tj - a_(t-1,j)*| - Delta_j)
            </div>
            <div className="mt-1 text-sm text-[#F59E0B]">
              G_rob(a_t) = I[q_t(a_t) &lt;= 0],   a_tilde_t = Pi_(A_safe)(a_t) = clamp(a_t, L, H)
            </div>
          </div>

          <div className="rounded border border-[#222833] bg-[#090B0E] p-4">
            <div className="text-[#8B95A7]">3. Blanco RTNS 2026 Admission Gate &amp; Burns-Davis AMC [2, 3]</div>
            <div className="mt-2 text-sm text-[#10B981]">
              Admit(LO) &lt;=&gt; (Mode == LO) AND (C_LO + C_HI(HI) &lt;= slack_us)
            </div>
            <div className="mt-1 text-xs text-[#8B95A7]">
              If observed HI execution exceeds C(LO), atomic LO -&gt; HI switch sheds all incoming LO agent work.
            </div>
          </div>
        </div>
      </section>

      <section className="panel space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-sm font-semibold uppercase tracking-wider text-[#06B6D4]">
            Verified Host Parity, Memory &amp; Safety Metrics
          </h2>
          <span className="font-mono text-[11px] text-[#8B95A7]">
            Sourced verbatim from docs/evidence/01_host_parity_and_simd.json
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b border-[#222833] text-left text-[11px] text-[#8B95A7]">
                <th className="py-2 pr-3">Model</th>
                <th className="py-2 pr-3">.onnx -&gt; .takt</th>
                <th className="py-2 pr-3">Static Arena</th>
                <th className="py-2 pr-3">INT8 Diff (AVX2)</th>
                <th className="py-2 pr-3">MAE vs FP32</th>
                <th className="py-2 pr-3">p50 / p99 (Host)</th>
                <th className="py-2">Throughput</th>
              </tr>
            </thead>
            <tbody>
              {VERIFIED_HOST_EVIDENCE.models.map((m) => (
                <tr key={m.model} className="border-b border-[#222833]/60">
                  <td className="py-2.5 pr-3 font-semibold text-[#E8EDF5]">{m.model}</td>
                  <td className="py-2.5 pr-3 text-[#8B95A7]">
                    {m.onnxBytes.toLocaleString()} B -&gt; <span className="text-[#06B6D4]">{m.taktBytes.toLocaleString()} B</span>
                  </td>
                  <td className="py-2.5 pr-3 text-[#10B981]">{m.arenaBytes} B (0 malloc)</td>
                  <td className="py-2.5 pr-3 text-[#10B981]">{m.maxDiffPyVsCSimdQ8}</td>
                  <td className="py-2.5 pr-3 text-[#E8EDF5]">{m.maeVsOnnxFp32}</td>
                  <td className="py-2.5 pr-3 text-[#E8EDF5]">
                    {m.p50Ns} ns / {m.p99Ns} ns
                  </td>
                  <td className="py-2.5 text-[#06B6D4]">{m.throughputIps.toLocaleString()} /s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-[#8B95A7]">
          Live QNX OS 8.0 QEMU target numbers (internal configurations only: Unprioritized Contention vs. Priority-60
          SCHED_FIFO + AMC HI Shedding, with KVM vs. TCG disclosed) are captured directly via{" "}
          <code className="text-[#E8EDF5]">./scripts/verify.sh</code> into{" "}
          <code className="text-[#E8EDF5]">docs/evidence/proof1..7_*.log</code>.
        </p>
      </section>

      <section className="panel space-y-3 p-6">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wider text-[#06B6D4]">
          Grounded Research Bibliography (7 Papers Implemented in Code)
        </h2>
        <ol className="space-y-3 text-xs">
          {REFERENCES.map((r) => (
            <li key={r.id} className="rounded border border-[#222833] bg-[#090B0E] p-3">
              <div className="font-mono text-[#06B6D4]">
                {r.id} <span className="font-sans text-[#E8EDF5]">{r.citation}</span>
              </div>
              <div className="mt-1 text-[#8B95A7]">Takt Implementation: {r.usedFor}</div>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
