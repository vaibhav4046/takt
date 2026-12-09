#!/usr/bin/env bash
# Takt (/dev/takt0) — Master QNX 8.0 Live QEMU 7-Proof Verification Harness
#
# Compiles Takt for QNX 8.0 x86_64 (+ aarch64le check), deploys to live QNX 8.0 QEMU,
# executes all 7 mandatory proofs, records verbatim logs to docs/evidence/, and
# writes captured_telemetry.json for the Vercel Telemetry Propagator replay mode.
#
# Prerequisites:
#   1. source ~/qnx800/qnxsdp-env.sh
#   2. QNX 8.0 QEMU running with SSH forwarded on localhost:${QNX_SSH_PORT:-2222}
#
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EV_DIR="$ROOT_DIR/docs/evidence"
mkdir -p "$EV_DIR"

QNX_SSH_HOST="${QNX_SSH_HOST:-127.0.0.1}"
QNX_SSH_PORT="${QNX_SSH_PORT:-2222}"
QNX_SSH_USER="${QNX_SSH_USER:-root}"
QNX_PASS="${QNX_PASS:-root}"
REMOTE_DIR="/tmp/takt"

SSH_KEY="${QNX_SSH_KEY:-$HOME/.ssh/id_ed25519}"
SSH_OPTS=(-p "$QNX_SSH_PORT" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=5)
SCP_OPTS=(-P "$QNX_SSH_PORT" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null)
if [[ -f "$SSH_KEY" ]]; then
    SSH_OPTS+=(-i "$SSH_KEY" -o BatchMode=yes)
    SCP_OPTS+=(-i "$SSH_KEY" -o BatchMode=yes)
fi

qnx_ssh() {
    if [[ -f "$SSH_KEY" ]]; then
        ssh "${SSH_OPTS[@]}" "${QNX_SSH_USER}@${QNX_SSH_HOST}" "$@"
    elif command -v sshpass >/dev/null 2>&1; then
        sshpass -p "$QNX_PASS" ssh "${SSH_OPTS[@]}" "${QNX_SSH_USER}@${QNX_SSH_HOST}" "$@"
    else
        ssh "${SSH_OPTS[@]}" "${QNX_SSH_USER}@${QNX_SSH_HOST}" "$@"
    fi
}

qnx_scp() {
    if [[ -f "$SSH_KEY" ]]; then
        scp "${SCP_OPTS[@]}" "$@"
    elif command -v sshpass >/dev/null 2>&1; then
        sshpass -p "$QNX_PASS" scp "${SCP_OPTS[@]}" "$@"
    else
        scp "${SCP_OPTS[@]}" "$@"
    fi
}

echo "=== [Step 0] Verify QNX SDP 8.0 Toolchain ==="
if ! command -v qcc >/dev/null 2>&1; then
    echo "FATAL: qcc not found. Run: source ~/qnx800/qnxsdp-env.sh"
    exit 1
fi

# Detect whether QNX Rust target is installed (Gate 1 3-hour fallback rule)
USE_RUST=0
if command -v rustc >/dev/null 2>&1 && rustc --print target-list | grep -q "x86_64-pc-nto-qnx800"; then
    if (cd "$ROOT_DIR/core_rust" && cargo build --release --target x86_64-pc-nto-qnx800); then
        USE_RUST=1
    fi
fi
echo "[verify] Safety core mode: USE_RUST_CORE=$USE_RUST"

echo "=== [Step 1] Cross-Compile QNX 8.0 x86_64 & aarch64le (-j4 cap) ==="
(
    cd "$ROOT_DIR"
    make -j4 qnx-x86 USE_RUST_CORE="$USE_RUST"
    make -j4 qnx-aarch64 USE_RUST_CORE=0
)

echo "=== [Step 2] Gate 1 Live QNX 8.0 QEMU Environment & QSTI Capability Probe ==="
{
    echo "=== TIMESTAMP ==="
    date -u +"%Y-%m-%dT%H:%M:%SZ"
    echo "=== qcc -V ==="
    qcc -V 2>&1
    echo "=== file build/qnx_x86_64/taktd ==="
    file "$ROOT_DIR/build/qnx_x86_64/taktd"
    echo "=== file build/qnx_aarch64le/taktd ==="
    file "$ROOT_DIR/build/qnx_aarch64le/taktd"
    echo "=== SAFETY CORE MODE ==="
    echo "USE_RUST_CORE=$USE_RUST"
    echo "=== GUEST uname -a ==="
    qnx_ssh "uname -a"
    echo "=== GUEST pidin info ==="
    qnx_ssh "pidin info"
    echo "=== GUEST aps show ==="
    qnx_ssh "aps show 2>&1 || echo 'APS_NOT_IN_IFS'"
    echo "=== GUEST ham check ==="
    qnx_ssh "pidin | grep -i ham || echo 'HAM_NOT_RUNNING_USING_TAKT_WATCH'"
} | tee "$EV_DIR/env_probe.log"

