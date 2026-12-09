#!/usr/bin/env bash
# Takt — QNX HAM / takt_watch Supervisor Verification Helper
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

if pidin 2>/dev/null | grep -qi "ham"; then
    echo "[ham_watchdog] QNX High Availability Manager (ham) detected."
    echo "[ham_watchdog] Attach /dev/takt0 entity via ham_attach_self() or run takt_watch."
else
    echo "[ham_watchdog] QNX HAM not active in QSTI IFS -> starting takt_watch supervisor..."
    /tmp/takt/takt_watch /tmp/takt/taktd \
        --model0 /tmp/takt/reflex_safety.takt \
        --model1 /tmp/takt/anomaly_triage.takt &
    echo "[ham_watchdog] takt_watch PID=$!"
fi
