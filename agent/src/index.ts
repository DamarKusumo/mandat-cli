import 'dotenv/config';
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { URL } from "node:url";
import express from "express";
import { WebSocketServer } from "ws";
import { ConfigService } from "./config/config-service.js";
import { authMiddleware, isAuthorizedWebSocket } from "./middleware/auth.js";
import { getSystemStatus } from "./routes/system-status.js";
import { getCommands } from "./routes/commands.js";
import { getMcpCapabilities } from "./routes/mcp.js";
import { executeCommand } from "./services/executor.js";

interface WsExecuteEvent {
  event: "execute_command";
  execution_id?: string;
  command_id: string;
  timestamp?: string;
}

export interface AgentServerHandle {
  server: ReturnType<typeof createServer>;
  wss: WebSocketServer;
}

export function createAgentApp(configService = new ConfigService()) {
  const app = express();

  app.use(express.json());
  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && isAllowedDevOrigin(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization,Content-Type");
      res.setHeader("Access-Control-Max-Age", "86400");
      res.setHeader("Vary", "Origin");
    }

    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }

    next();
  });
  app.use(authMiddleware(configService));

  app.get("/api/system-status", getSystemStatus);
  app.get("/api/commands", getCommands(configService));
  app.get("/api/mcp/capabilities", getMcpCapabilities);

  return { app, configService };
}

function isAllowedDevOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1")
    );
  } catch {
    return false;
  }
}

export function createAgentServer(configService = new ConfigService(), _port = Number(process.env.MANDATCLI_PORT ?? 8787)): AgentServerHandle {
  const { app } = createAgentApp(configService);
  const server = createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    try {
      const config = configService.getConfig();
      const expectedToken = process.env[config.auth_token_env_var];

      if (!expectedToken) {
        socket.write("HTTP/1.1 500 Internal Server Error\r\n\r\n");
        socket.destroy();
        return;
      }

      const requestUrl = new URL(request.url ?? "/ws", `http://${request.headers.host ?? "localhost"}`);
      const tokenFromQuery = requestUrl.searchParams.get("token");
      const authorized = isAuthorizedWebSocket(request.headers.authorization, tokenFromQuery, expectedToken);

      if (!authorized) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }

      if (requestUrl.pathname !== "/ws") {
        socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } catch {
      socket.write("HTTP/1.1 500 Internal Server Error\r\n\r\n");
      socket.destroy();
    }
  });

  wss.on("connection", (ws) => {
    ws.on("message", (data) => {
      let payload: WsExecuteEvent;

      try {
        payload = JSON.parse(String(data)) as WsExecuteEvent;
      } catch {
        ws.send(JSON.stringify({ error: "invalid_json" }));
        return;
      }

      if (payload.event !== "execute_command" || !payload.command_id) {
        ws.send(JSON.stringify({ error: "invalid_event" }));
        return;
      }

      const config = configService.getConfig();
      const command = config.commands.find((item) => item.id === payload.command_id);

      if (!command) {
        ws.send(JSON.stringify({ error: "unknown_command_id" }));
        return;
      }

      const { executionId } = executeCommand(command, {
        onChunk: (stream, chunk) => {
          ws.send(
            JSON.stringify({
              event: "stream_chunk",
              execution_id: executionId,
              timestamp: new Date().toISOString(),
              stream,
              chunk,
            }),
          );
        },
        onDone: (exitCode, success) => {
          ws.send(
            JSON.stringify({
              event: "execution_finished",
              execution_id: executionId,
              timestamp: new Date().toISOString(),
              exit_code: exitCode,
              success,
            }),
          );
        },
      });
    });
  });

  return { server, wss };
}

export function startAgentServer(port = Number(process.env.MANDATCLI_PORT ?? 8787)): Promise<ReturnType<typeof createServer>> {
  const configService = new ConfigService();
  const { server } = createAgentServer(configService, port);

  return new Promise((resolve) => {
    server.listen(port, () => {
      process.stdout.write(`MandatCLI agent listening on :${port}\n`);
      resolve(server);
    });
  });
}

/* c8 ignore next 2 */
if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  void startAgentServer();
}
