// @vitest-environment jsdom
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TerminalPanel } from "../../src/components/terminal-panel";

const terminalInstances: Array<{
  clear: ReturnType<typeof vi.fn>;
  writeln: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
  open: ReturnType<typeof vi.fn>;
}> = [];

vi.mock("@xterm/xterm", () => {
  class TerminalMock {
    clear = vi.fn();
    writeln = vi.fn();
    dispose = vi.fn();
    open = vi.fn();

    constructor() {
      terminalInstances.push(this);
    }
  }

  return { Terminal: TerminalMock };
});

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("TerminalPanel", () => {
  beforeEach(() => {
    terminalInstances.length = 0;
    document.body.innerHTML = "";
  });

  it("creates a terminal, writes lines, and disposes on unmount", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<TerminalPanel lines={["first line", "second line"]} />);
      await flush();
    });

    expect(terminalInstances).toHaveLength(1);
    expect(terminalInstances[0]?.open).toHaveBeenCalledTimes(1);
    expect(terminalInstances[0]?.clear).toHaveBeenCalledTimes(1);
    expect(terminalInstances[0]?.writeln).toHaveBeenNthCalledWith(1, "first line");
    expect(terminalInstances[0]?.writeln).toHaveBeenNthCalledWith(2, "second line");

    await act(async () => {
      root.render(<TerminalPanel lines={["updated line"]} />);
      await flush();
    });

    expect(terminalInstances[0]?.clear).toHaveBeenCalledTimes(2);
    expect(terminalInstances[0]?.writeln).toHaveBeenLastCalledWith("updated line");

    await act(async () => {
      root.unmount();
      await flush();
    });

    expect(terminalInstances[0]?.dispose).toHaveBeenCalledTimes(1);
  });
});
