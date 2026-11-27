import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const MANIFEST_VERSION_LINE = /^ {2}"version": "([^"]+)"/m;

export function nextVersion(version, kind) {
  const parts = version.split(".").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part) || part < 0)) {
    throw new Error(`Version "${version}" should be three numbers, like 0.3.1`);
  }
  const [major, minor, patch] = parts;
  return kind === "minor" ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

async function updateJson(file, update) {
  const data = JSON.parse(await readFile(file, "utf8"));
  update(data);
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

export async function bumpVersion(kind, rootDir = ".") {
  const manifestFile = join(rootDir, "src/manifest.json");
  const manifest = await readFile(manifestFile, "utf8");
  const current = manifest.match(MANIFEST_VERSION_LINE)?.[1];
  if (!current) throw new Error(`Couldn't find the version line in ${manifestFile}`);
  const version = nextVersion(current, kind);

  // Edit only the version line, so the manifest keeps its hand-written layout.
  await writeFile(manifestFile, manifest.replace(MANIFEST_VERSION_LINE, `  "version": "${version}"`));
  await updateJson(join(rootDir, "package.json"), (data) => {
    data.version = version;
  });
  await updateJson(join(rootDir, "package-lock.json"), (data) => {
    data.version = version;
    data.packages[""].version = version;
  });
  return version;
}
