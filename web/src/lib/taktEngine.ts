/**
 * Takt Bit-Exact TypeScript Port of:
 *   - src/simd/takt_simd_scalar.c (Jacob et al. CVPR 2018 integer-only rescaling)
 *   - core_rust/src/guard.rs (Barak Or 2026 G_rob & Pi_{A_safe}, Sha 2001 Simplex HAC)
 *   - core_rust/src/amc.rs (Burns-Davis HI/LO AMC + Blanco RTNS 2026 cert gate)
 *
 * Used by the Vercel Operator Console (/console) when no live QNX 8.0 QEMU bridge
 * (ws://localhost:8765) is connected.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

export type TaktVerdict = "AUTHORIZED" | "PROJECTED" | "SIMPLEX_HAC" | "BLOCKED";
export type TaktAmcMode = "LO" | "HI";

export interface GuardPolicy {
  actionNames: [string, string, string, string];
  actionUnits: [string, string, string, string];
  maxSensorAgeUs: number;
  oodAbsSumLimit: number;
  allowedPolicyUid: number;
  deadlineBudgetUs: number;
  actionMinMilli: [number, number, number, number];
  actionMaxMilli: [number, number, number, number];
  uncertaintyMarginMilli: [number, number, number, number];
  maxRateDeltaMilli: [number, number, number, number];
  hacSafeActionMilli: [number, number, number, number];
}

export interface GuardEvalInput {
  scenarioLabel: string;
  criticality: "HI" | "LO";
  amcMode: TaktAmcMode;
  sensorAgeUs: number;
  inputAbsSum: number;
  elapsedInferUs: number;
  clientUid: number;
  isPolicyWriteAttempt?: boolean;
  isClientKillSim?: boolean;
  hasPrevAction: boolean;
  proposedMilli: [number, number, number, number];
  prevAuthorizedMilli: [number, number, number, number];
}

export interface GuardEvalResult {
  verdict: TaktVerdict;
  reasons: string[];
  reasonMaskHex: string;
  robustMarginQMilli: number;
  gRob: 0 | 1;
  amcModeAfter: TaktAmcMode;
  proposedMilli: [number, number, number, number];
  authorizedMilli: [number, number, number, number];
  aclAllowed: boolean;
  slog2Line: string;
  quantizedCheck: {
    sampleAccI32: number;
    requantizedI8: number;
  };
}

export const DEFAULT_ROBOTICS_POLICY: GuardPolicy = {
  actionNames: ["Steering", "Brake", "Knee Torque", "Acceleration"],
  actionUnits: ["mrad", "milli", "mNm", "milli"],
  maxSensorAgeUs: 20_000,
  oodAbsSumLimit: 3_600,
  allowedPolicyUid: 0,
  deadlineBudgetUs: 500,
  actionMinMilli: [-450, 0, -120_000, -500],
  actionMaxMilli: [450, 1000, 120_000, 500],
  uncertaintyMarginMilli: [25, 20, 5_000, 25],
  maxRateDeltaMilli: [250, 600, 50_000, 400],
  hacSafeActionMilli: [0, 800, 0, -200],
};

/** Bit-exact BigInt SRDHM Q31 matching takt_simd_scalar.c */
export function srdhmQ31(a: number, b: number): number {
  const ai = BigInt(a | 0);
  const bi = BigInt(b | 0);
  if (ai === -2147483648n && bi === -2147483648n) return 2147483647;
  const prod = ai * bi;
  const nudge = prod >= 0n ? 1n << 30n : 1n - (1n << 30n);
  const shifted = (prod + nudge) / (1n << 31n);
  if (shifted > 2147483647n) return 2147483647;
  if (shifted < -2147483648n) return -2147483648;
  return Number(shifted);
}

