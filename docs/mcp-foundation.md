# MCP Foundation

MandatCLI Agent reserves MCP-compatible routing under `/api/mcp` for future AI integrations.

## Current Scope (safe read-only)

- `GET /api/mcp/capabilities`

This endpoint advertises non-destructive capabilities such as reading available commands and system status.

## Future Scope

- Tool invocation with strict allowlist.
- Fine-grained auth scopes for AI clients.
- Audit logging for all MCP tool calls.
