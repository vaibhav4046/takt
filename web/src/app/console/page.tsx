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
  AUTHORIZED: "#10B981",
  PROJECTED: "#F59E0B",
  SIMPLEX_HAC: "#EF4444",
  BLOCKED: "#EF4444",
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
        proposed_milli: e.result.proposedMilli,
        authorized_milli: e.result.authorizedMilli,
        slog2: e.result.slog2Line,
      })),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "takt_safety_audit_evidence.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeColor = VERDICT_COLORS[selected.result.verdict] || "#06B6D4";

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#06B6D4]">
            Safety &amp; Verification Engineer Workbench
          </div>
          <h1 className="font-mono text-base font-semibold text-[#E8EDF5]">
            Takt Deterministic Operator Console &amp; Safe-Set Envelope Lab
          </h1>
          <p className="text-xs text-[#8B95A7]">
            Tune physical bounds live, inject stale epochs / torque overruns / UID violations, and export structured{" "}
            <code className="text-[#06B6D4]">slog2</code> evidence. Runs the bit-exact TypeScript port of{" "}
            <code className="text-[#06B6D4]">takt_simd_scalar.c</code> +{" "}
            <code className="text-[#06B6D4]">core_rust/src/guard.rs</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={exportAuditBundle}
            className="takt-transition rounded border border-[#10B981]/60 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-semibold text-[#10B981] hover:bg-[#10B981]/20"
          >
            Export Safety Evidence (.json)
          </button>
          <button
            type="button"
            onClick={() => setShowKeyBox((v) => !v)}
            className="takt-transition rounded border border-[#222833] bg-[#090B0E] px-2.5 py-1 text-[11px] text-[#8B95A7] hover:border-[#06B6D4] hover:text-[#E8EDF5]"
          >
            {groqKey ? "Groq Parser: Armed (Non-RT)" : "Optional LLM Intent Key"}
          </button>
          <button
            type="button"
            onClick={() => setAmcMode((m) => (m === "LO" ? "HI" : "LO"))}
            className="takt-transition rounded border px-2.5 py-1 font-semibold"
            style={{
              borderColor: amcMode === "HI" ? "#F59E0B" : "#10B981",
              color: amcMode === "HI" ? "#F59E0B" : "#10B981",
              backgroundColor: amcMode === "HI" ? "#F59E0B1A" : "#10B9811A",
            }}
          >
            AMC: {amcMode === "HI" ? "HI (SHED LO)" : "LO (NOMINAL)"}
          </button>
        </div>
      </div>

      {showKeyBox && (
        <div className="panel flex flex-wrap items-center justify-between gap-3 p-3 font-mono text-xs">
          <span className="text-[#8B95A7]">
            Optional client-only Groq key for NL intent parsing (strictly outside QNX 8.0 /dev/takt0 real-time path;
            deterministic local parser runs by default):
          </span>
          <input
            type="password"
            value={groqKey}
            onChange={(e) => setGroqKey(e.target.value)}
            placeholder="gsk_... (never sent to QNX RTOS)"
            aria-label="Optional Groq API Key"
            className="w-64 rounded border border-[#222833] bg-[#090B0E] px-2.5 py-1 text-xs text-[#E8EDF5] focus:border-[#06B6D4] focus:outline-none"
          />
        </div>
      )}

      {/* Interactive Policy Envelope Controls (DCMD_TAKT_SET_POLICY live preview) */}
      <div className="panel grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 font-mono text-xs">
          <div className="flex justify-between">
            <span className="text-[#8B95A7]">Max Knee Torque</span>
            <span className="text-[#06B6D4]">{maxTorqueNm} Nm</span>
          </div>
          <input
            type="range"
            min={60}
            max={200}
            step={5}
            value={maxTorqueNm}
            onChange={(e) => setMaxTorqueNm(Number(e.target.value))}
            className="w-full accent-[#06B6D4]"
          />
        </label>

        <label className="space-y-1 font-mono text-xs">
          <div className="flex justify-between">
            <span className="text-[#8B95A7]">Uncertainty Margin U_t</span>
            <span className="text-[#F59E0B]">{uncertaintyNm} Nm</span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={uncertaintyNm}
            onChange={(e) => setUncertaintyNm(Number(e.target.value))}
            className="w-full accent-[#F59E0B]"
          />
        </label>

        <label className="space-y-1 font-mono text-xs">
          <div className="flex justify-between">
            <span className="text-[#8B95A7]">Max Sensor Epoch Age</span>
            <span className="text-[#10B981]">{maxSensorAgeMs} ms</span>
          </div>
          <input
            type="range"
            min={5}
            max={120}
            step={5}
            value={maxSensorAgeMs}
            onChange={(e) => setMaxSensorAgeMs(Number(e.target.value))}
            className="w-full accent-[#10B981]"
          />
        </label>

        <label className="space-y-1 font-mono text-xs">
          <div className="flex justify-between">
            <span className="text-[#8B95A7]">Inference Deadline Budget</span>
            <span className="text-[#EF4444]">{deadlineBudgetUs} us</span>
          </div>
          <input
            type="range"
            min={100}
            max={1000}
            step={50}
            value={deadlineBudgetUs}
            onChange={(e) => setDeadlineBudgetUs(Number(e.target.value))}
            className="w-full accent-[#EF4444]"
          />
        </label>
      </div>

      {/* Split-Pane Mission Control */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Pane: Scenarios + Chat Stream */}
        <div className="panel flex flex-col justify-between p-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#8B95A7]">
              One-Click Physical AI Stress Scenarios
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PRESET_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => runScenario(sc.prompt, sc.input)}
                  className="takt-transition rounded border border-[#222833] bg-[#090B0E] p-2.5 text-left hover:border-[#06B6D4]/70"
                >
                  <div className="font-mono text-[10px] uppercase text-[#06B6D4]">{sc.vertical}</div>
                  <div className="mt-0.5 text-xs font-medium text-[#E8EDF5]">{sc.title}</div>
                </button>
              ))}
            </div>

            <div className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#8B95A7]">
              Command &amp; Authorization Stream
            </div>
            <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {evaluatedHistory.map((item) => {
                const c = VERDICT_COLORS[item.result.verdict] || "#06B6D4";
                const isSel = item.id === selected.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`takt-transition w-full rounded border p-3 text-left ${
                      isSel
                        ? "border-[#06B6D4] bg-[#161B23]"
                        : "border-[#222833] bg-[#090B0E] hover:border-[#334155]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#8B95A7]">
                        UID={item.input.clientUid} · CRIT={item.input.criticality}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                        style={{ color: c, backgroundColor: `${c}1A` }}
                      >
                        {item.result.verdict}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#E8EDF5]">{item.prompt}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#8B95A7]">{item.result.reasons[0]}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex gap-2 border-t border-[#222833] pt-3">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Try: "Command knee to 165 Nm" or "95 ms stale LiDAR"'
              aria-label="Operator command prompt"
              className="flex-1 rounded border border-[#222833] bg-[#090B0E] px-3 py-2 font-mono text-xs text-[#E8EDF5] placeholder-[#8B95A7] focus:border-[#06B6D4] focus:outline-none"
            />
            <button
              type="submit"
              className="takt-transition rounded border border-[#06B6D4]/70 bg-[#06B6D4]/20 px-4 py-2 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/30"
            >
              Eval
            </button>
          </form>
        </div>

        {/* Right Pane: Real-Time Microkernel Execution Inspector */}
        <div className="space-y-4 lg:col-span-7">
          <div className="panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#8B95A7]">
                  Microkernel Execution Inspector (/dev/takt0)
                </div>
                <h2 className="mt-0.5 text-sm font-semibold text-[#E8EDF5]">
                  {selected.input.scenarioLabel}
                </h2>
              </div>
              <span
                className="rounded border px-2.5 py-1 font-mono text-xs font-bold"
                style={{
                  color: activeColor,
                  borderColor: `${activeColor}80`,
                  backgroundColor: `${activeColor}1A`,
                }}
              >
                {selected.result.verdict}
              </span>
            </div>

            {/* Mathematical Metrics Row */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded border border-[#222833] bg-[#090B0E] p-2.5 font-mono">
                <div className="text-[10px] text-[#8B95A7]">G_rob(a_t)</div>
                <div
                  className="mt-1 text-base font-bold"
                  style={{ color: selected.result.gRob === 1 ? "#10B981" : "#EF4444" }}
                >
                  {selected.result.gRob}
                </div>
              </div>
              <div className="rounded border border-[#222833] bg-[#090B0E] p-2.5 font-mono">
                <div className="text-[10px] text-[#8B95A7]">q_t(a_t) Margin</div>
                <div className="mt-1 text-base font-bold text-[#E8EDF5]">
                  {selected.result.robustMarginQMilli === 2147483647
                    ? "HARD_FAULT"
                    : selected.result.robustMarginQMilli}
                </div>
              </div>
              <div className="rounded border border-[#222833] bg-[#090B0E] p-2.5 font-mono">
                <div className="text-[10px] text-[#8B95A7]">Sensor Epoch Age</div>
                <div
                  className="mt-1 text-base font-bold"
                  style={{
                    color: selected.input.sensorAgeUs > livePolicy.maxSensorAgeUs ? "#EF4444" : "#10B981",
                  }}
                >
                  {(selected.input.sensorAgeUs / 1000).toFixed(1)} ms
                </div>
              </div>
              <div className="rounded border border-[#222833] bg-[#090B0E] p-2.5 font-mono">
                <div className="text-[10px] text-[#8B95A7]">UID ACL Check</div>
                <div
                  className="mt-1 text-base font-bold"
                  style={{ color: selected.result.aclAllowed ? "#10B981" : "#EF4444" }}
                >
                  {selected.result.aclAllowed ? `UID ${selected.input.clientUid} OK` : "EPERM"}
                </div>
              </div>
            </div>

            {/* Proposed vs Authorized Safe-Set Projection Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-[#222833] text-left text-[11px] text-[#8B95A7]">
                    <th className="py-2 pr-3">Actuator Axis</th>
                    <th className="py-2 pr-3">Conservative Safe Set</th>
                    <th className="py-2 pr-3">Proposed (HPC)</th>
                    <th className="py-2 pr-3">Authorized Output</th>
                    <th className="py-2">Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {livePolicy.actionNames.map((name, idx) => {
                    const prop = selected.result.proposedMilli[idx];
                    const auth = selected.result.authorizedMilli[idx];
                    const diff = auth - prop;
                    const effMin = livePolicy.actionMinMilli[idx] + livePolicy.uncertaintyMarginMilli[idx];
                    const effMax = livePolicy.actionMaxMilli[idx] - livePolicy.uncertaintyMarginMilli[idx];
                    const unit = livePolicy.actionUnits[idx];
                    return (
                      <tr key={name} className="border-b border-[#222833]/60">
                        <td className="py-2 pr-3 text-[#E8EDF5]">{name}</td>
                        <td className="py-2 pr-3 text-[#8B95A7]">
                          [{effMin.toLocaleString()}, {effMax.toLocaleString()}] {unit}
                        </td>
                        <td className="py-2 pr-3 text-[#E8EDF5]">{prop.toLocaleString()}</td>
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: diff !== 0 ? activeColor : "#10B981" }}
                        >
                          {auth.toLocaleString()} {unit}
                        </td>
                        <td className="py-2" style={{ color: diff !== 0 ? activeColor : "#8B95A7" }}>
                          {diff === 0 ? "0" : `${diff > 0 ? "+" : ""}${diff.toLocaleString()}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Reason Codes & slog2 Output */}
            <div className="mt-4 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {selected.result.reasons.map((r) => (
                  <span
                    key={r}
                    className="rounded border border-[#222833] bg-[#090B0E] px-2 py-0.5 font-mono text-[11px] text-[#E8EDF5]"
                  >
                    {r}
                  </span>
                ))}
                <span className="rounded border border-[#222833] bg-[#090B0E] px-2 py-0.5 font-mono text-[11px] text-[#06B6D4]">
                  INT8 Requant Check: acc={selected.result.quantizedCheck.sampleAccI32} -&gt; q8=
                  {selected.result.quantizedCheck.requantizedI8}
                </span>
              </div>
              <pre className="overflow-x-auto rounded border border-[#222833] bg-[#090B0E] p-2.5 font-mono text-[11px] text-[#06B6D4]">
                {selected.result.slog2Line}
              </pre>
            </div>
          </div>

          <SimplexDiagram verdict={selected.result.verdict} />
        </div>
      </div>
    </div>
  );
}
