import type { IpadicFeatures } from "kuromoji";
import { beforeAll, expect, it } from "vitest";
import { tokenText } from "../src/romaji/token-kana";
import { buildKuromoji, type Tokenizer } from "../src/romaji/tokenizer";

let tokenizer: Tokenizer;

beforeAll(async () => {
  tokenizer = await buildKuromoji("node_modules/kuromoji/dict/");
});

function textOf(sentence: string, surface: string) {
  const token = tokenizer.tokenize(sentence).find((t) => t.surface_form === surface);
  if (!token) throw new Error(`no token "${surface}" in "${sentence}"`);
  return tokenText(token);
}

function madeUpToken(surface: string): IpadicFeatures {
  return {
    word_id: 0,
    word_type: "UNKNOWN",
    word_position: 1,
    surface_form: surface,
    pos: "名詞",
    pos_detail_1: "一般",
    pos_detail_2: "*",
    pos_detail_3: "*",
    conjugated_type: "*",
    conjugated_form: "*",
    basic_form: "*",
  };
}

it.each([
  ["東京", "東京", "トーキョー", "トウキョウ"],
  ["私は", "は", "ワ", "ワ"],
  ["学校へ", "へ", "エ", "エ"],
  ["コーヒーを", "を", "オ", "オ"],
  ["こんにちは", "こんにちは", "コンニチワ", "コンニチワ"],
  ["兄さん", "兄さん", "ニイサン", "ニイサン"],
  ["お姉さん", "姉さん", "ネーサン", "ネエサン"],
  ["思う", "思う", "オモウ", "オモウ"],
  ["ヴァイオリン", "ヴァイオリン", "ヴァイオリン", "ヴァイオリン"],
  ["行こう", "う", "ー", "ウ"],
])("%s: %s is spoken %s, written %s", (sentence, surface, spoken, written) => {
  expect(textOf(sentence, surface)).toEqual({ kind: "kana", spoken, written });
});

it("keeps Latin text as it was", () => {
  expect(textOf("YouTubeを見る", "YouTube")).toEqual({ kind: "raw", text: "YouTube" });
});

it("marks repeated vowels as long in kana words the dictionary doesn't know", () => {
  expect(tokenText(madeUpToken("ぽよおお"))).toEqual({ kind: "kana", spoken: "ポヨーー", written: "ポヨオオ" });
});

it("keeps unknown text that isn't kana as it was", () => {
  expect(tokenText(madeUpToken("𠮷"))).toEqual({ kind: "raw", text: "𠮷" });
});

it("keeps symbols whose reading isn't kana as they were", () => {
  expect(textOf("「はい」", "「")).toEqual({ kind: "raw", text: "「" });
});
