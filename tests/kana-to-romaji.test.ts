import { expect, it } from "vitest";
import { kanaToRomaji } from "../src/romaji/kana-to-romaji";

it.each([
  ["コーヒー", "kōhī", "kohi", "koohii"],
  ["トーキョー", "tōkyō", "tokyo", "tookyoo"],
  ["マッテ", "matte", "matte", "matte"],
  ["マッチャ", "matcha", "matcha", "matcha"],
  ["アッ", "a", "a", "a"],
  ["ゲンイン", "gen'in", "gen'in", "gen'in"],
  ["シンブン", "shinbun", "shinbun", "shinbun"],
  ["パーティー", "pātī", "pati", "paatii"],
  ["ファン", "fan", "fan", "fan"],
  ["ヴァイオリン", "vaiorin", "vaiorin", "vaiorin"],
  ["ウィ", "wi", "wi", "wi"],
  ["ディ", "di", "di", "di"],
  ["トゥ", "tu", "tu", "tu"],
  ["デュ", "dyu", "dyu", "dyu"],
  ["バッティング", "battingu", "battingu", "battingu"],
  ["ンー", "n", "n", "n"],
  ["ネーサン", "nēsan", "nesan", "neesan"],
])("%s gives %s / %s / %s", (kana, macron, plain, wapuro) => {
  expect(kanaToRomaji(kana, "macron")).toBe(macron);
  expect(kanaToRomaji(kana, "plain")).toBe(plain);
  expect(kanaToRomaji(kana, "wapuro")).toBe(wapuro);
});

it("keeps the kana spelling of long vowels in wapuro", () => {
  expect(kanaToRomaji("トウキョウ", "wapuro")).toBe("toukyou");
});
