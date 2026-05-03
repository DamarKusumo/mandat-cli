import type { Request, Response } from "express";

export function getMcpCapabilities(_req: Request, res: Response): void {
  res.json({
    server: "mandatcli-agent",
    protocol: "mcp-foundation-v1",
    tools: [
      {
        id: "list_commands",
        description: "Read allowed command definitions from mandatcli.yml",
      },
      {
        id: "get_system_status",
        description: "Read CPU and RAM status safely",
      },
    ],
  });
}
