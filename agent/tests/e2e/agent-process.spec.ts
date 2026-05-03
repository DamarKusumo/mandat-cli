import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";

async function getFreePort(): Promise<number> {
  const net = await import("node:net");
  const server = net.createServer();

  await new Promise<void>((resolvePromise) => {
    server.listen(0, resolvePromise);
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 8787;

  await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
  return port;
}

describe("Agent end-to-end process", () => {
  let childProcess: ReturnType<typeof spawn>;
  let baseUrl: string;

  beforeAll(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;

    childProcess = spawn(process.platform === "win32" ? "npm.cmd" : "npm", ["exec", "tsx", "src/index.ts"], {
      cwd: resolve(process.cwd(), "."),
      env: {
        ...process.env,
        MANDATCLI_CONFIG_PATH: resolve(process.cwd(), ".."),
        MANDATCLI_AUTH_TOKEN: "e2e-token",
        MANDATCLI_PORT: String(port),
      },
      shell: process.platform === "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });

    await new Promise<void>((resolvePromise, reject) => {
      const timeout = setTimeout(() => {
        childProcess.kill();
        reject(new Error("agent did not start in time"));
      }, 20_000);

      childProcess.stdout?.on("data", (chunk) => {
        if (String(chunk).includes("MandatCLI agent listening on :")) {
          clearTimeout(timeout);
          resolvePromise();
        }
      });

      childProcess.on("exit", (code) => {
        if (code !== null && code !== 0) {
          clearTimeout(timeout);
          reject(new Error(`agent exited early with code ${code}`));
        }
      });

      childProcess.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  });

  afterAll(async () => {
    childProcess?.kill();
    await once(childProcess, "exit").catch(() => undefined);
  });

  it(
    "exposes authenticated HTTP and WebSocket behavior from a real process",
    async () => {
    const response = await fetch(`${baseUrl}/api/system-status`, {
      headers: {
        Authorization: "Bearer e2e-token",
      },
    });

    expect(response.status).toBe(200);

    const ws = new WebSocket(`${baseUrl.replace("http", "ws")}/ws?token=e2e-token`);
    const messages: Array<Record<string, unknown>> = [];

    await new Promise<void>((resolvePromise, reject) => {
      const timeout = setTimeout(() => {
        ws.terminate();
        reject(new Error("timed out waiting for e2e websocket events"));
      }, 20_000);

      ws.on("open", () => {
        ws.send(
          JSON.stringify({
            event: "execute_command",
            execution_id: "e2e-1",
            timestamp: new Date().toISOString(),
            command_id: "check_memory",
          }),
        );
      });

      ws.on("message", (data) => {
        const message = JSON.parse(String(data)) as Record<string, unknown>;
        messages.push(message);

        if (message.event === "execution_finished") {
          try {
            expect(messages.some((entry) => entry.event === "stream_chunk")).toBe(true);
            expect(message.success).toBe(true);
            clearTimeout(timeout);
            ws.close();
            resolvePromise();
          } catch (error) {
            clearTimeout(timeout);
            ws.terminate();
            reject(error);
          }
        }
      });

      ws.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
    },
    20_000,
  );
});
