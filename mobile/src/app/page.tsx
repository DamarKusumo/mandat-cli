"use client";

import { useEffect, useMemo, useState } from "react";
import type { Command, CommandsResponse, ExecutionFinishedEvent, StreamChunkEvent } from "@/lib/types";
import { getActiveTarget, useMandatCLIStore } from "@/lib/store";
import { resolveIcon } from "@/lib/icon-map";
import { TerminalPanel } from "@/components/terminal-panel";

function toWebSocketUrl(baseUrl: string): string {
  if (baseUrl.startsWith("https://")) {
    return baseUrl.replace("https://", "wss://");
  }
  return baseUrl.replace("http://", "ws://");
}

export default function Page() {
  const store = useMandatCLIStore();
  const target = useMemo(() => getActiveTarget(store), [store]);
  const [commands, setCommands] = useState<Command[]>([]);
  const [status, setStatus] = useState<string>("Idle");
  const [terminalLines, setTerminalLines] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCommands() {
      setStatus("Loading commands...");
      try {
        const response = await fetch(`${target.baseUrl}/api/commands`, {
          headers: {
            Authorization: `Bearer ${target.token}`,
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`failed with status ${response.status}`);
        }

        const data = (await response.json()) as CommandsResponse;
        setCommands(data.commands);
        setStatus(`Loaded ${data.commands.length} commands`);
      } catch (error) {
        const message = error instanceof Error ? error.message : "unknown error";
        setStatus(`Failed loading commands: ${message}`);
      }
    }

    loadCommands();

    return () => controller.abort();
  }, [target.baseUrl, target.token]);

  function triggerVibration() {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(20);
    }
  }

  function runCommand(command: Command) {
    if (command.require_confirmation) {
      const proceed = window.confirm(`Execute ${command.name}?`);
      if (!proceed) {
        return;
      }
    }

    triggerVibration();
    setTerminalLines((prev) => [...prev, `$ execute ${command.id}`]);
    setStatus(`Executing ${command.id}...`);

    const wsBase = toWebSocketUrl(target.baseUrl);
    const ws = new WebSocket(`${wsBase}/ws?token=${encodeURIComponent(target.token)}`);

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          event: "execute_command",
          execution_id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          command_id: command.id,
        }),
      );
    };

    ws.onmessage = (event) => {
      const payload = JSON.parse(String(event.data)) as StreamChunkEvent | ExecutionFinishedEvent | { error: string };

      if ("error" in payload) {
        setTerminalLines((prev) => [...prev, `[error] ${payload.error}`]);
        setStatus("Execution failed");
        ws.close();
        return;
      }

      if (payload.event === "stream_chunk") {
        setTerminalLines((prev) => [...prev, payload.chunk]);
      }

      if (payload.event === "execution_finished") {
        setTerminalLines((prev) => [...prev, `[exit ${payload.exit_code}] success=${payload.success}`]);
        setStatus(payload.success ? "Execution succeeded" : "Execution failed");
        ws.close();
      }
    };

    ws.onerror = () => {
      setStatus("WebSocket error");
    };
  }

  return (
    <main className="main">
      <h1>MandatCLI Controller</h1>
      <p className="status" data-testid="status-message">
        {status}
      </p>

      <div className="card">
        <p>
          <strong>Target:</strong> {target.name}
        </p>
        <p>
          <strong>URL:</strong> {target.baseUrl}
        </p>
      </div>

      <h2>Commands</h2>
      <div className="grid">
        {commands.map((command) => {
          const Icon = resolveIcon(command.icon);
          return (
            <button
              key={command.id}
              className="btn"
              data-testid={`command-${command.id}`}
              onClick={() => runCommand(command)}
            >
              <Icon size={16} />
              {command.name}
            </button>
          );
        })}
      </div>

      <h2>
        Live Terminal
        <button
          className="btn-secondary"
          onClick={() => setTerminalLines([])}
          style={{ marginLeft: "12px", padding: "6px 12px", fontSize: "14px" }}
          title="Clear terminal output"
        >
          Clear
        </button>
      </h2>
      <div className="terminal">
        <TerminalPanel lines={terminalLines} />
      </div>
    </main>
  );
}
