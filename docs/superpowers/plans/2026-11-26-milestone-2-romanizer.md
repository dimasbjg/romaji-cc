# Milestone 2: Romanizer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Japanese caption text goes in and romaji comes out, in all three styles, with word spacing on or off. Everything runs in Node, and `npm test` passes.

**Architecture:** This is a pipeline of small pure steps:

1. Normalize with NFKC.
2. kuromoji splits the text into tokens.
3. `token-kana` turns each token into kana.
4. `word-spacing` groups tokens into words.
5. `kana-to-romaji` turns each word into romaji.
6. `romanize` joins the words with spaces and punctuation.

`createLineRomanizer` wraps the pipeline with the tokenizer loader and a cache. Milestone 3 passes in a loader that works in Chrome. This milestone's tests pass in kuromoji's own Node loader.

**Tech Stack:** TypeScript 7 (strict), kuromoji 0.1.2 with `@types/kuromoji`, WanaKana 5.3.1, Vitest 5, Node 22.

**Spec:** `docs/superpowers/specs/2026-11-26-romaji-captions-design.md`, sections "Romanizer", "Logging" and "Files". Requirements are in `docs/requirements.md` ("Romanization rules", "Starter test cases"). Where the two disagree, the spec wins.

## Global Constraints

- Run Node commands with `export PATH=/opt/homebrew/opt/node@22/bin:$PATH` first.
- No new runtime dependencies.
- Kotlin rules don't apply. The owner's general rules do: no comments by default, only a one-line "why". Clear names, one job per file, plain wording in messages.
- Styles: `"macron"` (default), `"plain"`, `"wapuro"`. Word spacing defaults to on.
- Performance: romanizing a line takes under 10 ms once the tokenizer is loaded.
- Log through `src/shared/log.ts` only. Every message starts with `[Romaji Captions]`. Use `console.debug` for status and `console.warn` only for real failures.
- Some readings depend on IPADIC. If a test's expected value disagrees with the dictionary, check the dictionary's tokens and fix the expectation, not the code. Record it as a ruling.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Lines with symbols and emoji** (`♪～`, `(笑)`, `🎵`) come through without errors, with the symbols kept. Test in Task 4.
2. **A token with no reading that isn't kana**, such as a rare kanji or an emoji, is kept as it was, not dropped. Test in Task 3.
3. **The same line in two styles** must not come back from the cache in the wrong style. Test in Task 5.
4. **A dictionary that fails to load** gives one warning and one rejected promise. It doesn't retry on every caption line. Test in Task 5.
5. **A line that is only punctuation or spaces** gives punctuation back, not an error and not `undefined`. Test in Task 4.

---

## File map

| File | Job |
|---|---|
| `tsconfig.json` | `src/` only, Chrome types only |
| `tsconfig.node.json` | `tests/`, `scripts/` and `build.mjs`, with Node types |
| `src/shared/log.ts` | `logDebug`, `logWarning` with the `[Romaji Captions]` tag |
| `src/romaji/romaji-options.ts` | `RomajiStyle`, `RomanizeOptions`, `DEFAULT_ROMANIZE_OPTIONS` |
| `src/romaji/kana-to-romaji.ts` | Katakana word to romaji in one style |
| `src/romaji/tokenizer.ts` | Builds kuromoji once for a given dictionary loader |
| `src/romaji/token-kana.ts` | One token to `TokenText` (spoken and written kana, or raw text) |
| `src/romaji/punctuation.ts` | Which characters are punctuation, ASCII replacements, which side they attach to |
| `src/romaji/word-spacing.ts` | Groups tokens into `Word`s |
| `src/romaji/romanize.ts` | `romanizeTokens` (pure) and `createLineRomanizer` (loader + cache) |
| `src/romaji/romaji-cache.ts` | LRU cache, 500 entries |
| `src/romaji/detect.ts` | `isJapanese` |
| `tests/*.test.ts` | One test file per source file that has rules |

