import type { IpadicFeatures } from "kuromoji";
import { applyContextReadings } from "./context-readings";
import { kanaToRomaji } from "./kana-to-romaji";
import { RomajiCache } from "./romaji-cache";
import type { RomanizeOptions } from "./romaji-options";
import { tokenText } from "./token-kana";
import { tokenizeLine } from "./tokenize-line";
import type { Tokenizer } from "./tokenizer";
import { groupIntoWords, type Word } from "./word-spacing";

function romanizeWordTokens(tokens: IpadicFeatures[], options: RomanizeOptions): string {
  let romaji = "";
  let pendingKana = "";
  const flushKana = () => {
    romaji += kanaToRomaji(pendingKana, options.style);
    pendingKana = "";
  };
  for (const token of tokens) {
    const text = tokenText(token);
    if (text.kind === "raw") {
      flushKana();
      romaji += text.text;
    } else {
      pendingKana += options.style === "wapuro" ? text.written : text.spoken;
    }
  }
  flushKana();
  return romaji;
}

function needsSpaceBefore(word: Word, previous: Word, options: RomanizeOptions): boolean {
  if (word.kind === "punctuation" && word.attaches === "before") return false;
  if (previous.kind === "punctuation" && previous.attaches === "after") return false;
  if (!options.wordSpacing && word.kind === "japanese" && previous.kind === "japanese") return false;
  return true;
}

export function romanizeTokens(tokens: IpadicFeatures[], options: RomanizeOptions): string {
  const words = groupIntoWords(applyContextReadings(tokens));
  let line = "";
  words.forEach((word, i) => {
    const previous = words[i - 1];
    if (previous && needsSpaceBefore(word, previous, options)) line += " ";
    line += word.kind === "punctuation" ? word.text : romanizeWordTokens(word.tokens, options);
  });
  return line.trim();
}

export function createLineRomanizer(
  loadTokenizer: () => Promise<Tokenizer>,
): (text: string, options: RomanizeOptions) => Promise<string> {
  const cache = new RomajiCache();
  return async (text, options) => {
    const normalized = text.normalize("NFKC");
    const key = `${options.style}|${options.wordSpacing}|${normalized}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const tokenizer = await loadTokenizer();
    const romaji = romanizeTokens(tokenizeLine(tokenizer, normalized), options);
    cache.set(key, romaji);
    return romaji;
  };
}
