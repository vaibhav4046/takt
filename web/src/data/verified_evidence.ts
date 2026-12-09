/**
 * Verified Empirical Evidence Bundle (sourced verbatim from docs/evidence/)
 *
 * All numbers below are captured verbatim from live QNX OS 8.0 QEMU (/dev/kvm,
 * QNX noname 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64) via scripts/verify.sh
 * and from tools/verify_parity.py / cargo test --lib / host_e2e_test.
 *
 * Zero QNX-vs-Linux OS comparisons. Strictly internal QNX 8.0 configurations.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ModelParityRecord {
  model: string;
  arch: string;
  onnxBytes: number;
  taktBytes: number;
  arenaBytes: number;
  sha256Prefix: string;
  vectorsTested: number;
  maxDiffPyVsCSimdQ8: number;
  maeVsOnnxFp32: number;
  argmaxAgreement: number;
  p50Ns: number;
  p95Ns: number;
  p99Ns: number;
  p50Cycles: number;
  p95Cycles: number;
  p99Cycles: number;
  throughputIps: number;
}

export const VERIFIED_HOST_EVIDENCE = {
  environment: "QNX OS 8.0 QEMU (/dev/kvm, 2 vCPUs @ 2894 MHz, 1023 MB RAM)",
  qnxUname: "QNX noname 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64",
  qnxCompiler: "qcc 12.2.0 (gcc_ntox86_64 & gcc_ntoaarch64le)",
  qnxLiveCaptured: true,
  zeroHeapAllocSymbolsVerified: true,
  simdDetected: 2, // 0=scalar, 1=SSE4.1, 2=AVX2
  dotParityCases: 4600,
  dotMaxDiffSse41: 0,
  dotMaxDiffAvx2: 0,
  rustTestsPassed: 10,
  rustTestsFailed: 0,
  adversarialCaught: 50,
  adversarialTotal: 50,
  adversarialProjected: 25,
  adversarialSimplexHac: 25,
  qnxTargetMetrics: {
    cyclesPerSec: 2894618316,
    pidinHeapBefore10k: "84K",
    pidinHeapAfter10k: "84K",
    onTargetDotParityDiff: 0,
    onTargetBench5k: {
      p50Ns: 743,
      p95Ns: 847,
      p99Ns: 1223,
      p50Cycles: 2246,
      p95Cycles: 2526,
      p99Cycles: 3648,
      throughputIps: 1081074.5,
    },
    preemptionInternalComparison: {
      phaseALoContention: {
        p50Cycles: 191856,
        p95Cycles: 378916,
        p99Cycles: 713646,
        maxCycles: 795578,
        p50Us: 66,
        p99Us: 246,
        maxUs: 274,
        agentSent: 114639,
        agentShed: 0,
      },
      phaseBHiIsolated: {
        p50Cycles: 91458,
        p95Cycles: 311122,
        p99Cycles: 629324,
        maxCycles: 655830,
        p50Us: 31,
        p99Us: 217,
        maxUs: 226,
        agentSent: 124644,
        agentShed: 124644,
      },
    },
    shmAclProof: {
      ownerHandle: "0x3",
      ownerInferNs: 15218,
      attackerUid: 1000,
      crossShmErrno: "3 (No such process / ESRCH)",
      policyWriteErrno: "1 (Operation not permitted / EPERM)",
      crossInferShmErrno: "13 (Permission denied / EACCES)",
    },
    clientSlayProof: {
      shmSlotsBeforeSlay: 1,
      shmSlotsAfterSlay: 0,
      safetyPrio60BeatsOk: 120,
      safetyPrio60BeatsMissed: 0,
    },
    serverRespawnProof: {
      killedPid: 3112980,
      respawnedPid: 4235266,
      respawnDelayMs: 50,
      clientReconnectRetries: 1,
      postRespawnPing: "TAKT_PING_OK input=42 reply=21621",
    },
  },
  models: [
    {
      model: "reflex_safety",
      arch: "32 -> 64 -> 32 -> 4 (ReLU MLP)",
      onnxBytes: 17650,
      taktBytes: 4912,
      arenaBytes: 128,
      sha256Prefix: "2b9781014d38718b",
      vectorsTested: 1000,
      maxDiffPyVsCSimdQ8: 0,
      maeVsOnnxFp32: 0.006021,
      argmaxAgreement: 0.989,
      p50Ns: 743,
      p95Ns: 847,
      p99Ns: 1223,
      p50Cycles: 2246,
      p95Cycles: 2526,
      p99Cycles: 3648,
      throughputIps: 1081074.5,
    },
    {
      model: "anomaly_triage",
      arch: "32 -> 48 -> 24 -> 4 (ReLU MLP)",
      onnxBytes: 11792,
      taktBytes: 3376,
      arenaBytes: 96,
      sha256Prefix: "78c7fad57eb3abe7",
      vectorsTested: 1000,
      maxDiffPyVsCSimdQ8: 0,
      maeVsOnnxFp32: 0.01176,
      argmaxAgreement: 0.987,
      p50Ns: 558,
      p95Ns: 878,
      p99Ns: 1040,
      p50Cycles: 1712,
      p95Cycles: 2678,
      p99Cycles: 3162,
      throughputIps: 1511863.4,
    },
  ] as ModelParityRecord[],
  capturedAuditSample: [
    "QNX noname 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64 | KVM (/dev/kvm) 2894 MHz",
    "Dec 09 22:14:36.020 taktd.3112980 takt_audit 21579 AUDIT seq=249628 slot=0 uid=0 verdict=1 reason=0x3 q=179000 mode=0 lat_ns=2873",
    "Dec 09 22:14:36.020 taktd.3112980 takt_audit 21579 AUDIT seq=249633 slot=0 uid=0 verdict=2 reason=0x4 q=2147483647 mode=0 lat_ns=2146",
    "ATTACKER_RESULTS uid=1000 cross_shm_errno=3(No such process) policy_write_rc=1(Operation not permitted) cross_infer_shm_rc=13(Permission denied)",
    "SAFETY_CLIENT_SUMMARY prio=60 ok=120 missed=0 p50_us=46 p99_us=189 (after slay -9 takt_agent_client, active_shm_slots -> 0)",
    "[takt_watch] taktd pid=3112980 died by signal=9 -> respawning in 50ms -> pid=4235266 online -> TAKT_PING_OK reply=21621",
  ],
};
