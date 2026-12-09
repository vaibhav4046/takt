#!/usr/bin/env python3
"""
End-to-end verification test for mcp/takt_mcp_server.py over real MCP stdio transport.
Spawns the MCP server, lists and calls all 8 tools and reads all 3 resources.

SPDX-License-Identifier: Apache-2.0
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

ROOT = Path(__file__).resolve().parent.parent
SERVER_SCRIPT = ROOT / "mcp" / "takt_mcp_server.py"


async def run_suite() -> None:
    params = StdioServerParameters(
        command=sys.executable,
        args=[str(SERVER_SCRIPT), "--transport", "stdio"],
        cwd=str(ROOT),
    )

    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()

            tools_resp = await session.list_tools()
            tool_names = {t.name for t in tools_resp.tools}
            expected_tools = {
                "takt_status",
                "takt_run_inference",
                "takt_set_policy",
                "takt_run_fault_drill",
                "takt_read_slog2",
                "takt_verify_onnx_parity",
                "takt_manage_cron",
                "takt_generate_policy_header",
            }
            missing_tools = expected_tools - tool_names
            assert not missing_tools, f"Missing tools: {missing_tools}"
            print(f"[test_mcp] Listed all {len(expected_tools)} MCP tools OK")

            calls = [
                ("takt_status", {}),
                ("takt_run_inference", {"model_id": "reflex_safety", "inputs": [60, 180, 185000, 120], "priority": 60, "sensor_age_ms": 4.0, "uid": 0}),
                ("takt_set_policy", {"max_torque_nm": 120, "max_sensor_age_ms": 20, "deadline_us": 500, "amc_mode": "LO"}),
                ("takt_run_fault_drill", {"drill_type": "stale_lidar"}),
                ("takt_read_slog2", {"limit": 5}),
                ("takt_verify_onnx_parity", {}),
                ("takt_manage_cron", {"action": "status", "job_id": "all", "interval_sec": 30}),
                ("takt_generate_policy_header", {}),
            ]
            for name, args in calls:
                res = await session.call_tool(name, args)
                assert res.content and len(res.content) > 0, f"Empty output from {name}"
                text = getattr(res.content[0], "text", "")
                assert len(text) > 10, f"Unexpected short output from {name}: {text}"
                print(f"[test_mcp] Tool {name} OK ({len(text)} chars)")

            resources_resp = await session.list_resources()
            res_uris = {str(r.uri) for r in resources_resp.resources}
            expected_uris = {
                "takt://evidence/summary",
                "takt://abi/takt_abi.h",
                "takt://telemetry/latest",
            }
            missing_res = expected_uris - res_uris
            assert not missing_res, f"Missing resources: {missing_res}"

            for uri in sorted(expected_uris):
                rr = await session.read_resource(uri)
                assert rr.contents and len(rr.contents) > 0, f"Empty resource {uri}"
                print(f"[test_mcp] Resource {uri} OK")

    print("[test_mcp] ALL 8 MCP TOOLS AND 3 RESOURCES VERIFIED PASS")


if __name__ == "__main__":
    asyncio.run(run_suite())
