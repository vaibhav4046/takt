"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TaktExplodedStack3D } from "@/components/TaktExplodedStack3D";
import { TaktHardwareStage3D } from "@/components/TaktHardwareStage3D";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

type BaselineKey = "preemption" | "parity" | "isolation";

interface HighlightSlide {
  id: string;
  eyebrow: string;
  leadBold: string;
  leadBody: string;
  metric: string;
  unit: string;
  accent: string;
}

const HIGHLIGHT_SLIDES: HighlightSlide[] = [
  {
    id: "int8-kernel",
    eyebrow: "Integer-Arithmetic-Only Compute",
    leadBold: "743 ns median inference inside QNX 8.0.",
    leadBody:
      "PyTorch and ONNX models compile offline into flat .takt binaries with pre-planned static arenas and CPUID-dispatched AVX2/SSE4.1 integer dot products.",
    metric: "743",
    unit: "ns p50 (2,246 cycles)",
    accent: "#67e8f9",
  },
  {
    id: "amc-preemption",
    eyebrow: "Burns-Davis Mixed Criticality",
    leadBold: "Priority-60 reflex loops never starve.",
    leadBody:
      "When contention spikes on CPU-0, Takt executes a LO-to-HI criticality mode switch that sheds Priority-15 noisy agent traffic at the resource manager gate.",
    metric: "100%",
    unit: "HI-mode agent shedding (124,644 / 124,644)",
    accent: "#2997ff",
  },
  {
    id: "safe-set",
    eyebrow: "OS-Boundary Action Authorization",
    leadBold: "50 out of 50 adversarial payloads intercepted.",
    leadBody:
      "Torque overruns, stale sensor epochs (>20 ms), and deadline overruns are projected onto verified safe sets or switched atomically to the Simplex HAC controller.",
    metric: "50/50",
    unit: "25 projected + 25 Simplex HAC",
    accent: "#00d959",
  },
  {
    id: "capability-shm",
    eyebrow: "Capability Zero-Copy & Recovery",
    leadBold: "Zero leaked SHM across slay -9 crashes.",
    leadBody:
      "Client tensors live in capability-scoped shm_create_handle() pages verified by ConnectClientInfoExt(). Killing taktd triggers ESRCH and 50 ms watchdog respawn.",
    metric: "50",
    unit: "ms auto-respawn + 0 missed P60 beats",
    accent: "#a5b4fc",
  },
];

const ENGINEER_CARDS = [
  {
    id: "ml",
    role: "ML & Perception Engineer",
    headline: "From PyTorch/ONNX to static .takt in one command.",
    summary:
      "Quantize models with Jacob et al. dyadic scaling and verify 0-diff int32 accumulator parity without touching QNX C IPC code.",
    detail:
      "tools/onnx2takt.py exports flat 4,912-byte mmap binaries with compile-time arena bounds (128 B for reflex_safety) and SHA-256 manifests. tools/verify_parity.py asserts 0-diff across 4,600 randomized vectors before deployment.",
    command: "python3 tools/onnx2takt.py && python3 tools/verify_parity.py",
  },
  {
    id: "qnx",
    role: "Embedded QNX Engineer",
    headline: "Drop-in /dev/takt0 devctl() & zero-copy SHM.",
    summary:
      "Bind safety reflex loops at SCHED_FIFO Priority 60, enforce UID ACLs via ConnectClientInfoExt(), and pin memory with mlockall().",
    detail:
      "Link directly against include/takt_abi.h. Client processes open /dev/takt0, obtain per-client shared memory via shm_create_handle(), and inherit caller priority directly across MsgSend() IPC.",
    command: "qcc -Vgcc_ntox86_64 -O2 -std=c11 ... -ltakt_core -lslog2",
  },
  {
    id: "safety",
    role: "Safety & Verification Engineer",
    headline: "Auditable safe-set bounds & verbatim slog2 evidence.",
    summary:
      "Define torque, velocity, uncertainty, and age ceilings, inject 50 adversarial faults, and export cryptographic/monotonic audit trails.",
    detail:
      "Every safe-set projection and Simplex HAC takeover emits a structured telemetry ring event plus a live QNX slog2 log record proving no unauthorized actuation bypassed /dev/takt0.",
    command: "./scripts/verify.sh -> docs/evidence/proof4_guardrails_50.log",
  },
];

