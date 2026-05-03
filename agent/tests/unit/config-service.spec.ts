import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfigService } from "../../src/config/config-service.js";

function createTempConfigFile(content: string): string {
  const directory = mkdtempSync(join(tmpdir(), "mandatcli-config-"));
  writeFileSync(join(directory, "mandatcli.yml"), content, "utf8");
  return directory;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ConfigService", () => {
  it("loads a valid mandatcli.yml and caches the parsed config", () => {
    const configDir = createTempConfigFile(`version: 1.0.0
auth_token_env_var: MANDATCLI_AUTH_TOKEN
commands:
  - id: uptime
    name: Uptime
    icon: activity
    script: |
      node -e "process.stdout.write('up')"
    require_confirmation: false
    stream_output: true
    timeout_seconds: 5
`);

    vi.stubEnv("MANDATCLI_CONFIG_PATH", configDir);
    const service = new ConfigService();

    const first = service.getConfig();
    const second = service.getConfig();

    expect(first.version).toBe("1.0.0");
    expect(first.commands).toHaveLength(1);
    expect(second).toBe(first);

    rmSync(configDir, { recursive: true, force: true });
  });

  it("rejects duplicate command ids", () => {
    const configDir = createTempConfigFile(`version: 1.0.0
auth_token_env_var: MANDATCLI_AUTH_TOKEN
commands:
  - id: duplicate
    name: First
    icon: activity
    script: "echo first"
    require_confirmation: false
    stream_output: true
  - id: duplicate
    name: Second
    icon: activity
    script: "echo second"
    require_confirmation: false
    stream_output: true
`);

    vi.stubEnv("MANDATCLI_CONFIG_PATH", configDir);
    const service = new ConfigService();

    expect(() => service.getConfig()).toThrow(/command id must be unique/);

    rmSync(configDir, { recursive: true, force: true });
  });
});
