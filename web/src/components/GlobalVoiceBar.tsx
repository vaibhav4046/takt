"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTaktActions } from "@/components/TaktActionContext";
import { useTaktDuplexVoice } from "@/hooks/useTaktDuplexVoice";

export function GlobalVoiceBar() {
  const pathname = usePathname();
  const { executeAction } = useTaktActions();
  const {
    voiceState,
    partialTranscript,
    lastExecuted,
    statusNote,
    muted,
    toggleMute,
    startSession,
    stopSession,
    submitTypedCommand,
  } = useTaktDuplexVoice(executeAction);

  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const isActive = voiceState !== "IDLE" && voiceState !== "ERROR";

  const stateColor =
    voiceState === "LISTENING"
      ? "#10B981"
      : voiceState === "SPEAKING"
      ? "#06B6D4"
      : voiceState === "BARGE_IN" || voiceState === "THINKING"
      ? "#F59E0B"
      : voiceState === "ERROR"
      ? "#EF4444"
      : "#64748B";

  const quickCommands =
    pathname === "/console"
      ? ["Set max torque to 95 Nm", "Download takt_policy.h"]
      : ["Open console", "Set max torque to 95 Nm"];

  const showPanel = open || isActive;

  return (
    <aside
      aria-label="Takt Non-Real-Time Operator Voice Control"
      className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2"
    >
      {showPanel && (
        <div className="w-[min(360px,calc(100vw-32px))] rounded-[10px] border border-[#222833] bg-[#090B0E]/95 p-3.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-wider text-[#94A3B8]">
              NON-RT VOICE PLANE
            </span>
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                style={{
                  color: stateColor,
                  borderColor: `${stateColor}55`,
                  backgroundColor: `${stateColor}14`,
                }}
              >
                {voiceState}
              </span>
              {!isActive && (
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Collapse voice panel"
                  className="rounded px-1.5 py-0.5 font-mono text-xs text-[#94A3B8] hover:text-[#E8EDF5]"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          <div className="mt-2 truncate font-mono text-[11px] text-[#94A3B8]">
            {partialTranscript ? (
              <span className="text-[#E8EDF5]">&ldquo;{partialTranscript}&rdquo;</span>
            ) : (
              statusNote
            )}
          </div>

          {lastExecuted && (
            <div className="mt-1 truncate font-mono text-[10px] text-[#10B981]">
              {lastExecuted}
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap gap-2">
            {isActive ? (
              <>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="rounded border border-[#222833] bg-[#11151B] px-2.5 py-1 font-mono text-[11px] text-[#E8EDF5] hover:border-[#06B6D4]"
                >
                  {muted ? "Unmute" : "Mute"}
                </button>
                <button
                  type="button"
                  onClick={stopSession}
                  className="rounded border border-[#EF4444]/60 bg-[#EF4444]/15 px-2.5 py-1 font-mono text-[11px] text-[#EF4444] hover:bg-[#EF4444]/25"
                >
                  Stop
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startSession}
                className="w-full rounded border border-[#06B6D4]/70 bg-[#06B6D4]/20 px-3 py-1.5 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/30"
              >
                Start AssemblyAI v3 Mic
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed.trim()) return;
              submitTypedCommand(typed.trim());
              setTyped("");
            }}
            className="mt-2.5 flex items-center gap-2"
          >
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Command..."
              aria-label="Run voice or text command"
              className="min-w-0 flex-1 rounded border border-[#222833] bg-[#11151B] px-2.5 py-1 font-mono text-xs text-[#E8EDF5] placeholder-[#64748B]"
            />
            <button
              type="submit"
              className="shrink-0 rounded border border-[#222833] bg-[#11151B] px-2.5 py-1 font-mono text-xs text-[#06B6D4] hover:border-[#06B6D4]"
            >
              Run
            </button>
          </form>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {quickCommands.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => submitTypedCommand(cmd)}
                className="rounded border border-[#222833] bg-[#11151B] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8] hover:border-[#06B6D4] hover:text-[#E8EDF5]"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Floating Toggle Pill */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={showPanel}
        className="inline-flex items-center gap-2 rounded-full border border-[#222833] bg-[#11151B]/95 px-3.5 py-2 font-mono text-xs text-[#E8EDF5] shadow-lg backdrop-blur-md transition-colors hover:border-[#06B6D4]"
      >
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: stateColor }}
          aria-hidden="true"
        />
        <span>Voice</span>
      </button>
    </aside>
  );
}
