import type { IpadicFeatures } from "kuromoji";

const SMALL_VOWELS = new Set([..."ぁぃぅぇぉァィゥェォ"]);

function isNumber(token: IpadicFeatures | undefined): boolean {
  return token?.pos === "名詞" && token.pos_detail_1 === "数";
}

function fixedReading(token: IpadicFeatures, previous: IpadicFeatures | undefined): IpadicFeatures {
  if (token.surface_form === "月" && isNumber(previous)) {
    return { ...token, pos_detail_1: "接尾", reading: "ガツ", pronunciation: "ガツ" };
  }
  if (previous && SMALL_VOWELS.has(token.surface_form)) {
    return { ...token, surface_form: "ー", reading: "ー", pronunciation: "ー" };
  }
  return token;
}

export function applyContextReadings(tokens: IpadicFeatures[]): IpadicFeatures[] {
  return tokens.map((token, i) => fixedReading(token, tokens[i - 1]));
}
