import { type ChildProcess, spawn } from "node:child_process";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

const SETTLE_MS = 2500;

function copyProjectTo(root: string) {
  for (const path of ["build.mjs", "package.json", "package-lock.json", "LICENSE", "NOTICE", "src", "scripts"]) {
    cpSync(path, join(root, path), { recursive: true });
  }
  symlinkSync(resolve("node_modules"), join(root, "node_modules"));
  const manifestFile = join(root, "src/manifest.json");
  const manifest = readFileSync(manifestFile, "utf8").replace(/^ {2}"version": "[^"]+"/m, '  "version": "0.0.0"');
  writeFileSync(manifestFile, manifest);
}

function readVersion(root: string): string {
  return JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
}

function waitForVersionLine(watcher: ChildProcess): Promise<void> {
  return new Promise((done, fail) => {
    const timeout = setTimeout(() => fail(new Error("watch never printed a version")), 30_000);
    const onData = (chunk: Buffer) => {
      if (!chunk.toString().includes("Version")) return;
      clearTimeout(timeout);
      watcher.stdout?.off("data", onData);
      done();
    };
    watcher.stdout?.on("data", onData);
  });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

it("bumps once per code change in watch, not again because of its own write", async () => {
  const root = mkdtempSync(join(tmpdir(), "romaji-watch-bump-"));
  copyProjectTo(root);
  const watcher = spawn(process.execPath, ["build.mjs", "--watch", "--bump", "patch"], { cwd: root });
  try {
    await waitForVersionLine(watcher);
    await settle();
    expect(readVersion(root)).toBe("0.0.1");

    appendFileSync(join(root, "src/popup/popup.ts"), 'console.debug("edited");\n');
    await waitForVersionLine(watcher);
    await settle();
    expect(readVersion(root)).toBe("0.0.2");
  } finally {
    watcher.kill();
  }
}, 60_000);
