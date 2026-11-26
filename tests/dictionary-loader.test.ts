import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import Tokenizer from "kuromoji/src/Tokenizer";
import { afterEach, expect, it, vi } from "vitest";
import { FetchDictionaryLoader } from "../src/romaji/dictionary-loader";

const BASE_URL = "chrome-extension://test/dict/";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(missingFile?: string): string[] {
  const requested: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requested.push(url);
    const file = url.slice(BASE_URL.length);
    if (!url.startsWith(BASE_URL) || file === missingFile) return new Response(null, { status: 404 });
    return new Response(readFileSync(`node_modules/kuromoji/dict/${file}`));
  });
  return requested;
}

function load(loader: FetchDictionaryLoader): Promise<unknown> {
  return new Promise((resolve, reject) => {
    loader.load((error: unknown, dic: unknown) => (error ? reject(error) : resolve(dic)));
  });
}

it("fetches and unzips every dictionary file from the extension", async () => {
  const requested = stubFetch();
  const dic = await load(new FetchDictionaryLoader(BASE_URL));
  const tokens = new Tokenizer(dic).tokenize("東京に行きます");
  expect(tokens.map((token: { surface_form: string }) => token.surface_form)).toEqual(["東京", "に", "行き", "ます"]);
  expect(requested).toHaveLength(12);
  expect(requested.every((url) => url.startsWith(BASE_URL))).toBe(true);
});

it("reports a missing file by name", async () => {
  stubFetch("cc.dat.gz");
  await expect(load(new FetchDictionaryLoader(BASE_URL))).rejects.toThrow("cc.dat.gz");
});

it("reports a broken dictionary file instead of throwing out of reach", async () => {
  const unhandled = vi.fn();
  process.on("unhandledRejection", unhandled);
  vi.stubGlobal("fetch", async (url: string) => {
    const file = url.slice(BASE_URL.length);
    if (file === "base.dat.gz") return new Response(gzipSync(Buffer.from([1, 2, 3])));
    return new Response(readFileSync(`node_modules/kuromoji/dict/${file}`));
  });
  await expect(load(new FetchDictionaryLoader(BASE_URL))).rejects.toThrow();
  await new Promise((resolve) => setTimeout(resolve, 0));
  process.off("unhandledRejection", unhandled);
  expect(unhandled).not.toHaveBeenCalled();
});