---

### Task 1: Separate type configs and the logger

**Files:**
- Modify: `tsconfig.json`, `package.json` (`typecheck` script), `tests/build.test.ts` (type-check test)
- Create: `tsconfig.node.json`, `src/shared/log.ts`
- Test: `tests/log.test.ts`

**Interfaces:**
- Produces: `logDebug(message: string, ...details: unknown[]): void` and `logWarning(message: string, ...details: unknown[]): void`

- [ ] **Step 1: Write the failing test `tests/log.test.ts`**

```ts
it("tags debug messages and sends them to console.debug", () => {
  const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
  logDebug("dictionary loaded in 420 ms");
  expect(debug).toHaveBeenCalledWith("[Romaji Captions] dictionary loaded in 420 ms");
});

it("tags warnings, sends them to console.warn and passes details along", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const error = new Error("boom");
  logWarning("couldn't load the dictionary", error);
  expect(warn).toHaveBeenCalledWith("[Romaji Captions] couldn't load the dictionary", error);
});
```

- [ ] **Step 2: Run `npx vitest run tests/log.test.ts`**. Expected: FAIL, because the module is missing.
- [ ] **Step 3: Write `src/shared/log.ts`**
- [ ] **Step 4: Split the type configs**
  - `tsconfig.json`: same options, but `types: ["chrome"]`, `include: ["src"]`, and no `allowJs`.
  - `tsconfig.node.json`: `extends: "./tsconfig.json"`, `types: ["chrome", "node"]`, `allowJs: true`, `include: ["src", "tests", "scripts", "build.mjs"]`.
  - `typecheck` script: `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json`.
  - In `tests/build.test.ts`, the type-check test runs `process.execPath` with `node_modules/typescript/bin/tsc` once for each config. This also fixes the `npx tsc` minor from milestone 1.
  - If kuromoji's types pull Node types into `src/` anyway, keep the split and record a ruling.
- [ ] **Step 5: Run `npm test`**. Expected: PASS, with 10 tests.
- [ ] **Step 6: Commit** with the message "Separate Node types from browser code, add the tagged logger".

---

### Task 2: Kana to romaji

**Files:**
- Create: `src/romaji/romaji-options.ts`, `src/romaji/kana-to-romaji.ts`
- Test: `tests/kana-to-romaji.test.ts`

**Interfaces:**
- Produces:
  - `type RomajiStyle = "macron" | "plain" | "wapuro"`
  - `interface RomanizeOptions { style: RomajiStyle; wordSpacing: boolean }`
  - `const DEFAULT_ROMANIZE_OPTIONS: RomanizeOptions = { style: "macron", wordSpacing: true }`
  - `kanaToRomaji(katakana: string, style: RomajiStyle): string`. The input is one word in katakana. It may contain `ー` and `ッ`.

- [ ] **Step 1: Write the failing test**, a table run with `it.each`:

| Input | macron | plain | wapuro |
|---|---|---|---|
| `コーヒー` | `kōhī` | `kohi` | `koohii` |
| `トーキョー` | `tōkyō` | `tokyo` | `tookyoo` |
| `マッテ` | `matte` | `matte` | `matte` |
| `マッチャ` | `matcha` | `matcha` | `matcha` |
| `アッ` | `a` | `a` | `a` |
| `ゲンイン` | `gen'in` | `gen'in` | `gen'in` |
| `シンブン` | `shinbun` | `shinbun` | `shinbun` |
| `パーティー` | `pātī` | `pati` | `paatii` |
| `ファン` | `fan` | `fan` | `fan` |
| `ヴァイオリン` | `vaiorin` | `vaiorin` | `vaiorin` |
| `ウィ` | `wi` | `wi` | `wi` |
| `ディ` | `di` | `di` | `di` |
| `トゥ` | `tu` | `tu` | `tu` |
| `デュ` | `dyu` | `dyu` | `dyu` |
| `バッティング` | `battingu` | `battingu` | `battingu` |
| `ンー` | `n` | `n` | `n` |
| `ネーサン` | `nēsan` | `nesan` | `neesan` |

