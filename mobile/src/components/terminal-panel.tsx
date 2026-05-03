"use client";

import { useEffect, useRef } from "react";

import "@xterm/xterm/css/xterm.css";

interface TerminalPanelProps {
  lines: string[];
}

export function TerminalPanel({ lines }: TerminalPanelProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const terminalRef = useRef<{ clear: () => void; writeln: (line: string) => void; dispose: () => void } | null>(null);

  function renderLines() {
    if (!terminalRef.current) {
      return;
    }

    terminalRef.current.clear();
    for (const line of lines) {
      terminalRef.current.writeln(line);
    }
  }

  useEffect(() => {
    let disposed = false;

    async function setupTerminal() {
      const module = await import("@xterm/xterm");
      if (disposed || !hostRef.current) {
        return;
      }

      const terminal = new module.Terminal({
        convertEol: true,
        fontSize: 12,
        theme: {
          background: "#0b1020",
          foreground: "#d6e1ff",
        },
      });

      terminalRef.current = terminal;
      terminal.open(hostRef.current);
      renderLines();
    }

    void setupTerminal();

    return () => {
      disposed = true;
      terminalRef.current?.dispose();
      terminalRef.current = null;
    };
  }, []);

  useEffect(() => {
    renderLines();
  }, [lines]);

  return <div ref={hostRef} data-testid="terminal-panel" style={{ height: 240, width: "100%" }} />;
}
