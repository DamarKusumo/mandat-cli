# Runbook

## Start Agent (development)

1. Open terminal in `agent/`.
2. Install dependencies: `npm install`.
3. Set token in environment:
   - PowerShell: `$env:MANDATCLI_AUTH_TOKEN = "change-me"`
4. Set config directory (if running from `agent/`):
   - PowerShell: `$env:MANDATCLI_CONFIG_PATH = ".."`
5. Run dev server: `npm run dev`

## Test REST

```bash
curl -H "Authorization: Bearer change-me" http://localhost:8787/api/system-status
curl -H "Authorization: Bearer change-me" http://localhost:8787/api/commands
```

## WebSocket Execute Example

Connect to:
- `ws://localhost:8787/ws?token=change-me`

Send:

```json
{
  "event": "execute_command",
  "execution_id": "demo-1",
  "timestamp": "2026-05-02T00:00:00.000Z",
  "command_id": "system_status"
}
```
