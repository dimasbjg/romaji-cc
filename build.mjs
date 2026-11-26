import { copyFile, cp, mkdir, rm } from "node:fs/promises";
import { watch } from "node:fs";
import { basename } from "node:path";
import * as esbuild from "esbuild";

const OUT_DIR = "dist";
const STATIC_FILES = ["src/manifest.json", "src/popup/popup.html", "src/popup/popup.css"];
const DICTIONARY_DIR = "node_modules/kuromoji/dict";

const buildOptions = {
  entryPoints: { content: "src/content/index.ts", popup: "src/popup/popup.ts" },
  outdir: OUT_DIR,
  bundle: true,
  format: "iife",
  target: "chrome116",
  platform: "browser",
  sourcemap: "linked",
  logLevel: "info",
};

async function copyStaticFile(file) {
  await copyFile(file, `${OUT_DIR}/${basename(file)}`);
}

async function prepareOutDir() {
  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });
  await Promise.all(STATIC_FILES.map(copyStaticFile));
  await cp(DICTIONARY_DIR, `${OUT_DIR}/dict`, { recursive: true });
}

function watchStaticFiles() {
  for (const file of STATIC_FILES) {
    watch(file, () => {
      copyStaticFile(file)
        .then(() => console.log(`Copied ${file}`))
        .catch((error) => console.error(`Couldn't copy ${file}:`, error));
    });
  }
}

async function main() {
  await prepareOutDir();
  if (process.argv.includes("--watch")) {
    const context = await esbuild.context(buildOptions);
    await context.watch();
    watchStaticFiles();
    console.log("Watching for changes…");
  } else {
    await esbuild.build(buildOptions);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
