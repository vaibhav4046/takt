#!/usr/bin/env bash
# Takt — Headless QNX SDP 8.0 Installer Helper (WSL2 Ubuntu-24.04)
#
# Prerequisites (requires your personal free myQNX account + QNX Everywhere license):
#   1. Register free at https://qnx.software/en/developers/get-started/qnx-everywhere
#   2. Download QNX Software Center for Linux Hosts (qnx-setup-*-linux.run) to Windows Downloads
#   3. Run:
#      QNX_USER="you@email.com" QNX_PASSWORD="***" LICENSE_KEY="XXXXX-..." \
#        ./scripts/install_qnx800_headless.sh
#
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

QSC_DIR="${QSC_DIR:-$HOME/qnx}"
SDP_DEST="${SDP_DEST:-$HOME/qnx800}"

RUN_FILE="${1:-}"
if [[ -z "$RUN_FILE" ]]; then
    RUN_FILE="$(ls -t /mnt/c/Users/*/Downloads/qnx-setup*linux*.run "$HOME"/Downloads/qnx-setup*linux*.run 2>/dev/null | head -n 1 || true)"
fi

if [[ -z "$RUN_FILE" || ! -f "$RUN_FILE" ]]; then
    echo "ERROR: QNX Software Center Linux installer (qnx-setup-*-linux.run) not found."
    echo "Download it from https://qnx.software/en/developers/get-started/qnx-everywhere (myQNX login required)."
    exit 1
fi

if [[ -z "${QNX_USER:-}" || -z "${QNX_PASSWORD:-}" || -z "${LICENSE_KEY:-}" ]]; then
    echo "ERROR: Export QNX_USER, QNX_PASSWORD, and LICENSE_KEY before running."
    exit 1
fi

mkdir -p "$QSC_DIR" "$SDP_DEST"
chmod +x "$RUN_FILE" || true
echo "[qnx-install] Extracting $RUN_FILE -> $QSC_DIR"
cp "$RUN_FILE" "$QSC_DIR/qsc-installer.run"
chmod +x "$QSC_DIR/qsc-installer.run"
"$QSC_DIR/qsc-installer.run" --tar xvf -C "$QSC_DIR"

CLT="$QSC_DIR/qnxsoftwarecenter/qnxsoftwarecenter_clt"
if [[ ! -x "$CLT" ]]; then
    CLT="$(find "$QSC_DIR" -maxdepth 4 -name "qnxsoftwarecenter_clt" | head -n 1)"
fi

echo "[qnx-install] Registering QNX Everywhere license key..."
"$CLT" -myqnx.user "$QNX_USER" -myqnx.password "$QNX_PASSWORD" -addLicenseKey "$LICENSE_KEY"

echo "[qnx-install] Installing QNX SDP 8.0 (com.qnx.qnx800) into $SDP_DEST..."
"$CLT" -myqnx.user "$QNX_USER" -myqnx.password "$QNX_PASSWORD" \
    -installBaseline com.qnx.qnx800 -destination "$SDP_DEST" -cleanInstall

echo "[qnx-install] Installing QNX 8.0 Quick Start Target Image for QEMU (com.qnx.qnx800.quickstart.qemu)..."
"$CLT" -myqnx.user "$QNX_USER" -myqnx.password "$QNX_PASSWORD" \
    -installPackage com.qnx.qnx800.quickstart.qemu -destination "$SDP_DEST" || \
    echo "[qnx-install] Note: QSTI optional; you can also generate a QEMU VM with: mkqnximage --type=qemu --arch=x86_64 --build --run"

echo "[qnx-install] Installed. Run: source $SDP_DEST/qnxsdp-env.sh && qcc -V"
