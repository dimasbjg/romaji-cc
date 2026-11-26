const ASCII_REPLACEMENTS: Record<string, string> = {
  "。": ".",
  "、": ",",
  "「": '"',
  "」": '"',
  "『": '"',
  "』": '"',
  "【": "[",
  "】": "]",
  "・": " ",
  "〜": "~",
};

const PUNCTUATION = new Set([..."。、「」『』【】・〜…‥", ...".,!?:;()[]\"'~"]);
const OPENING = new Set([..."「『【([\""]);

export function isPunctuation(char: string): boolean {
  return PUNCTUATION.has(char);
}

export function toAsciiPunctuation(char: string): string {
  return ASCII_REPLACEMENTS[char] ?? char;
}

export function attachesToNext(char: string): boolean {
  return OPENING.has(char);
}
