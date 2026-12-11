"use client";

import { useState } from "react";
import { SimplexAmcDiagramSVG } from "@/components/SimplexAmcDiagramSVG";
import { useTaktActions } from "@/components/TaktActionContext";
import { PRESET_SCENARIOS, type TaktVerdict } from "@/lib/taktEngine";

const VERDICT_META: Record<TaktVerdict, { label: string; color: string }> = {
  AUTHORIZED: { label: "AUTHORIZED", color: "#10B981" },
  PROJECTED: { label: "PROJECTED", color: "#F59E0B" },
  SIMPLEX_HAC: { label: "SIMPLEX HAC", color: "#EF4444" },
  BLOCKED: { label: "BLOCKED", color: "#EF4444" },
};

const MCP_STDIO_SNIPPET = JSON.stringify(
  {
    mcpServers: {
      "takt-qnx": {
        command: "python3",
        args: ["mcp/takt_mcp_server.py"],
      },
    },
  },
  null,
  2
);

const MCP_HTTP_SNIPPET = `python3 mcp/takt_mcp_server.py --transport streamable-http --port 8766
# Endpoint: http://127.0.0.1:8766/mcp`;

const BRIDGE_CMD = "python3 tools/takt_bridge.py";

const MCP_TOOLS = [
  "takt_status",
  "takt_run_inference",
  "takt_set_policy",
  "takt_run_fault_drill",
  "takt_read_slog2",
  "takt_verify_onnx_parity",
  "takt_manage_cron",
  "takt_generate_policy_header",
];

