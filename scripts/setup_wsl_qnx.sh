#!/usr/bin/env bash
# Takt — WSL2 Ubuntu + QNX SDP 8.0 Preflight & Environment Check
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

echo "=== Takt QNX OS 8.0 Environment Preflight ==="

if [[ -z "${QNX_HOST:-}" || -z "${QNX_TARGET:-}" ]]; then
    for candidate in "$HOME/qnx800/qnxsdp-env.sh" "/opt/qnx800/qnxsdp-env.sh" "$HOME/qnx/qnxsdp-env.sh"; do
        if [[ -f "$candidate" ]]; then
            echo "[setup] Found $candidate — sourcing..."
            # shellcheck disable=SC1090
            source "$candidate"
            break
        fi
    done
fi

if ! command -v qcc >/dev/null 2>&1; then
    echo "ERROR: QNX SDP 8.0 (qcc) not found on PATH."
    echo ""
    echo "Install QNX SDP 8.0 free via QNX Everywhere:"
    echo "  1. Register at https://qnx.software/en/developers/get-started/qnx-everywhere"
    echo "  2. Install QNX SDP 8.0 + QNX Quick Start Target Image (QSTI) to ~/qnx800"
    echo "  3. Run: source ~/qnx800/qnxsdp-env.sh && qcc -V"
    exit 1
fi

echo "QNX_HOST   : $QNX_HOST"
echo "QNX_TARGET : $QNX_TARGET"
qcc -V
echo ""

for tool in qemu-system-x86_64 python3 rustc cargo node npm; do
    if command -v "$tool" >/dev/null 2>&1; then
        printf "%-20s: %s\n" "$tool" "$($tool --version 2>&1 | head -n 1)"
    else
        printf "%-20s: MISSING\n" "$tool"
    fi
done

if command -v rustc >/dev/null 2>&1; then
    echo ""
    echo "Rust QNX targets:"
    rustc --print target-list | grep qnx800 || echo "  (none in this rustc)"
fi

echo ""
echo "[setup] Preflight complete."
