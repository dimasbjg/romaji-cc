import type { IpadicFeatures } from "kuromoji";
import type { Tokenizer } from "./tokenizer";

const OUTSIDE_BASIC_PLANE = /([\u{10000}-\u{10FFFF}]+)/u;

function rawToken(surface: string): IpadicFeatures {
  return {
    word_id: 0,
    word_type: "UNKNOWN",
    word_position: 0,
    surface_form: surface,
    pos: "記号",
    pos_detail_1: "一般",
    pos_detail_2: "*",
    pos_detail_3: "*",
    conjugated_type: "*",
    conjugated_form: "*",
    basic_form: surface,
  };
}

// kuromoji counts emoji and rare kanji as two characters and skips the text after a run of them.
export function tokenizeLine(tokenizer: Tokenizer, text: string): IpadicFeatures[] {
  return text
    .split(OUTSIDE_BASIC_PLANE)
    .filter((piece) => piece !== "")
    .flatMap((piece) => (OUTSIDE_BASIC_PLANE.test(piece) ? [rawToken(piece)] : tokenizer.tokenize(piece)));
}
