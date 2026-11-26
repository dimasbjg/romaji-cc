import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

function readBuiltManifest() {
  return JSON.parse(readFileSync("dist/manifest.json", "utf8"));
}

describe("npm run build", () => {
  beforeAll(() => {
    mkdirSync("dist", { recursive: true });
    writeFileSync("dist/stale.txt", "left over from an old build");
    execFileSync(process.execPath, ["build.mjs"], { stdio: "pipe", timeout: 60_000 });
  }, 90_000);

  it("builds every file the manifest names", () => {
    const manifest = readBuiltManifest();
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe("Romaji Captions");
    expect(manifest.permissions).toEqual(["storage"]);
    expect(manifest.host_permissions).toBeUndefined();
    const script = manifest.content_scripts[0];
    expect(script.matches).toEqual(["https://www.youtube.com/*"]);
    expect(script.all_frames).toBe(true);
    for (const file of script.js) expect(existsSync(`dist/${file}`)).toBe(true);
    expect(existsSync(`dist/${manifest.action.default_popup}`)).toBe(true);
  });

  it("copies all 12 dictionary files and makes them reachable from YouTube only", () => {
    const files = readdirSync("dist/dict").filter((f) => f.endsWith(".dat.gz"));
    expect(files).toHaveLength(12);
    expect(readBuiltManifest().web_accessible_resources).toEqual([
      { resources: ["dict/*.dat.gz"], matches: ["https://www.youtube.com/*"] },
    ]);
  });

  it("links the popup script and styles", () => {
    const html = readFileSync("dist/popup.html", "utf8");
    expect(html).toContain('src="popup.js"');
    expect(html).toContain('href="popup.css"');
    expect(existsSync("dist/popup.js")).toBe(true);
    expect(existsSync("dist/popup.css")).toBe(true);
  });

  it("empties dist before building", () => {
    expect(existsSync("dist/stale.txt")).toBe(false);
  });

  it("passes the type check", () => {
    expect(() => execFileSync("npx", ["tsc", "--noEmit"], { stdio: "pipe" })).not.toThrow();
  });
});
