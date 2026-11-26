import { expect, it } from "vitest";
import { isJapanese } from "../src/romaji/detect";

it.each([
  ["こんにちは", false, true],
  ["カタカナ", false, true],
  ["東京", false, false],
  ["東京", true, true],
  ["Hello", true, false],
  ["123", true, false],
  ["", true, false],
  ["你好吗", false, false],
])("%s after a Japanese line: %s gives %s", (text, previousLineWasJapanese, expected) => {
  expect(isJapanese(text, previousLineWasJapanese)).toBe(expected);
});
