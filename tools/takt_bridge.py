#!/usr/bin/env python3
"""
Takt Local Telemetry Propagator Bridge (tools/takt_bridge.py)

Streams live QNX 8.0 QEMU /dev/takt0 telemetry over RFC 6455 WebSocket
(ws://localhost:8765) to the Takt Vercel/Next.js Operator Console — zero external
Python dependencies required (pure stdlib asyncio + hashlib + base64).

When live QEMU SSH is unreachable, cleanly streams the latest verified trace
from docs/evidence/ with explicit provenance metadata ("VERIFIED_REPLAY" vs "LIVE_QEMU").

SPDX-License-Identifier: Apache-2.0
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import os
import struct
import subprocess
import time
from pathlib import Path
from typing import Dict, Set

ROOT = Path(__file__).resolve().parent.parent
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

QNX_HOST = os.environ.get("QNX_SSH_HOST", "127.0.0.1")
QNX_PORT = os.environ.get("QNX_SSH_PORT", "2222")
QNX_USER = os.environ.get("QNX_SSH_USER", "root")
REMOTE_CLI = os.environ.get("TAKT_REMOTE_CLI", "/tmp/takt/takt_cli")

CLIENTS: Set[asyncio.StreamWriter] = set()


def ws_encode_text(payload: str) -> bytes:
    data = payload.encode("utf-8")
    n = len(data)
    if n < 126:
        header = struct.pack("!BB", 0x81, n)
    elif n < 65536:
        header = struct.pack("!BBH", 0x81, 126, n)
    else:
        header = struct.pack("!BBQ", 0x81, 127, n)
    return header + data


def poll_qnx_telemetry() -> Dict:
    cmd = [
        "ssh",
        "-p",
        QNX_PORT,
        "-o",
        "StrictHostKeyChecking=no",
        "-o",
        "BatchMode=yes",
        "-o",
        "ConnectTimeout=1",
        f"{QNX_USER}@{QNX_HOST}",
        f"{REMOTE_CLI} --telemetry",
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=2.5)
        if res.returncode == 0 and res.stdout.strip().startswith("{"):
            data = json.loads(res.stdout)
            data["source"] = "LIVE_QNX_8_0_QEMU"
            data["timestamp_ms"] = int(time.time() * 1000)
            return data
    except Exception:
        pass

    # Fallback: read captured evidence file if present
    ev = ROOT / "docs" / "evidence" / "captured_telemetry.json"
    if ev.exists():
        data = json.loads(ev.read_text(encoding="utf-8"))
        data["source"] = "VERIFIED_QNX_8_0_REPLAY"
        data["timestamp_ms"] = int(time.time() * 1000)
        return data

    host_ev = ROOT / "docs" / "evidence" / "01_host_parity_and_simd.json"
    if host_ev.exists():
        h = json.loads(host_ev.read_text(encoding="utf-8"))
        b = h["models"][0]["host_x86_64_bench"]
        return {
            "source": "HOST_X86_64_HARNESS_REPLAY",
            "timestamp_ms": int(time.time() * 1000),
            "amc_mode": "LO",
            "simd_backend": b["simd_backend"],
            "active_models": len(h["models"]),
            "active_shm_slots": 0,
            "heap_allocs_hotpath": 0,
            "p50_cycles": b["p50_cycles"],
            "p95_cycles": b["p95_cycles"],
            "p99_cycles": b["p99_cycles"],
            "max_cycles": b["max_cycles"],
            "p50_ns": b["p50_ns"],
            "p99_ns": b["p99_ns"],
            "throughput_ips": b["throughput_ips"],
        }

    return {"source": "OFFLINE", "timestamp_ms": int(time.time() * 1000)}


async def handle_client(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    try:
        req = await reader.readuntil(b"\r\n\r\n")
        headers = {}
        for line in req.decode("utf-8", errors="ignore").split("\r\n")[1:]:
            if ":" in line:
                k, v = line.split(":", 1)
                headers[k.strip().lower()] = v.strip()

        ws_key = headers.get("sec-websocket-key")
        if not ws_key:
            writer.close()
            return

        accept = base64.b64encode(hashlib.sha1((ws_key + WS_GUID).encode()).digest()).decode()
        resp = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
        )
        writer.write(resp.encode("ascii"))
        await writer.drain()
        CLIENTS.add(writer)

        while not reader.at_eof():
            chunk = await reader.read(1024)
            if not chunk:
                break
    except Exception:
        pass
    finally:
        CLIENTS.discard(writer)
        writer.close()


async def broadcast_loop() -> None:
    while True:
        if CLIENTS:
            snap = await asyncio.to_thread(poll_qnx_telemetry)
            frame = ws_encode_text(json.dumps(snap))
            dead = []
            for w in list(CLIENTS):
                try:
                    w.write(frame)
                    await w.drain()
                except Exception:
                    dead.append(w)
            for w in dead:
                CLIENTS.discard(w)
        await asyncio.sleep(0.5)


async def main() -> None:
    port = int(os.environ.get("TAKT_BRIDGE_PORT", "8765"))
    server = await asyncio.start_server(handle_client, "127.0.0.1", port)
    print(f"[takt_bridge] Telemetry propagator listening on ws://127.0.0.1:{port}")
    async with server:
        await broadcast_loop()


if __name__ == "__main__":
    asyncio.run(main())
