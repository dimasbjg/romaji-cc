import { mkdtempSync, readFileSync, renameSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { watchStaticFiles } from "../scripts/static-files.mjs";

let stopWatching: (() => void) | undefined;

afterEach(() => stopWatching?.());

function saveLikeAnEditor(file: string, text: string) {
  writeFileSync(`${file}.tmp`, text);
  renameSync(`${file}.tmp`, file);
}

async function waitForText(file: string, text: string) {
  for (let i = 0; i < 40; i++) {
    try {
      if (readFileSync(file, "utf8") === text) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`${file} never got the text "${text}"`);
}

it("keeps copying a file after editors replace it on save", async () => {
  const root = mkdtempSync(join(tmpdir(), "romaji-watch-"));
  const source = join(root, "src", "popup.css");
  const outDir = join(root, "dist");
  mkdirSync(join(root, "src"));
  mkdirSync(outDir);
  writeFileSync(source, "first");
  stopWatching = watchStaticFiles([source], outDir);
  // macOS starts a folder watch a moment after watch() returns; saves before that can be missed.
  await new Promise((resolve) => setTimeout(resolve, 300));

  saveLikeAnEditor(source, "second");
  await waitForText(join(outDir, "popup.css"), "second");
  saveLikeAnEditor(source, "third");
  await waitForText(join(outDir, "popup.css"), "third");
});
