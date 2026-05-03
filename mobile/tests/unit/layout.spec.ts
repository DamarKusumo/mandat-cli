import { describe, expect, it } from "vitest";
import { metadata, viewport } from "../../src/app/layout";

describe("root layout metadata", () => {
  it("exports the MandatCLI metadata", () => {
    expect(metadata.title).toBe("MandatCLI Controller");
    expect(metadata.description).toBe("Mobile controller for MandatCLI Agent");
    expect(metadata.manifest).toBe("/manifest.webmanifest");
  });

  it("exports the expected viewport config", () => {
    expect(viewport).toEqual({
      width: "device-width",
      initialScale: 1,
      viewportFit: "cover",
    });
  });
});
