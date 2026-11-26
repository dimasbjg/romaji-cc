import { copyFile } from "node:fs/promises";
import { watch } from "node:fs";
import { basename, dirname } from "node:path";

const COPY_DELAY_MS = 50;

export async function copyStaticFile(file, outDir) {
  await copyFile(file, `${outDir}/${basename(file)}`);
}

function copyAfterChanges(file, outDir) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      copyStaticFile(file, outDir)
        .then(() => console.log(`Copied ${file}`))
        .catch((error) => console.error(`Couldn't copy ${file}:`, error));
    }, COPY_DELAY_MS);
  };
}

export function watchStaticFiles(files, outDir) {
  const watchers = files.map((file) => {
    const copy = copyAfterChanges(file, outDir);
    // Watch the folder: editors that save by renaming replace the file, and a watch on the file itself stops firing.
    return watch(dirname(file), (_event, name) => {
      if (name === basename(file)) copy();
    });
  });
  return () => watchers.forEach((watcher) => watcher.close());
}
