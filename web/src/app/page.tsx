"use client";

import Link from "next/link";
import { useState } from "react";
import { LaptopReplay } from "@/components/LaptopReplay";
import { TaktMicrokernelSchematicSVG } from "@/components/TaktMicrokernelSchematicSVG";
import { useTaktActions } from "@/components/TaktActionContext";

const EV = "https://github.com/vaibhav4046/takt/blob/main/docs/evidence/";

const FACTS = [
  { value: "743 ns", label: "Model answer, median", file: "proof2_parity.log", bars: [3, 4, 3, 5, 4, 3, 4, 3, 9, 3] },
  { value: "31 µs", label: "Full device round trip at priority 60", file: "proof3_preemption_amc.log", bars: [8, 7, 9, 3, 3, 4, 3, 3, 4, 3] },
  { value: "0 B", label: "Heap growth over 10,000 runs", file: "proof1_build_zeromalloc.log", bars: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  { value: "50 / 50", label: "Unsafe commands stopped", file: "proof4_guardrails_50.log", bars: [9, 9, 9, 9, 9, 9, 9, 9, 9, 9] },
  { value: "50 ms", label: "Driver killed, back online", file: "proof7_server_esrch_respawn.log", bars: [6, 6, 6, 0, 1, 6, 6, 6, 6, 6] },
  { value: "0 missed", label: "Safety beats while a client crashed", file: "proof6_client_slay.log", bars: [6, 6, 6, 6, 6, 6, 6, 6, 6, 6] },
];

const PILLARS = [
  {
    title: "No context window",
    body: "A 4,912-byte INT8 model and a fixed 128-byte working buffer. Same input, same answer, same time.",
    art: "rings",
  },
  {
    title: "Nothing to jailbreak",
    body: "Limits live inside the driver. The microkernel tells it who is calling. Wrong user, EPERM.",
    art: "cube",
  },
  {
    title: "Timing is a guarantee",
    body: "Priority 60 preempts everything else. Background agents get shed, not the reflex.",
    art: "steps",
  },
];

const STEPS = [
  { n: "01", title: "Compile", code: "python3 tools/onnx2takt.py", body: ".onnx in, integer-only .takt out." },
  { n: "02", title: "Attach", code: "taktd → /dev/takt0", body: "A QNX resource manager owns the model." },
  { n: "03", title: "Enforce", code: "devctl(INFER_BOUNDED)", body: "Every action is checked, clamped, or replaced." },
];

const VERTICALS = [
  ["Robotics", "Balance reflex at 200 Hz while a planner thinks in the background."],
  ["Vehicles", "Cockpit apps can't touch the braking model's memory."],
  ["Medical", "Fixed memory, audit log, safe fallback on any fault."],
  ["Industrial", "Air-gapped fault checks that restart themselves."],
];

const FAQ = [
  [
    "Is this a simulator?",
    "No. taktd and its clients are built with qcc for QNX 8.0 and every number here was captured on a QNX 8.0 target. The console connects to a live target through the bridge; offline, it shows the captured data.",
  ],
  [
    "Does the voice or AI agent sit in the real-time path?",
    "Never. Agents and voice propose actions over MCP. /dev/takt0 decides, in microseconds, on QNX.",
  ],
  [
    "What runs inside the QNX binary?",
    "C11 with hand-written x86-64 SIMD. A #![no_std] Rust core is the tested reference; the shipped ELF links the C11 version.",
  ],
  ["Can I run it myself?", "Yes. The free QNX Everywhere SDK, QEMU, and the 25-minute codelab."],
];

const MCP_CONFIG = `{
  "mcpServers": {
    "takt": {
      "command": "python3",
      "args": ["mcp/takt_mcp_server.py"]
    }
  }
}`;

function Art({ kind }: { kind: string }) {
  const s = { fill: "none", stroke: "rgba(255,255,255,0.55)", strokeWidth: 1 };
  const hi = { ...s, stroke: "#CCFF00" };
  return (
    <svg viewBox="0 0 240 240" className="mx-auto h-[150px] w-[150px]" aria-hidden="true">
      {kind === "rings" &&
        [30, 50, 70, 90].map((r, i) => (
          <ellipse key={r} cx="120" cy="120" rx={r} ry={r * 0.42} {...(i === 1 ? hi : s)} />
        ))}
      {kind === "cube" && (
        <g>
          <path d="M120 40 L190 80 L190 160 L120 200 L50 160 L50 80 Z" {...s} />
          <path d="M120 40 L120 120 M50 80 L120 120 L190 80" {...s} />
          <path d="M120 120 L190 160 L120 200 L50 160 Z" {...hi} />
        </g>
      )}
      {kind === "steps" &&
        [0, 1, 2, 3].map((i) => (
          <rect key={i} x={50 + i * 18} y={170 - i * 36} width={140 - i * 36} height="30" {...(i === 3 ? hi : s)} />
        ))}
    </svg>
  );
}

function Streaks() {
  const lines = [];
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 22; col++) {
      const x = 40 + col * 66 + (row % 2) * 33;
      const y = 40 + row * 62;
      const dx = (x - 720) / 9;
      const len = 10 + ((row * 7 + col * 13) % 60);
      const op = 0.15 + (((row * 5 + col * 3) % 10) / 10) * 0.5;
      const k = len / Math.hypot(dx, 30);
      lines.push(
        <line key={`${row}-${col}`} x1={x} y1={y} x2={x + dx * k} y2={y + 30 * k} stroke="#fff" strokeOpacity={op} />
      );
    }
  }
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 704" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {lines}
      <defs>
        <radialGradient id="scrim">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0.85" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="720" cy="352" rx="560" ry="260" fill="url(#scrim)" />
    </svg>
  );
}

