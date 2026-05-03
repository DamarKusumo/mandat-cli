# MandatCLI Architecture Context

This repository is spec-driven. Implementation MUST follow contract files in `specs/`.

## Source of Truth

# JSON Schema: `specs/mandatcli-schema.json`
- REST Contract: `specs/openapi.yaml`
- WebSocket Contract: `specs/asyncapi.yaml`

## Core Rules

1. Authentication uses `Authorization: Bearer <token>`.
2. Token value is loaded from environment variable whose name is defined by `auth_token_env_var` in `mandatcli.yml`.
3. Agent executes only command IDs defined in `mandatcli.yml` (strict allowlist).
4. Do not allow arbitrary shell command execution from client payload.
5. Stream output only through WebSocket event envelope:
   - `stream_chunk`
   - `execution_finished`
6. All responses and events must be schema-compatible with API specs.

## Security Constraints

- Never log bearer token values.
- Reject missing/invalid auth with HTTP 401.
- Validate `mandatcli.yml` before exposing commands.
- Disallow extra unknown config keys when parsing `mandatcli.yml`.

## Delivery Stages

- Stage 1: Spec files and architecture docs.
- Stage 2: Agent daemon (REST + WS + execution).
- Stage 3: Mobile PWA controller.
- Stage 4: Installer, MCP foundation, reverse proxy guidance.
