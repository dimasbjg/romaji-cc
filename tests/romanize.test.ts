import { beforeAll, describe, expect, it } from "vitest";
import { romanizeTokens } from "../src/romaji/romanize";
import type { RomanizeOptions } from "../src/romaji/romaji-options";
import { buildKuromoji, type Tokenizer } from "../src/romaji/tokenizer";

let tokenizer: Tokenizer;

beforeAll(async () => {
  tokenizer = await buildKuromoji("node_modules/kuromoji/dict/");
});

function romanize(text: string, options: Partial<RomanizeOptions> = {}): string {
  const tokens = tokenizer.tokenize(text.normalize("NFKC"));
  return romanizeTokens(tokens, { style: "macron", wordSpacing: true, ...options });
}

describe("macron style with word spacing", () => {
  it.each([
    ["私は学生です", "watashi wa gakusei desu"],
    ["東京に行きます", "tōkyō ni ikimasu"],
    ["コーヒーを飲みたい", "kōhī o nomitai"],
    ["ちょっと待って", "chotto matte"],
    ["学校へ行く", "gakkō e iku"],
    ["新聞を読みました", "shinbun o yomimashita"],
    ["原因", "gen'in"],
    ["思う", "omou"],
    ["ありがとうございます", "arigatō gozaimasu"],
    ["YouTubeを見る", "YouTube o miru"],
  ])("requirements starter: %s", (text, expected) => {
    expect(romanize(text)).toBe(expected);
  });

  it.each([
    ["こんにちは", "konnichiwa"],
    ["大きい", "ōkii"],
    ["行こう", "ikō"],
    ["子牛", "koushi"],
    ["お姉さん", "onēsan"],
    ["兄さん", "niisan"],
    ["パーティー", "pātī"],
    ["食べませんでした", "tabemasen deshita"],
    ["いいですか", "ii desu ka"],
    ["行くんです", "ikun desu"],
    ["食べちゃった", "tabechatta"],
    ["見てます", "mitemasu"],
    ["見てた", "miteta"],
    ["食べてください", "tabete kudasai"],
    ["学生である", "gakusei de aru"],
    ["学生でございます", "gakusei de gozaimasu"],
    ["という", "toiu"],
    ["１００円", "100en"],
    ["50％", "50%"],
    ["1,000円", "1,000en"],
    ["J-POPとdon't stop", "J-POP to don't stop"],
  ])("design doc extra: %s", (text, expected) => {
    expect(romanize(text)).toBe(expected);
  });

  it.each([
    ["「はい、そうです。」", '"hai, sō desu."'],
    ["えっ！？本当？", "e!? hontō?"],
    ["♪～すごい", "♪~ sugoi"],
    ["(笑)", "(emi)"],
    ["🎵", "🎵"],
    ["。。。", "..."],
    ["　", ""],
    ["", ""],
    ["Hello, world!", "Hello, world!"],
    ["すげー", "sugē"],
    ["静かな人", "shizuka na hito"],
    ["4月から", "4gatsu kara"],
    ["2024年1月1日", "2024nen 1gatsu 1nichi"],
    ["そうだね～", "sō da ne~"],
    ["ありがとう～！", "arigatō~!"],
    ["すごーい", "sugōi"],
    ["やばーい", "yabāi"],
    ["すげぇ", "sugē"],
  ])("punctuation and odd lines: %s", (text, expected) => {
    expect(romanize(text)).toBe(expected);
  });
});

describe("other styles", () => {
  it.each([
    ["東京に行きます", "tokyo ni ikimasu", "toukyou ni ikimasu"],
    ["コーヒーを飲みたい", "kohi o nomitai", "koohii o nomitai"],
    ["学校へ行く", "gakko e iku", "gakkou e iku"],
    ["ありがとうございます", "arigato gozaimasu", "arigatou gozaimasu"],
  ])("%s gives plain %s and wapuro %s", (text, plain, wapuro) => {
    expect(romanize(text, { style: "plain" })).toBe(plain);
    expect(romanize(text, { style: "wapuro" })).toBe(wapuro);
  });

  it("spells こんにちは with wa in wapuro", () => {
    expect(romanize("こんにちは", { style: "wapuro" })).toBe("konnichiwa");
  });
});

describe("word spacing off", () => {
  it.each([
    ["私は学生です", "watashiwagakuseidesu"],
    ["YouTubeを見る", "YouTube omiru"],
    ["「はい、そうです。」", '"hai, sōdesu."'],
  ])("%s gives %s", (text, expected) => {
    expect(romanize(text, { wordSpacing: false })).toBe(expected);
  });
});
