import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { defaultMessages } from "../../ae/src/runtime/messages";

const componentsDir = join(
  import.meta.dirname,
  "../../ae/src/runtime/components"
);

describe("defaultMessages", () => {
  it("has text for every key the components use", () => {
    const missing: string[] = [];
    let checked = 0;
    for (const file of readdirSync(componentsDir).filter(f =>
      f.endsWith(".vue")
    )) {
      const source = readFileSync(join(componentsDir, file), "utf8");
      for (const [, key] of source.matchAll(/text\(\s*["']([\w.]+)["']/g)) {
        checked += 1;
        if (!(key! in defaultMessages)) missing.push(`${file}: ${key}`);
      }
    }
    expect(checked).toBeGreaterThan(40);
    expect(missing).toEqual([]);
  });

  it("writes every message as a full sentence or label, with no stray placeholders", () => {
    for (const [key, message] of Object.entries(defaultMessages)) {
      expect(message.trim(), key).not.toBe("");
      expect(message, key).not.toMatch(/\{\s*\}/);
    }
  });
});
