import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import type { ConfigService } from "../../src/config/config-service.js";
import { authMiddleware, isAuthorizedWebSocket } from "../../src/middleware/auth.js";
import { executeCommand } from "../../src/services/executor.js";

function createResponseMock() {
  const response = {
    statusCode: 200,
    body: null as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };

  return response as unknown as Response & { statusCode: number; body: unknown };
}

describe("authMiddleware", () => {
  it("allows valid bearer tokens", () => {
    vi.stubEnv("MANDATCLI_AUTH_TOKEN", "secret-token");
    const configService = {
      getConfig: () => ({
        version: "1.0.0",
        auth_token_env_var: "MANDATCLI_AUTH_TOKEN",
        commands: [],
      }),
    } as ConfigService;

    const middleware = authMiddleware(configService);
    const request = {
      header: () => "Bearer secret-token",
    } as Request;
    const response = createResponseMock();
    const next = vi.fn() as NextFunction;

    middleware(request, response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response.statusCode).toBe(200);
  });

  it("rejects invalid bearer tokens", () => {
    vi.stubEnv("MANDATCLI_AUTH_TOKEN", "secret-token");
    const configService = {
      getConfig: () => ({
        version: "1.0.0",
        auth_token_env_var: "MANDATCLI_AUTH_TOKEN",
        commands: [],
      }),
    } as ConfigService;

    const middleware = authMiddleware(configService);
    const request = {
      header: () => "Bearer wrong-token",
    } as Request;
    const response = createResponseMock();
    const next = vi.fn() as NextFunction;

    middleware(request, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.statusCode).toBe(401);
    expect((response.body as { error: string }).error).toBe("unauthorized");
  });

  it("returns 500 when the expected env token is missing", () => {
    vi.stubEnv("MANDATCLI_AUTH_TOKEN", undefined);
    const configService = {
      getConfig: () => ({
        version: "1.0.0",
        auth_token_env_var: "MANDATCLI_AUTH_TOKEN",
        commands: [],
      }),
    } as ConfigService;

    const middleware = authMiddleware(configService);
    const request = {
      header: () => "Bearer secret-token",
    } as Request;
    const response = createResponseMock();
    const next = vi.fn() as NextFunction;

    middleware(request, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.statusCode).toBe(500);
    expect((response.body as { error: string }).error).toContain("missing server token");
  });

  it("rejects malformed authorization headers", () => {
    vi.stubEnv("MANDATCLI_AUTH_TOKEN", "secret-token");
    const configService = {
      getConfig: () => ({
        version: "1.0.0",
        auth_token_env_var: "MANDATCLI_AUTH_TOKEN",
        commands: [],
      }),
    } as ConfigService;

    const middleware = authMiddleware(configService);
    const request = {
      header: () => "Basic abc123",
    } as Request;
    const response = createResponseMock();
    const next = vi.fn() as NextFunction;

    middleware(request, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.statusCode).toBe(401);
  });
});

describe("WebSocket auth helpers", () => {
  it("accepts bearer header or token query value", () => {
    expect(isAuthorizedWebSocket("Bearer abc123", null, "abc123")).toBe(true);
    expect(isAuthorizedWebSocket(undefined, "abc123", "abc123")).toBe(true);
    expect(isAuthorizedWebSocket("Bearer wrong", null, "abc123")).toBe(false);
  });
});

describe("executeCommand", () => {
  it("streams stdout/stderr and reports success", async () => {
    const chunks: Array<{ stream: "stdout" | "stderr"; chunk: string }> = [];
    const script =
      process.platform === "win32"
        ? "powershell -NoProfile -Command \"[Console]::Out.Write('hello'); [Console]::Error.Write('warn')\""
        : 'sh -lc "printf hello; printf warn 1>&2"';

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("command did not finish")), 10_000);
      executeCommand(
        {
          id: "node-echo",
          name: "Node Echo",
          icon: "activity",
          script,
          require_confirmation: false,
          stream_output: true,
          timeout_seconds: 5,
        },
        {
          onChunk: (stream, chunk) => chunks.push({ stream, chunk }),
          onDone: (exitCode, success) => {
            clearTimeout(timeout);
            try {
              expect(exitCode).toBe(0);
              expect(success).toBe(true);
              expect(
                chunks.some((entry) => entry.stream === "stdout" && entry.chunk.includes("hello"))
              ).toBe(true);
              expect(
                chunks.some((entry) => entry.stream === "stderr" && entry.chunk.includes("warn"))
              ).toBe(true);
              resolve();
            } catch (error) {
              reject(error);
            }
          },
        }
      );
    });
  });

  it("suppresses chunk forwarding when stream_output is false", async () => {
    const chunks: Array<{ stream: "stdout" | "stderr"; chunk: string }> = [];
    const script =
      process.platform === "win32"
        ? "powershell -NoProfile -Command \"[Console]::Out.Write('hello'); [Console]::Error.Write('warn')\""
        : 'sh -lc "printf hello; printf warn 1>&2"';

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("command did not finish")), 10_000);
      executeCommand(
        {
          id: "node-echo",
          name: "Node Echo",
          icon: "activity",
          script,
          require_confirmation: false,
          stream_output: false,
          timeout_seconds: 5,
        },
        {
          onChunk: (stream, chunk) => chunks.push({ stream, chunk }),
          onDone: (exitCode, success) => {
            clearTimeout(timeout);
            try {
              expect(exitCode).toBe(0);
              expect(success).toBe(true);
              expect(chunks).toHaveLength(0);
              resolve();
            } catch (error) {
              reject(error);
            }
          },
        }
      );
    });
  });
});