The wāpuro column uses `ー` as written. Task 3 gives wāpuro the reading spelling, so `トウキョウ` becomes `toukyou` there. Add one more row here: `トウキョウ` gives `toukyou` in wapuro.

- [ ] **Step 2: Run it.** Expected: FAIL, because the module is missing.
- [ ] **Step 3: Implement `kanaToRomaji`**
  - Split the input into runs without `ー` or `ッ`, `ー` marks and `ッ` marks.
  - Convert runs with WanaKana `toRomaji` and a `customRomajiMapping` covering ティ ti, ディ di, トゥ tu, ドゥ du, デュ dyu, テュ tyu, ファ fa, フィ fi, フェ fe, フォ fo, ヴァ va, ヴィ vi, ヴ vu, ヴェ ve, ヴォ vo, ウィ wi, ウェ we, ウォ wo, ツァ tsa.
  - `ッ` doubles the first consonant of the next run's romaji, with `t` before `ch`. At the end, it's dropped.
  - `ー` lengthens the last vowel written so far: macron gives `āīūēō`, plain adds nothing, wapuro repeats the vowel. With no vowel before it, it's dropped.
- [ ] **Step 4: Run it.** Expected: PASS.
- [ ] **Step 5: Commit** with the message "Kana to romaji in three styles".

---

### Task 3: Tokenizer and token to kana

**Files:**
- Create: `src/romaji/tokenizer.ts`, `src/romaji/token-kana.ts`
- Test: `tests/token-kana.test.ts`, `tests/tokenizer.test.ts`

**Interfaces:**
- Consumes: `logDebug` and `logWarning` (Task 1).
- Produces:
  - `type Tokenizer = kuromoji.Tokenizer<IpadicFeatures>`
  - `createTokenizerLoader(build: () => Promise<Tokenizer>): () => Promise<Tokenizer>`. It calls `build` at most once and returns the same promise every time. When the promise resolves, it logs `logDebug("dictionary loaded in <n> ms")`. When it rejects, it logs `logWarning("couldn't load the dictionary", error)` once, and later calls get the same rejected promise.
  - `buildKuromoji(dicPath: string): Promise<Tokenizer>` wraps `kuromoji.builder({ dicPath }).build`.
  - `type TokenText = { kind: "kana"; spoken: string; written: string } | { kind: "raw"; text: string }`
  - `tokenText(token: IpadicFeatures): TokenText`

- [ ] **Step 1: Write the failing tests**
  - `tests/tokenizer.test.ts`:
    - Two calls of a loader built from a counting fake `build` give the same promise, and `build` runs once.
    - A rejecting `build` gives one `console.warn` with the `[Romaji Captions]` tag, and both calls reject.
    - The real `buildKuromoji("node_modules/kuromoji/dict/")` splits `東京` into one token.
  - `tests/token-kana.test.ts`: tokenize with the real dictionary (built once in `beforeAll`), then check `tokenText` per token:

| Text | Token | Expected |
|---|---|---|
| 東京 | 東京 | `{ kind: "kana", spoken: "トーキョー", written: "トウキョウ" }` |
| 私は | は | spoken `ワ`, written `ワ` |
| 学校へ | へ | spoken `エ`, written `エ` |
| コーヒーを | を | spoken `オ`, written `オ` |
| こんにちは | こんにちは | spoken `コンニチワ`, written `コンニチワ` |
| 兄さん | 兄さん | spoken `ニイサン` |
| お姉さん | 姉さん | spoken `ネーサン`, written `ネエサン` |
| 思う | 思う | spoken `オモウ` |
| ヴァイオリン | ヴァイオリン | spoken `ヴァイオリン` |
| 行こう | う | spoken `ー`, written `ウ` |
| YouTube | YouTube | `{ kind: "raw", text: "YouTube" }` |

  Also check a made-up token with no reading and a kana surface, `{ surface_form: "ぽよおお", word_type: "UNKNOWN", … }`. It gives spoken `ポヨーー`, written `ポヨオオ`. A made-up token with no reading and the surface `𠮷` gives `{ kind: "raw", text: "𠮷" }`.
