import { resolve } from "node:path";

const FETCH_LOADER = resolve("src/romaji/dictionary-loader.ts");
const URL_PATH = resolve("src/romaji/url-path.ts");
const NAMESPACE = "kuromoji-browser";

export function kuromojiBrowserPlugin() {
  return {
    name: NAMESPACE,
    setup(build) {
      build.onResolve({ filter: /^\.\/loader\/NodeDictionaryLoader(\.js)?$/ }, () => ({
        path: "fetch-dictionary-loader",
        namespace: NAMESPACE,
      }));
      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, () => ({
        contents: `module.exports = require(${JSON.stringify(FETCH_LOADER)}).FetchDictionaryLoader;`,
        loader: "js",
        resolveDir: process.cwd(),
      }));
      build.onResolve({ filter: /^path$/ }, () => ({ path: URL_PATH }));
    },
  };
}
