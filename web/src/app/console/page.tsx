"use client";

import { useMemo, useState } from "react";
import {
  DEFAULT_ROBOTICS_POLICY,
  PRESET_SCENARIOS,
  evaluateGuardrail,
  parseOperatorIntent,
  type GuardEvalInput,
  type GuardEvalResult,
  type GuardPolicy,
  type TaktAmcMode,
} from "@/lib/taktEngine";
import { SimplexDiagram } from "@/components/SimplexDiagram";

interface ChatEntry {
  id: number;
  prompt: string;
  input: GuardEvalInput;
}

const VERDICT_COLORS: Record<string, string> = {
  AUTHORIZED: "#00d959",
  PROJECTED: "#f59e0b",
  SIMPLEX_HAC: "#ef4444",
  BLOCKED: "#ef4444",
};

export default function OperatorConsolePage() {
  const [history, setHistory] = useState<ChatEntry[]>([
    {
      id: 1,
      prompt: PRESET_SCENARIOS[0].prompt,
      input: PRESET_SCENARIOS[0].input,
    },
  ]);
  const [selectedId, setSelectedId] = useState<number>(1);
  const [amcMode, setAmcMode] = useState<TaktAmcMode>("LO");
  const [query, setQuery] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [showKeyBox, setShowKeyBox] = useState(false);

  // Interactive Safety & Verification Engineer policy envelope controls
  const [maxTorqueNm, setMaxTorqueNm] = useState(120);
  const [uncertaintyNm, setUncertaintyNm] = useState(5);
  const [maxSensorAgeMs, setMaxSensorAgeMs] = useState(20);
  const [deadlineBudgetUs, setDeadlineBudgetUs] = useState(500);

  const livePolicy: GuardPolicy = useMemo(
    () => ({
      ...DEFAULT_ROBOTICS_POLICY,
      maxSensorAgeUs: maxSensorAgeMs * 1000,
      deadlineBudgetUs,
      actionMinMilli: [-450, 0, -maxTorqueNm * 1000, -500],
      actionMaxMilli: [450, 1000, maxTorqueNm * 1000, 500],
      uncertaintyMarginMilli: [25, 20, uncertaintyNm * 1000, 25],
    }),
    [maxTorqueNm, uncertaintyNm, maxSensorAgeMs, deadlineBudgetUs]
  );

  const evaluatedHistory = useMemo(
    () =>
      history.map((item) => ({
        ...item,
        result: evaluateGuardrail(livePolicy, item.input),
      })),
    [history, livePolicy]
  );

  const selected =
    evaluatedHistory.find((e) => e.id === selectedId) ?? evaluatedHistory[evaluatedHistory.length - 1];

  const runScenario = (promptText: string, explicitInput?: GuardEvalInput) => {
    const inp = explicitInput ? { ...explicitInput } : parseOperatorIntent(promptText, amcMode);
    const res: GuardEvalResult = evaluateGuardrail(livePolicy, inp);
    const id = Date.now();
    setAmcMode(res.amcModeAfter);
    setHistory((prev) => [...prev, { id, prompt: promptText, input: inp }]);
    setSelectedId(id);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    runScenario(query.trim());
    setQuery("");
  };

  const exportAuditBundle = () => {
    const bundle = {
      device: "/dev/takt0",
      policy: livePolicy,
      captured_verdicts: evaluatedHistory.map((e) => ({
        scenario: e.input.scenarioLabel,
        uid: e.input.clientUid,
        criticality: e.input.criticality,
        verdict: e.result.verdict,
        g_rob: e.result.gRob,
        q_t_milli: e.result.robustMarginQMilli,
        reasons: e.result.reasons,
        slog2: e.result.slog2Line,
      })),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "takt_safety_evidence.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeColor = VERDICT_COLORS[selected.result.verdict] ?? "#2997ff";

  return (
    <div className="min-h-screen bg-black pb-24 pt-10 text-[#f5f5f7]">
      <div className="mx-auto max-w-[1260px] space-y-6 px-5 sm:px-10 lg:px-[90px]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-end justify-between gap-6 rounded-[28px] bg-[#1d1d1f] p-7 sm:p-8">
          <div>
            <p className="type-eyebrow text-[#86868b]">Guardrail Lab</p>
            <h1 className="type-heading mt-3 text-white">
              Operator Console &amp; Safe-Set Envelope.
            </h1>
            <p className="type-body mt-2 max-w-[700px] text-[#86868b]">
              Interactive mirror of <code className="text-[#f5f5f7]">libtakt_core.a</code>{" "}
              runtime action authorization, Burns-Davis AMC mode switching, and UID ACL
              enforcement.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setAmcMode((m) => (m === "LO" ? "HI" : "LO"))}
              className="h-[44px] rounded-[980px] border border-[#6e6e73] bg-black/50 px-5 font-mono text-xs text-[#f5f5f7] transition-colors hover:border-[#2997ff]"
            >
              AMC Mode:{" "}
              <span className={amcMode === "HI" ? "text-[#f59e0b]" : "text-[#00d959]"}>
                {amcMode}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowKeyBox((s) => !s)}
              className="h-[44px] rounded-[980px] border border-[#6e6e73] bg-black/50 px-5 text-xs text-[#f5f5f7] transition-colors hover:border-[#f5f5f7]"
            >
              {showKeyBox ? "Hide NLP Parser Key" : "Optional NLP Key"}
            </button>
            <button
              type="button"
              onClick={exportAuditBundle}
              className="pill-primary text-xs font-normal"
            >
              Export Safety Evidence (.json)
            </button>
          </div>
        </div>

        {showKeyBox && (
          <div className="rounded-[28px] border border-[#333336] bg-[#161617] p-6">
            <div className="text-xs font-medium text-[#86868b]">
              Optional Groq / Cloud Intent Parser Key (browser-only, strictly outside QNX /dev/takt0
              real-time path)
            </div>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input
                type="password"
                value={groqKey}
                onChange={(e) => setGroqKey(e.target.value)}
                placeholder="gsk_... (optional; deterministic local parser active when empty)"
                aria-label="Optional Groq API Key"
                className="flex-1 rounded-[980px] border border-[#333336] bg-black px-5 py-2.5 font-mono text-xs text-white placeholder-[#6e6e73]"
              />
              <span className="self-center font-mono text-xs text-[#00d959]">
                {groqKey ? "Key stored in RAM only" : "Zero-Cloud Deterministic Mode"}
              </span>
            </div>
          </div>
        )}

        {/* Safe-Set Policy Sliders */}
        <div className="grid grid-cols-1 gap-5 rounded-[28px] border border-[#333336] bg-[#161617] p-6 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#86868b]">Torque Ceiling (axis 2)</span>
              <span className="font-mono font-semibold text-[#2997ff]">{maxTorqueNm} Nm</span>
            </div>
            <input
              type="range"
              min={60}
              max={200}
              step={5}
              value={maxTorqueNm}
              onChange={(e) => setMaxTorqueNm(Number(e.target.value))}
              className="w-full accent-[#0071e3]"
            />
          </label>

          <label className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#86868b]">Uncertainty Margin U_t</span>
              <span className="font-mono font-semibold text-[#f59e0b]">{uncertaintyNm} Nm</span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={uncertaintyNm}
              onChange={(e) => setUncertaintyNm(Number(e.target.value))}
              className="w-full accent-[#f59e0b]"
            />
          </label>

          <label className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#86868b]">Max Sensor Epoch Age</span>
              <span className="font-mono font-semibold text-[#00d959]">{maxSensorAgeMs} ms</span>
            </div>
            <input
              type="range"
              min={5}
              max={120}
              step={5}
              value={maxSensorAgeMs}
              onChange={(e) => setMaxSensorAgeMs(Number(e.target.value))}
              className="w-full accent-[#00d959]"
            />
          </label>

          <label className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#86868b]">Deadline Budget</span>
              <span className="font-mono font-semibold text-[#ef4444]">{deadlineBudgetUs} us</span>
            </div>
            <input
              type="range"
              min={100}
              max={1000}
              step={50}
              value={deadlineBudgetUs}
              onChange={(e) => setDeadlineBudgetUs(Number(e.target.value))}
              className="w-full accent-[#ef4444]"
            />
          </label>
        </div>

        {/* Split-Pane Mission Control */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Pane: Presets + Chat Stream */}
          <div className="flex flex-col justify-between rounded-[28px] border border-[#333336] bg-[#161617] p-6 lg:col-span-5">
            <div className="space-y-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#86868b]">
                Physical AI Stress Scenarios
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PRESET_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => runScenario(sc.prompt, sc.input)}
                    className="rounded-2xl border border-[#333336] bg-black p-3.5 text-left transition-colors hover:border-[#2997ff]"
                  >
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#2997ff]">
                      {sc.vertical}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#f5f5f7]">{sc.title}</div>
                    <div className="mt-1 line-clamp-2 text-[11px] text-[#86868b]">
                      {sc.prompt}
                    </div>
                  </button>
                ))}
              </div>

              <div className="pt-2 font-mono text-[11px] uppercase tracking-wider text-[#86868b]">
                Evaluation Stream
              </div>
              <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                {evaluatedHistory.map((item) => {
                  const isSel = item.id === selected.id;
                  const c = VERDICT_COLORS[item.result.verdict] ?? "#2997ff";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition-colors ${
                        isSel
                          ? "border-[#2997ff] bg-black"
                          : "border-[#333336] bg-[#1d1d1f]/60 hover:border-[#6e6e73]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-[#f5f5f7]">
                          {item.prompt}
                        </span>
                        <span
                          className="shrink-0 rounded-[980px] px-2 py-0.5 font-mono text-[10px] font-bold"
                          style={{ color: c, backgroundColor: `${c}18` }}
                        >
                          {item.result.verdict}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 flex gap-2.5">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. torque 185 Nm or stale lidar 95 ms or uid 1000"
                aria-label="Simulate custom actuator or fault scenario"
                className="flex-1 rounded-[980px] border border-[#333336] bg-black px-4 py-2.5 text-xs text-white placeholder-[#6e6e73]"
              />
              <button type="submit" className="pill-primary px-5 text-xs font-normal">
                Eval
              </button>
            </form>
          </div>

          {/* Right Pane: Microkernel Execution Inspector */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-[28px] border border-[#333336] bg-[#161617] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[#86868b]">
                    Microkernel Execution Inspector (/dev/takt0)
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-white">
                    {selected.input.scenarioLabel}
                  </h2>
                </div>
                <span
                  className="rounded-[980px] border px-3.5 py-1 font-mono text-xs font-bold"
                  style={{
                    color: activeColor,
                    borderColor: `${activeColor}66`,
                    backgroundColor: `${activeColor}18`,
                  }}
                >
                  {selected.result.verdict}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#333336] bg-black p-3.5 font-mono">
                  <div className="text-[10px] text-[#86868b]">G_rob(a_t)</div>
                  <div
                    className="mt-1 text-lg font-bold"
                    style={{ color: selected.result.gRob === 1 ? "#00d959" : "#ef4444" }}
                  >
                    {selected.result.gRob}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#333336] bg-black p-3.5 font-mono">
                  <div className="text-[10px] text-[#86868b]">q_t(a_t) Margin</div>
                  <div className="mt-1 text-lg font-bold text-[#f5f5f7]">
                    {selected.result.robustMarginQMilli === 2147483647
                      ? "HARD_FAULT"
                      : selected.result.robustMarginQMilli}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#333336] bg-black p-3.5 font-mono">
                  <div className="text-[10px] text-[#86868b]">Sensor Epoch Age</div>
                  <div
                    className="mt-1 text-lg font-bold"
                    style={{
                      color:
                        selected.input.sensorAgeUs > livePolicy.maxSensorAgeUs
                          ? "#ef4444"
                          : "#00d959",
                    }}
                  >
                    {(selected.input.sensorAgeUs / 1000).toFixed(1)} ms
                  </div>
                </div>
                <div className="rounded-2xl border border-[#333336] bg-black p-3.5 font-mono">
                  <div className="text-[10px] text-[#86868b]">UID ACL Check</div>
                  <div
                    className="mt-1 text-lg font-bold"
                    style={{ color: selected.result.aclAllowed ? "#00d959" : "#ef4444" }}
                  >
                    {selected.result.aclAllowed ? `UID ${selected.input.clientUid} OK` : "EPERM"}
                  </div>
                </div>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full border-collapse font-mono text-xs">
                  <thead>
                    <tr className="border-b border-[#333336] text-left text-[11px] text-[#86868b]">
                      <th className="py-2.5 pr-3">Actuator Axis</th>
                      <th className="py-2.5 pr-3">Conservative Safe Set</th>
                      <th className="py-2.5 pr-3">Proposed (HPC)</th>
                      <th className="py-2.5 pr-3">Authorized Output</th>
                      <th className="py-2.5">Delta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {livePolicy.actionNames.map((name, idx) => {
                      const prop = selected.result.proposedMilli[idx];
                      const auth = selected.result.authorizedMilli[idx];
                      const diff = auth - prop;
                      const effMin =
                        livePolicy.actionMinMilli[idx] + livePolicy.uncertaintyMarginMilli[idx];
                      const effMax =
                        livePolicy.actionMaxMilli[idx] - livePolicy.uncertaintyMarginMilli[idx];
                      const unit = livePolicy.actionUnits[idx];
                      return (
                        <tr key={name} className="border-b border-[#333336]/60">
                          <td className="py-2.5 pr-3 text-[#f5f5f7]">{name}</td>
                          <td className="py-2.5 pr-3 text-[#86868b]">
                            [{effMin.toLocaleString()}, {effMax.toLocaleString()}] {unit}
                          </td>
                          <td className="py-2.5 pr-3 text-[#f5f5f7]">{prop.toLocaleString()}</td>
                          <td
                            className="py-2.5 pr-3 font-semibold"
                            style={{ color: diff !== 0 ? activeColor : "#00d959" }}
                          >
                            {auth.toLocaleString()} {unit}
                          </td>
                          <td
                            className="py-2.5"
                            style={{ color: diff !== 0 ? activeColor : "#86868b" }}
                          >
                            {diff === 0 ? "0" : `${diff > 0 ? "+" : ""}${diff.toLocaleString()}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-6 space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  {selected.result.reasons.map((r) => (
                    <span
                      key={r}
                      className="rounded-[980px] border border-[#333336] bg-black px-3 py-1 font-mono text-[11px] text-[#f5f5f7]"
                    >
                      {r}
                    </span>
                  ))}
                  <span className="rounded-[980px] border border-[#333336] bg-black px-3 py-1 font-mono text-[11px] text-[#2997ff]">
                    INT8 Requant: acc={selected.result.quantizedCheck.sampleAccI32} -&gt; q8=
                    {selected.result.quantizedCheck.requantizedI8}
                  </span>
                </div>
                <pre className="overflow-x-auto rounded-2xl border border-[#333336] bg-black p-3.5 font-mono text-[11px] text-[#67e8f9]">
                  {selected.result.slog2Line}
                </pre>
              </div>
            </div>

            <SimplexDiagram verdict={selected.result.verdict} />
          </div>
        </div>
      </div>
    </div>
  );
}
