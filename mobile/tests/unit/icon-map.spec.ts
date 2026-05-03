import { Activity, RotateCw, TerminalSquare } from "lucide-react";
import { describe, expect, it } from "vitest";
import { resolveIcon } from "../../src/lib/icon-map";

describe("resolveIcon", () => {
  it("returns the mapped icon for known names", () => {
    expect(resolveIcon("activity")).toBe(Activity);
    expect(resolveIcon("rotate-cw")).toBe(RotateCw);
  });

  it("falls back to TerminalSquare for unknown names", () => {
    expect(resolveIcon("unknown-icon")).toBe(TerminalSquare);
  });
});
