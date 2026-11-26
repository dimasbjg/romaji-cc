import { toRomaji } from "wanakana";
import type { RomajiStyle } from "./romaji-options";

const LONG_VOWEL_MARK = "ー";
const SMALL_TSU = "ッ";
const MACRONS: Record<string, string> = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };

// WanaKana spells some loanword sounds oddly (ティ as "tei", ファ as "fua"), so we set them here.
const LOANWORD_SOUNDS: Record<string, string> = {
  てぃ: "ti",
  でぃ: "di",
  とぅ: "tu",
  どぅ: "du",
  でゅ: "dyu",
  てゅ: "tyu",
  ふぁ: "fa",
  ふぃ: "fi",
  ふぇ: "fe",
  ふぉ: "fo",
  ゔぁ: "va",
  ゔぃ: "vi",
  ゔ: "vu",
  ゔぇ: "ve",
  ゔぉ: "vo",
  うぃ: "wi",
  うぇ: "we",
  うぉ: "wo",
  つぁ: "tsa",
};

function lengthenLastVowel(romaji: string, style: RomajiStyle): string {
  const last = romaji.at(-1) ?? "";
  if (!(last in MACRONS)) return romaji;
  if (style === "macron") return romaji.slice(0, -1) + MACRONS[last];
  if (style === "wapuro") return romaji + last;
  return romaji;
}

function doubleFirstConsonant(romaji: string): string {
  if (romaji.startsWith("ch")) return `t${romaji}`;
  const first = romaji[0];
  if (!first || first in MACRONS) return romaji;
  return first + romaji;
}

export function kanaToRomaji(katakana: string, style: RomajiStyle): string {
  const parts = katakana.split(/(ー|ッ)/).filter((part) => part !== "");
  let romaji = "";
  let doubleNext = false;
  for (const part of parts) {
    if (part === LONG_VOWEL_MARK) {
      romaji = lengthenLastVowel(romaji, style);
      continue;
    }
    if (part === SMALL_TSU) {
      doubleNext = true;
      continue;
    }
    const converted = toRomaji(part, { customRomajiMapping: LOANWORD_SOUNDS });
    romaji += doubleNext ? doubleFirstConsonant(converted) : converted;
    doubleNext = false;
  }
  return romaji;
}
