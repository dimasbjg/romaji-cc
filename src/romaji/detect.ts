const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const KANJI = /\p{Script=Han}/u;

export function isJapanese(text: string, previousLineWasJapanese: boolean): boolean {
  if (KANA.test(text)) return true;
  return previousLineWasJapanese && KANJI.test(text);
}
