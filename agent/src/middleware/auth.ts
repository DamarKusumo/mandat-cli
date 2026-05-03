import type { NextFunction, Request, Response } from "express";
import type { ConfigService } from "../config/config-service.js";

function extractBearer(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return null;
  }

  return token.trim();
}

export function authMiddleware(configService: ConfigService) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const config = configService.getConfig();
      const envName = config.auth_token_env_var;
      const expectedToken = process.env[envName];

      if (!expectedToken) {
        res.status(500).json({ error: `missing server token in env var ${envName}` });
        return;
      }

      const token = extractBearer(req.header("Authorization"));
      if (!token || token !== expectedToken) {
        res.status(401).json({ error: "unauthorized" });
        return;
      }

      next();
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      res.status(500).json({ error: message });
    }
  };
}

export function isAuthorizedWebSocket(
  authorizationHeader: string | undefined,
  tokenFromQuery: string | null,
  expectedToken: string,
): boolean {
  const bearer = extractBearer(authorizationHeader);
  return bearer === expectedToken || tokenFromQuery === expectedToken;
}
