import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("@yacayo/web", () => {
  it("declara su nombre de paquete", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    );
    expect(manifest.name).toBe("@yacayo/web");
  });
});
