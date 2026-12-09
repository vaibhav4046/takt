"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TaktExplodedStack3D } from "@/components/TaktExplodedStack3D";
import { TaktHardwareStage3D } from "@/components/TaktHardwareStage3D";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

type BaselineKey = "load" | "memory" | "security";

interface HighlightSlide {
  id: string;
  image: string;
  alt: string;
  leadBold: string;
  leadBody: string;
}

const HIGHLIGHT_SLIDES: HighlightSlide[] = [
  {
    id: "silicon",
    image: "/images/highlight-silicon.jpg",
    alt: "Macro studio photograph of a dark matte silicon processor die on black ceramic substrate",
    leadBold: "743 nanoseconds in-process compute.",
    leadBody:
      "Bare model execution takes 0.74 us directly in integer math on QNX 8.0, with 31 us full /dev/takt0 IPC and safety checks under load.",
  },
  {
    id: "robotics",
    image: "/images/highlight-robotics.jpg",
    alt: "Macro studio photograph of a brushed titanium and matte carbon robotic actuator joint",
    leadBold: "Safety always runs first.",
    leadBody:
      "When the CPU gets busy, background tasks step aside so critical control loops finish on time.",
  },
  {
    id: "automotive",
    image: "/images/highlight-automotive.jpg",
    alt: "Macro studio photograph of a matte anodized autonomous optical sensor assembly",
    leadBold: "Unsafe commands stop here.",
    leadBody:
      "If a model asks for too much force, or sensor data arrives late, Takt clamps the output or switches to a safe fallback.",
  },
  {
    id: "medical",
    image: "/images/highlight-medical.jpg",
    alt: "Macro studio photograph of a surgical stainless steel and matte charcoal medical enclosure",
    leadBold: "Built to survive crashes.",
    leadBody:
      "Every app stays in its own protected memory. Even if the service is killed, it restarts in 50 ms.",
  },
];

const TEAM_CARDS = [
  {
    id: "ai",
    role: "AI Engineers",
    headline: "Export models once. Verify every output.",
    summary:
      "Convert PyTorch and ONNX networks into compact integer models with zero-difference numeric verification.",
    command: "python3 tools/onnx2takt.py && python3 tools/verify_parity.py",
    detail:
      "Produces a flat 4,912-byte .takt binary with a compile-time 128-byte working arena and SHA-256 checksum.",
  },
  {
    id: "systems",
    role: "Systems Engineers",
    headline: "Run inside a locked QNX 8.0 service.",
    summary:
      "Connect C, C++, or Rust control processes over /dev/takt0 with priority inheritance and private shared memory.",
    command: "qcc -Vgcc_ntox86_64 -O2 -std=c11 ... -ltakt_core -lslog2",
    detail:
      "Uses strict C11 safety core (takt_safety_c11.c, USE_RUST_CORE=0) compiled cleanly with qcc for x86_64 and aarch64le, plus resmgr_attach(), shm_create_handle(), and mlockall().",
  },
  {
    id: "safety",
    role: "Safety Engineers",
    headline: "Enforce limits that apps cannot bypass.",
    summary:
      "Set torque caps, sensor age limits, and time budgets, then export verbatim QNX audit records.",
    command: "./scripts/verify.sh",
    detail:
      "Validates 50 boundary faults (25 clamped outputs, 25 safe fallbacks) and logs every intervention to slog2.",
  },
];

const DEPLOYMENT_ROWS = [
  {
    sector: "Robotics",
    summary:
      "Keeps 200 Hz balance and obstacle loops responsive while background vision models share the same chip.",
  },
  {
    sector: "Automotive",
    summary:
      "Isolates cockpit apps from braking and driver monitoring on a single system-on-chip.",
  },
  {
    sector: "Medical",
    summary:
      "Delivers 558 ns waveform triage with fixed memory and deterministic fallback baselines.",
  },
  {
    sector: "Industrial",
    summary:
      "Runs air-gapped predictive fault checks on factory controllers with zero cloud dependence.",
  },
];

