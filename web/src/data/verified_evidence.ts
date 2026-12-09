/**
 * Verified Empirical Evidence Bundle (sourced verbatim from docs/evidence/)
 *
 * ZERO fabricated QNX 8.0 QEMU measurements. All numbers below are captured
 * verbatim from tools/verify_parity.py, cargo test --lib, and host_e2e_test.
 * When scripts/verify.sh executes on live QNX 8.0 QEMU, it writes
 * captured_telemetry.json and updates qnxLiveCaptured = true.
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
  environment: "HOST_X86_64_WSL2_UBUNTU_24_04",
  compiler: "gcc 13.3.0 + rustc 1.98.1 + onnxruntime 1.24.4",
  qnxLiveCaptured: false,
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
      p50Ns: 784,
      p95Ns: 1072,
      p99Ns: 1353,
      p50Cycles: 2186,
      p95Cycles: 2980,
      p99Cycles: 3744,
      throughputIps: 1075596.5,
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
      p50Ns: 608,
      p95Ns: 713,
      p99Ns: 1030,
      p50Cycles: 1710,
      p95Cycles: 2002,
      p99Cycles: 2866,
      throughputIps: 1444904.8,
    },
  ] as ModelParityRecord[],
  capturedAuditSample: [
    "[takt_audit] AUDIT seq=1 slot=0 uid=0 verdict=1(PROJECTED) reason=0x101 q=70000 mode=0 lat_ns=7394",
    "[takt_audit] AUDIT seq=2 slot=0 uid=0 verdict=2(SIMPLEX_HAC) reason=0x4 q=2147483647 mode=0 lat_ns=2113",
    "[takt_audit] AUDIT seq=3 slot=0 uid=0 verdict=1(PROJECTED) reason=0x103 q=480 mode=0 lat_ns=1765",
    "[takt_audit] AUDIT seq=4 slot=0 uid=0 verdict=2(SIMPLEX_HAC) reason=0x8 q=2147483647 mode=0 lat_ns=2390",
    "[takt_audit] SHM_GRANT pid=4242 uid=0 slot=0 handle=0x109200000000",
    "[takt_audit] SHM_RECLAIM pid=4242 slot=0 handle=0x109200000000",
    "HOST_E2E_PASS caught=50/50 projected=25 simplex_hac=25 lo_shed=1 active_shm=0 simd=2",
  ],
};
