import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startAgentServer } from "../../src/index.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("startAgentServer", () => {
  it("starts and resolves a server instance", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mandatcli-start-"));
    writeFileSync(
      join(tempDir, "mandatcli.yml"),
      `version: 1.0.0
auth_token_env_var: MANDATCLI_AUTH_TOKEN
commands:
  - id: start_server
    name: Start Server
    icon: activity
    script: node -e process.stdout.write('started')
    require_confirmation: false
    stream_output: true
    timeout_seconds: 5
`,
      "utf8",
    );

    vi.stubEnv("MANDATCLI_CONFIG_PATH", tempDir);
    vi.stubEnv("MANDATCLI_AUTH_TOKEN", "start-token");

    const server = await startAgentServer(0);
    const address = server.address();

    expect(address).toBeTruthy();

    await new Promise<void>((resolve) => server.close(() => resolve()));
    rmSync(tempDir, { recursive: true, force: true });
  });
});
