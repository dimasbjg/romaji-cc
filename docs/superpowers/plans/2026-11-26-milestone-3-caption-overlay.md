# Milestone 3: Caption Overlay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On a YouTube video with Japanese captions on, a romaji line shows under each caption line. This works through moving to the next video, fullscreen, and the `youtube-pip` window. We also measure the dictionary load's memory and page freeze, to decide whether to stay with approach A.

**Architecture:**
- The content script finds the player (`player-finder`) and watches its captions (`caption-observer`). For each caption line, it adds or updates a romaji line right after it (`romaji-line`).
- Our styles go in a `<style>` tag inside the player (`player-styles`), so they move into PiP with it.
- The romanizer from milestone 2 runs in the page. kuromoji's loader is swapped at build time for `dictionary-loader`, which uses `fetch` and Chrome's built-in unzip.

**Tech Stack:** TypeScript, esbuild plugin, happy-dom (new dev dependency, for DOM tests only), Vitest, Chrome MV3.

**Spec:** `docs/superpowers/specs/2026-11-26-romaji-captions-design.md`, sections "Loading the dictionary", "Captions on the page", "PiP", "Logging" and the milestone 3 row. Requirements are in `docs/requirements.md` ("YouTube caption DOM", "Manual test checklist").

## Global Constraints

- Run Node commands with `export PATH=/opt/homebrew/opt/node@22/bin:$PATH` first.
- Runtime dependencies stay kuromoji and wanakana. happy-dom is a dev dependency only.
- No network requests except fetching our own `dict/` files from the extension.
- All YouTube selectors live in `src/content/youtube-selectors.ts`.
- Make elements with `player.ownerDocument`, never the global `document`. The player may be in the PiP window.
- No debounce. No `requestAnimationFrame`.
- Fail silently: no console output except `[Romaji Captions]` debug lines and the loader's one warning. No unhandled promise rejections.
- Default look for now (milestone 4 adds settings): Both mode, macron style, spacing on, romaji at 85% of the caption's font size, color `#FFE680`.
- Commits end with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01QTxY66ibwVNzF6JtTex6iY
  ```

## Review Focus

1. **The dictionary fails to load in Chrome.** Every caption line then gets a rejected promise. Expected: one warning, no "Uncaught (in promise)", no more attempts, the captions untouched. Test in Task 3.
2. **YouTube replaces the caption window, or wipes our line, while a romanization is still running.** Expected: no line written to a detached element, and no doubled romaji lines. Test in Task 3.
3. **Our own DOM changes trigger the observer.** Expected: no endless loop, and romanize isn't called again for the same text. Test in Task 3.
4. **A caption track switches to English mid-video.** Expected: the romaji lines disappear, and the English lines get none. Test in Task 3.
5. **The player is in the PiP window.** Elements made with the wrong document fail there. Expected: our nodes belong to the player's own document. Test in Task 3, then checked by hand in Task 5.

---

## File map

| File | Job |
|---|---|
| `scripts/kuromoji-browser-plugin.mjs` | esbuild plugin: swaps kuromoji's loader for ours, and gives `path` a stand-in |
| `src/romaji/dictionary-loader.ts` | `FetchDictionaryLoader`: fetches and unzips the dictionary files |
| `src/romaji/url-path.ts` | `join` stand-in for kuromoji's `path` import |
| `src/romaji/kuromoji-internals.d.ts` | Types for `kuromoji/src/loader/DictionaryLoader` and `kuromoji/src/Tokenizer` |
| `src/content/youtube-selectors.ts` | Every YouTube selector and our class names |
| `src/content/player-finder.ts` | Finds `#movie_player` in the page or the PiP window, and reports changes |
| `src/content/romaji-line.ts` | Creates, updates and removes our romaji line next to a caption line |
| `src/content/player-styles.ts` | Adds and removes our `<style>` inside the player |
| `src/content/caption-observer.ts` | Watches a player's captions and keeps romaji lines in step |
| `src/content/pause-meter.ts` | Measures the longest page freeze while the dictionary loads |
| `src/content/index.ts` | Starts everything |

