import { readdirSync, readFileSync, statSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const ae = join(import.meta.dirname, "../../ae");
const pkg = JSON.parse(readFileSync(join(ae, "package.json"), "utf8"));

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

describe("the published package", () => {
  it("lets Quasar CLI find the compiled scripts in dist/", () => {
    // Quasar resolves scripts through `exports`; Quasar CLI 2 only loads .js
    expect(pkg.exports["./dist/*"]).toBe("./dist/*");
    expect(pkg.files).toContain("dist");
    expect(pkg.scripts.prepack).toMatch(/build/);
  });

  it("has no install prompts (Quasar CLI 2 and 3 handle them differently)", () => {
    expect(readdirSync(join(ae, "src"))).not.toContain("prompts.ts");
  });

  it("never imports #q-app at runtime, which differs between Quasar CLI 2 and 3", () => {
    const offenders = [
      ...filesIn(join(ae, "src/runtime")),
      ...filesIn(join(ae, "src/templates"))
    ]
      .filter(file => /\.(ts|vue)$/.test(file))
      .filter(file =>
        /^import (?!type)[^;]*from "#q-app/m.test(readFileSync(file, "utf8"))
      );
    expect(offenders).toEqual([]);
  });
});

describe("the files copied into apps", () => {
  // JavaScript apps get them as .js, so they must not use TypeScript syntax
  it("are plain JavaScript", () => {
    for (const file of filesIn(join(ae, "src/templates"))) {
      const source = readFileSync(file, "utf8");
      expect(stripTypeScriptTypes(source), file).toBe(source);
    }
  });
});
