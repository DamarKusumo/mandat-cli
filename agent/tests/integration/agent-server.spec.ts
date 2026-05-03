import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { createAgentServer } from "../../src/index.js";

const stubConfigService = {
  getConfig: () => ({
  version: "1.0.0",
  auth_token_env_var: "MANDATCLI_AUTH_TOKEN",
    commands: [
      {
        id: "integration_echo",
        name: "Integration Echo",
        icon: "activity",
        script:
          process.platform === "win32"
            ? "powershell -NoProfile -Command \"[Console]::Out.Write('integration-ok')\""
            : "sh -lc \"printf integration-ok\"",
        require_confirmation: false,
        stream_output: true,
        timeout_seconds: 5,
      },
    ],
  }),
};

describe("Agent server integration", () => {
  let server: ReturnType<typeof createAgentServer>["server"];
  let websocketServer: ReturnType<typeof createAgentServer>["wss"];
  let baseUrl: string;

  beforeAll(async () => {
    vi.stubEnv("MANDATCLI_AUTH_TOKEN", "integration-token");

    const handle = createAgentServer(stubConfigService as never);
    server = handle.server;
    websocketServer = handle.wss;

    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const address = server.address();
        if (address && typeof address === "object") {
          baseUrl = `http://127.0.0.1:${address.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    websocketServer.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    vi.unstubAllEnvs();
  });

  it("serves authenticated REST endpoints", async () => {
    const response = await fetch(`${baseUrl}/api/commands`, {
      headers: {
        Origin: "http://localhost:3000",
        Authorization: "Bearer integration-token",
      },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:3000");
    const payload = (await response.json()) as { commands: Array<{ id: string }> };
    expect(payload.commands).toHaveLength(1);
    expect(payload.commands[0]?.id).toBe("integration_echo");
  });

  it("answers cors preflight for browser clients", async () => {
    const response = await fetch(`${baseUrl}/api/commands`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:3000",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:3000");
    expect(response.headers.get("access-control-allow-headers")).toContain("Authorization");
  });

  it("streams WebSocket execution events", async () => {
    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(`${baseUrl.replace("http", "ws")}/ws?token=integration-token`);
      const messages: Array<Record<string, unknown>> = [];
      const timeout = setTimeout(() => {
        socket.terminate();
        reject(new Error("timed out waiting for websocket events"));
      }, 10_000);

      socket.on("open", () => {
        socket.send(
          JSON.stringify({
            event: "execute_command",
            execution_id: "integration-1",
            timestamp: new Date().toISOString(),
            command_id: "integration_echo",
          }),
        );
      });

      socket.on("message", (data) => {
        const message = JSON.parse(String(data)) as Record<string, unknown>;
        messages.push(message);

        if (message.event === "execution_finished") {
          try {
            expect(messages.some((entry) => entry.event === "stream_chunk")).toBe(true);
            expect(message.success).toBe(true);
            clearTimeout(timeout);
            socket.close();
            resolve();
          } catch (error) {
            clearTimeout(timeout);
            socket.terminate();
            reject(error);
          }
        }
      });

      socket.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  });

  it("rejects invalid websocket payloads and unknown commands", async () => {
    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(`${baseUrl.replace("http", "ws")}/ws?token=integration-token`);

      socket.on("open", () => {
        socket.send("not-json");
      });

      socket.on("message", (data) => {
        try {
          expect(String(data)).toContain("invalid_json");
          socket.close();
          resolve();
        } catch (error) {
          socket.terminate();
          reject(error);
        }
      });

      socket.on("error", (error) => reject(error));
    });

    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(`${baseUrl.replace("http", "ws")}/ws?token=integration-token`);

      socket.on("open", () => {
        socket.send(
          JSON.stringify({
            event: "execute_command",
            execution_id: "integration-2",
            timestamp: new Date().toISOString(),
            command_id: "missing-command",
          }),
        );
      });

      socket.on("message", (data) => {
        try {
          expect(String(data)).toContain("unknown_command_id");
          socket.close();
          resolve();
        } catch (error) {
          socket.terminate();
          reject(error);
        }
      });

      socket.on("error", (error) => reject(error));
    });

    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(`${baseUrl.replace("http", "ws")}/ws?token=integration-token`);

      socket.on("open", () => {
        socket.send(
          JSON.stringify({
            event: "noop",
            execution_id: "integration-3",
            timestamp: new Date().toISOString(),
            command_id: "integration_echo",
          }),
        );
      });

      socket.on("message", (data) => {
        try {
          expect(String(data)).toContain("invalid_event");
          socket.close();
          resolve();
        } catch (error) {
          socket.terminate();
          reject(error);
        }
      });

      socket.on("error", (error) => reject(error));
    });
  });
});
