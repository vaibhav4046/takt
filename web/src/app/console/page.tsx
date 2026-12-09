"use client";

import { useState } from "react";
import { ClockCyclesOscilloscopeSVG } from "@/components/ClockCyclesOscilloscopeSVG";
import { SimplexAmcDiagramSVG } from "@/components/SimplexAmcDiagramSVG";
import { useTaktActions } from "@/components/TaktActionContext";
import { PRESET_SCENARIOS, type TaktVerdict } from "@/lib/taktEngine";

const VERDICT_META: Record<TaktVerdict, { label: string; color: string }> = {
  AUTHORIZED: { label: "AUTHORIZED", color: "#10B981" },
  PROJECTED: { label: "PROJECTED (Pi_safe)", color: "#F59E0B" },
  SIMPLEX_HAC: { label: "SIMPLEX HAC FALLBACK", color: "#EF4444" },
  BLOCKED: { label: "BLOCKED", color: "#EF4444" },
};

const MCP_SNIPPET = JSON.stringify(
  {
    mcpServers: {
      "takt-qnx": {
        command: "python",
        args: ["mcp/takt_mcp_server.py"],
      },
    },
  },
  null,
  2
);

export default function DeviceConsolePage() {
  const {
    slotId,
    setSlotId,
    maxTorqueNm,
    setMaxTorqueNm,
    uncertaintyNm,
    setUncertaintyNm,
    maxSensorAgeMs,
    setMaxSensorAgeMs,
    deadlineBudgetUs,
    setDeadlineBudgetUs,
    allowedUid,
    setAllowedUid,
    amcMode,
    setAmcMode,
    livePolicy,
    policyHeaderText,
    checks,
    selectedCheck,
    setSelectedId,
    runScenarioCheck,
    wsEndpoint,
    setWsEndpoint,
    reconnectBridge,
    telemetry,
    cronJobs,
    autoMitigate,
    setAutoMitigate,
    triggerCronJob,
    toggleCronPause,
    actionFeed,
    downloadHeader,
    downloadAuditJson,
    copyCliBundle,
  } = useTaktActions();

  const [customPayload, setCustomPayload] = useState("");
  const [mcpCopied, setMcpCopied] = useState(false);

  const meta = VERDICT_META[selectedCheck.result.verdict];

  return (
    <div className="space-y-6">
      {/* DEVICE CONNECTION & PROVISIONING HEADER */}
      <section className="panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#94A3B8]">
              <span
                className={`h-2 w-2 rounded-full ${
                  telemetry.connected ? "bg-[#10B981]" : "bg-[#06B6D4]"
                }`}
                aria-hidden="true"
              />
              <span>{telemetry.source}</span>
              <span className="rounded border border-[#222833] bg-[#090B0E] px-2 py-0.5 text-[10px]">
                CONTROL PLANE (NON-RT) -&gt; /dev/takt0
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-[#E8EDF5]">Device Console</h1>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Live QNX 8.0 policy provisioning, boundary verification, 24/7 cron ops, and{" "}
              <code>takt-mcp</code> integration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadHeader}
              className="rounded border border-[#06B6D4] bg-[#06B6D4]/20 px-3.5 py-2 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/30"
            >
              Download takt_policy.h
            </button>
            <button
              type="button"
              onClick={copyCliBundle}
              className="rounded border border-[#222833] bg-[#090B0E] px-3.5 py-2 font-mono text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
            >
              Copy QNX CLI
            </button>
            <button
              type="button"
              onClick={downloadAuditJson}
              className="rounded border border-[#222833] bg-[#090B0E] px-3.5 py-2 font-mono text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
            >
              Export Audit (.json)
            </button>
          </div>
        </div>

        {/* Bridge Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#222833] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="qnx-ws-url" className="font-mono text-xs text-[#94A3B8]">
              QNX Bridge
            </label>
            <input
              id="qnx-ws-url"
              type="text"
              value={wsEndpoint}
              onChange={(e) => setWsEndpoint(e.target.value)}
              className="w-48 rounded border border-[#222833] bg-[#090B0E] px-3 py-1 font-mono text-xs text-[#E8EDF5]"
            />
            <button
              type="button"
              onClick={reconnectBridge}
              className="rounded border border-[#222833] bg-[#090B0E] px-3 py-1 font-mono text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
            >
              Reconnect
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[#94A3B8]">
            <span>
              Bare Compute: <strong className="text-[#06B6D4]">{telemetry.p50Ns} ns</strong>
            </span>
            <span>
              IPC P60: <strong className="text-[#10B981]">31 us</strong>
            </span>
            <span>
              Heap: <strong className="text-[#E8EDF5]">{telemetry.heapK}</strong>
            </span>
            <span>
              SHM Slots: <strong className="text-[#E8EDF5]">{telemetry.shmSlots}</strong>
            </span>
          </div>
        </div>
      </section>

      {/* LIVE POLICY ENVELOPE CONTROLS */}
      <section className="panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <h2 className="font-mono text-sm font-semibold text-[#E8EDF5]">
            Safety Envelope Policy (takt_guard_policy_t)
          </h2>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <label className="flex items-center gap-2 text-[#94A3B8]">
              <span>Slot</span>
              <select
                value={slotId}
                onChange={(e) => setSlotId(Number(e.target.value) as 0 | 1)}
                className="rounded border border-[#222833] bg-[#090B0E] px-2.5 py-1 text-xs text-[#E8EDF5]"
              >
                <option value={0}>0 · reflex_safety.takt</option>
                <option value={1}>1 · anomaly_triage.takt</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-[#94A3B8]">
              <span>Owner UID</span>
              <input
                type="number"
                min={0}
                max={65535}
                value={allowedUid}
                onChange={(e) => setAllowedUid(Math.max(0, Number(e.target.value)))}
                className="w-20 rounded border border-[#222833] bg-[#090B0E] px-2.5 py-1 text-xs text-[#E8EDF5]"
              />
            </label>

            <button
              type="button"
              onClick={() => setAmcMode(amcMode === "LO" ? "HI" : "LO")}
              className="rounded border border-[#222833] bg-[#090B0E] px-3 py-1 text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
            >
              AMC Mode:{" "}
              <strong className={amcMode === "HI" ? "text-[#F59E0B]" : "text-[#10B981]"}>
                {amcMode}
              </strong>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Max Torque</span>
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

          <label className="space-y-1.5 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Uncertainty U_t</span>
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

          <label className="space-y-1.5 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Max Sensor Age</span>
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

          <label className="space-y-1.5 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Deadline Budget</span>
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
      </section>

      {/* PRE-DEPLOYMENT VERIFICATION + LIVE SIMPLEX/AMC SVG */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="panel flex flex-col justify-between p-5 lg:col-span-5">
          <div className="space-y-4">
            <h2 className="font-mono text-sm font-semibold text-[#E8EDF5]">
              Boundary Verification Cases
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PRESET_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => runScenarioCheck(sc.title, sc.input, "CONSOLE")}
                  className="rounded border border-[#222833] bg-[#090B0E] p-3 text-left hover:border-[#06B6D4]"
                >
                  <div className="font-mono text-[10px] uppercase text-[#06B6D4]">
                    {sc.vertical}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[#E8EDF5]">{sc.title}</div>
                </button>
              ))}
            </div>

            <div className="font-mono text-[11px] uppercase text-[#94A3B8]">Execution Log</div>
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {checks.map((item) => {
                const active = item.id === selectedCheck.id;
                const c = VERDICT_META[item.result.verdict].color;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full rounded border p-2.5 text-left font-mono text-xs ${
                      active
                        ? "border-[#06B6D4] bg-[#090B0E]"
                        : "border-[#222833] bg-[#090B0E]/60 hover:border-[#475569]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[#E8EDF5]">
                        [{item.source}] {item.label}
                      </span>
                      <span style={{ color: c }}>{item.result.verdict}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customPayload.trim()) return;
              runScenarioCheck(customPayload.trim(), undefined, "CONSOLE");
              setCustomPayload("");
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={customPayload}
              onChange={(e) => setCustomPayload(e.target.value)}
              placeholder="torque 185 Nm or age 95 ms or uid 1000"
              aria-label="Run custom payload verification"
              className="flex-1 rounded border border-[#222833] bg-[#090B0E] px-3 py-1.5 font-mono text-xs text-[#E8EDF5] placeholder-[#64748B]"
            />
            <button
              type="submit"
              className="rounded border border-[#06B6D4] bg-[#06B6D4]/20 px-4 py-1.5 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/30"
            >
              Verify
            </button>
          </form>
        </div>

        <div className="space-y-5 lg:col-span-7">
          <div className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  Active Verification Result
                </div>
                <h3 className="mt-0.5 text-base font-semibold text-[#E8EDF5]">
                  {selectedCheck.input.scenarioLabel}
                </h3>
              </div>
              <span
                className="rounded border px-3 py-1 font-mono text-xs font-semibold"
                style={{
                  color: meta.color,
                  borderColor: `${meta.color}66`,
                  backgroundColor: `${meta.color}14`,
                }}
              >
                {meta.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono text-xs">
              <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
                <div className="text-[10px] text-[#94A3B8]">G_rob(a_t)</div>
                <div
                  className="mt-1 text-base font-bold"
                  style={{ color: selectedCheck.result.gRob === 1 ? "#10B981" : "#EF4444" }}
                >
                  {selectedCheck.result.gRob}
                </div>
              </div>
              <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
                <div className="text-[10px] text-[#94A3B8]">Sensor Age</div>
                <div className="mt-1 text-base font-bold text-[#E8EDF5]">
                  {(selectedCheck.input.sensorAgeUs / 1000).toFixed(1)} ms
                </div>
              </div>
              <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
                <div className="text-[10px] text-[#94A3B8]">UID ACL</div>
                <div
                  className="mt-1 text-base font-bold"
                  style={{ color: selectedCheck.result.aclAllowed ? "#10B981" : "#EF4444" }}
                >
                  {selectedCheck.result.aclAllowed ? `UID ${selectedCheck.input.clientUid}` : "EPERM"}
                </div>
              </div>
              <div className="rounded border border-[#222833] bg-[#090B0E] p-3">
                <div className="text-[10px] text-[#94A3B8]">Requant q8</div>
                <div className="mt-1 text-base font-bold text-[#06B6D4]">
                  {selectedCheck.result.quantizedCheck.requantizedI8}
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-[#222833] text-left text-[11px] text-[#94A3B8]">
                    <th className="py-2 pr-3">Axis</th>
                    <th className="py-2 pr-3">Safe Set</th>
                    <th className="py-2 pr-3">Proposed</th>
                    <th className="py-2 pr-3">Authorized</th>
                    <th className="py-2">Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {livePolicy.actionNames.map((name, idx) => {
                    const prop = selectedCheck.result.proposedMilli[idx];
                    const auth = selectedCheck.result.authorizedMilli[idx];
                    const diff = auth - prop;
                    const effMin = livePolicy.actionMinMilli[idx] + livePolicy.uncertaintyMarginMilli[idx];
                    const effMax = livePolicy.actionMaxMilli[idx] - livePolicy.uncertaintyMarginMilli[idx];
                    const unit = livePolicy.actionUnits[idx];
                    return (
                      <tr key={name} className="border-b border-[#222833]/60">
                        <td className="py-2 pr-3 text-[#E8EDF5]">{name}</td>
                        <td className="py-2 pr-3 text-[#94A3B8]">
                          [{effMin.toLocaleString()}, {effMax.toLocaleString()}] {unit}
                        </td>
                        <td className="py-2 pr-3 text-[#E8EDF5]">{prop.toLocaleString()}</td>
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: diff !== 0 ? meta.color : "#10B981" }}
                        >
                          {auth.toLocaleString()} {unit}
                        </td>
                        <td className="py-2" style={{ color: diff !== 0 ? meta.color : "#94A3B8" }}>
                          {diff === 0 ? "0" : `${diff > 0 ? "+" : ""}${diff.toLocaleString()}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <details className="mt-4 rounded border border-[#222833] bg-[#090B0E] p-3">
              <summary className="cursor-pointer font-mono text-xs text-[#06B6D4] hover:underline">
                Inspect slog2 trace &amp; generated C11 takt_policy.h
              </summary>
              <div className="mt-3 space-y-3">
                <pre className="overflow-x-auto rounded bg-[#11151B] p-3 font-mono text-[11px] text-[#10B981]">
                  {selectedCheck.result.slog2Line}
                </pre>
                <pre className="overflow-x-auto rounded bg-[#11151B] p-3 font-mono text-[11px] text-[#94A3B8]">
                  {policyHeaderText}
                </pre>
              </div>
            </details>
          </div>

          <SimplexAmcDiagramSVG
            verdict={selectedCheck.result.verdict}
            amcMode={amcMode}
            lastSource={selectedCheck.source}
          />
        </div>
      </div>

      {/* 24/7 PROACTIVE CRON OPS & MCP CONNECTOR PANEL */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cron Panel */}
        <section className="panel p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div>
              <h2 className="font-mono text-sm font-semibold text-[#E8EDF5]">
                24/7 Proactive Cron Operations (tools/takt_cron.py)
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Continuous heap-leak, watchdog ping, ONNX SHA-256 parity, slog2 intrusion, and policy drift guards.
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <button
                type="button"
                onClick={() => setAutoMitigate(!autoMitigate)}
                className={`rounded border px-2.5 py-1 ${
                  autoMitigate
                    ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                    : "border-[#222833] bg-[#090B0E] text-[#94A3B8]"
                }`}
              >
                Auto-Mitigate: {autoMitigate ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                onClick={() => triggerCronJob(undefined, "CRON")}
                className="rounded border border-[#06B6D4] bg-[#06B6D4]/20 px-3 py-1 text-[#E8EDF5] hover:bg-[#06B6D4]/30"
              >
                Run All Now
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {cronJobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#222833] bg-[#090B0E] p-3 font-mono text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        job.lastStatus === "PASS"
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : job.lastStatus === "PAUSED"
                          ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                          : "bg-[#EF4444]/15 text-[#EF4444]"
                      }`}
                    >
                      {job.lastStatus}
                    </span>
                    <span className="font-semibold text-[#E8EDF5]">{job.name}</span>
                    <span className="text-[10px] text-[#64748B]">{job.cron}</span>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-[#94A3B8]">{job.lastSummary}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-[11px]">
                  <span className="text-[#64748B]">
                    {job.paused ? "paused" : `next ${job.nextRunSec}s`} · {job.lastDurationMs}ms
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCronPause(job.id)}
                    className="rounded border border-[#222833] bg-[#11151B] px-2 py-1 text-[#94A3B8] hover:text-[#E8EDF5]"
                  >
                    {job.paused ? "Resume" : "Pause"}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCronJob(job.id, "CRON")}
                    className="rounded border border-[#222833] bg-[#11151B] px-2 py-1 text-[#06B6D4] hover:border-[#06B6D4]"
                  >
                    Run Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* MCP Connector Panel */}
        <section className="panel flex flex-col justify-between p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-mono text-sm font-semibold text-[#E8EDF5]">
                  MCP Server (takt-mcp)
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  stdio + Streamable HTTP (<code>127.0.0.1:8766/mcp</code>) · 8 tools · 3 resources.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(MCP_SNIPPET).catch(() => {});
                  setMcpCopied(true);
                  window.setTimeout(() => setMcpCopied(false), 1800);
                }}
                className="rounded border border-[#222833] bg-[#090B0E] px-2.5 py-1 font-mono text-[11px] text-[#06B6D4] hover:border-[#06B6D4]"
              >
                {mcpCopied ? "Copied mcp.json" : "Copy mcp.json"}
              </button>
            </div>

            <pre className="overflow-x-auto rounded border border-[#222833] bg-[#090B0E] p-3 font-mono text-[11px] text-[#10B981]">
              {MCP_SNIPPET}
            </pre>

            <div>
              <div className="font-mono text-[11px] uppercase text-[#94A3B8]">
                Unified Action Feed (Voice / MCP / Cron / Console)
              </div>
              <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto font-mono text-[11px]">
                {actionFeed.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-2 rounded border border-[#222833] bg-[#090B0E] px-2.5 py-1.5"
                  >
                    <span className="shrink-0 text-[#64748B]">{ev.ts}</span>
                    <span className="shrink-0 text-[#06B6D4]">[{ev.source}]</span>
                    <span className="text-[#E8EDF5]">{ev.summary}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <ClockCyclesOscilloscopeSVG
        liveP50Ns={telemetry.p50Ns}
        liveP99Ns={telemetry.p99Ns}
        isLive={telemetry.connected}
      />
    </div>
  );
}