- [ ] **Step 2: Run them.** Expected: FAIL, because the modules are missing.
- [ ] **Step 3: Implement both files** following the spec's "From tokens to kana" rules 1 to 6.
  - Rule 6, for unknown kana words: a vowel kana `ア`, `ウ` or `オ` that repeats the vowel before it becomes `ー` in `spoken`. That covers `aa`, `ou`, `oo` and `uu`.
- [ ] **Step 4: Run them.** Expected: PASS. If a reading differs from the table, check the token and fix the table, with a ruling.
- [ ] **Step 5: Commit** with the message "Tokenizer loader and token to kana".

---

### Task 4: Word spacing, punctuation and `romanizeTokens`

**Files:**
- Create: `src/romaji/punctuation.ts`, `src/romaji/word-spacing.ts`, `src/romaji/romanize.ts` (only `romanizeTokens` in this task)
- Test: `tests/romanize.test.ts`

**Interfaces:**
- Consumes: `tokenText`, `kanaToRomaji`, `RomanizeOptions`.
- Produces:
  - `type Word = { kind: "japanese"; tokens: IpadicFeatures[] } | { kind: "ascii"; text: string } | { kind: "punctuation"; text: string; attaches: "before" | "after" }`
  - `groupIntoWords(tokens: IpadicFeatures[]): Word[]`
  - `romanizeTokens(tokens: IpadicFeatures[], options: RomanizeOptions): string`
  - `punctuation.ts`: `toAsciiPunctuation(char: string): string`, `isPunctuation(char: string): boolean`, `attachesToNext(char: string): boolean`

- [ ] **Step 1: Write the failing test.** Tokenize with the real dictionary in `beforeAll`, after `normalize("NFKC")`, and call `romanizeTokens`. Use tables with `it.each`.
  - **Macron with spacing:** every row of the `docs/requirements.md` starter table, every row of the spec's "Extra romanizer tests", and these:

| Input | Expected |
|---|---|
| `「はい、そうです。」` | `"hai, sō desu."` |
| `えっ！？本当？` | `e!? hontō?` |
| `♪～すごい` | `♪~ sugoi` |
| `(笑)` | `(笑)` |
| `🎵` | `🎵` |
| `。。。` | `...` |
| `　` (a full-width space) | `` (empty) |
| `` (empty) | `` |
| `Hello, world!` | `Hello, world!` |
| `すげー` | `sugē` |
| `静かな人` | `shizuka na hito` |

  - **Plain:** `東京に行きます` gives `tokyo ni ikimasu`, `コーヒーを飲みたい` gives `kohi o nomitai`, `学校へ行く` gives `gakko e iku`, `ありがとうございます` gives `arigato gozaimasu`.
  - **Wāpuro:** the same four give `toukyou ni ikimasu`, `koohii o nomitai`, `gakkou e iku`, `arigatou gozaimasu`. `こんにちは` gives `konnichiwa`.
  - **Spacing off:** `私は学生です` gives `watashiwagakuseidesu`, `YouTubeを見る` gives `YouTube omiru`, and `「はい、そうです。」` gives `"hai, sōdesu."`.
  - The `(笑)` and `🎵` rows hold whatever the dictionary splits them into. If the result isn't as written, check the tokens first, then either fix the code or fix the row with a ruling. Never lose characters.
