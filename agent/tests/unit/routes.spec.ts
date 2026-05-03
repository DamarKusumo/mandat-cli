import { describe, expect, it, vi, afterEach } from "vitest";
import { getMcpCapabilities } from "../../src/routes/mcp.js";

afterEach(() => {
  vi.restoreAllMocks();
});

function createResponseMock() {
  const response = {
    payload: undefined as unknown,
    json(body: unknown) {
      this.payload = body;
      return this;
    },
  };

  return response as { payload: unknown; json: (body: unknown) => unknown };
}

describe("route handlers", () => {
  it("returns MCP capabilities", () => {
    const response = createResponseMock();

    getMcpCapabilities({} as never, response as never);

    expect(response.payload).toEqual({
      server: "mandatcli-agent",
      protocol: "mcp-foundation-v1",
      tools: [
        { id: "list_commands", description: "Read allowed command definitions from mandatcli.yml" },
        { id: "get_system_status", description: "Read CPU and RAM status safely" },
      ],
    });
  });
});
