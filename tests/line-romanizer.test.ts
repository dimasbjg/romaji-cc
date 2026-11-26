import { afterEach, expect, it, vi } from "vitest";
import { createLineRomanizer } from "../src/romaji/romanize";
import { buildKuromoji, createTokenizerLoader, type Tokenizer } from "../src/romaji/tokenizer";

const loadRealTokenizer = createTokenizerLoader(() => buildKuromoji("node_modules/kuromoji/dict/"));
const macron = { style: "macron", wordSpacing: true } as const;

afterEach(() => vi.restoreAllMocks());

it("romanizes a caption line", async () => {
  const romanizeLine = createLineRomanizer(loadRealTokenizer);
  await expect(romanizeLine("私は学生です", macron)).resolves.toBe("watashi wa gakusei desu");
});

it("turns full-width digits into ordinary ones first", async () => {
  const romanizeLine = createLineRomanizer(loadRealTokenizer);
  await expect(romanizeLine("１００円", macron)).resolves.toBe("100en");
});

it("doesn't serve one style's cached result for another style", async () => {
  const romanizeLine = createLineRomanizer(loadRealTokenizer);
  await expect(romanizeLine("東京に行きます", macron)).resolves.toBe("tōkyō ni ikimasu");
  await expect(romanizeLine("東京に行きます", { style: "plain", wordSpacing: true })).resolves.toBe(
    "tokyo ni ikimasu",
  );
});

it("loads a failing dictionary only once", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const build = vi.fn(async (): Promise<Tokenizer> => {
    throw new Error("missing file");
  });
  const romanizeLine = createLineRomanizer(createTokenizerLoader(build));
  await expect(romanizeLine("東京", macron)).rejects.toThrow("missing file");
  await expect(romanizeLine("大阪", macron)).rejects.toThrow("missing file");
  expect(build).toHaveBeenCalledTimes(1);
});

it("takes under 10 ms per line once the dictionary is loaded", async () => {
  const lines = [
    "今日はいい天気ですね、散歩に行きましょう",
    "ちょっと待ってください、すぐに戻ります",
    "東京駅で友達と待ち合わせをしています",
    "このラーメンは本当においしいと思います",
    "明日の会議は午後三時から始まります",
    "コーヒーを飲みながら本を読むのが好きです",
    "彼女は日本語を勉強しているそうです",
    "電車が遅れているので少し遅くなります",
    "新しいパソコンを買いたいと思っています",
    "週末は家族と一緒に映画を見に行きました",
    "このアプリはとても使いやすいですね",
    "雨が降りそうだから傘を持って行こう",
    "先生に質問したいことがあります",
    "夏休みに北海道へ旅行する予定です",
    "駅の近くに新しいカフェができました",
    "子供たちは公園で元気に遊んでいます",
    "その話は前に聞いたことがあるよ",
    "もう少しゆっくり話してくれませんか",
    "冷蔵庫に牛乳が残っているはずです",
    "昨日の試合は本当にすごかったですね",
  ];
  await createLineRomanizer(loadRealTokenizer)("準備", macron);
  const startedAt = performance.now();
  for (let i = 0; i < 200; i++) {
    const romanizeLine = createLineRomanizer(loadRealTokenizer);
    await romanizeLine(lines[i % lines.length] ?? "", macron);
  }
  const averageMs = (performance.now() - startedAt) / 200;
  expect(averageMs).toBeLessThan(10);
});

it.each([
  ["😀😀😀テスト", "😀😀😀 tesuto"],
  ["🎵🎵 歌って 🎵", "🎵🎵 utatte 🎵"],
  ["テスト😀😀です", "tesuto 😀😀 desu"],
])("keeps the Japanese around runs of emoji: %s", async (text, expected) => {
  const romanizeLine = createLineRomanizer(loadRealTokenizer);
  await expect(romanizeLine(text, macron)).resolves.toBe(expected);
});