const COMMERCIAL_VERTICALS = [
  {
    vertical: "Robotics & Humanoids",
    ecosystem: "QNX OS for Safety 8.0 + NVIDIA IGX Thor · Apex.OS · NEXTAGE",
    owner: "Robotics Systems & Control Leads",
    outcome:
      "Runs 200 Hz obstacle/balance reflex inference alongside heavy background VLA agents without stalling joints or exceeding torque limits.",
  },
  {
    vertical: "Automotive & SDV / ADAS",
    ecosystem: "Vector/QNX Alloy Kore · NVIDIA DRIVE AGX · Horizon Journey 6",
    owner: "ADAS Middleware & Domain Consolidation",
    outcome:
      "Isolates untrusted cockpit agent apps from braking and driver-monitoring inference on one SoC using shm_create_handle() and UID ACLs.",
  },
  {
    vertical: "Medical Devices",
    ecosystem: "Surgical robotics (Kinova + QNX) · Patient monitors & ventilators",
    owner: "Embedded Firmware & Regulatory QA",
    outcome:
      "Zero-allocation bedside waveform triage (558 ns p50) with monotonic slog2 audit trails and deterministic Simplex HAC fallbacks.",
  },
  {
    vertical: "Industrial Automation & Edge",
    ecosystem: "Air-gapped factory PLCs · AMRs · Hailo-8 edge accelerators",
    owner: "OT/PLC Firmware & Edge Architects",
    outcome:
      "Local predictive fault detection with hard cycle deadlines, zero cloud dependency, and 50 ms watchdog respawn if a daemon faults.",
  },
];

interface LiveTracePacket {
  source: string;
  mode: string;
  p50Ns: number;
  p99Ns: number;
  lastLine: string;
}