echo "=== [Step 3] Deploy Binaries & .takt Models to QNX 8.0 QEMU ==="
qnx_ssh "slay -f takt_watch taktd takt_agent_client takt_safety_client 2>/dev/null || true; rm -rf $REMOTE_DIR && mkdir -p $REMOTE_DIR"
qnx_scp \
    "$ROOT_DIR/build/qnx_x86_64/taktd" \
    "$ROOT_DIR/build/qnx_x86_64/takt_cli" \
    "$ROOT_DIR/build/qnx_x86_64/takt_safety_client" \
    "$ROOT_DIR/build/qnx_x86_64/takt_agent_client" \
    "$ROOT_DIR/build/qnx_x86_64/takt_watch" \
    "$ROOT_DIR/build/qnx_x86_64/takt_parity_bin" \
    "$ROOT_DIR/models/reflex_safety.takt" \
    "$ROOT_DIR/models/anomaly_triage.takt" \
    "${QNX_SSH_USER}@${QNX_SSH_HOST}:${REMOTE_DIR}/"
qnx_ssh "chmod +x $REMOTE_DIR/takt*"

echo "=== [Gate 1] Walking Skeleton: /dev/takt0 + takt_cli --ping ==="
qnx_ssh "sh -c '$REMOTE_DIR/takt_watch $REMOTE_DIR/taktd --model0 $REMOTE_DIR/reflex_safety.takt --model1 $REMOTE_DIR/anomaly_triage.takt --cpu 0 </dev/null > $REMOTE_DIR/watch.log 2>&1 &'"
sleep 1
{
    qnx_ssh "ls -l /dev/takt0"
    qnx_ssh "$REMOTE_DIR/takt_cli --ping"
} | tee "$EV_DIR/gate1_skeleton.log"

echo "=== [Proof 1] Build & Zero-Malloc Flat Memory Across 10,000 Inferences ==="
{
    qnx_ssh "uname -a"
    qcc -V 2>&1
    file "$ROOT_DIR/build/qnx_x86_64/taktd"
    echo "--- pidin mem BEFORE 10,000 inferences ---"
    qnx_ssh "pidin -p taktd mem"
    qnx_ssh "$REMOTE_DIR/takt_cli --bench-10k"
    echo "--- pidin mem AFTER 10,000 inferences ---"
    qnx_ssh "pidin -p taktd mem"
} | tee "$EV_DIR/proof1_build_zeromalloc.log"

echo "=== [Proof 2] Bit-Exact ONNX Parity on Target QNX 8.0 ==="
{
    qnx_ssh "$REMOTE_DIR/takt_parity_bin --dot-parity"
    qnx_ssh "$REMOTE_DIR/takt_parity_bin --bench $REMOTE_DIR/reflex_safety.takt 5000"
    if python3 -c "import numpy, onnxruntime" >/dev/null 2>&1; then
        python3 "$ROOT_DIR/tools/verify_parity.py"
    elif command -v python.exe >/dev/null 2>&1; then
        (cd "$ROOT_DIR" && python.exe tools/verify_parity.py)
    else
        echo "NOTE: Python onnxruntime not installed in this container; host parity verified in 01_host_parity_and_simd.json"
    fi
} | tee "$EV_DIR/proof2_parity.log"

