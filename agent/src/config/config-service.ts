import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { ErrorObject } from "ajv";
import type { MandatCLIConfig } from "../types/config.js";

interface CacheState {
  mtimeMs: number;
  config: MandatCLIConfig;
}

export class ConfigService {
  private readonly ajv = new Ajv2020({ allErrors: true, strict: false });
  private readonly configFilePath: string;
  private readonly schemaPath: string;
  private readonly validateConfig: ReturnType<Ajv2020["compile"]>;
  private cache: CacheState | null = null;

  constructor() {
    this.configFilePath = this.resolveConfigFilePath();
    this.schemaPath = resolve(fileURLToPath(new URL("../../../specs/mandatcli-schema.json", import.meta.url)));
    const rawSchema = readFileSync(this.schemaPath, "utf8");
    const schema = JSON.parse(rawSchema);
    this.validateConfig = this.ajv.compile(schema);
  }

  private resolveConfigFilePath(): string {
    const configBase = process.env.MANDATCLI_CONFIG_PATH;

    if (!configBase) {
      return resolve(process.cwd(), "mandatcli.yml");
    }

    if (configBase.startsWith(".") || configBase.startsWith("..")) {
      const cwdCandidate = resolve(process.cwd(), configBase, "mandatcli.yml");
      const repoRootCandidate = resolve(fileURLToPath(new URL("../../../", import.meta.url)), "agent", configBase, "mandatcli.yml");

      try {
        statSync(cwdCandidate);
        return cwdCandidate;
      } catch {
        return repoRootCandidate;
      }
    }

    return resolve(configBase, "mandatcli.yml");
  }

  public getConfig(): MandatCLIConfig {
    const stat = statSync(this.configFilePath);

    if (this.cache && this.cache.mtimeMs === stat.mtimeMs) {
      return this.cache.config;
    }

    const rawConfig = readFileSync(this.configFilePath, "utf8");
    const parsed = yaml.load(rawConfig);

    if (!this.validateConfig(parsed)) {
      const message =
        this.validateConfig.errors
          ?.map((e: ErrorObject) => `${e.instancePath || "/"} ${e.message}`)
          .join("; ") ?? "unknown schema error";
      throw new Error(`mandatcli.yml schema validation failed: ${message}`);
    }

    const config = parsed as MandatCLIConfig;
    const seen = new Set<string>();

    for (const command of config.commands) {
      if (seen.has(command.id)) {
        throw new Error(`mandatcli.yml command id must be unique: ${command.id}`);
      }
      seen.add(command.id);
    }

    this.cache = {
      mtimeMs: stat.mtimeMs,
      config,
    };

    return config;
  }
}
