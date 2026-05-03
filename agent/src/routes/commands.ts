import type { Request, Response } from "express";
import type { ConfigService } from "../config/config-service.js";

export function getCommands(configService: ConfigService) {
  return (_req: Request, res: Response): void => {
    const config = configService.getConfig();
    res.json(config);
  };
}
