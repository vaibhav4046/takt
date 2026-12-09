#!/usr/bin/env python3
"""
Takt Local Telemetry Propagator Bridge (tools/takt_bridge.py)

Streams live QNX 8.0 QEMU /dev/takt0 telemetry + 24/7 cron status over RFC 6455 WebSocket
(ws://127.0.0.1:8765) to the Takt Operator Console and accepts bi-directional operator commands
(SET_POLICY, FORCE_MODE, RUN_CRON) with zero external Python dependencies.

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
import sys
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


def ws_decode_client_frame(raw: bytes) -> str | None:
    if len(raw) < 2:
        return None
    opcode = raw[0] & 0x0F
    if opcode == 0x8:
        return None
    masked = (raw[1] & 0x80) != 0
    length = raw[1] & 0x7F
    idx = 2
    if length == 126 and len(raw) >= 4:
        length = struct.unpack("!H", raw[2:4])[0]
        idx = 4
    elif length == 127 and len(raw) >= 10:
        length = struct.unpack("!Q", raw[2:10])[0]
        idx = 10
    if masked and len(raw) >= idx + 4 + length:
        mask = raw[idx : idx + 4]
        payload = bytearray(raw[idx + 4 : idx + 4 + length])
        for i in range(length):
            payload[i] ^= mask[i % 4]
        return payload.decode("utf-8", errors="ignore")
    if not masked and len(raw) >= idx + length:
        return raw[idx : idx + length].decode("utf-8", errors="ignore")
    return None


def _run_ssh(cmd_str: str) -> subprocess.CompletedProcess | None:
    try:
        return subprocess.run(
            [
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
                cmd_str,
            ],
            capture_output=True,
            text=True,
            timeout=2.5,
        )
    except Exception:
        return None


def poll_qnx_telemetry() -> Dict:
    res = _run_ssh(f"{REMOTE_CLI} --telemetry")
    payload: Dict = {}
    if res and res.returncode == 0 and res.stdout.strip().startswith("{"):
        payload = json.loads(res.stdout)
        payload["source"] = "LIVE_QNX_8_0_QEMU"
    else:
        ev = ROOT / "docs" / "evidence" / "captured_telemetry.json"
        if ev.exists():
            payload = json.loads(ev.read_text(encoding="utf-8"))
            payload["source"] = "VERIFIED_QNX_8_0_REPLAY"
        else:
            payload = {"source": "OFFLINE"}

    payload["timestamp_ms"] = int(time.time() * 1000)
    cron_file = ROOT / "docs" / "evidence" / "cron_history.json"
    if cron_file.exists():
        try:
            payload["cron_jobs"] = json.loads(cron_file.read_text(encoding="utf-8")).get("jobs", [])
        except Exception:
            pass
    return payload


def handle_operator_command(msg_text: str) -> None:
    try:
        cmd = json.loads(msg_text)
    except Exception:
        return
    ctype = cmd.get("type")
    if ctype == "RUN_CRON":
        job = str(cmd.get("job_id", "all"))
        subprocess.run(
            [sys.executable, str(ROOT / "tools" / "takt_cron.py"), "--once", "--job", job],
            capture_output=True,
            text=True,
            timeout=10,
        )
    elif ctype in ("SET_POLICY", "FORCE_MODE"):
        mode = str(cmd.get("amc_mode", "")).lower()
        if mode in ("lo", "hi"):
            _run_ssh(f"{REMOTE_CLI} --mode {mode}")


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
            chunk = await reader.read(2048)
            if not chunk:
                break
            decoded = ws_decode_client_frame(chunk)
            if decoded:
                await asyncio.to_thread(handle_operator_command, decoded)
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
