// @vitest-environment jsdom
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "../../src/app/page";
import { useMandatCLIStore } from "../../src/lib/store";

vi.mock("../../src/components/terminal-panel", () => ({
  TerminalPanel: ({ lines }: { lines: string[] }) => (
    <div data-testid="terminal-panel">{lines.join("\n")}</div>
  ),
}));

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  public readonly url: string;
  public onopen: ((event: Event) => void) | null = null;
  public onmessage: ((event: MessageEvent) => void) | null = null;
  public onerror: ((event: Event) => void) | null = null;
  public readonly send = vi.fn((payload: string) => {
    const parsed = JSON.parse(payload) as { event?: string; command_id?: string };

    if (parsed.event !== "execute_command") {
      return;
    }

    queueMicrotask(() => {
      this.onmessage?.(
        new MessageEvent("message", {
          data: JSON.stringify({
            event: "stream_chunk",
            execution_id: "mock-exec",
            timestamp: new Date().toISOString(),
            stream: "stdout",
            chunk: "mocked log line",
          }),
        }),
      );

      this.onmessage?.(
        new MessageEvent("message", {
          data: JSON.stringify({
            event: "execution_finished",
            execution_id: "mock-exec",
            timestamp: new Date().toISOString(),
            exit_code: 0,
            success: true,
          }),
        }),
      );
    });
  });

  public readonly close = vi.fn();

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
    queueMicrotask(() => {
      this.onopen?.(new Event("open"));
    });
  }
}

function setupFetchSuccess(): void {
  globalThis.fetch = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      version: "1.0.0",
      auth_token_env_var: "MANDATCLI_AUTH_TOKEN",
      commands: [
        {
          id: "restart_app",
          name: "Restart App",
          icon: "rotate-cw",
          script: "echo restarting app",
          require_confirmation: true,
          stream_output: true,
        },
      ],
    }),
  })) as unknown as typeof fetch;
}

function setupFetchFailure(): void {
  globalThis.fetch = vi.fn(async () => ({
    ok: false,
    status: 500,
    json: async () => ({})
  })) as unknown as typeof fetch;
}

function setTarget(baseUrl: string, token: string): void {
  useMandatCLIStore.setState({
    targets: [
      {
        id: "local",
        name: "Local Agent",
        baseUrl,
        token,
      },
    ],
    activeTargetId: "local",
  });
}

function mountPage() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  return { container, root };
}

beforeEach(() => {
  MockWebSocket.instances.length = 0;
  document.body.innerHTML = "";
  setTarget("http://localhost:8787", "");
  vi.stubGlobal("WebSocket", MockWebSocket as unknown as typeof WebSocket);
  vi.stubGlobal("navigator", { vibrate: vi.fn() } as unknown as Navigator);
  vi.stubGlobal("crypto", { randomUUID: vi.fn(() => "mock-uuid") } as unknown as Crypto);
  vi.stubGlobal("confirm", vi.fn(() => true));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Page", () => {
  it("loads commands and executes them through WebSocket", async () => {
    setupFetchSuccess();
    const { root } = mountPage();

    await act(async () => {
      root.render(<Page />);
      await flush();
      await flush();
    });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8787/api/commands",
      expect.objectContaining({
        headers: {
          Authorization: "Bearer ",
        },
      }),
    );

    expect(document.querySelector('[data-testid="status-message"]')?.textContent).toContain("Loaded 1 commands");

    const button = document.querySelector('[data-testid="command-restart_app"]') as HTMLButtonElement | null;
    expect(button).not.toBeNull();

    await act(async () => {
      button?.click();
      await flush();
      await flush();
    });

    expect((window.confirm as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith("Execute Restart App?");
    expect((navigator.vibrate as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(20);
    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0]?.url).toBe("ws://localhost:8787/ws?token=");
    expect(MockWebSocket.instances[0]?.send).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-testid="status-message"]')?.textContent).toContain("Execution succeeded");
    expect(document.querySelector('[data-testid="terminal-panel"]')?.textContent).toContain("mocked log line");

    await act(async () => {
      root.unmount();
      await flush();
    });
  });

  it("shows an error when commands fail to load", async () => {
    setupFetchFailure();
    const { root } = mountPage();

    await act(async () => {
      root.render(<Page />);
      await flush();
      await flush();
    });

    expect(document.querySelector('[data-testid="status-message"]')?.textContent).toContain(
      "Failed loading commands: failed with status 500",
    );

    await act(async () => {
      root.unmount();
      await flush();
    });
  });

  it("skips execution when confirmation is denied", async () => {
    setupFetchSuccess();
    vi.stubGlobal("confirm", vi.fn(() => false));
    const { root } = mountPage();

    await act(async () => {
      root.render(<Page />);
      await flush();
      await flush();
    });

    const button = document.querySelector('[data-testid="command-restart_app"]') as HTMLButtonElement | null;
    expect(button).not.toBeNull();

    await act(async () => {
      button?.click();
      await flush();
      await flush();
    });

    expect((window.confirm as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith("Execute Restart App?");
    expect(MockWebSocket.instances).toHaveLength(0);
    expect(document.querySelector('[data-testid="status-message"]')?.textContent).toContain("Loaded 1 commands");

    await act(async () => {
      root.unmount();
      await flush();
    });
  });

  it("uses wss for secure targets", async () => {
    setTarget("https://mandatcli.example.com", "secure-token");
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        version: "1.0.0",
        auth_token_env_var: "MANDATCLI_AUTH_TOKEN",
        commands: [
          {
            id: "restart_app",
            name: "Restart App",
            icon: "rotate-cw",
            script: "echo restarting app",
            require_confirmation: false,
            stream_output: true,
          },
        ],
      }),
    })) as unknown as typeof fetch;
    const { root } = mountPage();

    await act(async () => {
      root.render(<Page />);
      await flush();
      await flush();
    });

    const button = document.querySelector('[data-testid="command-restart_app"]') as HTMLButtonElement | null;
    expect(button).not.toBeNull();

    await act(async () => {
      button?.click();
      await flush();
      await flush();
    });

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0]?.url).toBe("wss://mandatcli.example.com/ws?token=secure-token");

    await act(async () => {
      root.unmount();
      await flush();
    });
  });
});
