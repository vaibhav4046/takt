#!/usr/bin/env bash
# Takt — QNX OS 8.0 QEMU Launcher (512-1024 MB RAM, KVM/TCG auto-detect, SIMD safe)
#
# Usage:
#   QNX_IMG=~/qnx800/qnx800-qsti-x86_64.img ./scripts/run_qemu.sh
#
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

QNX_IMG="${QNX_IMG:-$HOME/qnx800/qsti/qnx800-x86_64.img}"
QEMU_MEM="${QEMU_MEM:-1024M}"
QEMU_CPUS="${QEMU_CPUS:-2}"
SSH_PORT="${SSH_PORT:-2222}"

if ! command -v qemu-system-x86_64 >/dev/null 2>&1; then
    echo "ERROR: qemu-system-x86_64 not installed. Run: sudo apt-get install -y qemu-system-x86"
    exit 1
fi

if [[ ! -f "$QNX_IMG" ]]; then
    echo "ERROR: QNX 8.0 QSTI image not found at: $QNX_IMG"
    echo "Set QNX_IMG=/path/to/your/qnx800-qsti-x86_64.img and retry."
    exit 1
fi

ACCEL_ARGS=()
CPU_MODEL="Haswell"
if [[ -r /dev/kvm && -w /dev/kvm ]]; then
    echo "[run_qemu] KVM hardware acceleration AVAILABLE (/dev/kvm)"
    ACCEL_ARGS=(-enable-kvm)
    CPU_MODEL="host"
else
    echo "[run_qemu] /dev/kvm unavailable -> using TCG software emulation (-cpu max; CPUID dispatch prevents SIGILL)"
    ACCEL_ARGS=(-accel tcg)
    CPU_MODEL="max"
fi

echo "[run_qemu] Booting QNX 8.0 QEMU (mem=$QEMU_MEM, smp=$QEMU_CPUS, cpu=$CPU_MODEL, ssh=localhost:$SSH_PORT)"
exec qemu-system-x86_64 \
    "${ACCEL_ARGS[@]}" \
    -cpu "$CPU_MODEL" \
    -smp "$QEMU_CPUS" \
    -m "$QEMU_MEM" \
    -drive "file=$QNX_IMG,format=raw,if=ide" \
    -netdev "user,id=net0,hostfwd=tcp::${SSH_PORT}-:22" \
    -device e1000,netdev=net0 \
    -nographic
