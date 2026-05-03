import { beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe("useMandatCLIStore and getActiveTarget", () => {
  it("initializes from environment variables", async () => {
    vi.stubEnv("NEXT_PUBLIC_MANDATCLI_BASE_URL", "https://mandatcli.example.com");
    vi.stubEnv("NEXT_PUBLIC_MANDATCLI_AUTH_TOKEN", "secret-token");

    const { useMandatCLIStore } = await import("../../src/lib/store");
    const state = useMandatCLIStore.getState();

    expect(state.targets).toHaveLength(1);
    expect(state.targets[0]).toEqual({
      id: "local",
      name: "Local Agent",
      baseUrl: "https://mandatcli.example.com",
      token: "secret-token",
    });
  });

  it("returns the active target or falls back to the first target", async () => {
    const { getActiveTarget } = await import("../../src/lib/store");

    const targets = [
      { id: "local", name: "Local Agent", baseUrl: "http://localhost:8787", token: "one" },
      { id: "remote", name: "Remote Agent", baseUrl: "https://remote.example.com", token: "two" },
    ];

    expect(
      getActiveTarget({
        targets,
        activeTargetId: "remote",
        setActiveTarget: vi.fn(),
      }),
    ).toEqual(targets[1]);

    expect(
      getActiveTarget({
        targets,
        activeTargetId: "missing",
        setActiveTarget: vi.fn(),
      }),
    ).toEqual(targets[0]);
  });
});
