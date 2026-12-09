#!/usr/bin/env bash
# Takt — QNX OS 8.0 QEMU Launcher (512-1024 MB RAM, KVM/TCG auto-detect, SIMD safe)
#
# Usage:
#   QNX_IMG=~/qnx800/qnx800-qsti-x86_64.img ./scripts/run_qemu.sh
#
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

QNX_IMG="${QNX_IMG:-}"
QEMU_MEM="${QEMU_MEM:-1024M}"
QEMU_CPUS="${QEMU_CPUS:-2}"
SSH_PORT="${SSH_PORT:-2222}"

if ! command -v qemu-system-x86_64 >/dev/null 2>&1; then
    echo "ERROR: qemu-system-x86_64 not installed. Run: sudo apt-get install -y qemu-system-x86"
    exit 1
fi

# Auto-discover official QNX SDP 8.0 Quick Start image (~/qnx800/images/qemu/) or mkqnximage output
if [[ -z "$QNX_IMG" ]]; then
    for cand in \
        "$HOME/qnx800/images/qemu/qemu/qnx800-x86_64.img" \
        "$HOME/qnx800/images/qemu/qnx800-x86_64.img" \
        "$HOME/qnx800/qsti/qnx800-x86_64.img" \
        "$HOME/qnx-qemu-work/output/disk-qemu.vmdk"; do
        if [[ -f "$cand" ]]; then
            QNX_IMG="$cand"
            break
        fi
    done
fi

if [[ -z "$QNX_IMG" || ! -f "$QNX_IMG" ]]; then
    if command -v mkqnximage >/dev/null 2>&1; then
        echo "[run_qemu] No pre-unpacked QSTI image found; building & booting via official QNX SDP 8.0 mkqnximage..."
        mkdir -p "$HOME/qnx-qemu-work"
        cd "$HOME/qnx-qemu-work"
        exec mkqnximage --type=qemu --arch=x86_64 --build --run
    fi
    echo "ERROR: QNX 8.0 QEMU image not found."
    echo "Option A (Official QSTI): Install com.qnx.qnx800.quickstart.qemu, run ~/qnx800/images/qemu/unpack_qemu_image.sh"
    echo "Option B (Official mkqnximage): source ~/qnx800/qnxsdp-env.sh && mkqnximage --type=qemu --arch=x86_64 --build --run"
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