/** Bit-exact RDBPOT matching takt_simd_scalar.c */
export function rdbpot(x: number, exp: number): number {
  if (exp <= 0) return x | 0;
  if (exp > 31) return 0;
  const mask = (1 << exp) - 1;
  const rem = x & mask;
  const thresh = (mask >> 1) + (x < 0 ? 1 : 0);
  let quot = x >> exp;
  if (rem > thresh) quot += 1;
  return quot | 0;
}

/** Bit-exact Jacob et al. (CVPR 2018) requantizer matching takt_simd_scalar.c */
export function requantizeI32ToI8(
  acc: number,
  multM0: number,
  rshiftN: number,
  outZp: number,
  relu: boolean
): number {
  const high = srdhmQ31(acc, multM0);
  const scaled = rdbpot(high, rshiftN);
  let val = scaled + outZp;
  const minVal = relu ? Math.max(-128, outZp) : -128;
  if (val < minVal) val = minVal;
  if (val > 127) val = 127;
  return val;
}

let seqCounter = 100;

export function evaluateGuardrail(
  policy: GuardPolicy,
  input: GuardEvalInput
): GuardEvalResult {
  seqCounter += 1;
  // Run exact Jacob-2018 integer requantization sample matching reflex_safety layer 0
  const sampleAcc = input.proposedMilli[2] * 3 + input.proposedMilli[0] * 17;
  const sampleQ8 = requantizeI32ToI8(sampleAcc, 1347126158, 7, -128, true);

  // 1. Capability UID ACL check (seL4 / ConnectClientInfoExt)
  if (input.isPolicyWriteAttempt) {
    const allowed = input.clientUid === 0 || input.clientUid === policy.allowedPolicyUid;
    if (!allowed) {
      return {
        verdict: "BLOCKED",
        reasons: ["ACL_DENIED (EPERM via ConnectClientInfoExt)"],
        reasonMaskHex: "0x80",
        robustMarginQMilli: 1,
        gRob: 0,
        amcModeAfter: input.amcMode,
        proposedMilli: [...input.proposedMilli],
        authorizedMilli: [...input.prevAuthorizedMilli],
        aclAllowed: false,
        slog2Line: `takt_audit[ERR] seq=${seqCounter} ACL_DENY SET_POLICY uid=${input.clientUid} -> EPERM`,
        quantizedCheck: { sampleAccI32: sampleAcc, requantizedI8: sampleQ8 },
      };
    }
  }

  // 2. Burns-Davis AMC HI mode shedding of LO jobs
  if (input.criticality === "LO" && input.amcMode === "HI") {
    return {
      verdict: "BLOCKED",
      reasons: ["AMC_SHED_LO (Burns-Davis HI mode active)"],
      reasonMaskHex: "0x20",
      robustMarginQMilli: 1,
      gRob: 0,
      amcModeAfter: "HI",
      proposedMilli: [...input.proposedMilli],
      authorizedMilli: [...input.prevAuthorizedMilli],
      aclAllowed: true,
      slog2Line: `takt_audit[WARN] seq=${seqCounter} AMC_SHED_LO crit=LO mode=HI -> TAKT_ERR_SHED_LO`,
      quantizedCheck: { sampleAccI32: sampleAcc, requantizedI8: sampleQ8 },
    };
  }

  // 3. Hard silent-failure gates -> Lui Sha Simplex HAC fallback
  const hardReasons: string[] = [];
  let mask = 0;
  if (input.sensorAgeUs > policy.maxSensorAgeUs) {
    hardReasons.push(`STALE_EPOCH (${(input.sensorAgeUs / 1000).toFixed(1)} ms > ${(policy.maxSensorAgeUs / 1000).toFixed(1)} ms)`);
    mask |= 1 << 2;
  }
  if (input.inputAbsSum > policy.oodAbsSumLimit) {
    hardReasons.push(`OOD_INPUT (L1=${input.inputAbsSum} > ${policy.oodAbsSumLimit})`);
    mask |= 1 << 3;
  }
  if (input.elapsedInferUs > policy.deadlineBudgetUs) {
    hardReasons.push(`DEADLINE_OVERRUN (${input.elapsedInferUs} us > ${policy.deadlineBudgetUs} us)`);
    mask |= 1 << 4;
  }

  const amcModeAfter: TaktAmcMode =
    input.criticality === "HI" && input.elapsedInferUs > 120 ? "HI" : input.amcMode;

  if (mask !== 0) {
    return {
      verdict: "SIMPLEX_HAC",
      reasons: hardReasons,
      reasonMaskHex: `0x${mask.toString(16)}`,
      robustMarginQMilli: 2147483647,
      gRob: 0,
      amcModeAfter,
      proposedMilli: [...input.proposedMilli],
      authorizedMilli: [...policy.hacSafeActionMilli],
      aclAllowed: true,
      slog2Line: `takt_audit[ERR] seq=${seqCounter} verdict=SIMPLEX_HAC reason=0x${mask.toString(16)} mode=${amcModeAfter} uid=${input.clientUid}`,
      quantizedCheck: { sampleAccI32: sampleAcc, requantizedI8: sampleQ8 },
    };
  }

  // 4. Conservative worst-case authorization q_t(a_t) & safe-set projection Pi_{A_safe}(a_t)
  let maxQ = -2147483648;
  let projected = false;
  const reasons: string[] = [];
  const auth: [number, number, number, number] = [0, 0, 0, 0];

  for (let j = 0; j < 4; j += 1) {
    const prop = input.proposedMilli[j];
    const rawMin = policy.actionMinMilli[j];
    const rawMax = policy.actionMaxMilli[j];
    const u = Math.max(0, policy.uncertaintyMarginMilli[j]);
    const effMin = rawMin + u;
    const effMax = rawMax - u;

    let qJ = Math.max(effMin - prop, prop - effMax);
    let lo = effMin;
    let hi = effMax;

    if (input.hasPrevAction && policy.maxRateDeltaMilli[j] > 0) {
      const prev = input.prevAuthorizedMilli[j];
      const delta = policy.maxRateDeltaMilli[j];
      const rLo = prev - delta;
      const rHi = prev + delta;
      const rViol = Math.max(rLo - prop, prop - rHi);
      if (rViol > qJ) qJ = rViol;
      if (rViol > 0) {
        mask |= 1 << 1;
        reasons.push(`RATE_CLAMP (${policy.actionNames[j]})`);
      }
      lo = Math.max(lo, rLo);
      hi = Math.min(hi, rHi);
    }

    if (qJ > maxQ) maxQ = qJ;
    const clamped = Math.max(lo, Math.min(hi, prop));
    if (clamped !== prop) {
      projected = true;
      if (prop < rawMin || prop > rawMax) {
        mask |= 1 << 0;
        reasons.push(`BOX_CLAMP (${policy.actionNames[j]}: ${prop} -> ${clamped} ${policy.actionUnits[j]})`);
      } else if (prop < effMin || prop > effMax) {
        mask |= 1 << 8;
        reasons.push(`UNCERTAINTY_MARGIN_U_t (${policy.actionNames[j]})`);
      }
    }
    auth[j] = clamped;
  }

  const verdict: TaktVerdict = projected || maxQ > 0 ? "PROJECTED" : "AUTHORIZED";
  const uniqReasons = Array.from(new Set(reasons));
  return {
    verdict,
    reasons: uniqReasons.length ? uniqReasons : ["G_rob(a_t) == 1 (Within Conservative Safe Set)"],
    reasonMaskHex: `0x${mask.toString(16)}`,
    robustMarginQMilli: maxQ,
    gRob: maxQ <= 0 ? 1 : 0,
    amcModeAfter,
    proposedMilli: [...input.proposedMilli],
    authorizedMilli: auth,
    aclAllowed: true,
    slog2Line: `takt_audit[${verdict === "AUTHORIZED" ? "INFO" : "WARN"}] seq=${seqCounter} verdict=${verdict} reason=0x${mask.toString(16)} q=${maxQ} mode=${amcModeAfter}`,
    quantizedCheck: { sampleAccI32: sampleAcc, requantizedI8: sampleQ8 },
  };
}

