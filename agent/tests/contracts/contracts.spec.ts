import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import SwaggerParser from "@apidevtools/swagger-parser";
import { Parser, DiagnosticSeverity } from "@asyncapi/parser";
import Ajv2020 from "ajv/dist/2020.js";
import yaml from "js-yaml";

const testDir = resolve(fileURLToPath(new URL(".", import.meta.url)));

describe("MandatCLI API contracts", () => {
  const repoRoot = resolve(testDir, "..", "..", "..");
  const openApiPath = resolve(repoRoot, "specs", "openapi.yaml");
  const asyncApiPath = resolve(repoRoot, "specs", "asyncapi.yaml");

  it("validates OpenAPI document", async () => {
    const api = (await SwaggerParser.validate(openApiPath)) as Record<string, unknown>;

    expect(String(api["openapi"])).toMatch(/^3\.1\./);
    const paths = api["paths"] as Record<string, unknown>;
    expect(paths).toHaveProperty("/api/system-status");
    expect(paths).toHaveProperty("/api/commands");
  });

  it("validates AsyncAPI document", async () => {
    const parser = new Parser();
    const source = readFileSync(asyncApiPath, "utf8");
    const result = await parser.parse(source);

    const errors = result.diagnostics.filter((d) => d.severity === DiagnosticSeverity.Error);
    expect(errors, `AsyncAPI has errors: ${errors.map((e) => e.message).join(" | ")}`).toHaveLength(0);
    expect(result.document).toBeDefined();
  });
});

describe("MandatCLI config schema fixtures", () => {
  const repoRoot = resolve(testDir, "..", "..", "..");
  const schemaPath = resolve(repoRoot, "specs", "mandatcli-schema.json");
  const validFixturePath = resolve(repoRoot, "examples", "mandatcli.yml");
  const invalidFixturePath = resolve(testDir, "fixtures", "invalid-mandatcli.yml");

  const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);

  it("accepts valid mandatcli.yml fixture", () => {
    const parsed = yaml.load(readFileSync(validFixturePath, "utf8"));
    const isValid = validate(parsed);

    expect(isValid, JSON.stringify(validate.errors ?? [])).toBe(true);
  });

  it("rejects invalid mandatcli.yml fixture", () => {
    const parsed = yaml.load(readFileSync(invalidFixturePath, "utf8"));
    const isValid = validate(parsed);

    expect(isValid).toBe(false);
    expect(validate.errors?.length ?? 0).toBeGreaterThan(0);
  });
});