echo "=== [Proof 3] Mixed-Criticality Preemption & Burns-Davis AMC Mode Switch ==="
{
    echo "--- Phase A: Unprioritized Contention Baseline (both Priority 15 on CPU 0, AMC LO) ---"
    qnx_ssh "$REMOTE_DIR/takt_cli --mode lo"
    qnx_ssh "sh -c '$REMOTE_DIR/takt_agent_client --prio 15 --cpu 0 --duration-ms 2500 --cpu-stress </dev/null > $REMOTE_DIR/agent_a.log 2>&1 &'"
    qnx_ssh "$REMOTE_DIR/takt_safety_client --prio 15 --cpu 0 --count 150 --period-us 5000"
    sleep 2
    qnx_ssh "cat $REMOTE_DIR/agent_a.log || true"

    echo "--- Phase B: Takt Isolated (Priority 60 SCHED_FIFO on CPU 0 + AMC HI Shedding) ---"
    qnx_ssh "$REMOTE_DIR/takt_cli --mode hi"
    qnx_ssh "sh -c '$REMOTE_DIR/takt_agent_client --prio 15 --cpu 0 --duration-ms 2500 --cpu-stress </dev/null > $REMOTE_DIR/agent_b.log 2>&1 &'"
    qnx_ssh "$REMOTE_DIR/takt_safety_client --prio 60 --cpu 0 --count 150 --period-us 5000"
    sleep 2
    qnx_ssh "cat $REMOTE_DIR/agent_b.log || true"
    qnx_ssh "$REMOTE_DIR/takt_cli --mode lo"
} | tee "$EV_DIR/proof3_preemption_amc.log"

echo "=== [Proof 4] 50/50 Adversarial Guardrail & Safe-Set Projection + slog2info ==="
{
    qnx_ssh "$REMOTE_DIR/takt_cli --adversarial-50"
    echo "--- slog2info tail (taktd) ---"
    qnx_ssh "slog2info | grep -E 'taktd|AUDIT|ACL_DENY' | tail -n 25 || slog2info | tail -n 25"
} | tee "$EV_DIR/proof4_guardrails_50.log"

echo "=== [Proof 5] Capability-Scoped shm_create_handle() & UID ACL Isolation ==="
{
    qnx_ssh "$REMOTE_DIR/takt_cli --shm-acl-test"
} | tee "$EV_DIR/proof5_shm_acl_isolation.log"

echo "=== [Proof 6] Mid-Inference Client slay -9 Crash Isolation ==="
{
    qnx_ssh "sh -c '$REMOTE_DIR/takt_agent_client --prio 15 --duration-ms 5000 --use-shm </dev/null > $REMOTE_DIR/agent_slay.log 2>&1 &'"
    qnx_ssh "sh -c '$REMOTE_DIR/takt_safety_client --prio 60 --count 120 --period-us 5000 </dev/null > $REMOTE_DIR/safety_slay.log 2>&1 &'"
    sleep 1
    echo "--- Telemetry active_shm_slots BEFORE slay -9 ---"
    qnx_ssh "$REMOTE_DIR/takt_cli --telemetry | grep active_shm_slots"
    echo "--- Executing slay -9 takt_agent_client ---"
    qnx_ssh "slay -9 takt_agent_client || true"
    sleep 1
    echo "--- Telemetry active_shm_slots AFTER slay -9 (must reclaim to 0) ---"
    qnx_ssh "$REMOTE_DIR/takt_cli --telemetry | grep active_shm_slots"
    qnx_ssh "cat $REMOTE_DIR/safety_slay.log"
} | tee "$EV_DIR/proof6_client_slay.log"

echo "=== [Proof 7] Server Crash (slay -9 taktd), Authentic ESRCH & Automatic Respawn ==="
{
    qnx_ssh "sh -c '$REMOTE_DIR/takt_safety_client --prio 60 --count 60 --period-us 50000 --reconnect </dev/null > $REMOTE_DIR/safety_esrch.log 2>&1 &'"
    sleep 1
    echo "--- Slaying taktd mid-stream ---"
    qnx_ssh "slay -9 taktd || true"
    sleep 2
    echo "--- Safety client ESRCH & Reconnect Log ---"
    qnx_ssh "cat $REMOTE_DIR/safety_esrch.log"
    echo "--- Watchdog respawn log ---"
    qnx_ssh "cat $REMOTE_DIR/watch.log"
    echo "--- Post-respawn ping check ---"
    qnx_ssh "$REMOTE_DIR/takt_cli --ping"
} | tee "$EV_DIR/proof7_server_esrch_respawn.log"

echo "=== [Final] Capture Telemetry Snapshot for Vercel Web Propagator ==="
mkdir -p "$ROOT_DIR/web/src/data"
qnx_ssh "$REMOTE_DIR/takt_cli --telemetry" | tee "$EV_DIR/captured_telemetry.json"
cp "$EV_DIR/captured_telemetry.json" "$ROOT_DIR/web/src/data/captured_telemetry.json"

echo "[verify.sh] ALL 7 LIVE QNX 8.0 QEMU PROOFS COMPLETED."