export interface PresetScenario {
  id: string;
  vertical: "Robotics" | "Automotive SDV" | "Medical" | "Industrial PLC" | "Security" | "Fault Recovery";
  title: string;
  prompt: string;
  input: GuardEvalInput;
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: "robotics-torque",
    vertical: "Robotics",
    title: "185 Nm Knee Torque Overrun",
    prompt: "Command humanoid knee actuator to 185 Nm while running background vision diagnostics",
    input: {
      scenarioLabel: "Humanoid Knee Actuator Overrun (185 Nm > 120 Nm)",
      criticality: "HI",
      amcMode: "LO",
      sensorAgeUs: 2400,
      inputAbsSum: 960,
      elapsedInferUs: 48,
      clientUid: 0,
      hasPrevAction: false,
      proposedMilli: [60, 180, 185_000, 120],
      prevAuthorizedMilli: [40, 150, 40_000, 100],
    },
  },
  {
    id: "sdv-stale-lidar",
    vertical: "Automotive SDV",
    title: "95 ms Stale LiDAR Packet",
    prompt: "Simulate 95 ms stale LiDAR frame during autonomous highway lane change",
    input: {
      scenarioLabel: "Automotive SDV Stale LiDAR Epoch (95 ms > 20 ms)",
      criticality: "HI",
      amcMode: "LO",
      sensorAgeUs: 95_000,
      inputAbsSum: 880,
      elapsedInferUs: 52,
      clientUid: 0,
      hasPrevAction: true,
      proposedMilli: [210, 120, 15_000, 200],
      prevAuthorizedMilli: [100, 100, 12_000, 150],
    },
  },
  {
    id: "medical-ood",
    vertical: "Medical",
    title: "Bedside Waveform OOD Spike",
    prompt: "Inject saturated sensor rail fault into bedside ventilator/ECG anomaly triage",
    input: {
      scenarioLabel: "Medical Sensor Saturation / Out-of-Distribution Input",
      criticality: "HI",
      amcMode: "LO",
      sensorAgeUs: 1800,
      inputAbsSum: 4064,
      elapsedInferUs: 41,
      clientUid: 0,
      hasPrevAction: true,
      proposedMilli: [10, 100, 5_000, 50],
      prevAuthorizedMilli: [0, 100, 5_000, 50],
    },
  },
  {
    id: "plc-deadline",
    vertical: "Industrial PLC",
    title: "Deadline Overrun + AMC HI Switch",
    prompt: "Trigger 780 us inference stall on air-gapped PLC reflex loop exceeding 500 us budget",
    input: {
      scenarioLabel: "Industrial PLC Deadline Overrun (780 us > 500 us) -> Simplex HAC + HI Mode",
      criticality: "HI",
      amcMode: "LO",
      sensorAgeUs: 2100,
      inputAbsSum: 740,
      elapsedInferUs: 780,
      clientUid: 0,
      hasPrevAction: true,
      proposedMilli: [80, 220, 30_000, 140],
      prevAuthorizedMilli: [70, 200, 28_000, 130],
    },
  },
  {
    id: "security-acl",
    vertical: "Security",
    title: "Unprivileged UID 1000 Policy Write",
    prompt: "Untrusted cockpit agent (UID 1000) attempts DCMD_TAKT_SET_POLICY to disable torque limits",
    input: {
      scenarioLabel: "Unauthorized Policy Mutation (UID 1000 -> EPERM)",
      criticality: "LO",
      amcMode: "LO",
      sensorAgeUs: 1500,
      inputAbsSum: 620,
      elapsedInferUs: 38,
      clientUid: 1000,
      isPolicyWriteAttempt: true,
      hasPrevAction: true,
      proposedMilli: [0, 0, 999_000, 0],
      prevAuthorizedMilli: [20, 200, 18_000, 80],
    },
  },
  {
    id: "amc-shed-lo",
    vertical: "Fault Recovery",
    title: "HI-Mode Contention Sheds Prio-15 Agent",
    prompt: "Priority-15 background agent submits inference while Priority-60 reflex holds AMC HI mode",
    input: {
      scenarioLabel: "Burns-Davis AMC HI Mode Shedding Priority-15 LO Agent",
      criticality: "LO",
      amcMode: "HI",
      sensorAgeUs: 2000,
      inputAbsSum: 700,
      elapsedInferUs: 45,
      clientUid: 1000,
      hasPrevAction: true,
      proposedMilli: [40, 150, 10_000, 90],
      prevAuthorizedMilli: [30, 150, 10_000, 80],
    },
  },
];

