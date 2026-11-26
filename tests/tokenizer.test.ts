import { afterEach, expect, it, vi } from "vitest";
import { buildKuromoji, createTokenizerLoader, type Tokenizer } from "../src/romaji/tokenizer";

afterEach(() => vi.restoreAllMocks());

it("builds the tokenizer once and shares the promise", async () => {
  vi.spyOn(console, "debug").mockImplementation(() => {});
  const fakeTokenizer = {} as Tokenizer;
  const build = vi.fn(async () => fakeTokenizer);
  const load = createTokenizerLoader(build);
  const first = load();
  const second = load();
  expect(first).toBe(second);
  await expect(first).resolves.toBe(fakeTokenizer);
  expect(build).toHaveBeenCalledTimes(1);
});

it("warns once and keeps rejecting when the dictionary can't load", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const build = vi.fn(async (): Promise<Tokenizer> => {
    throw new Error("missing file");
  });
  const load = createTokenizerLoader(build);
  await expect(load()).rejects.toThrow("missing file");
  await expect(load()).rejects.toThrow("missing file");
  expect(build).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]?.[0]).toBe("[Romaji Captions] couldn't load the dictionary");
});

it("loads the real dictionary in Node", async () => {
  const tokenizer = await buildKuromoji("node_modules/kuromoji/dict/");
  expect(tokenizer.tokenize("東京").map((token) => token.surface_form)).toEqual(["東京"]);
});
