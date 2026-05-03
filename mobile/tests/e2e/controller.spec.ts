import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    navigator.vibrate = () => true;
  });

  await page.routeWebSocket("**://localhost:8787/ws?**", (ws) => {
    ws.onMessage((message) => {
      const payload = JSON.parse(String(message)) as { event?: string };

      if (payload.event !== "execute_command") {
        return;
      }

      ws.send(
        JSON.stringify({
          event: "stream_chunk",
          execution_id: "mock-exec",
          timestamp: new Date().toISOString(),
          stream: "stdout",
          chunk: "mocked log line",
        }),
      );

      ws.send(
        JSON.stringify({
          event: "execution_finished",
          execution_id: "mock-exec",
          timestamp: new Date().toISOString(),
          exit_code: 0,
          success: true,
        }),
      );
    });
  });

  await page.route("**://localhost:8787/api/commands", async (route) => {
    const method = route.request().method();

    if (method === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "access-control-allow-headers": "authorization,content-type",
        },
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": "*",
      },
      body: JSON.stringify({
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
    });
  });
});

test("loads commands, confirms execution, and streams output", async ({ page }) => {
  page.on("dialog", async (dialog) => {
    expect(dialog.message()).toContain("Restart App");
    await dialog.accept();
  });

  await page.goto("/");

  await expect(page.getByTestId("status-message")).toContainText("Loaded 1 commands");
  await expect(page.getByTestId("command-restart_app")).toBeVisible();

  await page.getByTestId("command-restart_app").click();

  await expect(page.getByTestId("status-message")).toContainText("Execution succeeded");
  await expect(page.getByTestId("terminal-panel")).toContainText("mocked log line");
});
