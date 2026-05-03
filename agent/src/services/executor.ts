import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { MandatCLICommand } from "../types/config.js";

export interface ExecutionEvents {
  onChunk: (stream: "stdout" | "stderr", chunk: string) => void;
  onDone: (exitCode: number, success: boolean) => void;
}

export function executeCommand(
  command: MandatCLICommand,
  events: ExecutionEvents
): { executionId: string } {
  const executionId = randomUUID();

  const child = spawn(command.script, {
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  const forwardChunk =
    command.stream_output !== false
      ? (stream: "stdout" | "stderr", chunk: Buffer) => events.onChunk(stream, String(chunk))
      : () => undefined;

  child.stdout.on("data", (chunk) => {
    forwardChunk("stdout", chunk);
  });

  child.stderr.on("data", (chunk) => {
    forwardChunk("stderr", chunk);
  });

  const timeoutSeconds = command.timeout_seconds ?? 300;
  const timer = setTimeout(() => {
    child.kill();
  }, timeoutSeconds * 1000);

  child.on("close", (code) => {
    clearTimeout(timer);
    const exitCode = code ?? -1;
    events.onDone(exitCode, exitCode === 0);
  });

  return { executionId };
}
