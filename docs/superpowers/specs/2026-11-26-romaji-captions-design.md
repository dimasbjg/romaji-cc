# Romaji Captions: design

`docs/requirements.md` has the full requirements. This doc adds the decisions made since then. Where the two
disagree, this doc wins.

Labels used below:

- **Decided**: the owner said so, in `docs/requirements.md` or in the design talk.
- **Proposed**: Claude's call. It becomes the plan once the owner approves this doc.
- **Measured**: seen by running the packages in Node.
- **To check**: not tested in Chrome yet.

## Why we're building it

Existing extensions that show romaji on YouTube are closed source or unmaintained. The owner wants a
small codebase they can read and change. It's for personal use, with the source public on GitHub.

## Goals (decided)

- Show romaji under the Japanese captions YouTube is already showing.
- Work on watch pages (theater and fullscreen too), in `youtube.com/embed` players, and in the PiP
  window opened by the owner's `youtube-pip` extension.
- Give the popup settings listed in `docs/requirements.md`, applied right away.
- Run fully in the browser, with no network requests of our own.

## Not goals (decided)

- Making captions when YouTube shows none. No captions on screen means no romaji, in PiP too.
- Chrome Web Store listing.
- Shorts, mobile YouTube, translation, furigana, Firefox.

**Proposed:** Chrome's own video-only PiP and `youtube-nocookie.com` embeds are out too.

**Possible v2 (decided to wait):** other video sites, each switched on per site by the owner and off by
default. Chrome's optional site access would let the extension ask for a site only when it's switched
on, so it doesn't run anywhere else. Each site needs its own caption code, and this adds the `scripting`
permission.

## What would make it a failure

- It breaks YouTube's player, or fills the console with errors.
- It becomes hard to read, or depends on `youtube-pip`. Both extensions must work without each other.

## Constraints

- Manifest V3, TypeScript in strict mode, esbuild, kuromoji, WanaKana, Vitest. Ask before adding
  another runtime dependency. (Decided)
- The only permission is `storage`. (Decided)
- The default Node on this machine is 16, which is too old for Vitest 5. Homebrew also has Node
  22.23.4, which works: `/opt/homebrew/opt/node@22/bin`. The repo gets an `.nvmrc` with `22`, and the
  README says so. (Proposed)
- Build one milestone at a time and stop for the owner's go-ahead after each. (Decided)

## Approaches: where the tokenizer runs

The tokenizer is the part that splits text into words and finds how they're read.

| | A. Each tab | B. Hidden page (`chrome.offscreen`) | C. Service worker |
|---|---|---|---|
| Memory | ~160 MB per tab with Japanese captions | ~160 MB once | ~160 MB once, freed when idle |
| Can loading stutter the page? | Yes, briefly | No | No |
| Extra permission | None | `offscreen` | None |
| Code | Least | Most | Middle |
| Downside | Memory adds up over tabs | Three places to debug | Loads again after ~30 s idle |

**Decided: A, with C as the fallback.** A is the easiest to read and audit, and only one or two tabs
are likely to be open.

At the end of milestone 3 we measure A in Chrome. **Proposed limits:** talk about moving to C if the
dictionary load freezes the page for more than 200 ms in one go, or a tab grows by more than 250 MB.
The owner decides.

To keep that move small, caption code calls only `romanizeLine(text, options): Promise<string>` and
never touches kuromoji.

## Loading the dictionary (proposed)

kuromoji's browser loader can't be used as it is. **Measured:** it builds the file path with
`path.join`, which turns `chrome-extension://id/dict/` into `chrome-extension:/id/dict/`. It also
unzips in JavaScript, which took about 0.7 s in total.

- `dictionary-loader.ts` replaces that loader in the browser build. It gets each file with `fetch`
  from `chrome.runtime.getURL("dict/")` and unzips it with `DecompressionStream`, Chrome's built-in
  unzip, which works in the background.
- esbuild swaps the loader in, and gives kuromoji's `path` import a small stand-in.
- Tests in Node use kuromoji's own loader.
- The first Japanese caption starts the load, once per page. If it fails, log one warning and show no
  romaji until the page is reloaded.
- The dictionary files are listed in `web_accessible_resources` for `https://www.youtube.com/*` only.

## Romanizer

### Before tokenizing (proposed)

Run the line through `normalize("NFKC")`, which turns full-width `１００％` and `ＡＢＣ` into `100%` and
`ABC`. Without it, **measured:** kuromoji reads `１００円` as `ichi zero zero en`. Use the normalized
text as the cache key.

Keep ASCII text (plain English letters, digits and signs) as it was: neighboring ASCII tokens form one
word with no added spaces. So `1,000円` is `1,000en`, `J-POP` stays `J-POP`, and `don't` stays `don't`.
Closing signs at the start of such a run (`!`, `?`, `.`, `,`, `)`) belong to the word before.

### From tokens to kana (proposed)