export default function HomePage() {
  const { qnxTargetMetrics, models } = VERIFIED_HOST_EVIDENCE;
  const reflexModel = models[0];
  const anomalyModel = models[1];

  const [baseline, setBaseline] = useState<BaselineKey>("preemption");
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [activeSlide, setActiveSlide] = useState(0);
  const [highlightsAutoPlay, setHighlightsAutoPlay] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [wsConnected, setWsConnected] = useState(false);
  const [liveTrace, setLiveTrace] = useState<LiveTracePacket>({
    source: "VERIFIED QNX 8.0 QEMU TRACE REPLAY",
    mode: "HI (PREEMPTIVE GUARD)",
    p50Ns: reflexModel.p50Ns,
    p99Ns: reflexModel.p99Ns,
    lastLine:
      "takt_watch: /dev/takt0 online pid=4235266 · pidin mem=84K->84K · 50/50 faults intercepted",
  });

  // Preserve ws://127.0.0.1:8765 telemetry bridge support
  useEffect(() => {
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket("ws://127.0.0.1:8765");
      ws.onopen = () => {
        setWsConnected(true);
      };
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data));
          setLiveTrace((prev) => ({
            source: "LIVE QNX 8.0 QEMU BRIDGE (ws://127.0.0.1:8765)",
            mode: parsed.mode ?? prev.mode,
            p50Ns: typeof parsed.p50Ns === "number" ? parsed.p50Ns : prev.p50Ns,
            p99Ns: typeof parsed.p99Ns === "number" ? parsed.p99Ns : prev.p99Ns,
            lastLine: parsed.log ?? prev.lastLine,
          }));
        } catch {
          // keep latest valid telemetry
        }
      };
      ws.onerror = () => {
        setWsConnected(false);
      };
      ws.onclose = () => {
        setWsConnected(false);
      };
    } catch {
      setWsConnected(false);
    }

    return () => {
      if (ws && ws.readyState < 2) {
        ws.close();
      }
    };
  }, []);

  // Optional auto-advance when user clicks Play on highlights
  useEffect(() => {
    if (!highlightsAutoPlay) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % HIGHLIGHT_SLIDES.length;
        scrollToSlide(next);
        return next;
      });
    }, 5200);
    return () => window.clearInterval(timer);
  }, [highlightsAutoPlay]);

  function scrollToSlide(index: number) {
    setActiveSlide(index);
    const track = trackRef.current;
    if (!track) return;
    const child = track.children[index] as HTMLElement | undefined;
    if (child) {
      track.scrollTo({
        left: child.offsetLeft - track.offsetLeft,
        behavior: "smooth",
      });
    }
  }

  function toggleEngineerCard(id: string) {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  // Dynamic proof tiles driven cleanly by native <select>
  const proofTiles =
    baseline === "preemption"
      ? [
          {
            kind: "figure" as const,
            figure: `${qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us`,
            qualifier: `Prio-60 median latency under HI isolation (down from ${qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p50Us} us)`,
            badge: "2.1x lower p50",
          },
          {
            kind: "figure" as const,
            figure: `${qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.maxUs} us`,
            qualifier: `Max CPU-0 contention latency (down from ${qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.maxUs} us)`,
            badge: "91,458 cycles p50",
          },
          {
            kind: "pictogram" as const,
            title: "Burns-Davis AMC Shedding",
            line1: `${qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString()} / ${qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentSent.toLocaleString()}`,
            line2: "Priority-15 LO requests shed cleanly in HI mode",
            accent: "#2997ff",
          },
          {
            kind: "figure" as const,
            figure: `${reflexModel.p50Ns} ns`,
            qualifier: "reflex_safety median INT8 kernel execution (1.08M inf/s)",
            badge: `${reflexModel.p99Ns} ns p99`,
          },
          {
            kind: "figure" as const,
            figure: `${anomalyModel.p50Ns} ns`,
            qualifier: "anomaly_triage median INT8 execution (1.51M inf/s)",
            badge: `${anomalyModel.p99Ns} ns p99`,
          },
          {
            kind: "pictogram" as const,
            title: "Simplex & Safe-Set Catch",
            line1: `${VERIFIED_HOST_EVIDENCE.adversarialCaught} / ${VERIFIED_HOST_EVIDENCE.adversarialTotal}`,
            line2: `${VERIFIED_HOST_EVIDENCE.adversarialProjected} projected · ${VERIFIED_HOST_EVIDENCE.adversarialSimplexHac} HAC takeover`,
            accent: "#00d959",
          },
        ]
      : baseline === "parity"
      ? [
          {
            kind: "figure" as const,
            figure: "0 diff",
            qualifier: `int32 accumulator drift across ${VERIFIED_HOST_EVIDENCE.dotParityCases.toLocaleString()} AVX2 & SSE4.1 dot vectors`,
            badge: "Bit-exact SIMD",
          },
          {
            kind: "figure" as const,
            figure: "84K -> 84K",
            qualifier: "pidin -p taktd mem heap stability across 10,000 inferences",
            badge: "0 heap malloc",
          },
          {
            kind: "pictogram" as const,
            title: "Dyadic INT8 Static Arena",
            line1: `${reflexModel.taktBytes.toLocaleString()} B`,
            line2: `Flat .takt binary vs ${reflexModel.onnxBytes.toLocaleString()} B ONNX`,
            accent: "#67e8f9",
          },
          {
            kind: "figure" as const,
            figure: `${reflexModel.arenaBytes} B`,
            qualifier: "Compile-time pre-planned scratchpad arena for reflex_safety",
            badge: "mlockall() pinned",
          },
          {
            kind: "figure" as const,
            figure: "98.9%",
            qualifier: `Argmax agreement vs FP32 ONNX (MAE ${reflexModel.maeVsOnnxFp32})`,
            badge: "1,000 test vectors",
          },
          {
            kind: "pictogram" as const,
            title: "#![no_std] Rust Core",
            line1: `${VERIFIED_HOST_EVIDENCE.rustTestsPassed} / ${VERIFIED_HOST_EVIDENCE.rustTestsPassed}`,
            line2: "Unit tests passed in libtakt_core.a (x86_64 + aarch64le)",
            accent: "#00d959",
          },
        ]
      : [
          {
            kind: "figure" as const,
            figure: "EACCES",
            qualifier: `UID ${qnxTargetMetrics.shmAclProof.attackerUid} cross-client shm inference blocked (${qnxTargetMetrics.shmAclProof.crossInferShmErrno})`,
            badge: "ConnectClientInfoExt()",
          },
          {
            kind: "figure" as const,
            figure: "EPERM",
            qualifier: `Unprivileged policy write rejected (${qnxTargetMetrics.shmAclProof.policyWriteErrno})`,
            badge: "procmgr_ability()",
          },
          {
            kind: "pictogram" as const,
            title: "SHM Leak Containment",
            line1: `${qnxTargetMetrics.clientSlayProof.shmSlotsBeforeSlay} -> ${qnxTargetMetrics.clientSlayProof.shmSlotsAfterSlay}`,
            line2: "SHM slots after slay -9 client mid-inference",
            accent: "#2997ff",
          },
          {
            kind: "figure" as const,
            figure: "0 missed",
            qualifier: `${qnxTargetMetrics.clientSlayProof.safetyPrio60BeatsOk} / 120 Priority-60 reflex beats during noisy client slay -9`,
            badge: "Fault isolated",
          },
          {
            kind: "figure" as const,
            figure: `${qnxTargetMetrics.serverRespawnProof.respawnDelayMs} ms`,
            qualifier: `takt_watch respawn (PID ${qnxTargetMetrics.serverRespawnProof.killedPid} -> ${qnxTargetMetrics.serverRespawnProof.respawnedPid})`,
            badge: "ESRCH reconnect ok",
          },
          {
            kind: "pictogram" as const,
            title: "Live Target Identity",
            line1: "QNX 8.0",
            line2: "x86pc x86_64 · 2.89 GHz TSC verified",
            accent: "#00d959",
          },
        ];

  return (
    <div className="w-full overflow-x-clip">
      {/* CHAPTER 1: SCULPTURAL PRODUCT OPENING (#000000) */}
      <section className="relative bg-black pb-20 pt-4 text-[#f5f5f7] sm:pb-24 lg:pb-28">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <TaktHardwareStage3D />

          <div className="mt-6 flex flex-col gap-8 lg:mt-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-[740px]">
              <h1 className="type-product-name text-[#f5f5f7]">Takt /dev/takt0</h1>
              <p className="type-hero-promise mt-2 text-white">
                Microsecond AI.
                <br />
                Microkernel safe.
              </p>
            </div>

            {/* Dark rounded opening action platter */}
            <div className="flex flex-col gap-4 rounded-[28px] border border-[#333336] bg-[#161617] p-6 sm:flex-row sm:items-center sm:justify-between lg:min-w-[400px]">
              <div className="space-y-1.5">
                <div className="type-price text-[#f5f5f7]">
                  743 ns median INT8 · 0 heap malloc
                </div>
                <div className="type-price text-[#86868b]">
                  QNX OS 8.0 · Apache-2.0 Open Source
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Link href="/console" className="pill-primary type-button whitespace-nowrap">
                  Launch Lab
                </Link>
                <Link
                  href="/codelab"
                  className="type-body whitespace-nowrap text-[#2997ff] hover:underline"
                >
                  Codelab ›
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 2: HIGHLIGHTS GALLERY (#1d1d1f) */}
      <section className="bg-[#1d1d1f] py-20 text-[#f5f5f7] lg:py-[144px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="type-heading text-[#f5f5f7]">Get the highlights.</h2>
            <Link href="/console" className="type-body text-[#2997ff] hover:underline">
              Open Guardrail Lab ›
            </Link>
          </div>
        </div>

        {/* Horizontal gallery starting at 1260px left edge */}
        <div
          ref={trackRef}
          className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:px-10 lg:pl-[max(90px,calc((100vw-1260px)/2+90px))] lg:pr-[90px] [scrollbar-width:none]"
        >
          {HIGHLIGHT_SLIDES.map((slide) => (
            <article key={slide.id} className="w-[86vw] max-w-[696px] shrink-0 snap-start">
              <div className="relative flex h-[340px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#333336] bg-black p-8 sm:h-[420px] sm:p-10">
                {/* Soft directional radial light matching slide accent */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
                  style={{ backgroundColor: slide.accent }}
                />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-widest text-[#86868b]">
                    {slide.eyebrow}
                  </span>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: slide.accent }}
                    aria-hidden="true"
                  />
                </div>

                <div className="relative z-10 my-auto">
                  <div
                    className="font-semibold tracking-[-0.03em] text-white"
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: "clamp(3.25rem, 6vw, 5.25rem)",
                      lineHeight: 1,
                    }}
                  >
                    {slide.metric}
                  </div>
                  <div className="mt-3 font-mono text-sm" style={{ color: slide.accent }}>
                    {slide.unit}
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between border-t border-[#333336] pt-4 font-mono text-xs text-[#86868b]">
                  <span>QNX OS 8.0 · QEMU /dev/kvm verified</span>
                  <span>/dev/takt0</span>
                </div>
              </div>

              {/* Caption sits strictly below the rounded visual */}
              <p className="type-body px-4 pt-7 text-[#86868b]">
                <strong className="type-caption-strong text-[#f5f5f7]">{slide.leadBold}</strong>{" "}
                {slide.leadBody}
              </p>
            </article>
          ))}
        </div>

        {/* Gallery indicator dots + paired 36px circular paddles */}
        <div className="mx-auto mt-8 flex max-w-[1260px] items-center justify-between px-5 sm:px-10 lg:px-[90px]">
          <div className="flex items-center gap-3 rounded-[980px] bg-black/55 px-4 py-2 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setHighlightsAutoPlay((p) => !p)}
              aria-label={highlightsAutoPlay ? "Pause highlight rotation" : "Play highlight rotation"}
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#f5f5f7] hover:text-white"
            >
              {highlightsAutoPlay ? (
                <svg width="11" height="11" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                  <rect x="3" y="2.5" width="2.7" height="9" />
                  <rect x="8.3" y="2.5" width="2.7" height="9" />
                </svg>
              ) : (
                <svg width="11" height="11" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                  <path d="M3.5 2.2v9.6l8-4.8-8-4.8z" />
                </svg>
              )}
            </button>
            <div className="flex items-center gap-2">
              {HIGHLIGHT_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`View highlight ${idx + 1}: ${s.eyebrow}`}
                  onClick={() => scrollToSlide(idx)}
                  className={`h-2 rounded-full transition-all ${
                    activeSlide === idx ? "w-6 bg-white" : "w-2 bg-[#6e6e73] hover:bg-[#86868b]"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-[18px]">
            <button
              type="button"
              disabled={activeSlide === 0}
              onClick={() => scrollToSlide(Math.max(0, activeSlide - 1))}
              aria-label="Previous highlight"
              className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[rgba(66,66,69,0.72)] text-white/85 transition-colors hover:bg-[rgba(73,73,76,0.73)] disabled:opacity-35"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              disabled={activeSlide === HIGHLIGHT_SLIDES.length - 1}
              onClick={() => scrollToSlide(Math.min(HIGHLIGHT_SLIDES.length - 1, activeSlide + 1))}
              aria-label="Next highlight"
              className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[rgba(66,66,69,0.72)] text-white/85 transition-colors hover:bg-[rgba(73,73,76,0.73)] disabled:opacity-35"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </section>

      {/* CHAPTER 3: MATERIAL REVELATION & EXPLODED ARCHITECTURE (#000000) */}
      <section className="bg-black py-20 text-[#f5f5f7] lg:py-[144px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <div className="mx-auto max-w-[840px] text-center">
            <p className="type-eyebrow text-[#86868b]">Architecture</p>
            <h2 className="type-display mt-5 text-[#f5f5f7]">
              Built from the
              <br />
              microkernel up.
            </h2>
            <p className="type-lead mt-6 text-[#86868b]">
              Untrusted agent processes never touch model weights or guardrail state.{" "}
              <span className="text-white">
                Takt confines INT8 inference, zero-copy shm_create_handle() pages, and safe-set
                projection inside one least-privilege QNX 8.0 resource manager
              </span>{" "}
              — pinned in physical RAM with zero heap allocation on the hot path.
            </p>
          </div>

          <div className="mt-16">
            <TaktExplodedStack3D />
          </div>

          {/* Performance Light concentrated reveal */}
          <div className="mx-auto mt-20 max-w-[840px] text-center">
            <p className="perf-light-text type-feature-display">
              743 ns median INT8 inference.
            </p>
            <p className="type-lead mt-5 text-[#86868b]">
              Static <span className="text-white">4,912-byte</span> flat binary,{" "}
              <span className="text-white">128-byte</span> tensor scratchpad, and{" "}
              <span className="text-white">0-diff parity</span> across 4,600 randomized AVX2 and
              SSE4.1 test vectors.
            </p>
          </div>
        </div>
      </section>

      {/* CHAPTER 4: QUANTIFIED QNX PROOF PANEL (#000000 -> #1d1d1f 28px panel) */}
      <section className="bg-black pb-20 lg:pb-[120px]">
        <div className="mx-auto max-w-[1260px] rounded-[28px] bg-[#1d1d1f] px-5 pb-16 pt-14 text-[#f5f5f7] sm:px-10 lg:px-[90px] lg:pb-[120px] lg:pt-[72px]">
          <div className="mx-auto flex max-w-[1050px] flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="type-heading-lg text-[#f5f5f7]">
                Proof, measured on live QNX 8.0.
              </h2>
              <p className="type-body mt-2 text-[#86868b]">
                Internal QNX OS 8.0 benchmarks only. All metrics verbatim from{" "}
                <code className="text-[#f5f5f7]">docs/evidence/</code>.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="baseline-selector" className="text-xs font-medium text-[#86868b]">
                Select verified suite
              </label>
              <select
                id="baseline-selector"
                value={baseline}
                onChange={(e) => setBaseline(e.target.value as BaselineKey)}
                className="h-[44px] rounded-[980px] border border-[#6e6e73] bg-white/[0.04] pl-5 pr-10 text-sm text-[#f5f5f7] transition-colors hover:border-[#f5f5f7]"
              >
                <option value="preemption" className="bg-[#1d1d1f] text-[#f5f5f7]">
                  CPU-0 Preemption &amp; AMC
                </option>
                <option value="parity" className="bg-[#1d1d1f] text-[#f5f5f7]">
                  INT8 Parity &amp; Static Arena
                </option>
                <option value="isolation" className="bg-[#1d1d1f] text-[#f5f5f7]">
                  Capability Isolation &amp; Crash Recovery
                </option>
              </select>
            </div>
          </div>

          {/* 6-tile proof grid */}
          <div className="mx-auto mt-12 grid max-w-[1050px] gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {proofTiles.map((tile, i) => (
              <div
                key={`${baseline}-${i}`}
                className="flex h-[300px] flex-col items-center justify-between overflow-hidden rounded-[28px] bg-black p-8 text-center"
              >
                {tile.kind === "figure" ? (
                  <>
                    <span className="font-mono text-xs text-[#2997ff]">{tile.badge}</span>
                    <div className="type-heading text-white">{tile.figure}</div>
                    <p className="text-sm leading-relaxed text-[#86868b]">{tile.qualifier}</p>
                  </>
                ) : (
                  <>
                    <span className="font-mono text-xs text-[#86868b]">{tile.title}</span>
                    <div className="flex flex-col items-center">
                      <svg
                        width="44"
                        height="44"
                        viewBox="0 0 44 44"
                        fill="none"
                        aria-hidden="true"
                        className="mb-3"
                      >
                        <rect
                          x="4"
                          y="4"
                          width="36"
                          height="36"
                          rx="10"
                          stroke={tile.accent}
                          strokeWidth="2"
                        />
                        <path
                          d="M14 22l5.5 5.5L30 17"
                          stroke={tile.accent}
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <div className="type-heading text-white">{tile.line1}</div>
                    </div>
                    <p className="text-sm leading-relaxed text-[#86868b]">{tile.line2}</p>
                  </>
                )}
              </div>
            ))}
          </div>

          {/* Technical Panel: Live WebSocket / Replay Strip */}
          <div className="mx-auto mt-8 max-w-[1050px] rounded-[28px] bg-[#161617] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#333336] pb-4">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    wsConnected ? "bg-[#00d959]" : "bg-[#2997ff]"
                  }`}
                  aria-hidden="true"
                />
                <span className="font-mono text-xs font-semibold text-[#f5f5f7]">
                  {liveTrace.source}
                </span>
              </div>
              <span className="rounded-[980px] border border-[#333336] bg-black px-3 py-1 font-mono text-xs text-[#00d959]">
                AMC: {liveTrace.mode}
              </span>
            </div>

            <div className="mt-5 grid gap-4 font-mono text-xs sm:grid-cols-3">
              <div>
                <div className="text-[#86868b]">Kernel Target</div>
                <div className="mt-1 text-[#f5f5f7]">{VERIFIED_HOST_EVIDENCE.qnxUname}</div>
              </div>
              <div>
                <div className="text-[#86868b]">Median / Tail Latency</div>
                <div className="mt-1 text-[#f5f5f7]">
                  {liveTrace.p50Ns} ns p50 / {liveTrace.p99Ns} ns p99
                </div>
              </div>
              <div>
                <div className="text-[#86868b]">Telemetry Tail</div>
                <div className="mt-1 truncate text-[#2997ff]">{liveTrace.lastLine}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 5: LIGHT SHOPPING / ENGINEERING RESOLUTION (#f5f5f7) */}
      <section className="bg-[#f5f5f7] py-20 text-[#1d1d1f] lg:py-[144px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="type-heading text-[#1d1d1f]">Built for three engineers.</h2>
              <p className="type-body mt-2 text-[#6e6e73]">
                Immediate QNX Everywhere prototyping and structured Tier-1 R&amp;D evaluation.
              </p>
            </div>
            <Link href="/paper" className="type-body text-[#0066cc] hover:underline">
              Read the Whitepaper ›
            </Link>
          </div>

          {/* 3 White Cards (28px radius, shadow-none) */}
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {ENGINEER_CARDS.map((card) => {
              const isOpen = Boolean(expandedCards[card.id]);
              return (
                <article
                  key={card.id}
                  className="flex flex-col justify-between overflow-clip rounded-[28px] bg-white p-8 shadow-none"
                >
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#6e6e73]">
                      {card.role}
                    </div>
                    <h3 className="type-card-heading mt-3 text-[#1d1d1f]">{card.headline}</h3>
                    <p className="type-body mt-3 text-[#6e6e73]">{card.summary}</p>
                    {isOpen && (
                      <div className="mt-5 border-t border-[#d2d2d7] pt-4">
                        <p className="text-sm leading-relaxed text-[#1d1d1f]">{card.detail}</p>
                        <pre className="mt-3 overflow-x-auto rounded-2xl bg-[#f5f5f7] p-3 font-mono text-xs text-[#1d1d1f]">
                          {card.command}
                        </pre>
                      </div>
                    )}
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-[#d2d2d7] pt-5">
                    <span className="font-mono text-xs text-[#6e6e73]">
                      {isOpen ? "Hide workflow" : "Inspect workflow"}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleEngineerCard(card.id)}
                      aria-expanded={isOpen}
                      aria-label={isOpen ? `Collapse ${card.role}` : `Expand ${card.role}`}
                      className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[#e8e8ed] text-[#1d1d1f] transition-colors hover:bg-[#d2d2d7]"
                    >
                      {isOpen ? "−" : "+"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* 4 Commercial Verticals on Clean White Table Card */}
          <div className="mt-16 overflow-clip rounded-[28px] bg-white p-8 sm:p-10">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="type-card-heading text-[#1d1d1f]">
                  Four Physical AI verticals on QNX 8.0.
                </h3>
                <p className="type-body mt-1 text-[#6e6e73]">
                  Drop-in mixed-criticality R&amp;D reference architecture before ISO 26262 / IEC 62304
                  certification.
                </p>
              </div>
              <Link href="/console" className="text-sm font-medium text-[#0066cc] hover:underline">
                Simulate faults in Lab ›
              </Link>
            </div>

            <div className="mt-8 divide-y divide-[#d2d2d7]">
              {COMMERCIAL_VERTICALS.map((row) => (
                <div
                  key={row.vertical}
                  className="grid gap-4 py-6 first:pt-2 last:pb-0 lg:grid-cols-[1.1fr_1.4fr_1.8fr]"
                >
                  <div>
                    <div className="font-semibold text-[#1d1d1f]">{row.vertical}</div>
                    <div className="mt-1 text-xs text-[#6e6e73]">{row.owner}</div>
                  </div>
                  <div className="text-sm text-[#6e6e73]">{row.ecosystem}</div>
                  <div className="text-sm leading-relaxed text-[#1d1d1f]">{row.outcome}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 6: SPACIOUS DIRECTORY (#fafafc) & COMPACT FOOTER (#f5f5f7) */}
      <section className="bg-[#fafafc] py-20 text-[#1d1d1f] lg:py-[144px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <h2 className="type-heading text-[#1d1d1f]">Explore Takt.</h2>

          <div className="mt-12 grid gap-10 sm:grid-cols-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6e6e73]">
                Destinations
              </div>
              <ul className="mt-4 space-y-3">
                <li>
                  <Link href="/console" className="type-card-heading text-[#1d1d1f] hover:text-[#0066cc]">
                    Guardrail Lab
                  </Link>
                </li>
                <li>
                  <Link href="/paper" className="type-card-heading text-[#1d1d1f] hover:text-[#0066cc]">
                    Whitepaper
                  </Link>
                </li>
                <li>
                  <Link href="/codelab" className="type-card-heading text-[#1d1d1f] hover:text-[#0066cc]">
                    QNX 8.0 Codelab
                  </Link>
                </li>
                <li>
                  <a
                    href="https://github.com/vaibhav4046/takt"
                    target="_blank"
                    rel="noreferrer"
                    className="type-card-heading text-[#1d1d1f] hover:text-[#0066cc]"
                  >
                    Source Repo
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6e6e73]">
                Verification &amp; Proofs
              </div>
              <ul className="mt-4 space-y-2.5 text-[17px] text-[#333336]">
                <li>
                  <Link href="/paper" className="hover:text-[#0066cc]">
                    7 Live QNX QEMU Proofs
                  </Link>
                </li>
                <li>
                  <a href="/whitepaper.tex" download className="hover:text-[#0066cc]">
                    Download whitepaper.tex
                  </a>
                </li>
                <li>
                  <Link href="/console" className="hover:text-[#0066cc]">
                    50 Adversarial Fault Suite
                  </Link>
                </li>
                <li>
                  <Link href="/codelab" className="hover:text-[#0066cc]">
                    25-Minute QNX SDP 8.0 Guide
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6e6e73]">
                Microkernel Components
              </div>
              <ul className="mt-4 space-y-2.5 font-mono text-sm text-[#333336]">
                <li>include/takt_abi.h</li>
                <li>tools/onnx2takt.py</li>
                <li>src/inference_engine.c</li>
                <li>src/simd/takt_simd_x86_64.S</li>
                <li>core_rust/src/lib.rs</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#f5f5f7] px-5 py-10 text-xs text-[#6e6e73]">
        <div className="mx-auto max-w-[980px] space-y-4">
          <p>
            Timing disclosure: All metrics were captured verbatim on live{" "}
            <span className="text-[#1d1d1f]">{VERIFIED_HOST_EVIDENCE.environment}</span> at TSC{" "}
            {VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.cyclesPerSec.toLocaleString()} Hz. Per QNX
            Non-Commercial License compliance, Takt publishes internal QNX 8.0 configuration
            comparisons only and makes zero cross-OS comparisons.
          </p>
          <div className="border-t border-[#d2d2d7] pt-4 flex flex-wrap items-center justify-between gap-4">
            <span>Takt (/dev/takt0) · Apache-2.0 Open Source</span>
            <span>QNX Global Hackathon Submission · 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
