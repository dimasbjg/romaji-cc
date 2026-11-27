import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { bumpVersion, nextVersion } from "../scripts/version-bump.mjs";

describe("nextVersion", () => {
  it("adds one to the patch", () => {
    expect(nextVersion("0.3.4", "patch")).toBe("0.3.5");
  });

  it("adds one to the minor and starts the patch over", () => {
    expect(nextVersion("0.3.7", "minor")).toBe("0.4.0");
  });

  it("refuses a version that isn't three numbers", () => {
    expect(() => nextVersion("1.2", "patch")).toThrow();
  });
});

const MANIFEST = `{
  "manifest_version": 3,
  "name": "Test",
  "version": "0.3.0",
  "permissions": ["storage"]
}
`;

function writeJson(file: string, data: unknown) {
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

function readJson(file: string) {
  return JSON.parse(readFileSync(file, "utf8"));
}

describe("bumpVersion", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "version-bump-"));
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src/manifest.json"), MANIFEST);
    writeJson(join(root, "package.json"), { name: "test", version: "0.3.0", private: true });
    writeJson(join(root, "package-lock.json"), {
      name: "test",
      version: "0.3.0",
      lockfileVersion: 3,
      packages: {
        "": { name: "test", version: "0.3.0" },
        "node_modules/same-version": { version: "0.3.0" },
      },
    });
  });

  it("writes the next patch to all three files and returns it", async () => {
    expect(await bumpVersion("patch", root)).toBe("0.3.1");
    expect(readFileSync(join(root, "src/manifest.json"), "utf8")).toBe(MANIFEST.replace("0.3.0", "0.3.1"));
    expect(readJson(join(root, "package.json")).version).toBe("0.3.1");
    const lock = readJson(join(root, "package-lock.json"));
    expect(lock.version).toBe("0.3.1");
    expect(lock.packages[""].version).toBe("0.3.1");
    expect(lock.packages["node_modules/same-version"].version).toBe("0.3.0");
  });

  it("fails when the manifest has no version line", async () => {
    writeFileSync(join(root, "src/manifest.json"), '{\n  "name": "Test"\n}\n');
    await expect(bumpVersion("patch", root)).rejects.toThrow();
  });
});