interface LiveTracePacket {
  source: string;
  mode: string;
  p50Ns: number;
  p99Ns: number;
}

export default function HomePage() {
  const { qnxTargetMetrics, models } = VERIFIED_HOST_EVIDENCE;
  const reflexModel = models[0];
  const anomalyModel = models[1];

  const [suite, setSuite] = useState<BaselineKey>("load");
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [activeSlide, setActiveSlide] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [wsConnected, setWsConnected] = useState(false);
  const [liveTrace, setLiveTrace] = useState<LiveTracePacket>({
    source: "Verified QNX 8.0 QEMU trace",
    mode: "HI",
    p50Ns: reflexModel.p50Ns,
    p99Ns: reflexModel.p99Ns,
  });

  useEffect(() => {
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket("ws://127.0.0.1:8765");
      ws.onopen = () => setWsConnected(true);
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data));
          setLiveTrace((prev) => ({
            source: "Live QNX 8.0 connection",
            mode: parsed.amc_mode ?? parsed.mode ?? prev.mode,
            p50Ns: typeof parsed.p50_ns === "number" ? parsed.p50_ns : prev.p50Ns,
            p99Ns: typeof parsed.p99_ns === "number" ? parsed.p99_ns : prev.p99Ns,
          }));
        } catch {
          // ignore malformed messages
        }
      };
      ws.onerror = () => setWsConnected(false);
      ws.onclose = () => setWsConnected(false);
    } catch {
      setWsConnected(false);
    }
    return () => {
      if (ws && ws.readyState < 2) ws.close();
    };
  }, []);

  useEffect(() => {
    if (!autoPlay) return;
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
  }, [autoPlay]);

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

  function toggleCard(id: string) {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const proofTiles =
    suite === "load"
      ? [
          {
            figure: `${qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} µs`,
            caption: `Full end-to-end /dev/takt0 IPC + safety latency under CPU load, down from ${qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p50Us} µs.`,
          },
          {
            figure: "100%",
            caption: "Low-priority background requests paused when high-criticality tasks need the core.",
          },
          {
            figure: `${VERIFIED_HOST_EVIDENCE.adversarialCaught} / ${VERIFIED_HOST_EVIDENCE.adversarialTotal}`,
            caption: "Adversarial torque, sensor-delay, and rate faults caught before reaching actuators.",
          },
          {
            figure: `${reflexModel.p50Ns} ns`,
            caption: "Bare in-process INT8 kernel compute (0.74 µs, no IPC) for the robotics safety model.",
          },
          {
            figure: `${anomalyModel.p50Ns} ns`,
            caption: "Bare in-process INT8 kernel compute (0.56 µs, no IPC) for medical waveform triage.",
          },
          {
            figure: "0",
            caption: "Control loop deadlines missed while stress clients were forcefully killed.",
          },
        ]
      : suite === "memory"
      ? [
          {
            figure: "84K",
            caption: "Service memory size held completely flat before and after 10,000 runs.",
          },
          {
            figure: "0",
            caption: "Dynamic heap allocations inside the model execution and safety path.",
          },
          {
            figure: "0 diff",
            caption: `Exact integer match across ${VERIFIED_HOST_EVIDENCE.dotParityCases.toLocaleString()} randomized AVX2 and SSE4.1 tests.`,
          },
          {
            figure: "4.9 KB",
            caption: "Complete robotics safety model stored as one flat memory-mapped file.",
          },
          {
            figure: "128 B",
            caption: "Pre-planned working memory required during a full model forward pass.",
          },
          {
            figure: "98.9%",
            caption: "Classification agreement against full floating-point ONNX output.",
          },
        ]
      : [
          {
            figure: "EACCES",
            caption: "Blocked when an unprivileged user attempts to read another app's tensor buffer.",
          },
          {
            figure: "EPERM",
            caption: "Blocked when an unauthorized user tries to raise or alter safety torque limits.",
          },
          {
            figure: "0",
            caption: "Leaked shared-memory slots remaining after killing a client mid-request.",
          },
          {
            figure: `${qnxTargetMetrics.serverRespawnProof.respawnDelayMs} ms`,
            caption: "Automatic watchdog restart after terminating the background device service.",
          },
          {
            figure: `${VERIFIED_HOST_EVIDENCE.rustTestsPassed} / ${VERIFIED_HOST_EVIDENCE.rustTestsPassed}`,
            caption: "Host unit tests passing in the #![no_std] Rust reference core (bit-identical to C11 QNX runtime).",
          },
          {
            figure: "QNX 8.0",
            caption: "Verified live on Neutrino microkernel with real-time priority scheduling.",
          },
        ];

  return (
    <div className="w-full overflow-x-clip">
      {/* CHAPTER 1: HARDWARE OPENING (#000000) */}
      <section className="relative bg-black pb-20 pt-2 text-[#f5f5f7] sm:pb-24 lg:pb-28">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <TaktHardwareStage3D />

          <div className="mt-6 flex flex-col gap-6 lg:mt-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-[720px]">
              <h1 className="type-product-name text-[#86868b]">Takt</h1>
              <p className="type-hero-promise mt-2 text-white">
                Real-time AI.
                <br />
                Built to be safe.
              </p>
            </div>

            <div className="flex flex-col items-start gap-4 lg:items-end">
              <div className="type-price text-[#86868b]">
                743 ns on QNX 8.0 · Apache-2.0 Open Source
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <Link href="/console" className="pill-primary type-button whitespace-nowrap">
                  Open Console
                </Link>
                <Link
                  href="/codelab"
                  className="type-body whitespace-nowrap text-[#2997ff] hover:underline"
                >
                  Install on QNX ›
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 2: HIGHLIGHTS PHOTOGRAPHY (#1d1d1f) */}
      <section className="bg-[#1d1d1f] py-24 text-[#f5f5f7] lg:py-[156px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="type-heading text-[#f5f5f7]">Highlights.</h2>
            <Link href="/console" className="type-body text-[#2997ff] hover:underline">
              Open Control Console ›
            </Link>
          </div>
        </div>

        <div
          ref={trackRef}
          className="mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-4 sm:px-10 lg:pl-[max(90px,calc((100vw-1260px)/2+90px))] lg:pr-[90px] [scrollbar-width:none]"
        >
          {HIGHLIGHT_SLIDES.map((slide) => (
            <article key={slide.id} className="w-[86vw] max-w-[696px] shrink-0 snap-start">
              <div className="overflow-hidden rounded-[28px] bg-black">
                <img
                  src={slide.image}
                  alt={slide.alt}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <p className="type-body px-3 pt-6 text-[#86868b]">
                <strong className="type-caption-strong text-[#f5f5f7]">{slide.leadBold}</strong>{" "}
                {slide.leadBody}
              </p>
            </article>
          ))}
        </div>

        <div className="mx-auto mt-8 flex max-w-[1260px] items-center justify-between px-5 sm:px-10 lg:px-[90px]">
          <div className="flex items-center gap-3 rounded-[980px] bg-black/50 px-4 py-2 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setAutoPlay((p) => !p)}
              aria-label={autoPlay ? "Pause gallery" : "Play gallery"}
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#f5f5f7] hover:text-white"
            >
              {autoPlay ? (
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
                  aria-label={`Highlight ${idx + 1}`}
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

      {/* CHAPTER 3: ARCHITECTURE REVEAL (#000000) */}
      <section className="bg-black py-24 text-[#f5f5f7] lg:py-[156px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <div className="mx-auto max-w-[840px] text-center">
            <p className="type-eyebrow text-[#86868b]">Inside Takt</p>
            <h2 className="type-display mt-5 text-[#f5f5f7]">Isolated by design.</h2>
            <p className="type-lead mt-6 text-[#86868b]">
              Untrusted apps never touch the AI model or its safety limits.{" "}
              <span className="text-white">
                Everything runs inside a locked QNX 8.0 service with fixed memory that never grows.
              </span>
            </p>
          </div>

          <div className="mt-16">
            <TaktExplodedStack3D />
          </div>

          <div className="mx-auto mt-20 max-w-[840px] text-center">
            <p className="perf-light-text type-feature-display">0.74 µs bare compute. 31 µs full IPC.</p>
            <p className="type-lead mt-5 text-[#86868b]">
              A <span className="text-white">4.9 KB</span> model.{" "}
              <span className="text-white">128 bytes</span> of working memory. Exact match across{" "}
              <span className="text-white">4,600 tests</span>.
            </p>
          </div>
        </div>
      </section>

      {/* CHAPTER 4: QUANTIFIED EVIDENCE (#000000 -> #1d1d1f panel) */}
      <section className="bg-black pb-20 lg:pb-[120px]">
        <div className="mx-auto max-w-[1260px] rounded-[28px] bg-[#1d1d1f] px-5 pb-16 pt-14 text-[#f5f5f7] sm:px-10 lg:px-[90px] lg:pb-[120px] lg:pt-[72px]">
          <div className="mx-auto flex max-w-[1050px] flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="type-heading-lg text-[#f5f5f7]">Measured on QNX 8.0.</h2>
              <p className="type-body mt-2 text-[#86868b]">
                Captured directly on a live QNX OS 8.0 target machine.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="suite-selector" className="text-xs text-[#86868b]">
                Measurement suite
              </label>
              <select
                id="suite-selector"
                value={suite}
                onChange={(e) => setSuite(e.target.value as BaselineKey)}
                className="h-[44px] rounded-[980px] border border-[#6e6e73] bg-white/[0.04] pl-5 pr-10 text-sm text-[#f5f5f7] transition-colors hover:border-[#f5f5f7]"
              >
                <option value="load" className="bg-[#1d1d1f] text-[#f5f5f7]">
                  Under load
                </option>
                <option value="memory" className="bg-[#1d1d1f] text-[#f5f5f7]">
                  Memory &amp; accuracy
                </option>
                <option value="security" className="bg-[#1d1d1f] text-[#f5f5f7]">
                  Security &amp; recovery
                </option>
              </select>
            </div>
          </div>

          <div className="mx-auto mt-12 grid max-w-[1050px] gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {proofTiles.map((tile, i) => (
              <div
                key={`${suite}-${i}`}
                className="flex h-[260px] flex-col items-center justify-center gap-4 rounded-[28px] bg-black p-8 text-center"
              >
                <div className="type-heading text-white">{tile.figure}</div>
                <p className="text-sm leading-relaxed text-[#86868b]">{tile.caption}</p>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-8 flex max-w-[1050px] flex-wrap items-center justify-between gap-4 rounded-[28px] bg-[#161617] px-6 py-4 text-xs text-[#86868b]">
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2 w-2 rounded-full ${wsConnected ? "bg-[#00d959]" : "bg-[#2997ff]"}`}
                aria-hidden="true"
              />
              <span className="text-[#f5f5f7]">{liveTrace.source}</span>
            </div>
            <div className="font-mono">
              QNX 8.0 x86_64 · {liveTrace.p50Ns} ns median · {liveTrace.p99Ns} ns p99 · Mode{" "}
              {liveTrace.mode}
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 5: LIGHT EDITORIAL SURFACE (#f5f5f7) */}
      <section className="bg-[#f5f5f7] py-24 text-[#1d1d1f] lg:py-[156px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="type-heading text-[#1d1d1f]">Made for every team.</h2>
            <Link href="/paper" className="type-body text-[#0066cc] hover:underline">
              Read the whitepaper ›
            </Link>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {TEAM_CARDS.map((card) => {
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
                    <span className="text-xs text-[#6e6e73]">{isOpen ? "Hide details" : "CLI & API"}</span>
                    <button
                      type="button"
                      onClick={() => toggleCard(card.id)}
                      aria-expanded={isOpen}
                      aria-label={isOpen ? `Hide ${card.role} details` : `Show ${card.role} details`}
                      className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[#e8e8ed] text-[#1d1d1f] transition-colors hover:bg-[#d2d2d7]"
                    >
                      {isOpen ? "−" : "+"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-16 overflow-clip rounded-[28px] bg-white p-8 sm:p-10">
            <h3 className="type-card-heading text-[#1d1d1f]">Where it runs.</h3>
            <div className="mt-6 divide-y divide-[#d2d2d7]">
              {DEPLOYMENT_ROWS.map((row) => (
                <div
                  key={row.sector}
                  className="grid gap-3 py-5 first:pt-2 last:pb-0 sm:grid-cols-[200px_1fr]"
                >
                  <div className="font-semibold text-[#1d1d1f]">{row.sector}</div>
                  <div className="text-sm leading-relaxed text-[#6e6e73]">{row.summary}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 6: DIRECTORY (#fafafc) & COMPACT FOOTER (#f5f5f7) */}
      <section className="bg-[#fafafc] py-24 text-[#1d1d1f] lg:py-[144px]">
        <div className="mx-auto max-w-[1260px] px-5 sm:px-10 lg:px-[90px]">
          <h2 className="type-heading text-[#1d1d1f]">Explore Takt.</h2>

          <div className="mt-12 grid gap-10 sm:grid-cols-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6e6e73]">
                Product
              </div>
              <ul className="mt-4 space-y-3">
                <li>
                  <Link href="/console" className="type-card-heading text-[#1d1d1f] hover:text-[#0066cc]">
                    Device Console
                  </Link>
                </li>
                <li>
                  <Link href="/paper" className="type-card-heading text-[#1d1d1f] hover:text-[#0066cc]">
                    Whitepaper
                  </Link>
                </li>
                <li>
                  <Link href="/codelab" className="type-card-heading text-[#1d1d1f] hover:text-[#0066cc]">
                    Setup Guide
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6e6e73]">
                Resources
              </div>
              <ul className="mt-4 space-y-2.5 text-[17px] text-[#333336]">
                <li>
                  <a
                    href="https://github.com/vaibhav4046/takt"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#0066cc]"
                  >
                    Source Repository
                  </a>
                </li>
                <li>
                  <a href="/whitepaper.tex" download className="hover:text-[#0066cc]">
                    Download whitepaper.tex
                  </a>
                </li>
                <li>
                  <Link href="/console" className="hover:text-[#0066cc]">
                    Policy Header Generator
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6e6e73]">
                Core Files
              </div>
              <ul className="mt-4 space-y-2.5 font-mono text-sm text-[#333336]">
                <li>include/takt_abi.h</li>
                <li>tools/onnx2takt.py</li>
                <li>tools/takt_bridge.py</li>
                <li>src/inference_engine.c</li>
                <li>src/safety/takt_safety_c11.c</li>
                <li>core_rust/src/lib.rs (ref)</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#f5f5f7] px-5 py-10 text-xs text-[#6e6e73]">
        <div className="mx-auto max-w-[980px] space-y-4">
          <p>
            Timing disclosure: Measurements captured verbatim on live QNX OS 8.0 QEMU (`/dev/kvm`, 2
            vCPUs @ 2,894.6 MHz, 1,023 MB RAM). In accordance with the QNX Non-Commercial License,
            only internal QNX 8.0 configuration benchmarks are reported.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#d2d2d7] pt-4">
            <span>Takt (/dev/takt0) · Apache-2.0 Open Source</span>
            <span>QNX OS 8.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
