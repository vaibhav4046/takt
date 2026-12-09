#!/usr/bin/env bash
# Takt — QNX OS 8.0 QEMU Launcher (512-1024 MB RAM, KVM/TCG auto-detect, SIMD safe)
#
# Usage:
#   QNX_IMG=~/qnx800/qnx800-qsti-x86_64.img ./scripts/run_qemu.sh
#
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

QNX_IMG="${QNX_IMG:-}"
QNX_WORK="${QNX_WORK:-$HOME/qnx-qemu-work}"
QEMU_MEM="${QEMU_MEM:-1024M}"
QEMU_CPUS="${QEMU_CPUS:-2}"
SSH_PORT="${SSH_PORT:-2222}"

if ! command -v qemu-system-x86_64 >/dev/null 2>&1; then
    echo "ERROR: qemu-system-x86_64 not installed. Run: sudo apt-get install -y qemu-system-x86"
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

# Auto-discover mkqnximage QEMU build (output/disk-qemu.vmdk + output/ifs.bin)
if [[ -z "$QNX_IMG" && -f "$QNX_WORK/output/disk-qemu.vmdk" && -f "$QNX_WORK/output/ifs.bin" ]]; then
    echo "[run_qemu] Booting mkqnximage QNX 8.0 target ($QNX_WORK/output, mem=$QEMU_MEM, smp=$QEMU_CPUS, cpu=$CPU_MODEL, ssh=localhost:$SSH_PORT)"
    exec qemu-system-x86_64 \
        "${ACCEL_ARGS[@]}" \
        -cpu "$CPU_MODEL" \
        -smp "$QEMU_CPUS" \
        -m "$QEMU_MEM" \
        -drive "file=$QNX_WORK/output/disk-qemu.vmdk,if=ide,id=drv0" \
        -kernel "$QNX_WORK/output/ifs.bin" \
        -netdev "user,id=net0,hostfwd=tcp::${SSH_PORT}-:22" \
        -device virtio-net-pci,netdev=net0 \
        -object rng-random,filename=/dev/urandom,id=rng0 \
        -device virtio-rng-pci,rng=rng0 \
        -nographic
fi

# Auto-discover official QNX SDP 8.0 Quick Start disk image
if [[ -z "$QNX_IMG" ]]; then
    for cand in \
        "$HOME/qnx800/images/qemu/qemu/qnx800-x86_64.img" \
        "$HOME/qnx800/images/qemu/qnx800-x86_64.img" \
        "$HOME/qnx800/qsti/qnx800-x86_64.img"; do
        if [[ -f "$cand" ]]; then
            QNX_IMG="$cand"
            break
        fi
    done
fi

if [[ -z "$QNX_IMG" || ! -f "$QNX_IMG" ]]; then
    echo "ERROR: QNX 8.0 QEMU image not found."
    echo "Build one with: source ~/qnx800/qnxsdp-env.sh && mkdir -p ~/qnx-qemu-work && cd ~/qnx-qemu-work && mkqnximage --type=qemu --arch=x86_64 --ssh-ident=~/.ssh/id_ed25519.pub --build --noprompt"
    exit 1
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