`docs/requirements.md` uses kuromoji's `reading` and finds long vowels by spelling. kuromoji also gives a
`pronunciation`, which already knows 東京 is `トーキョー` and 思う is `オモウ`. So:

1. Start from `reading`. With no reading, use the original text if it's kana (as katakana). Otherwise
   keep the original text as it is.
2. If `pronunciation` has the same length, compare them one character at a time:
   - reading `ハ`, pronunciation `ワ`: use `ワ`. Same for `ヘ` and `エ`.
   - pronunciation `ー`, reading anything but `イ` or `ー`: mark a **long vowel**. Remember the
     original character for wāpuro.
3. Ignore every other difference. This keeps `ヴァイオリン` as `vaiorin`, `兄さん` as `niisan`, and
   `という` as `toiu`. The dictionary treats `という` as one word, so it gets no space inside.
4. The particle を becomes `オ`.
5. The auxiliary う (行こ + う, でしょ + う) marks a long vowel.
6. For words kuromoji doesn't know, kana `ou`, `oo`, `uu` and `aa` count as long vowels.

This removes the special case for verb endings such as 思う. It also gets こんにちは right, where
`reading` alone gives `konnichiha`.

### From kana to romaji (proposed)

- Join the kana of one word first, so 待っ + て becomes `matte`.
- Handle `ッ`, `ー` and marked long vowels ourselves, and use WanaKana for the rest. **Measured:**
  WanaKana gives `tei` for ティ, `fua` for ファ and `vua` for ヴァ. Its `customRomajiMapping` option
  fixes these, except right after ッ.
- `ッ` doubles the next consonant (`t` before `ch`). At the end of a word it's dropped.

| Style | Marked long vowel | `ー` |
|---|---|---|
| Macron | `tōkyō` | `kōhī` |
| Plain | `tokyo` | `kohi` |
| Wāpuro | `toukyou` | `koohii` |

Particles are `wa`, `e` and `o` in every style. `ee` from ネーサン is a long vowel too: `nēsan`.

### Word spacing (proposed)

`docs/requirements.md` says to attach every 助動詞 (auxiliary), but its own tests expect `gakusei desu` and
`arigatō gozaimasu`. These rules fit both. Attach a token to the word before it when it is:

- a 助動詞 after a 動詞, 形容詞, 助動詞, or the 接続助詞 て/で (`mitemasu`). Forms of です, だ, ござる
  and ある (`特殊・デス`, `特殊・ダ`, `五段・ラ行特殊`, `五段・ラ行アル`) always start a new word
- a 接尾 (suffix), or a 動詞-非自立 that's a short form joined in speech (て, てる, ちゃう)
- て, で, ば, ちゃ, じゃ, たり, だり, ながら, つつ as 接続助詞 or 並立助詞
- ん as 名詞-非自立 (`ikun desu`)
- a number after a number, or a token that starts with `ー`

Attach a 接頭詞 (prefix) to the word after it, so お姉さん is `onēsan`. Punctuation sticks to its
word, and an opening quote or bracket sticks to the next one. Put one space after a converted `、` or
`。` inside a line. Find punctuation by its characters, because kuromoji tags some signs as nouns.

With word spacing off, remove the spaces between Japanese words and keep the ones around Latin text.

### Known limits

Wrong readings from the dictionary stay wrong: 何ですか becomes `nani desu ka`, 一本 becomes
`ichihon`, and a lone 笑, as in `(笑)`, becomes the name `emi` instead of `warai`.

## Captions on the page

### Finding the player (proposed)

- Look for `#movie_player` on load, on `yt-navigate-finish`, and when a PiP window opens or closes.
- Keep the current player while it's connected to the page or to an open PiP window. Otherwise look in
  the page, then in `documentPictureInPicture.window` if it's open.
- If there's no player yet, watch the page with a `MutationObserver` until one appears, then stop that
  observer. Embeds need this, because they may not fire `yt-navigate-finish` (**to check**).
- If YouTube replaces the player with no navigation or PiP event, romaji comes back at the next one.

### Rendering (proposed)

- One `MutationObserver` on the player. For each `.caption-visual-line`, put a romaji element right
  after it and skip changes made by our own elements.
- **No debounce.** **Measured:** splitting a line into words takes about 0.1 ms in Node. Timers can also
  be slow in a hidden tab, which is common when PiP is open. Don't use `requestAnimationFrame` either.
- `romanizeLine` is async, so before writing the result, check that the line still has the same text.
- The cache and Japanese detection follow `docs/requirements.md`.
- **To check first in milestone 3:** the real caption DOM, and whether YouTube cuts off the added lines
  in rolling auto-generated captions. If it does, tell the owner what we see before picking a fix.

### PiP

`youtube-pip` moves the real player element into a Document PiP window (a real browser window with its
own page). Our script stays in the main tab and keeps watching the same element.

- The manifest's CSS doesn't reach that window. Put our styles in a `<style>` tag inside the player, so
  they move with it. (Proposed)
