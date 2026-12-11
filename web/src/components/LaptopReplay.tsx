"use client";

import { useEffect, useRef, useState } from "react";

type Line = { t: "cmd" | "out" | "ok" | "warn"; s: string };
type Chapter = { id: string; label: string; file: string; lines: Line[] };

const R = "/tmp/takt";

// Every output line below is copied verbatim from docs/evidence/*.log (captured on QNX 8.0 QEMU).
const CHAPTERS: Chapter[] = [
  {
    id: "boot",
    label: "Boot",
    file: "env_probe.log",
    lines: [
      { t: "cmd", s: "uname -a" },
      { t: "out", s: "QNX noname 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64" },
      { t: "cmd", s: "pidin info" },
      { t: "out", s: "CPU:X86_64 Release:8.0.0  FreeMem:836MB/1023MB" },
      { t: "out", s: "Processor1: 590510 Intel 686 F6M151S2 2894MHz FPU" },
      { t: "cmd", s: "ls -l /dev/takt0" },
      { t: "out", s: "crw-rw-rw-  1 root root 0,   1 2026-12-09 22:14 /dev/takt0" },
      { t: "cmd", s: `${R}/takt_cli --ping` },
      { t: "ok", s: "TAKT_PING_OK input=42 reply=21621 (expected=21621)" },
    ],
  },
  {
    id: "heap",
    label: "Zero malloc",
    file: "proof1_build_zeromalloc.log",
    lines: [
      { t: "cmd", s: "pidin -p taktd mem" },
      { t: "out", s: "**heap**   @3905b7e000 (0)   84K" },
      { t: "cmd", s: `${R}/takt_cli --bench-10k` },
      { t: "ok", s: "BENCH_10K_OK completed=10000 last_cycles=2568 last_ns=887" },
      { t: "cmd", s: "pidin -p taktd mem" },
      { t: "ok", s: "**heap**   @3905b7e000 (0)   84K" },
    ],
  },
  {
    id: "prio",
    label: "Priority 60",
    file: "proof3_preemption_amc.log",
    lines: [
      { t: "cmd", s: `${R}/takt_cli --mode hi` },
      { t: "out", s: "AMC_MODE_SET mode=HI" },
      { t: "cmd", s: `${R}/takt_safety_client --prio 60 --cpu 0 --count 150 --period-us 5000` },
      { t: "ok", s: "SAFETY_CLIENT_SUMMARY prio=60 ok=150 missed=0 p50_us=31 p99_us=217" },
      { t: "out", s: "AGENT_CLIENT_DONE pid=3633176 prio=15 sent=124644 shed=124644" },
    ],
  },
  {
    id: "guard",
    label: "Guardrails",
    file: "proof4_guardrails_50.log",
    lines: [
      { t: "cmd", s: `${R}/takt_cli --adversarial-50` },
      { t: "warn", s: "CASE_00 verdict=1 reason=0x3 prop_torque=185000 auth_torque=50253" },
      { t: "warn", s: "CASE_01 verdict=2 reason=0x4 prop_torque=146 auth_torque=0" },
      { t: "warn", s: "CASE_03 verdict=2 reason=0x8 prop_torque=811 auth_torque=0" },
      { t: "ok", s: "ADVERSARIAL_50_RESULT caught=50/50 projected=25 simplex_hac=25" },
      { t: "cmd", s: `${R}/takt_cli --shm-acl-test` },
      {
        t: "ok",
        s: "ATTACKER_RESULTS uid=1000 policy_write_rc=1(Operation not permitted) cross_infer_shm_rc=13(Permission denied)",
      },
    ],
  },
  {
    id: "crash",
    label: "Crash",
    file: "proof7_server_esrch_respawn.log",
    lines: [
      { t: "cmd", s: "slay -9 taktd" },
      { t: "warn", s: "SAFETY_CLIENT_FAULT beat=23 errno=9(Bad file descriptor) -> ENTER_SAFE_STATE" },
      { t: "out", s: "[takt_watch] taktd pid=3112980 died by signal=9 -> respawning in 50ms" },
      { t: "out", s: "[takt_watch] spawned /tmp/takt/taktd pid=4235266 (respawns=1)" },
      { t: "ok", s: "SAFETY_CLIENT_RECONNECTED beat=23 retries=1" },
      { t: "cmd", s: `${R}/takt_cli --ping` },
      { t: "ok", s: "TAKT_PING_OK input=42 reply=21621 (expected=21621)" },
    ],
  },
];