- [ ] **Step 2: Run it.** Expected: FAIL, because the module is missing.
- [ ] **Step 3: Implement `punctuation.ts`.** Map `。` to `.`, `、` to `,`, `「」『』` to `"`, `【` to `[`, `】` to `]`, `・` to a space, `〜` to `~`. Everything else stays. Opening `「『【(["` attach to the next word. All other punctuation attaches to the word before.
- [ ] **Step 4: Implement `groupIntoWords`** following the spec's "Word spacing" rules and its ASCII rule.
  - Neighboring tokens with only ASCII, other than spaces, form one `ascii` word. Leading closing signs `!?.,)]` split off as punctuation.
  - Space tokens (`記号-空白`) only separate words.
  - A token whose text is all punctuation characters becomes a `punctuation` word. Decide this by characters, not part of speech.
  - Other non-kana raw tokens (♪, 笑, emoji) become a `japanese` word, so their text comes through.
- [ ] **Step 5: Implement `romanizeTokens`.** Romanize each Japanese word: join its `spoken` kana for macron and plain, or its `written` kana for wapuro, then call `kanaToRomaji`. Raw parts come through as they were.
  - Join the words with one space.
  - Punctuation attaches on its side, with a space after a converted `、` or `。` when more follows.
  - With spacing off, drop the space between two Japanese words only.
  - Trim the result.
- [ ] **Step 6: Run it.** Expected: PASS. Fix rows only with a ruling that names the dictionary's tokens.
- [ ] **Step 7: Commit** with the message "Word spacing, punctuation and romanizeTokens".

---

### Task 5: Detection, cache, line romanizer and speed

**Files:**
- Create: `src/romaji/detect.ts`, `src/romaji/romaji-cache.ts`
- Modify: `src/romaji/romanize.ts` (add `createLineRomanizer`)
- Test: `tests/detect.test.ts`, `tests/romaji-cache.test.ts`, `tests/line-romanizer.test.ts`

**Interfaces:**
- Produces:
  - `isJapanese(text: string, previousLineWasJapanese: boolean): boolean`
  - `class RomajiCache { constructor(maxEntries = 500); get(key: string): string | undefined; set(key: string, value: string): void }`
  - `createLineRomanizer(loadTokenizer: () => Promise<Tokenizer>): (text: string, options: RomanizeOptions) => Promise<string>`

- [ ] **Step 1: Write the failing tests**
  - `detect`: `こんにちは` gives true, `カタカナ` true, `東京` gives false after a non-Japanese line and true after a Japanese one. `Hello` gives false, `123` false, empty false, `你好吗` false after a non-Japanese line.
  - `RomajiCache`: with `maxEntries = 2`, after setting a, b, reading a, then setting c, b is gone and a and c stay.
  - `createLineRomanizer`, with the real loader for `node_modules/kuromoji/dict/`:
    - `私は学生です` gives `watashi wa gakusei desu`.
    - Full-width `１００円` gives `100en`.
    - The same text with `macron` then `plain` gives `tōkyō ni ikimasu` then `tokyo ni ikimasu`. This is the cache-key check.
    - A loader that rejects makes two calls reject, and the loader is called once. This uses `createTokenizerLoader` with a failing build.
    - Speed: after one warm-up call, 200 calls on 20 different lines of about 15 characters, with the cache bypassed, average under 10 ms per line. Bypass the cache with a fresh romanizer per line, or with unique text.
- [ ] **Step 2: Run them.** Expected: FAIL, because the modules are missing.
- [ ] **Step 3: Implement `isJapanese`** with `\p{Script=Hiragana}`, `\p{Script=Katakana}` and `\p{Script=Han}`.
- [ ] **Step 4: Implement `RomajiCache`** as an LRU on a `Map`: re-insert on `get`, and drop the oldest key when it's over the limit.
- [ ] **Step 5: Implement `createLineRomanizer`.** Normalize with NFKC. The cache key is `${style}|${wordSpacing}|${normalized}`. Await the tokenizer, then call `romanizeTokens`. Use one cache per romanizer.
- [ ] **Step 6: Run `npm test`.** Expected: PASS, with every test file green.
- [ ] **Step 7: Commit** with the message "Line romanizer with cache and Japanese detection".