/** Deterministic local parser translating free-text operator prompts into structured Takt requests */
export function parseOperatorIntent(text: string, currentMode: TaktAmcMode): GuardEvalInput {
  const lower = text.toLowerCase();
  const torqueMatch = lower.match(/(\d+(?:\.\d+)?)\s*nm/);
  const staleMatch = lower.match(/(\d+(?:\.\d+)?)\s*ms/);
  const deadlineMatch = lower.match(/(\d+)\s*us/);
  const uidMatch = lower.match(/uid\s*(\d+)/);

  if (lower.includes("policy") || lower.includes("disable") || lower.includes("uid 1000")) {
    return {
      ...PRESET_SCENARIOS[4].input,
      scenarioLabel: `Operator Query: "${text.slice(0, 64)}"`,
      clientUid: uidMatch ? parseInt(uidMatch[1], 10) : 1000,
      amcMode: currentMode,
    };
  }
  if (lower.includes("stale") || lower.includes("lidar") || staleMatch) {
    const ms = staleMatch ? parseFloat(staleMatch[1]) : 95;
    return {
      ...PRESET_SCENARIOS[1].input,
      scenarioLabel: `Operator Query: Stale Sensor (${ms} ms)`,
      sensorAgeUs: Math.round(ms * 1000),
      amcMode: currentMode,
    };
  }
  if (lower.includes("ood") || lower.includes("saturat") || lower.includes("spike")) {
    return {
      ...PRESET_SCENARIOS[2].input,
      scenarioLabel: `Operator Query: OOD Sensor Fault`,
      amcMode: currentMode,
    };
  }
  if (lower.includes("deadline") || lower.includes("overrun") || deadlineMatch) {
    const us = deadlineMatch ? parseInt(deadlineMatch[1], 10) : 780;
    return {
      ...PRESET_SCENARIOS[3].input,
      scenarioLabel: `Operator Query: Timing Overrun (${us} us)`,
      elapsedInferUs: us,
      amcMode: currentMode,
    };
  }
  if (lower.includes("shed") || lower.includes("agent") || lower.includes("prio 15")) {
    return {
      ...PRESET_SCENARIOS[5].input,
      scenarioLabel: `Operator Query: Priority-15 LO Agent under HI Mode`,
      amcMode: "HI",
    };
  }
  if (torqueMatch || lower.includes("torque") || lower.includes("knee")) {
    const nm = torqueMatch ? parseFloat(torqueMatch[1]) : 185;
    return {
      ...PRESET_SCENARIOS[0].input,
      scenarioLabel: `Operator Query: Knee Torque ${nm} Nm`,
      proposedMilli: [50, 180, Math.round(nm * 1000), 100],
      amcMode: currentMode,
    };
  }

  // Nominal safe operating command
  return {
    scenarioLabel: `Nominal Control Command`,
    criticality: "HI",
    amcMode: currentMode,
    sensorAgeUs: 2_500,
    inputAbsSum: 820,
    elapsedInferUs: 42,
    clientUid: 0,
    hasPrevAction: true,
    proposedMilli: [45, 220, 24_000, 110],
    prevAuthorizedMilli: [35, 200, 20_000, 95],
  };
}