---

### Task 1: Load the dictionary in Chrome

**Files:**
- Create: `scripts/kuromoji-browser-plugin.mjs`, `src/romaji/dictionary-loader.ts`, `src/romaji/url-path.ts`, `src/romaji/kuromoji-internals.d.ts`
- Modify: `build.mjs` (add the plugin to `buildOptions`), `tests/build.test.ts`
- Test: `tests/dictionary-loader.test.ts`

**Interfaces:**
- Produces:
  - `class FetchDictionaryLoader extends DictionaryLoader`, with `constructor(dicPath: string)`. The constructor sets an own-property `loadArrayBuffer(url, callback)`. kuromoji calls that function without `this`, and gives it a URL built with `path.join`. The function uses only the file name from that URL, fetches `dicPath + fileName`, unzips it with `DecompressionStream("gzip")`, and calls `callback(null, arrayBuffer)`. On a non-OK response or a thrown error, it calls `callback(error)`.
  - The plugin resolves kuromoji's `./loader/NodeDictionaryLoader` import to a small CommonJS module, `module.exports = require(<abs path of dictionary-loader.ts>).FetchDictionaryLoader`. It resolves `path` to `url-path.ts`.
  - `url-path.ts`: `join(...parts: string[]): string`, which joins with `/` and drops doubled slashes between parts.

- [ ] **Step 1: Write the failing tests**
  - `tests/dictionary-loader.test.ts`: stub `globalThis.fetch` (`vi.stubGlobal`) so a URL `chrome-extension://test/dict/<file>` returns `new Response(readFileSync("node_modules/kuromoji/dict/<file>"))`, and any other URL returns status 404. Run `new FetchDictionaryLoader("chrome-extension://test/dict/").load(callback)`. Build `new Tokenizer(dic)` from `kuromoji/src/Tokenizer` and tokenize `東京に行きます`. Expect the surfaces `["東京","に","行き","ます"]`. Also expect every fetched URL to start with `chrome-extension://test/dict/`.
  - Second test: one file returns 404, and `load` calls back with an error that names the file.
  - `tests/build.test.ts`: `dist/content.js` doesn't contain `XMLHttpRequest`, which proves the old loader is gone. It does contain `DecompressionStream`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** the loader, the `path` stand-in, the `.d.ts` and the plugin. Add `plugins: [kuromojiBrowserPlugin()]` to `buildOptions`. The content script doesn't import the tokenizer until Task 4. So in this task, to make the bundle check meaningful, have `src/content/index.ts` import `buildKuromoji` and keep it referenced. Task 4 replaces this.
- [ ] **Step 4: Run `npm test` and `npm run typecheck`.** Expected: PASS.
- [ ] **Step 5: Commit** with the message "Load the dictionary in Chrome with fetch and the built-in unzip".

---

### Task 2: Selectors, player finder and styles

**Files:**
- Create: `src/content/youtube-selectors.ts`, `src/content/player-finder.ts`, `src/content/player-styles.ts`
- Modify: `package.json` (dev dependency `happy-dom`)
- Test: `tests/player-finder.test.ts` (starts with `// @vitest-environment happy-dom`)

