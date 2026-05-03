import os from "node:os";
import type { Request, Response } from "express";

export function getSystemStatus(_req: Request, res: Response): void {
  const total = os.totalmem();
  const free = os.freemem();

  res.json({
    cpu: {
      load_average_1m: os.loadavg()[0] ?? 0,
      cores: os.cpus().length,
    },
    memory: {
      total_bytes: total,
      free_bytes: free,
      used_bytes: total - free,
    },
  });
}
