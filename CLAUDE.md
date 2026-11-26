# Project: YouTube Japanese Captions → Romaji (Chrome Extension)
 
## What we're building
 
A small, open-source Chrome extension (Manifest V3) that shows **romaji under YouTube's Japanese closed captions**, in real time, while the video plays. Kanji must be converted too (not just kana), so the extension needs a Japanese morphological analyzer to get readings.
 
Everything runs **locally in the browser**. No servers, no API keys, no analytics, no network requests except YouTube's own.
 
### Why it exists
Existing extensions that do this are closed source or unmaintained. The goal is a small, readable codebase the owner can audit and modify.
 
---
 
## Core user experience
 
1. User opens any YouTube video and turns on Japanese captions (CC) in the YouTube player — human-made or auto-generated.
2. The extension detects that the caption text is Japanese and renders a romaji line beneath each caption line.
3. User can switch display modes from the extension popup:
   - **Both** (default): Japanese caption on top, romaji below
   - **Romaji only**: hide the Japanese text, show only romaji
   - **Off**: extension does nothing (no DOM changes)
4. Settings persist across sessions and devices (`chrome.storage.sync`).
### Settings (popup)
| Setting | Options | Default |
|---|---|---|
| Display mode | Both / Romaji only / Off | Both |
| Romaji style | Hepburn with macrons (`Tōkyō`) / Hepburn plain (`Tokyo`) / Wāpuro (`toukyou`) | Hepburn with macrons |
| Romaji font size | relative to caption size, e.g. 60%–120% | 85% |
| Romaji color | preset swatches + custom hex | a soft yellow, e.g. `#FFE680` |
| Word spacing | spaces between words on/off | on |
 
Changes in the popup should apply immediately to open YouTube tabs (listen to `chrome.storage.onChanged`), no reload needed.
 
---
 
## Scope
 