export default function HomePage() {
  const { highlightedSchematicNode, setHighlightedSchematicNode } = useTaktActions();
  const [copied, setCopied] = useState(false);

  async function copyMcp() {
    try {
      await navigator.clipboard.writeText(MCP_CONFIG);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="-mt-6 -mb-16">
      {/* HERO */}
      <section className="bleed relative flex min-h-[calc(100svh-102px)] items-center overflow-hidden bg-black">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id="glow" cx="50%" cy="80%" r="60%">
              <stop offset="0" stopColor="#CCFF00" stopOpacity="0.16" />
              <stop offset="1" stopColor="#CCFF00" stopOpacity="0" />
            </radialGradient>
            <filter id="blur"><feGaussianBlur stdDeviation="10" /></filter>
          </defs>
          <rect width="1440" height="900" fill="url(#glow)" />
          {Array.from({ length: 13 }, (_, i) => (
            <line key={i} x1={i * 120} y1="0" x2={i * 120} y2="900" stroke="#fff" strokeOpacity="0.035" />
          ))}
          <path
            d="M-20 760 C 200 740, 300 610, 480 640 S 760 560, 900 600 S 1180 470, 1290 520 L 1460 430"
            fill="none"
            stroke="#CCFF00"
            strokeOpacity="0.25"
            strokeWidth="1"
          />
          <path
            d="M-20 760 C 200 740, 300 610, 480 640 S 760 560, 900 600 S 1180 470, 1290 520 L 1460 430"
            fill="none"
            stroke="#CCFF00"
            strokeWidth="1.5"
            className="flow"
          />
          <circle cx="1290" cy="520" r="14" fill="#CCFF00" filter="url(#blur)" />
          <circle cx="1290" cy="520" r="3" fill="#CCFF00" />
          <ellipse cx="720" cy="420" rx="520" ry="240" fill="#000" fillOpacity="0.6" filter="url(#blur)" />
        </svg>

        <div className="relative z-10 mx-auto w-full max-w-[1200px] px-6 py-24 text-center">
          <h1 className="serif mx-auto max-w-[900px] text-[clamp(52px,7.6vw,110px)] leading-none tracking-[-0.0045em] text-white">
            AI that answers
            <br />
            to the kernel.
          </h1>
          <p className="mx-auto mt-7 max-w-[760px] text-[clamp(17px,1.6vw,22px)] leading-snug tracking-[-0.011em] text-white/75">
            Takt runs your model as a QNX 8.0 device. Answers in microseconds. Unsafe commands never reach the motor.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <a href="#demo" className="cta">
              Watch it run
            </a>
            <Link href="/console" className="cta cta-ghost">
              Open console
            </Link>
          </div>
        </div>
      </section>

      {/* DEMO */}
      <section id="demo" className="bleed scroll-mt-20 bg-black px-6 py-28">
        <div className="mx-auto mb-14 max-w-[700px] text-center">
          <h2 className="text-[clamp(32px,3.6vw,52px)] leading-[1.19] tracking-[-0.0288em]">
            <span className="text-[#CCFF00]">On a laptop.</span> On QNX 8.0.
          </h2>
        </div>
        <LaptopReplay />
      </section>

      {/* FACTS */}
      <section id="proof" className="bleed scroll-mt-20 bg-[#1c180d] px-6 py-28">
        <div className="mx-auto max-w-[1200px]">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-[640px] text-[clamp(32px,3.6vw,52px)] leading-[1.19] tracking-[-0.0288em]">
              Measured on QNX. Not promised.
            </h2>
            <a href={EV} target="_blank" rel="noreferrer" className="cta cta-ghost">
              All raw logs
            </a>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FACTS.map((f) => (
              <a
                key={f.value}
                href={EV + f.file}
                target="_blank"
                rel="noreferrer"
                className="group flex h-[260px] flex-col justify-between rounded-[20px] border border-white/10 bg-black p-7 transition-colors hover:border-[#CCFF00]/60"
              >
                <svg viewBox="0 0 100 30" className="h-10 w-28" aria-hidden="true">
                  {f.bars.map((b, i) => (
                    <rect
                      key={i}
                      x={i * 10}
                      y={30 - b * 3}
                      width="6"
                      height={b * 3}
                      fill={b >= 8 ? "#CCFF00" : "rgba(255,255,255,0.3)"}
                    />
                  ))}
                </svg>
                <div>
                  <div className="text-[48px] leading-[1.05] tracking-[-0.03em] text-white">{f.value}</div>
                  <div className="mt-2 text-[16px] text-white/60">{f.label}</div>
                  <div className="mt-4 font-mono text-[12px] text-white/35 group-hover:text-[#CCFF00]">
                    {f.file} →
                  </div>
                </div>
              </a>
            ))}
          </div>
          <p className="mt-8 text-[13px] text-white/40">
            QNX 8.0 on QEMU with KVM, 2 vCPUs at 2,894 MHz. Takt configurations compared only against each other.
          </p>
        </div>
      </section>

      {/* STATE MODEL */}
      <section className="bleed bg-black px-6 py-28">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="mx-auto max-w-[760px] text-center text-[clamp(32px,3.6vw,52px)] leading-[1.19] tracking-[-0.0288em]">
            A state model. <span className="text-white/45">Not a chat window.</span>
          </h2>
          <div className="mt-20 grid gap-14 md:grid-cols-3">
            {PILLARS.map((p) => (
              <div key={p.title} className="text-center">
                <Art kind={p.art} />
                <h3 className="mt-6 text-[22px] leading-[30px] tracking-[-0.0227em]">{p.title}</h3>
                <p className="mx-auto mt-3 max-w-[320px] text-[16px] leading-6 text-white/60">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW */}
      <section className="bleed border-t border-white/10 bg-black px-6 py-28">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-px overflow-hidden rounded-[20px] border border-white/10 bg-white/10 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="bg-black p-8">
                <div className="serif text-[52px] leading-none text-[#CCFF00]">{s.n}</div>
                <h3 className="mt-6 text-[22px]">{s.title}</h3>
                <p className="mt-2 text-white/60">{s.body}</p>
                <code className="mt-5 block font-mono text-[13px] text-white/45">{s.code}</code>
              </div>
            ))}
          </div>
          <div className="mt-14">
            <TaktMicrokernelSchematicSVG
              highlightedId={highlightedSchematicNode}
              onSelectNode={setHighlightedSchematicNode}
            />
          </div>
        </div>
      </section>

      {/* MCP — BRIGHT CHAPTER */}
      <section className="bleed bg-[#CCFF00] px-6 py-24 text-[#110e08]">
        <div className="mx-auto grid max-w-[1100px] items-center gap-12 md:grid-cols-2">
          <div>
            <h2 className="text-[clamp(32px,3.6vw,52px)] leading-[1.19] tracking-[-0.0385em]">
              Plug in any agent.
              <br />
              Takt has the last word.
            </h2>
            <p className="mt-6 max-w-[440px] text-[17px] leading-relaxed text-[#110e08]/75">
              Claude, Antigravity, Cursor: they connect over MCP and propose. The device on QNX decides.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <button type="button" onClick={copyMcp} className="cta cta-ink">
                {copied ? "Copied" : "Copy MCP config"}
              </button>
              <Link href="/console#connect" className="cta" style={{ background: "transparent", borderColor: "#110e08", color: "#110e08" }}>
                Connect a target
              </Link>
            </div>
          </div>
          <pre className="overflow-x-auto rounded-[20px] bg-[#110e08] p-7 font-mono text-[13px] leading-relaxed text-[#CCFF00]">
            {MCP_CONFIG}
            {"\n\n"}
            <span className="text-white/50"># 8 tools: takt_status, takt_run_inference,{"\n"}# takt_set_policy, takt_run_fault_drill …</span>
          </pre>
        </div>
      </section>

      {/* VERTICALS */}
      <section className="bleed bg-black px-6 py-28">
        <div className="mx-auto max-w-[1000px]">
          <h2 className="text-center text-[clamp(32px,3.6vw,52px)] leading-[1.19] tracking-[-0.0288em]">
            Built for things that move.
          </h2>
          <div className="mt-14 border-t border-white/20">
            {VERTICALS.map(([name, line]) => (
              <div key={name} className="flex flex-col gap-1 border-b border-white/20 py-5 sm:flex-row sm:items-center sm:gap-8">
                <span className="w-40 shrink-0 text-[22px] tracking-[-0.0227em]">{name}</span>
                <span className="text-white/60">{line}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bleed bg-black px-6 pb-28">
        <div className="mx-auto max-w-[1000px]">
          <h2 className="text-center text-[clamp(32px,3.6vw,52px)] leading-[1.19] tracking-[-0.0288em]">Questions</h2>
          <div className="mt-12">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-white/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-5 text-[20px] tracking-[-0.0227em] sm:text-[22px]">
                  {q}
                  <span className="text-[13px] text-white/60 transition-transform group-open:rotate-180" aria-hidden="true">
                    ▼
                  </span>
                </summary>
                <p className="max-w-[760px] pb-6 text-white/65">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CLOSING */}
      <section className="bleed relative flex min-h-[620px] items-center justify-center overflow-hidden bg-black px-6">
        <Streaks />
        <div className="relative z-10 text-center">
          <h2 className="serif mx-auto max-w-[760px] text-[clamp(40px,5vw,72px)] leading-[1.08] tracking-[-0.0139em]">
            Put your model under the kernel.
          </h2>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/codelab" className="cta">
              Start the codelab
            </Link>
            <a href="https://github.com/vaibhav4046/takt" target="_blank" rel="noreferrer" className="cta cta-ghost">
              Star on GitHub
            </a>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bleed bg-[#CCFF00] text-[#110e08]">
        <div className="grid border-y border-[#35322d]/40 md:grid-cols-2">
          <div className="grid grid-cols-3 gap-6 p-6 text-[15px]">
            <div className="flex flex-col gap-2">
              <Link href="/console">Console</Link>
              <Link href="/codelab">Codelab</Link>
              <Link href="/paper">Paper</Link>
            </div>
            <div className="flex flex-col gap-2">
              <a href="https://github.com/vaibhav4046/takt" target="_blank" rel="noreferrer">GitHub</a>
              <a href={EV} target="_blank" rel="noreferrer">Evidence</a>
              <a href="https://github.com/vaibhav4046/takt/blob/main/LICENSE" target="_blank" rel="noreferrer">Apache-2.0</a>
            </div>
            <div className="flex flex-col gap-2">
              <a href="https://qnx.software/en/developers/get-started/qnx-everywhere" target="_blank" rel="noreferrer">QNX Everywhere</a>
              <a href="#demo">Demo</a>
            </div>
          </div>
          <p className="border-t border-[#35322d]/40 p-6 text-[13px] leading-relaxed text-[#110e08]/70 md:border-l md:border-t-0">
            Research reference, not a certified safety product. Built for QNX 8.0 under the QNX non-commercial license.
            Voice and agent features run outside the real-time path. QNX is a trademark of BlackBerry Limited.
          </p>
        </div>
        <svg viewBox="0 0 1440 300" className="block w-full" role="img" aria-label="Takt">
          <text
            x="720"
            y="262"
            textAnchor="middle"
            fontFamily="var(--font-inter), Inter, Helvetica, Arial, sans-serif"
            fontWeight="800"
            fontSize="330"
            letterSpacing="-14"
            fill="#110e08"
            textLength="1392"
            lengthAdjust="spacingAndGlyphs"
          >
            TAKT
          </text>
        </svg>
      </footer>
    </div>
  );
}
