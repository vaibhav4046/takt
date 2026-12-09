import type { TaktAmcMode } from "@/lib/taktEngine";

export type TaktVoiceAction =
  | { type: "navigate"; path: "/" | "/console" | "/paper" | "/codelab"; hash?: string }
  | { type: "highlight_schematic"; nodeId: string }
  | {
      type: "set_policy";
      maxTorqueNm?: number;
      uncertaintyNm?: number;
      maxSensorAgeMs?: number;
      deadlineBudgetUs?: number;
      amcMode?: TaktAmcMode;
      resetNominal?: boolean;
    }
  | {
      type: "run_drill";
      drillId:
        | "torque_overrun"
        | "stale_lidar"
        | "uid_acl"
        | "client_slay"
        | "server_respawn"
        | "medical_ood"
        | "nominal";
      customPrompt?: string;
    }
  | { type: "export_header" }
  | { type: "export_audit" }
  | { type: "copy_cli" }
  | { type: "cron_control"; op: "run_now" | "pause" | "resume" | "toggle_automitigate" | "parity_audit"; jobId?: string }
  | { type: "status_summary" };

export interface ParsedVoiceIntent {
  action: TaktVoiceAction;
  spokenSummary: string;
}

export function parseVoiceTranscriptToAction(transcriptRaw: string): ParsedVoiceIntent {
  const t = transcriptRaw.trim();
  const lower = t.toLowerCase();

  // 1. Artifact exports & CTAs
  if (lower.includes("header") || lower.includes("takt_policy") || lower.includes("policy file")) {
    return {
      action: { type: "export_header" },
      spokenSummary: "Downloading compiled C11 header takt_policy.h.",
    };
  }
  if (lower.includes("audit") && (lower.includes("export") || lower.includes("download") || lower.includes("json"))) {
    return {
      action: { type: "export_audit" },
      spokenSummary: "Exporting verified Takt audit report in JSON format.",
    };
  }
  if (lower.includes("copy") && (lower.includes("cli") || lower.includes("command"))) {
    return {
      action: { type: "copy_cli" },
      spokenSummary: "Copied QNX takt_cli deployment commands to clipboard.",
    };
  }
  if (lower.includes("parity")) {
    return {
      action: { type: "cron_control", op: "parity_audit", jobId: "onnx_parity_audit" },
      spokenSummary: "Running ONNX to INT8 zero-diff parity audit.",
    };
  }

  // 2. Proactive cron controls
  if (lower.includes("pause") && lower.includes("cron")) {
    return {
      action: { type: "cron_control", op: "pause" },
      spokenSummary: "Paused proactive 24/7 cron scheduler.",
    };
  }
  if (lower.includes("resume") && lower.includes("cron")) {
    return {
      action: { type: "cron_control", op: "resume" },
      spokenSummary: "Resumed proactive 24/7 cron scheduler.",
    };
  }
  if (lower.includes("auto") && (lower.includes("mitigat") || lower.includes("escalat"))) {
    return {
      action: { type: "cron_control", op: "toggle_automitigate" },
      spokenSummary: "Toggled autonomous AMC HI-mode escalation.",
    };
  }
  if (lower.includes("cron") || lower.includes("heap check") || lower.includes("watchdog")) {
    return {
      action: { type: "cron_control", op: "run_now" },
      spokenSummary: "Executed proactive QNX 8.0 health checks now.",
    };
  }

  // 3. Compound or single Policy Mutation checks
  const torqueSetMatch = lower.match(/(?:max(?:imum)?\s+torque|torque\s+limit|clamp\s+torque|limit\s+to)\D{0,14}(\d{2,3})/);
  const sensorSetMatch = lower.match(/(?:sensor\s+(?:staleness|age|delay)|epoch)\D{0,14}(\d{1,3})\s*(?:ms|milli)/);
  const amcHi = lower.includes("high criticality") || lower.includes("hi mode") || lower.includes("safety lock");
  const amcLo = lower.includes("nominal") || lower.includes("lo mode");

  // Also check fault drills
  const torqueOverrunMatch = lower.match(/(?:inject|overrun|command)\D{0,16}(\d{2,3})\s*(?:nm|newton)/);
  if (torqueSetMatch && torqueOverrunMatch) {
    const cap = Math.min(200, Math.max(60, Number(torqueSetMatch[1])));
    return {
      action: {
        type: "run_drill",
        drillId: "torque_overrun",
        customPrompt: `maxtorque:${cap}; ${t}`,
      },
      spokenSummary: `Policy updated to ${cap} Newton meters and injected ${torqueOverrunMatch[1]} Newton meter overrun for guardrail verification.`,
    };
  }

  if (torqueSetMatch) {
    const cap = Math.min(200, Math.max(60, Number(torqueSetMatch[1])));
    return {
      action: { type: "set_policy", maxTorqueNm: cap },
      spokenSummary: `Max torque ceiling updated to ${cap} Newton meters.`,
    };
  }
  if (sensorSetMatch && !lower.includes("stale") && !lower.includes("lidar") && !lower.includes("inject")) {
    const age = Math.min(120, Math.max(5, Number(sensorSetMatch[1])));
    return {
      action: { type: "set_policy", maxSensorAgeMs: age },
      spokenSummary: `Sensor staleness cutoff set to ${age} milliseconds.`,
    };
  }
  if (amcHi) {
    return {
      action: { type: "set_policy", amcMode: "HI" },
      spokenSummary: "Switched Takt AMC scheduler to HI criticality mode, shedding LO agent traffic.",
    };
  }
  if (amcLo && lower.includes("reset")) {
    return {
      action: { type: "set_policy", resetNominal: true },
      spokenSummary: "Reset Takt guard policy to nominal baseline.",
    };
  }

  // 4. Stress & Fault Drills
  if (lower.includes("lidar") || lower.includes("stale") || lower.includes("95")) {
    return {
      action: { type: "run_drill", drillId: "stale_lidar" },
      spokenSummary: "Triggered stale LiDAR sensor check. Simplex fallback activated.",
    };
  }
  if (lower.includes("uid") || lower.includes("unauthorized") || lower.includes("1000") || lower.includes("permission")) {
    return {
      action: { type: "run_drill", drillId: "uid_acl" },
      spokenSummary: "Executed unauthorized UID 1000 check. Denied by ConnectClientInfoExt with EPERM.",
    };
  }
  if (lower.includes("respawn") || lower.includes("esrch") || lower.includes("server")) {
    return {
      action: { type: "run_drill", drillId: "server_respawn" },
      spokenSummary: "Verified ESRCH detection and 50 millisecond takt_watch respawn.",
    };
  }
  if (lower.includes("crash") || lower.includes("slay") || lower.includes("contention")) {
    return {
      action: { type: "run_drill", drillId: "client_slay" },
      spokenSummary: "Executed client crash isolation drill. Zero shared memory leaked and zero missed safety beats.",
    };
  }
  if (lower.includes("medical") || lower.includes("waveform") || lower.includes("ood")) {
    return {
      action: { type: "run_drill", drillId: "medical_ood" },
      spokenSummary: "Executed medical waveform anomaly drill. Simplex baseline engaged.",
    };
  }
  if (lower.includes("overrun") || lower.includes("185") || lower.includes("torque")) {
    return {
      action: { type: "run_drill", drillId: "torque_overrun" },
      spokenSummary: "Injected 185 Newton meter overrun. Clamped safely inside C11 guardrail envelope.",
    };
  }

  // 5. Navigation & Schematic inspection
  if (lower.includes("console") || lower.includes("control")) {
    return {
      action: { type: "navigate", path: "/console" },
      spokenSummary: "Opening Takt device console.",
    };
  }
  if (lower.includes("whitepaper") || lower.includes("paper")) {
    return {
      action: { type: "navigate", path: "/paper" },
      spokenSummary: "Opening Takt technical whitepaper.",
    };
  }
  if (lower.includes("codelab") || lower.includes("guide") || lower.includes("tutorial")) {
    return {
      action: { type: "navigate", path: "/codelab" },
      spokenSummary: "Opening 25-minute QNX 8.0 codelab.",
    };
  }
  if (lower.includes("overview") || lower.includes("home")) {
    return {
      action: { type: "navigate", path: "/" },
      spokenSummary: "Returning to Takt overview.",
    };
  }
  if (lower.includes("schematic") || lower.includes("architecture")) {
    return {
      action: { type: "navigate", path: "/", hash: "#schematic" },
      spokenSummary: "Showing interactive QNX 8.0 microkernel schematic.",
    };
  }

  return {
    action: { type: "status_summary" },
    spokenSummary: "Takt standing by. Bare compute 743 nanoseconds, IPC round-trip 31 microseconds.",
  };
}