### In scope (v1)
- `https://www.youtube.com/*` watch pages, including theater mode and fullscreen
- `https://www.youtube.com/embed/*` (embedded players)
- Human-made and auto-generated Japanese caption tracks
- Popup UI for settings
- Unit tests for the romanization logic
### Out of scope (for now)
- `m.youtube.com`, YouTube Music, Shorts (may work incidentally; don't spend effort)
- Translation to English, dictionary lookups, furigana-above-kanji mode (possible v2)
- Firefox build (keep code portable, but don't target it yet)
- Downloading/exporting subtitles
---
 
## Technical design
 
### Stack
- **Manifest V3**
- **TypeScript**, bundled with **esbuild** (keep tooling minimal — no frameworks, no React)
- **[kuromoji.js](https://github.com/takuyaa/kuromoji.js)** — Japanese morphological analyzer (IPADIC). Gives each token's reading in katakana and its part of speech.
- **[WanaKana](https://github.com/WaniKani/WanaKana)** — kana → romaji conversion
- **Vitest** for unit tests
Ask before adding any other runtime dependency.
 
> Note: `kuroshiro` wraps kuromoji + romaji conversion, but it's less actively maintained and gives less control over particles and long vowels. Use kuromoji + WanaKana directly with our own post-processing.
 
### Proposed file layout
```
/
├── CLAUDE.md
├── README.md              # install (load unpacked), usage, licenses
├── LICENSE                # MIT
├── NOTICE                 # third-party licenses (kuromoji Apache-2.0, IPADIC, WanaKana MIT)
├── package.json
├── tsconfig.json
├── build.mjs              # esbuild script; copies static files + kuromoji dict into dist/
├── src/
│   ├── manifest.json
│   ├── content/
│   │   ├── index.ts       # entry: SPA navigation handling, bootstraps observer
│   │   ├── captions.ts    # finds caption DOM, MutationObserver, renders romaji lines
│   │   └── styles.css
│   ├── romaji/
│   │   ├── tokenizer.ts   # loads kuromoji once, exposes tokenize()
│   │   ├── romanize.ts    # tokens → romaji string (particles, long vowels, spacing, styles)
│   │   └── detect.ts      # isJapanese(text)
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.ts
│   │   └── popup.css
│   └── shared/
│       └── settings.ts    # types, defaults, get/set/subscribe helpers
├── tests/
│   └── romanize.test.ts
└── dist/                  # build output; this folder is what gets loaded unpacked (gitignored)
```
 
### Manifest essentials
- `permissions`: `["storage"]` only (add `"offscreen"` only if we move the tokenizer there — see below)
- `host_permissions` / content script `matches`: `https://www.youtube.com/*`
- Content script with `all_frames: true` so embedded players work
- `web_accessible_resources`: the kuromoji dictionary files, matched to `https://www.youtube.com/*`, so the content script can load them via `chrome.runtime.getURL()`
- No remote code, no `eval` (MV3 forbids it anyway)
### YouTube caption DOM (verify against live page — YouTube changes this)
Captions render roughly as:
```
.ytp-caption-window-container
  └── .caption-window
        └── .captions-text
              └── .caption-visual-line      (one per displayed line)
                    └── .ytp-caption-segment  (the text)
```
Approach:
- Attach a `MutationObserver` to the player (`#movie_player` / `.html5-video-player`) and watch for caption line changes (`childList`, `characterData`, `subtree`).
- For each `.caption-visual-line`, read its text, romanize it, and insert/update a sibling romaji element (e.g. `<div class="jr-romaji-line">`) right after it.
- **Ignore mutations caused by our own nodes** (mark them with a class/data attribute) to avoid infinite loops.
- YouTube re-renders the caption window frequently and can wipe our nodes — the observer must re-apply idempotently.
- **Auto-generated captions roll word by word**: text changes many times per second. Debounce per line (~80–150 ms) and cache results.
- In "Romaji only" mode, hide the Japanese segment visually (CSS), don't remove it — YouTube owns those nodes.
- Romaji styling should inherit the caption's background box look so it stays readable, and scale with the player size (YouTube sets caption font size inline; use a relative size based on that).
**SPA navigation:** YouTube doesn't do full page loads between videos. Listen for the `yt-navigate-finish` event (and handle initial load) to re-find the player and re-attach the observer. Clean up old observers.
 
### Japanese detection (`detect.ts`)
- Romanize a line only if it contains hiragana or katakana (`\p{Script=Hiragana}` / `\p{Script=Katakana}`), **or** if it's kanji-only and the previous line was Japanese.
- Lines that are pure Latin/numbers are passed through unchanged.
- Rationale: avoid mangling Chinese captions. Good enough for v1; reading the actual caption track language from the player is a possible v2 improvement.
### Tokenizer loading
- kuromoji's dictionary is ~12–17 MB (`.dat.gz` files). Bundle it inside the extension (copy `node_modules/kuromoji/dict` to `dist/dict` at build time). Never fetch it from a CDN.
- Build the tokenizer **lazily** — only when the first Japanese caption appears — and **once** per page (memoize the promise).
- kuromoji's browser loader uses `XMLHttpRequest` with `dicPath`. Point `dicPath` at `chrome.runtime.getURL("dict/")`. Confirm this works from a content script; if it doesn't, investigate a fetch-based loader patch.
- **v1: run the tokenizer in the content script** (simplest). Measure memory/time per tab. If it's too heavy (e.g. many YouTube tabs), v2 can move it into a single shared `chrome.offscreen` document and have content scripts send text over `chrome.runtime` messaging.
- Show nothing (not an error) while the dictionary loads; romaji starts appearing once it's ready.
### Romanization rules (`romanize.ts`)
Input: kuromoji tokens. For each token use `reading` (katakana); if missing (unknown word), fall back to `surface_form` if it's kana, otherwise output the surface as-is.
 
Rules to handle explicitly (don't trust WanaKana defaults blindly — test each):
1. **Particles**: when `pos === "助詞"`, は → `wa`, へ → `e`, を → `o`.
2. **Long vowel mark ー** (katakana): extend the previous vowel. Macron style: `コーヒー` → `kōhī`; plain: `kohi`; wāpuro: `koohii`. Check what WanaKana outputs for `ー` and override it if needed.
3. **Long vowels in kana words**, macron style: `ou`/`oo` → `ō`, `uu` → `ū`, `aa` → `ā`, `ii` stays `ii`, `ei` stays `ei` (modified Hepburn). Plain style removes the marking (`Tōkyō` → `Tokyo`). Wāpuro keeps the raw kana spelling (`toukyou`).
   - **Edge case:** don't merge `ou` when the `u` is a verb ending (e.g. 思う → `omou`, not `omō`). Use POS (`動詞`) + the token's conjugation info to detect it.
4. **Small っ** (sokuon) doubles the next consonant: `ちょっと` → `chotto`, `待って` → `matte`.
5. **ん before a vowel or y**: `n'` (e.g. 原因 → `gen'in`). Before b/m/p keep `n` (modified Hepburn: 新聞 → `shinbun`).
6. **Spacing**: one space between words. Attach auxiliary verbs (`助動詞`), conjugation-dependent particles like て/た, and suffixes (`接尾`) to the previous word, so `食べました` → `tabemashita`, not `tabe mashi ta`.
7. **Punctuation**: map Japanese punctuation to ASCII (`。`→`.`, `、`→`,`, `？`→`?`, `！`→`!`, `「」`→`""`). Pass through numbers and Latin text.
8. **Capitalization**: none by default (lowercase), except keep any Latin text from the original as it was.
9. **Caching**: memoize `line → romaji` (LRU, ~500 entries) keyed by text + style.
### Starter test cases (`tests/romanize.test.ts`)
Expected output shown in the default style (Hepburn with macrons). Some readings depend on IPADIC — if the dictionary disagrees, check it and adjust the expectation, don't hack the code to match.
 
| Input | Expected |
|---|---|
| 私は学生です | watashi wa gakusei desu |
| 東京に行きます | tōkyō ni ikimasu |
| コーヒーを飲みたい | kōhī o nomitai |
| ちょっと待って | chotto matte |
| 学校へ行く | gakkō e iku |
| 新聞を読みました | shinbun o yomimashita |
| 原因 | gen'in |
| 思う | omou |
| ありがとうございます | arigatō gozaimasu |
| YouTubeを見る | YouTube o miru |
 
Also test the plain and wāpuro styles for a few of these, plus: empty string, Latin-only line, and a punctuation-heavy line.
 
---
 
## Non-functional requirements
- **Privacy**: zero network requests by the extension itself. No telemetry. State this in the README.
- **Performance**: romanizing a caption line should take < 10 ms once the tokenizer is loaded. No noticeable jank during playback.
- **Robustness**: if YouTube changes its DOM and selectors break, fail silently (no console spam, no broken player). Keep all selectors in one constants block so they're easy to update.
- **Code style**: small modules, clear names, comments where YouTube-specific hacks are needed. Strict TypeScript.
---
 
## Milestones (do them in order; check in with the owner after each)
1. **Scaffold**: package.json, tsconfig, esbuild build script, manifest, empty content script + popup. `npm run build` produces a loadable `dist/`.
2. **Romanizer**: tokenizer + `romanize.ts` + tests passing (`npm test`). This runs in Node via Vitest, independent of YouTube.
3. **Caption overlay**: content script detects captions, renders romaji under each line in "Both" mode with default styling. Works through SPA navigation and fullscreen.
4. **Settings**: popup with all settings, live updates via `chrome.storage.onChanged`, "Romaji only" and "Off" modes.
5. **Polish**: auto-generated caption debouncing, caching, embed support, README (with install steps for "Load unpacked"), LICENSE, NOTICE.
## Manual test checklist (for milestone 3+)
- A video with **human-made** Japanese captions
- A video with only **auto-generated** Japanese captions
- Switching to the next video without a page reload (SPA navigation)
- Fullscreen and theater mode
- Changing caption size in YouTube's caption settings
- Switching the caption track to English mid-video (romaji should disappear)
- An embedded YouTube video on a third-party page
- Toggling each popup setting while a video is playing
## Commands (to be set up in milestone 1)
- `npm install`
- `npm run build` — build into `dist/`
- `npm run watch` — rebuild on change
- `npm test` — run unit tests
To try it in Chrome: `chrome://extensions` → enable Developer mode → **Load unpacked** → select `dist/`. After rebuilding, click the reload icon on the extension card and refresh the YouTube tab.
 
## Open questions for the owner
- Extension name? (working title: "Romaji Captions")
- Default romaji style OK as Hepburn with macrons?
- Publish to the Chrome Web Store eventually, or personal use only? (affects icon/listing work and how strictly to minimize permissions)
 