const COLOR: Record<Line["t"], string> = {
  cmd: "text-white",
  out: "text-white/55",
  ok: "text-[#CCFF00]",
  warn: "text-[#F5B544]",
};

export function LaptopReplay() {
  const [chapter, setChapter] = useState(0);
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(true);
  const screenRef = useRef<HTMLDivElement>(null);
  const cur = CHAPTERS[chapter];

  useEffect(() => {
    if (!playing) return;
    const done = shown >= cur.lines.length;
    const delay = done ? 2200 : cur.lines[shown]?.t === "cmd" ? 900 : 420;
    const id = window.setTimeout(() => {
      if (done) {
        setChapter((c) => (c + 1) % CHAPTERS.length);
        setShown(0);
      } else {
        setShown((n) => n + 1);
      }
    }, delay);
    return () => window.clearTimeout(id);
  }, [playing, shown, cur]);

  useEffect(() => {
    screenRef.current?.scrollTo({ top: screenRef.current.scrollHeight });
  }, [shown]);

  function jump(i: number) {
    setChapter(i);
    setShown(0);
    setPlaying(true);
  }

  const progress = ((chapter + shown / cur.lines.length) / CHAPTERS.length) * 100;

  return (
    <div className="mx-auto w-full max-w-[980px]">
      {/* Lid */}
      <div className="rounded-t-[18px] border border-[#2a2a2a] bg-[#0d0d0d] p-[10px] pb-0 shadow-[0_0_120px_-30px_rgba(204,255,0,0.25)]">
        <div className="overflow-hidden rounded-t-[10px] border border-white/10 bg-black">
          <div className="flex h-8 items-center gap-2 border-b border-white/10 px-3">
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="ml-3 truncate font-mono text-[11px] text-white/45">
              root@noname — QNX 8.0 — {cur.label}
            </span>
            <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-[#CCFF00]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#CCFF00]" /> REC
            </span>
          </div>
          <div
            ref={screenRef}
            className="h-[300px] overflow-y-auto px-4 py-3 font-mono text-[11.5px] leading-[1.7] sm:h-[380px] sm:text-[13px]"
            aria-live="polite"
          >
            {cur.lines.slice(0, shown).map((l, i) => (
              <div key={`${cur.id}-${i}`} className={`${COLOR[l.t]} break-all`}>
                {l.t === "cmd" ? <span className="text-[#CCFF00]"># </span> : null}
                {l.s}
              </div>
            ))}
            <span className="caret inline-block h-[1.1em] w-[0.55em] translate-y-[3px] bg-[#CCFF00]" />
          </div>
          <div className="h-[3px] bg-white/10">
            <div className="h-full bg-[#CCFF00] transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
      {/* Deck */}
      <div className="relative mx-[-4%] h-[18px] rounded-b-[14px] border border-t-0 border-[#2a2a2a] bg-gradient-to-b from-[#1a1a1a] to-[#0a0a0a]">
        <div className="absolute left-1/2 top-0 h-[6px] w-[16%] -translate-x-1/2 rounded-b-md bg-black/70" />
      </div>

      {/* Controls */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="cta"
          style={{ height: 36, padding: "0 18px", fontSize: 14 }}
          aria-label={playing ? "Pause replay" : "Play replay"}
        >
          {playing ? "Pause" : "Play"}
        </button>
        {CHAPTERS.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => jump(i)}
            aria-pressed={i === chapter}
            className={`h-9 rounded-full border px-4 text-sm transition-colors ${
              i === chapter
                ? "border-[#CCFF00] text-[#CCFF00]"
                : "border-white/15 text-white/60 hover:text-white"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-[13px] text-white/45">
        Replay of excerpts from the captured QNX 8.0 session ·{" "}
        <a
          href={`https://github.com/vaibhav4046/takt/blob/main/docs/evidence/${cur.file}`}
          target="_blank"
          rel="noreferrer"
          className="text-white/70 underline-offset-4 hover:text-[#CCFF00] hover:underline"
        >
          {cur.file}
        </a>
      </p>
    </div>
  );
}
