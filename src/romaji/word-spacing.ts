import type { IpadicFeatures } from "kuromoji";
import { attachesToNext, isPunctuation, toAsciiPunctuation } from "./punctuation";

export type Word =
  | { kind: "japanese"; tokens: IpadicFeatures[] }
  | { kind: "ascii"; tokens: IpadicFeatures[] }
  | { kind: "punctuation"; text: string; attaches: "before" | "after" };

const ASCII_ONLY = /^[\x21-\x7E]+$/;
const LEADING_CLOSING_SIGNS = /^[!?.,)\]]+/;
const COPULA_TYPES = new Set(["特殊・デス", "特殊・ダ", "五段・ラ行特殊", "五段・ラ行アル"]);
const SPOKEN_SHORT_FORMS = new Set(["て", "てる", "でる", "ちゃう", "じゃう", "とく", "どく", "ちまう"]);
const JOINING_PARTICLES = new Set(["て", "で", "ば", "ちゃ", "じゃ", "たり", "だり", "ながら", "つつ"]);

function isSpace(token: IpadicFeatures): boolean {
  return token.surface_form.trim() === "";
}

function isAscii(token: IpadicFeatures): boolean {
  return ASCII_ONLY.test(token.surface_form);
}

function isAllPunctuation(text: string): boolean {
  return text !== "" && [...text].every(isPunctuation);
}

function isOnlyLongVowelMarks(text: string): boolean {
  return /^ー+$/.test(text);
}

function isSingleKana(text: string): boolean {
  return /^[\p{Script=Hiragana}\p{Script=Katakana}]$/u.test(text);
}

function isJoiningParticle(token: IpadicFeatures): boolean {
  return (
    token.pos === "助詞" &&
    (token.pos_detail_1 === "接続助詞" || token.pos_detail_1 === "並立助詞") &&
    JOINING_PARTICLES.has(token.surface_form)
  );
}

function attachesToWordBefore(token: IpadicFeatures, previous: IpadicFeatures): boolean {
  if (previous.pos === "接頭詞") return true;
  if (token.surface_form.startsWith("ー")) return true;
  if (isOnlyLongVowelMarks(previous.surface_form) && isSingleKana(token.surface_form)) return true;
  if (token.pos_detail_1 === "接尾") return true;
  if (token.pos_detail_1 === "数" && previous.pos_detail_1 === "数") return true;
  if (token.pos === "名詞" && token.pos_detail_1 === "非自立" && token.surface_form === "ん") return true;
  if (token.pos === "動詞" && token.pos_detail_1 === "非自立" && SPOKEN_SHORT_FORMS.has(token.basic_form)) return true;
  if (isJoiningParticle(token)) return true;
  if (token.pos === "助動詞" && !COPULA_TYPES.has(token.conjugated_type)) {
    return ["動詞", "形容詞", "助動詞"].includes(previous.pos) || isJoiningParticle(previous);
  }
  return false;
}

function withSurface(token: IpadicFeatures, surface: string): IpadicFeatures {
  return { ...token, surface_form: surface, reading: undefined, pronunciation: undefined };
}

function punctuationWords(text: string): Word[] {
  return [...text].map((char) => ({
    kind: "punctuation",
    text: toAsciiPunctuation(char),
    attaches: attachesToNext(char) ? "after" : "before",
  }));
}

function asciiRunWords(run: IpadicFeatures[]): Word[] {
  const first = run[0];
  if (!first) return [];
  const text = run.map((token) => token.surface_form).join("");
  const leading = LEADING_CLOSING_SIGNS.exec(text)?.[0] ?? "";
  const rest = text.slice(leading.length);
  const words = punctuationWords(leading);
  if (isAllPunctuation(rest)) return [...words, ...punctuationWords(rest)];
  if (rest !== "") words.push({ kind: "ascii", tokens: [withSurface(first, rest)] });
  return words;
}

export function groupIntoWords(tokens: IpadicFeatures[]): Word[] {
  const words: Word[] = [];
  let asciiRun: IpadicFeatures[] = [];
  let afterSpace = false;

  const flushAsciiRun = () => {
    words.push(...asciiRunWords(asciiRun));
    asciiRun = [];
  };

  for (const token of tokens) {
    if (isSpace(token)) {
      flushAsciiRun();
      afterSpace = true;
      continue;
    }
    if (isAscii(token)) {
      asciiRun.push(token);
      afterSpace = false;
      continue;
    }
    flushAsciiRun();
    const startsNewWord = afterSpace;
    afterSpace = false;
    if (isAllPunctuation(token.surface_form)) {
      words.push(...punctuationWords(token.surface_form));
      continue;
    }
    const previousWord = words.at(-1);
    const previousToken = previousWord && previousWord.kind !== "punctuation" ? previousWord.tokens.at(-1) : undefined;
    if (!startsNewWord && previousWord && previousWord.kind !== "punctuation" && previousToken && attachesToWordBefore(token, previousToken)) {
      previousWord.tokens.push(token);
    } else {
      words.push({ kind: "japanese", tokens: [token] });
    }
  }
  flushAsciiRun();
  return words;
}
