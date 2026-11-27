import { cp, mkdir, rm } from "node:fs/promises";
import * as esbuild from "esbuild";
import { kuromojiBrowserPlugin } from "./scripts/kuromoji-browser-plugin.mjs";
import { copyStaticFile, watchStaticFiles } from "./scripts/static-files.mjs";
import { bumpVersion } from "./scripts/version-bump.mjs";

const OUT_DIR = "dist";
const MANIFEST_FILE = "src/manifest.json";
const STATIC_FILES = [MANIFEST_FILE, "src/popup/popup.html", "src/popup/popup.css"];
const DICTIONARY_DIR = "node_modules/kuromoji/dict";
const BUMP_KINDS = ["patch", "minor"];

function bumpKindFromArgs() {
  const index = process.argv.indexOf("--bump");
  if (index === -1) return undefined;
  const kind = process.argv[index + 1];
  if (!BUMP_KINDS.includes(kind)) throw new Error(`--bump needs one of: ${BUMP_KINDS.join(", ")}`);
  return kind;
}

function versionBumpPlugin(kind) {
  return {
    name: "version-bump",
    setup(build) {
      build.onEnd(async (result) => {
        if (result.errors.length > 0) return;
        const version = await bumpVersion(kind);
        await copyStaticFile(MANIFEST_FILE, OUT_DIR);
        console.log(`Version ${version}`);
      });
    },
  };
}

const baseBuildOptions = {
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
  const bumpKind = bumpKindFromArgs();
  const buildOptions = bumpKind
    ? { ...baseBuildOptions, plugins: [...baseBuildOptions.plugins, versionBumpPlugin(bumpKind)] }
    : baseBuildOptions;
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