const MCP_RESOURCES = [
  "takt://evidence/summary",
  "takt://abi/takt_abi.h",
  "takt://telemetry/latest",
];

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
  const [bridgeCopied, setBridgeCopied] = useState(false);
  const [mcpTab, setMcpTab] = useState<"stdio" | "http">("stdio");
  const [mcpCopied, setMcpCopied] = useState(false);

  const meta = VERDICT_META[selectedCheck.result.verdict];
  const activeMcpSnippet = mcpTab === "stdio" ? MCP_STDIO_SNIPPET : MCP_HTTP_SNIPPET;

  return (
    <div className="space-y-6">
      {/* DEVICE CONNECTION & EXPORT BAR */}
      <section id="connect" className="panel scroll-mt-20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#94A3B8]">
              <span
                className={`h-2 w-2 rounded-full ${
                  telemetry.connected ? "bg-[#10B981]" : "bg-[#CCFF00]"
                }`}
                aria-hidden="true"
              />
              <span>{telemetry.source}</span>
            </div>
            <h1 className="mt-1 text-xl font-bold text-[#E8EDF5]">Device Console</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadHeader}
              className="cta font-mono font-semibold"
              style={{ height: 36, padding: "0 18px", fontSize: 13 }}
            >
              Download takt_policy.h
            </button>
            <button
              type="button"
              onClick={copyCliBundle}
              className="h-9 rounded-full border border-[#262626] bg-[#000000] px-4 font-mono text-xs text-[#E8EDF5] hover:border-[#CCFF00]"
            >
              Copy QNX CLI
            </button>
            <button
              type="button"
              onClick={downloadAuditJson}
              className="h-9 rounded-full border border-[#262626] bg-[#000000] px-4 font-mono text-xs text-[#E8EDF5] hover:border-[#CCFF00]"
            >
              Export Audit (.json)
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#262626] pt-3.5 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="qnx-ws-url"
              type="text"
              aria-label="QNX Bridge WebSocket URL"
              value={wsEndpoint}
              onChange={(e) => setWsEndpoint(e.target.value)}
              className="w-44 rounded border border-[#262626] bg-[#000000] px-2.5 py-1 text-xs text-[#E8EDF5]"
            />
            <button
              type="button"
              onClick={reconnectBridge}
              className="rounded border border-[#262626] bg-[#000000] px-2.5 py-1 text-xs text-[#E8EDF5] hover:border-[#CCFF00]"
            >
              Reconnect
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(BRIDGE_CMD).catch(() => {});
                setBridgeCopied(true);
                window.setTimeout(() => setBridgeCopied(false), 1800);
              }}
              className="rounded border border-[#262626] bg-[#000000] px-2.5 py-1 text-xs text-[#CCFF00] hover:border-[#CCFF00]"
            >
              {bridgeCopied ? "Copied bridge cmd" : "Copy bridge cmd"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[#94A3B8]">
            <span>
              Compute: <strong className="text-[#CCFF00]">{telemetry.p50Ns} ns</strong>
            </span>
            <span>
              IPC: <strong className="text-[#10B981]">31 us</strong>
            </span>
            <span>
              SHM Slots: <strong className="text-[#E8EDF5]">{telemetry.shmSlots}</strong>
            </span>
          </div>
        </div>

        {/* STATE MODEL & GUARDRAIL STRIP */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#262626] pt-3.5 font-mono text-xs lg:grid-cols-4">
          <div className="rounded border border-[#262626] bg-[#000000] px-3 py-2">
            <div className="text-[10px] uppercase text-[#94A3B8]">Model</div>
            <div className="mt-0.5 text-[#E8EDF5]">
              {slotId === 1 ? "INT8 Static (3,376 B)" : "INT8 Static (4,912 B)"}
            </div>
          </div>
          <div className="rounded border border-[#262626] bg-[#000000] px-3 py-2">
            <div className="text-[10px] uppercase text-[#94A3B8]">Context Window</div>
            <div className="mt-0.5 text-[#CCFF00]">0 tokens (Stateless)</div>
          </div>
          <div className="rounded border border-[#262626] bg-[#000000] px-3 py-2">
            <div className="text-[10px] uppercase text-[#94A3B8]">Memory</div>
            <div className="mt-0.5 text-[#10B981]">
              {slotId === 1 ? "96 B Arena · 0 malloc" : "128 B Arena · 0 malloc"}
            </div>
          </div>
          <div className="rounded border border-[#262626] bg-[#000000] px-3 py-2">
            <div className="text-[10px] uppercase text-[#94A3B8]">Guardrails</div>
            <div className="mt-0.5 text-[#E8EDF5]">G_rob + Pi_safe + Simplex HAC</div>
          </div>
        </div>
      </section>

      {/* LIVE POLICY ENVELOPE */}
      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 font-mono text-xs">
          <h2 className="font-semibold text-[#E8EDF5]">Safety Policy (takt_guard_policy_t)</h2>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Model Slot"
              value={slotId}
              onChange={(e) => setSlotId(Number(e.target.value) as 0 | 1)}
              className="rounded border border-[#262626] bg-[#000000] px-2.5 py-1 text-xs text-[#E8EDF5]"
            >
              <option value={0}>Slot 0 · reflex_safety</option>
              <option value={1}>Slot 1 · anomaly_triage</option>
            </select>

            <label className="flex items-center gap-1.5 text-[#94A3B8]">
              <span>UID</span>
              <input
                type="number"
                min={0}
                max={65535}
                value={allowedUid}
                onChange={(e) => setAllowedUid(Math.max(0, Number(e.target.value)))}
                className="w-16 rounded border border-[#262626] bg-[#000000] px-2 py-1 text-xs text-[#E8EDF5]"
              />
            </label>

            <button
              type="button"
              onClick={() => setAmcMode(amcMode === "LO" ? "HI" : "LO")}
              className="rounded border border-[#262626] bg-[#000000] px-2.5 py-1 text-xs text-[#E8EDF5] hover:border-[#CCFF00]"
            >
              AMC: <strong className={amcMode === "HI" ? "text-[#F59E0B]" : "text-[#10B981]"}>{amcMode}</strong>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 font-mono text-xs">
          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Max Torque</span>
              <span className="text-[#CCFF00]">{maxTorqueNm} Nm</span>
            </div>
            <input
              type="range"
              min={60}
              max={200}
              step={5}
              value={maxTorqueNm}
              onChange={(e) => setMaxTorqueNm(Number(e.target.value))}
              className="w-full accent-[#CCFF00]"
            />
          </label>

          <label className="space-y-1">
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

          <label className="space-y-1">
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

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Deadline</span>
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

      {/* BOUNDARY CHECKS + GUARDRAIL INSPECTOR */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="panel space-y-4 p-5 lg:col-span-5">
          <h2 className="font-mono text-sm font-semibold text-[#E8EDF5]">Boundary Checks</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PRESET_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => runScenarioCheck(sc.title, sc.input, "CONSOLE")}
                className="rounded border border-[#262626] bg-[#000000] p-2.5 text-left hover:border-[#CCFF00]"
              >
                <div className="font-mono text-[10px] uppercase text-[#CCFF00]">{sc.vertical}</div>
                <div className="mt-0.5 text-xs font-semibold text-[#E8EDF5]">{sc.title}</div>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customPayload.trim()) return;
              runScenarioCheck(customPayload.trim(), undefined, "CONSOLE");
              setCustomPayload("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={customPayload}
              onChange={(e) => setCustomPayload(e.target.value)}
              placeholder="torque 185 Nm · age 95 ms · uid 1000"
              aria-label="Run custom payload verification"
              className="min-w-0 flex-1 rounded border border-[#262626] bg-[#000000] px-3 py-1.5 font-mono text-xs text-[#E8EDF5] placeholder-[#64748B]"
            />
            <button
              type="submit"
              className="shrink-0 rounded border border-[#CCFF00] bg-[#CCFF00]/20 px-3.5 py-1.5 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#CCFF00]/30"
            >
              Verify
            </button>
          </form>

          <div className="max-h-40 space-y-1.5 overflow-y-auto">
            {checks.map((item) => {
              const active = item.id === selectedCheck.id;
              const c = VERDICT_META[item.result.verdict].color;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded border p-2 text-left font-mono text-[11px] ${
                    active ? "border-[#CCFF00] bg-[#000000]" : "border-[#262626] bg-[#000000]/60"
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

        <div className="space-y-5 lg:col-span-7">
          <div className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <h3 className="text-sm font-semibold text-[#E8EDF5]">
                {selectedCheck.input.scenarioLabel}
              </h3>
              <span
                className="rounded border px-2.5 py-0.5 font-mono text-[11px] font-semibold"
                style={{
                  color: meta.color,
                  borderColor: `${meta.color}66`,
                  backgroundColor: `${meta.color}14`,
                }}
              >
                {meta.label}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 font-mono text-xs">
              <div className="rounded border border-[#262626] bg-[#000000] p-2.5">
                <div className="text-[10px] text-[#94A3B8]">G_rob</div>
                <div
                  className="font-bold"
                  style={{ color: selectedCheck.result.gRob === 1 ? "#10B981" : "#EF4444" }}
                >
                  {selectedCheck.result.gRob}
                </div>
              </div>
              <div className="rounded border border-[#262626] bg-[#000000] p-2.5">
                <div className="text-[10px] text-[#94A3B8]">Age</div>
                <div className="font-bold text-[#E8EDF5]">
                  {(selectedCheck.input.sensorAgeUs / 1000).toFixed(1)} ms
                </div>
              </div>
              <div className="rounded border border-[#262626] bg-[#000000] p-2.5">
                <div className="text-[10px] text-[#94A3B8]">UID</div>
                <div
                  className="font-bold"
                  style={{ color: selectedCheck.result.aclAllowed ? "#10B981" : "#EF4444" }}
                >
                  {selectedCheck.result.aclAllowed ? selectedCheck.input.clientUid : "EPERM"}
                </div>
              </div>
              <div className="rounded border border-[#262626] bg-[#000000] p-2.5">
                <div className="text-[10px] text-[#94A3B8]">q8</div>
                <div className="font-bold text-[#CCFF00]">
                  {selectedCheck.result.quantizedCheck.requantizedI8}
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-[#262626] text-left text-[11px] text-[#94A3B8]">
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
                      <tr key={name} className="border-b border-[#262626]/60">
                        <td className="py-2 pr-3 text-[#E8EDF5]">{name}</td>
                        <td className="py-2 pr-3 text-[#94A3B8]">
                          [{effMin.toLocaleString("en-US")}, {effMax.toLocaleString("en-US")}] {unit}
                        </td>
                        <td className="py-2 pr-3 text-[#E8EDF5]">{prop.toLocaleString("en-US")}</td>
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: diff !== 0 ? meta.color : "#10B981" }}
                        >
                          {auth.toLocaleString("en-US")} {unit}
                        </td>
                        <td className="py-2" style={{ color: diff !== 0 ? meta.color : "#94A3B8" }}>
                          {diff === 0
                            ? "0"
                            : `${diff > 0 ? "+" : ""}${diff.toLocaleString("en-US")}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <details className="mt-3 rounded border border-[#262626] bg-[#000000] p-3">
              <summary className="cursor-pointer font-mono text-xs text-[#CCFF00] hover:underline">
                slog2 &amp; takt_policy.h preview
              </summary>
              <div className="mt-2 space-y-2">
                <pre className="overflow-x-auto rounded bg-[#0A0A0A] p-2.5 font-mono text-[11px] text-[#10B981]">
                  {selectedCheck.result.slog2Line}
                </pre>
                <pre className="overflow-x-auto rounded bg-[#0A0A0A] p-2.5 font-mono text-[11px] text-[#94A3B8]">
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

      {/* PROACTIVE CRON OPS & MCP CONNECTOR */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="panel p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 font-mono">
            <h2 className="text-sm font-semibold text-[#E8EDF5]">24/7 Proactive Cron Ops</h2>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAutoMitigate(!autoMitigate)}
                className={`rounded border px-2.5 py-1 ${
                  autoMitigate
                    ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                    : "border-[#262626] bg-[#000000] text-[#94A3B8]"
                }`}
              >
                Auto-Mitigate: {autoMitigate ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                onClick={() => triggerCronJob(undefined, "CRON")}
                className="rounded border border-[#CCFF00] bg-[#CCFF00]/20 px-2.5 py-1 text-[#E8EDF5] hover:bg-[#CCFF00]/30"
              >
                Run All Now
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {cronJobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#262626] bg-[#000000] p-2.5 font-mono text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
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
                  </div>
                  <div className="mt-1 truncate text-[11px] text-[#94A3B8]">{job.lastSummary}</div>
                </div>

                <div className="flex shrink-0 items-center gap-2 text-[11px]">
                  <span className="text-[#64748B]">
                    {job.paused ? "paused" : `${job.nextRunSec}s`} · {job.lastDurationMs}ms
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCronPause(job.id)}
                    className="rounded border border-[#262626] bg-[#0A0A0A] px-2 py-0.5 text-[#94A3B8] hover:text-[#E8EDF5]"
                  >
                    {job.paused ? "Resume" : "Pause"}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCronJob(job.id, "CRON")}
                    className="rounded border border-[#262626] bg-[#0A0A0A] px-2 py-0.5 text-[#CCFF00] hover:border-[#CCFF00]"
                  >
                    Run Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel space-y-3 p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-sm font-semibold text-[#E8EDF5]">MCP (takt-mcp)</h2>
            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setMcpTab("stdio")}
                aria-pressed={mcpTab === "stdio"}
                className={`rounded border px-2 py-0.5 ${
                  mcpTab === "stdio"
                    ? "border-[#CCFF00] text-[#CCFF00]"
                    : "border-[#262626] text-[#94A3B8] hover:text-[#E8EDF5]"
                }`}
              >
                stdio
              </button>
              <button
                type="button"
                onClick={() => setMcpTab("http")}
                aria-pressed={mcpTab === "http"}
                className={`rounded border px-2 py-0.5 ${
                  mcpTab === "http"
                    ? "border-[#CCFF00] text-[#CCFF00]"
                    : "border-[#262626] text-[#94A3B8] hover:text-[#E8EDF5]"
                }`}
              >
                HTTP (:8766/mcp)
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(activeMcpSnippet).catch(() => {});
                  setMcpCopied(true);
                  window.setTimeout(() => setMcpCopied(false), 1800);
                }}
                className="shrink-0 whitespace-nowrap rounded border border-[#262626] bg-[#000000] px-2.5 py-0.5 text-[#CCFF00] hover:border-[#CCFF00]"
              >
                {mcpCopied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          <pre className="overflow-x-auto rounded border border-[#262626] bg-[#000000] p-3 font-mono text-[11px] text-[#10B981]">
            {activeMcpSnippet}
          </pre>

          <div className="space-y-1.5 font-mono text-[10px]">
            <div className="flex flex-wrap gap-1">
              {MCP_TOOLS.map((tool) => (
                <span
                  key={tool}
                  className="rounded border border-[#262626] bg-[#000000] px-1.5 py-0.5 text-[#E8EDF5]"
                >
                  {tool}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {MCP_RESOURCES.map((res) => (
                <span
                  key={res}
                  className="rounded border border-[#262626] bg-[#000000] px-1.5 py-0.5 text-[#94A3B8]"
                >
                  {res}
                </span>
              ))}
            </div>
          </div>

          <div className="max-h-40 space-y-1.5 overflow-y-auto font-mono text-[11px]">
            {actionFeed.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-2 rounded border border-[#262626] bg-[#000000] px-2.5 py-1.5"
              >
                <span className="shrink-0 text-[#64748B]">{ev.ts}</span>
                <span className="shrink-0 text-[#CCFF00]">[{ev.source}]</span>
                <span className="text-[#E8EDF5]">{ev.summary}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262626] pt-4 text-xs text-[#64748B]">
        <span>/dev/takt0 Operator Console · Non-RT control plane</span>
        <span className="font-mono">ws://127.0.0.1:8765 · :8766/mcp</span>
      </footer>
    </div>
  );
}
