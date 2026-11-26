import { cp, mkdir, rm } from "node:fs/promises";
import * as esbuild from "esbuild";
import { kuromojiBrowserPlugin } from "./scripts/kuromoji-browser-plugin.mjs";
import { copyStaticFile, watchStaticFiles } from "./scripts/static-files.mjs";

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
  plugins: [kuromojiBrowserPlugin()],
};

async function prepareOutDir() {
  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });
  await Promise.all(STATIC_FILES.map((file) => copyStaticFile(file, OUT_DIR)));
  await cp(DICTIONARY_DIR, `${OUT_DIR}/dict`, { recursive: true });
}

async function main() {
  await prepareOutDir();
  if (process.argv.includes("--watch")) {
    const context = await esbuild.context(buildOptions);
    await context.watch();
    watchStaticFiles(STATIC_FILES, OUT_DIR);
    console.log("Watching for changes…");
  } else {
    await esbuild.build(buildOptions);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