**Interfaces:**
- Produces:
  - `SELECTORS = { player: "#movie_player", captionLine: ".caption-visual-line", captionSegment: ".ytp-caption-segment" } as const`, plus `OUR_CLASSES = { romajiLine: "jr-romaji-line", romajiSegment: "jr-romaji-segment", style: "jr-style" } as const`.
  - `watchForPlayer(onPlayerChange: (player: HTMLElement | null) => void, environment?: { page: Document; pipDocument: () => Document | undefined }): () => void`. It checks on start, on `yt-navigate-finish`, when a PiP window opens (`documentPictureInPicture` `enter`, if it exists) or closes (that window's `pagehide`), and through a `MutationObserver` on the page while no player is found. It calls back only when the player actually changes. It keeps the current player while it's connected and its window isn't closed, and prefers the PiP window's player. Return value: a stop function.
  - `addPlayerStyles(player: HTMLElement): void` adds one `<style class="jr-style">` inside the player if it's not there yet. The CSS: `.jr-romaji-line { display: block; }` and `.jr-romaji-segment { color: #FFE680; }`. `removePlayerStyles(player: HTMLElement): void` removes it.

- [ ] **Step 1: Write the failing tests** with happy-dom:
  - finds a player that's already in the page
  - finds a player added later, and stops watching the page after that (a second added player doesn't trigger a callback)
  - after `yt-navigate-finish` with the player replaced, it reports the new one
  - with a PiP document that holds a player, it reports that one
  - a player removed from the page with none left gives `null`
  - `addPlayerStyles` twice leaves one `<style>`, and `removePlayerStyles` removes it
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Install `happy-dom` as a dev dependency first.
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** with the message "Find the player in the page or PiP, and add our styles to it".

---

### Task 3: Romaji lines and the caption observer

**Files:**
- Create: `src/content/romaji-line.ts`, `src/content/caption-observer.ts`
- Test: `tests/caption-observer.test.ts` (happy-dom)

**Interfaces:**
- Consumes: `SELECTORS`, `OUR_CLASSES`, `addPlayerStyles` and `removePlayerStyles` (Task 2), `isJapanese` (milestone 2), `RomanizeOptions`.
- Produces:
  - `romaji-line.ts`:
    - `romajiLineAfter(captionLine: Element): HTMLElement | undefined` gives the next sibling if it's ours.
    - `ensureRomajiLine(captionLine: Element): HTMLElement` creates a `<span class="jr-romaji-line">` with `captionLine.ownerDocument`, holding one `<span class="ytp-caption-segment jr-romaji-segment">`, and inserts it right after the caption line.
    - `showRomaji(romajiLine: HTMLElement, captionLine: Element, romaji: string): void` sets the text. It copies the first caption segment's inline `style`, then sets `color: #FFE680` and `font-size` to 85% of that segment's font size, if the size is in px.
    - `removeRomajiLines(root: Element): void` removes all of ours.
  - `caption-observer.ts`: `watchCaptions(player: HTMLElement, romanizeLine: (text: string, options: RomanizeOptions) => Promise<string>, options: RomanizeOptions): () => void`. It adds the styles and renders once. Then a `MutationObserver` (`childList`, `characterData`, `subtree`) renders again on each change that isn't only ours. Rendering:
    1. Remove our lines that no longer follow a caption line.
    2. Walk the caption lines in order, keeping "previous line was Japanese".
    3. A non-Japanese line gets its romaji line removed.
    4. A Japanese line gets `ensureRomajiLine`. If its `data-jr-source` already equals the text, it's skipped. Otherwise set `data-jr-source`, call `romanizeLine`, and when the promise resolves, write the romaji only if the line is still connected and `data-jr-source` still matches.
    5. If any call rejects, stop: disconnect, remove our lines and styles, and swallow the rejection.

    Calling the stop function disconnects the observer and removes our lines and styles.

- [ ] **Step 1: Write the failing tests** with happy-dom and a fake romanizer (`async (text) => "r:" + text`, with a call counter):
  - two caption lines `こんにちは` and `東京` each get a romaji line right after them, with text `r:こんにちは` and `r:東京`
  - our line uses the caption line's `ownerDocument`. Build the player inside a second happy-dom `Document`.
  - changing a caption segment's text updates the romaji, and the old text is never written afterwards. Use a romanizer whose promises resolve in reverse order.
  - rendering our own lines doesn't call the romanizer again. After things settle, the call count for unchanged text stays the same through another mutation that only touches our nodes.
  - removing the caption window removes our lines. Re-adding it twice gives exactly one romaji line per caption line.
  - an English line `Hello` gets no romaji line. When a Japanese line turns into an English one, its romaji line is removed.
  - a romanizer that rejects: no unhandled rejection (listen for `unhandledrejection` or use `process.on`), the romanizer isn't called again on the next mutation, our nodes are gone, and the caption text is unchanged.
  - the stop function removes our lines and our `<style>`.
  - the copied style: a segment with `style="font-size: 20px; background: rgba(8, 8, 8, 0.75)"` gives a romaji segment with `font-size: 17px`, the same background, and color `#FFE680`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement both files.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit** with the message "Show romaji lines under caption lines and keep them in step".

---

### Task 4: Wire it up, and measure the dictionary load

**Files:**
- Create: `src/content/pause-meter.ts`
- Modify: `src/content/index.ts`
- Test: `tests/pause-meter.test.ts`

**Interfaces:**
- Produces: `measureLongestPause<T>(work: () => Promise<T>, observeLongTasks?: (onDuration: (ms: number) => void) => () => void): Promise<{ result: T; longestPauseMs: number }>`. The default observer uses `PerformanceObserver` with `{ type: "longtask", buffered: false }` and reports nothing if long tasks aren't supported.
- `index.ts`:
  - `const loadTokenizer = createTokenizerLoader(async () => { const { result, longestPauseMs } = await measureLongestPause(() => buildKuromoji(chrome.runtime.getURL("dict/"))); logDebug(\`longest page freeze while loading the dictionary: ${longestPauseMs} ms\`); return result; })`
  - `const romanizeLine = createLineRomanizer(loadTokenizer)`
  - `watchForPlayer` starts or stops `watchCaptions(player, romanizeLine, DEFAULT_ROMANIZE_OPTIONS)` when the player changes, with `logDebug("watching captions in the page")` or `"…in the PiP window"`.
  - Wrap startup in try/catch. On an error, call `logWarning("couldn't start", error)` once.

- [ ] **Step 1: Write the failing test.** A fake observer reports 50 and 230 during the work, so the result is `longestPauseMs: 230`, with the work's result passed through. With no long tasks, it's 0. The fake observer's stop function is called once.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement** `pause-meter.ts` and `index.ts`.
- [ ] **Step 4: Run `npm test`, `npm run typecheck` and `npm run build`.** Expected: all pass, and `dist/content.js` is built.
- [ ] **Step 5: Commit** with the message "Wire up captions in the content script and measure the dictionary load".

---

### Task 5: Check it in Chrome (owner, about 15 minutes)

Only a person can do this. Stop and ask the owner. Give them these steps in plain words. Reload the extension on `chrome://extensions` first.

1. Open a video with **human-made** Japanese captions and turn CC on. Romaji shows under each line.
2. Open a video with only **auto-generated** Japanese captions. Romaji keeps up as words roll in, and isn't cut off.
3. Click another video in the sidebar, without reloading. Romaji still shows.
4. Try **theater mode** and **fullscreen**.
5. Change the caption size in YouTube's caption settings. The romaji follows.
6. Switch the caption track to English. The romaji disappears.
7. Open the **PiP window** with `youtube-pip`, then browse in the main tab, let the next video start, and close PiP.
8. Open DevTools → Console, set the level to include **Verbose**, and filter for `[Romaji Captions]`. Write down the "dictionary loaded in" and "longest page freeze" numbers. Check that there are no red errors from the extension.
9. Open Chrome's menu → More tools → **Task Manager**. Write down the YouTube tab's memory before turning on CC and after the romaji shows.

From their answers: fix what broke, each fix with a test. For step 8 and 9, compare against the spec's limits (200 ms freeze, 250 MB growth). If either is over, take the A-or-C question back to the owner.
