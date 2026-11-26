import type { IpadicFeatures } from "kuromoji";
import { toKatakana, toRomaji } from "wanakana";

export type TokenText = { kind: "kana"; spoken: string; written: string } | { kind: "raw"; text: string };

const KANA_ONLY = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;
const LONG_VOWEL_MARK = "ー";

function isKana(text: string): boolean {
  return KANA_ONLY.test(text);
}

function vowelOf(katakana: string): string {
  return toRomaji(katakana).at(-1) ?? "";
}

function repeatsVowel(kana: string, previousKana: string): boolean {
  const previousVowel = vowelOf(previousKana);
  if (kana === "ア") return previousVowel === "a";
  if (kana === "ウ") return previousVowel === "o" || previousVowel === "u";
  if (kana === "オ") return previousVowel === "o";
  return false;
}

function markRepeatedVowels(written: string): string {
  const chars = [...written];
  return chars.map((kana, i) => (i > 0 && repeatsVowel(kana, chars[i - 1] ?? "") ? LONG_VOWEL_MARK : kana)).join("");
}

function applyPronunciation(reading: string, pronunciation: string | undefined) {
  const readingChars = [...reading];
  const pronunciationChars = [...(pronunciation ?? "")];
  if (pronunciationChars.length !== readingChars.length) return { spoken: reading, written: reading };
  let spoken = "";
  let written = "";
  readingChars.forEach((readingChar, i) => {
    const said = pronunciationChars[i];
    if ((readingChar === "ハ" && said === "ワ") || (readingChar === "ヘ" && said === "エ")) {
      spoken += said;
      written += said;
    } else if (said === LONG_VOWEL_MARK && readingChar !== "イ" && readingChar !== LONG_VOWEL_MARK) {
      spoken += LONG_VOWEL_MARK;
      written += readingChar;
    } else {
      spoken += readingChar;
      written += readingChar;
    }
  });
  return { spoken, written };
}

export function tokenText(token: IpadicFeatures): TokenText {
  const surface = token.surface_form;
  if (token.pos === "助詞" && surface === "を") return { kind: "kana", spoken: "オ", written: "オ" };
  if (token.pos === "助動詞" && surface === "う") return { kind: "kana", spoken: LONG_VOWEL_MARK, written: "ウ" };
  if (token.reading && isKana(token.reading)) {
    return { kind: "kana", ...applyPronunciation(token.reading, token.pronunciation) };
  }
  if (!isKana(surface)) return { kind: "raw", text: surface };
  const written = toKatakana(surface);
  return { kind: "kana", spoken: markRepeatedVowels(written), written };
}
