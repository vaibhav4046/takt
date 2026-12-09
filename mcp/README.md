# Takt Official MCP Server (`takt-mcp`)

Connects Claude Desktop, Claude Code, Anti-Gravity, Cursor, or any Model Context Protocol agent directly to **Takt (`/dev/takt0`)** policy authoring, verified QNX 8.0 telemetry, fault drills, `slog2` audits, and 24/7 proactive cron operations.

## Transports

- **`stdio` (local agent clients):**
  ```bash
  python mcp/takt_mcp_server.py
  ```
- **`streamable-http` (`http://127.0.0.1:8766/mcp`):**
  ```bash
  python mcp/takt_mcp_server.py --transport streamable-http --port 8766
  ```

## Ready-to-Paste Client Config (`mcp.json` / `claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "takt-qnx": {
      "command": "python",
      "args": ["C:/Users/lalwa/.gemini/antigravity/scratch/takt/mcp/takt_mcp_server.py"]
    }
  }
}
```

## Exposed Tools (8) & Resources (3)

- **Tools:** `takt_status`, `takt_run_inference`, `takt_set_policy`, `takt_run_fault_drill`, `takt_read_slog2`, `takt_verify_onnx_parity`, `takt_manage_cron`, `takt_generate_policy_header`.
- **Resources:** `takt://evidence/summary`, `takt://abi/takt_abi.h`, `takt://telemetry/latest`.

## Verification

```bash
python mcp/test_mcp.py
```