- Make elements with `player.ownerDocument`, never the global `document`. (Proposed)
- Romaji must keep working when the owner browses in the main tab, when the next video starts in PiP,
  and when PiP closes. (Proposed)
- **To check:** that the observer survives the move, and that content scripts can read
  `documentPictureInPicture.window`.

## Logging (decided)

The owner asked for a tag on our console messages, so they're easy to find among YouTube's.

- Every message starts with `[Romaji Captions]`.
- Status messages, like "started" or "dictionary loaded in 420 ms", use `console.debug`. Chrome shows
  them only when the Console's **Verbose** level is on.
- `console.warn` is only for real failures, like the dictionary not loading. Never log once per caption
  line.

## Settings popup

The settings, options and defaults are in `docs/requirements.md`. (Decided)

Layout (proposed):

```
┌──────────────────────────────┐
│ Romaji Captions              │
│ Display  (•)Both ( )Romaji ( )Off
│ Style    [Hepburn, macrons ▾]│
│ Size     ────●───  85%       │
│ Color    ■ ■ ■ ■  [#FFE680]  │
│ Word spacing           [on]  │
└──────────────────────────────┘
```

- Size goes from 60% to 120% in steps of 5. Swatches: `#FFE680`, `#FFFFFF`, `#8FE3FF`, `#A8F0A0`.
- An invalid hex isn't saved.
- **Romaji only** hides a Japanese line only once its romaji is ready, so the screen is never blank.
- **Off** removes all our elements and stops the observer.

## Files (proposed)

One clear job per file:

```
src/manifest.json
src/content/index.ts               starts everything, handles navigation
src/content/youtube-selectors.ts   every YouTube selector
src/content/player-finder.ts       finds the player in the page or PiP
src/content/caption-observer.ts    watches caption lines
src/content/romaji-line.ts         adds, updates and removes romaji elements
src/content/player-styles.ts       the <style> tag inside the player
src/romaji/dictionary-loader.ts    loads dictionary files in Chrome
src/romaji/tokenizer.ts            loads kuromoji once
src/romaji/token-kana.ts           token to kana with long vowels marked
src/romaji/kana-to-romaji.ts       kana to one of the three styles
src/romaji/word-spacing.ts         which tokens form one word
src/romaji/punctuation.ts          Japanese punctuation to ASCII
src/romaji/romanize.ts             puts the steps together
src/romaji/romaji-cache.ts         LRU cache (drops the oldest entries), 500 lines
src/romaji/detect.ts               isJapanese
src/popup/                         popup.html, popup.ts, popup.css
src/shared/settings.ts             types, defaults, get, set, subscribe
tests/
```

The logger lives in `src/shared/log.ts`. Give `tests/` and the build scripts their own tsconfig with
Node types, and keep `src/` on Chrome types only, so browser code can't use `process` or `Buffer` by
mistake.

Content styles live in `player-styles.ts`, so there's no `styles.css`. `NOTICE` also lists the
packages kuromoji brings along that end up in the bundle.

## Milestones

| # | What | Done when |
|---|---|---|
| 1 | Scaffold | `npm run build` gives a `dist/` that Chrome loads without errors |
| 2 | Romanizer | `npm test` passes, with every row of the `docs/requirements.md` table |
| 3 | Captions, with PiP | The caption and PiP checks below pass, and memory and stutter are measured |
| 4 | Settings | Each setting changes a playing video right away, in PiP too |
| 5 | Polish | Auto-generated captions, cache and embeds checked; README, LICENSE, NOTICE done |

The code for embeds, the cache and fast caption updates can land earlier. Milestone 5 checks them.

### Checks to add to the `docs/requirements.md` list

- Open PiP with Japanese captions on. Romaji shows under them.
- With PiP open, browse in the main tab, switch to another tab, and let the next video start.
- Close PiP. Romaji is back on the page, and no line is doubled.
- Turn off `youtube-pip`. Everything else still works.

## Extra romanizer tests

| Input | Macron |
|---|---|
| こんにちは | konnichiwa |
| 大きい | ōkii |
| 行こう | ikō |
| 子牛 | koushi |
| お姉さん | onēsan |
| 兄さん | niisan |
| パーティー | pātī |
| 食べませんでした | tabemasen deshita |
| いいですか | ii desu ka |
| 行くんです | ikun desu |
| 食べちゃった | tabechatta |
| 見てます | mitemasu |
| 見てた | miteta |
| 食べてください | tabete kudasai |
| 学生である | gakusei de aru |
| 学生でございます | gakusei de gozaimasu |
| という | toiu |
| １００円 | 100en |
| 50％ | 50% |
| 1,000円 | 1,000en |
| J-POPとdon't stop | J-POP to don't stop |

## Left to the builder

Exact types, how to swap the loader in esbuild, CSS details, the LRU code, and extra tests.

Defaults used for the open questions in `docs/requirements.md`: the name is "Romaji Captions", and the style is
Hepburn with macrons.
