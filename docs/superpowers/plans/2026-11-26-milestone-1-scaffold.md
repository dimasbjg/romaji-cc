# Milestone 1: Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run build` gives a `dist/` folder that Chrome loads with "Load unpacked" and no errors. The content script and the popup do nothing yet.

**Architecture:** esbuild bundles two entry points, the content script and the popup script, into `dist/`. `build.mjs` also copies the manifest, the popup HTML and CSS, and kuromoji's dictionary into `dist/`. A Vitest test runs the build and checks what ends up in `dist/`.

**Tech Stack:** TypeScript 7 in strict mode, esbuild 0.28, Vitest 5, Node 22 (Homebrew `node@22`, 22.23.4), Manifest V3. Runtime packages: kuromoji 0.1.2 and wanakana 5.3.1.

**Spec:** `docs/superpowers/specs/2026-11-26-romaji-captions-design.md`, with the requirements in `CLAUDE.md`. Where they disagree, the spec wins.

## Global Constraints

- Run every `npm` and `node` command with Node 22: `export PATH=/opt/homebrew/opt/node@22/bin:$PATH` first. The default `node` on this machine is 16.
- Runtime dependencies are only `kuromoji` and `wanakana`. Ask the owner before adding any other.
- Only the `storage` permission.
- The content script and `web_accessible_resources` match only `https://www.youtube.com/*`.
- No network requests by the extension, no remote code, no `eval`.
- No comments by default. Only add a short "why" comment, for example on a YouTube-specific hack.
- Commit messages are plain and short, and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Stop after this milestone and wait for the owner.

## Review Focus

1. **Chrome rejects the manifest.** For example, a `web_accessible_resources` pattern that matches no file, or a file listed in the manifest that the build doesn't produce. The build test checks every file the manifest names.
2. **An old file stays in `dist/`.** It was deleted from `src/` but the build didn't clear `dist/`. The build test checks that `build.mjs` empties `dist/` first.
3. **`npm test` runs on Node 16** and fails with an unclear error. `package.json` `engines` plus `.nvmrc` say Node 22. The README step comes in milestone 5.
4. **The dictionary is missing from `dist/dict/`**, so milestone 2 or 3 fails far from the cause. The build test checks all 12 `.dat.gz` files.
5. **`npm run watch` gives up after a type error.** esbuild doesn't type-check, so watch keeps going. `npm run typecheck` is separate and runs in the build test.

---

## File map

| File | Job |
|---|---|
| `.gitignore` | Ignores `node_modules/` and `dist/` |
| `.nvmrc` | `22` |
| `package.json` | Scripts, dependencies, `engines` |
| `tsconfig.json` | Strict TypeScript settings for `src/` and `tests/` |
| `build.mjs` | Bundles the code, copies static files and the dictionary into `dist/`, has a `--watch` mode |
| `src/manifest.json` | Manifest V3 |
| `src/content/index.ts` | Content script entry. Empty for now |
| `src/popup/popup.html` | Popup page |
| `src/popup/popup.ts` | Popup script. Empty for now |
| `src/popup/popup.css` | Popup styles |
| `tests/build.test.ts` | Runs the build and checks `dist/` |

---

### Task 1: Project files and a build that passes its test

**Files:**
- Create: `.gitignore`, `.nvmrc`, `package.json`, `tsconfig.json`, `build.mjs`
- Create: `src/manifest.json`, `src/content/index.ts`, `src/popup/popup.html`, `src/popup/popup.ts`, `src/popup/popup.css`
- Test: `tests/build.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces for later milestones:
  - `npm run build`, `npm run watch`, `npm test`, `npm run typecheck`
  - `dist/content.js` from `src/content/index.ts`
  - `dist/popup.js` from `src/popup/popup.ts`
  - `dist/popup.html`, `dist/popup.css`, `dist/manifest.json`
  - `dist/dict/*.dat.gz`, the 12 kuromoji dictionary files
  - In `build.mjs`: an esbuild options object that milestone 2 or 3 will extend with a plugin that swaps kuromoji's loader. Keep it in one named constant, `buildOptions`.

- [ ] **Step 1: Write `.gitignore`, `.nvmrc`, `package.json` and `tsconfig.json`, then install**

`package.json`:
- `"name": "romaji-captions"`, `"version": "0.1.0"`, `"private": true`, `"type": "module"`, `"license": "MIT"`
- `"engines": { "node": ">=22.12" }`
- Scripts: `"build": "node build.mjs"`, `"watch": "node build.mjs --watch"`, `"test": "vitest run"`, `"typecheck": "tsc --noEmit"`
- `dependencies`: `kuromoji@^0.1.2`, `wanakana@^5.3.1`
- `devDependencies`: `esbuild@^0.28.2`, `typescript@^7.0.2`, `vitest@^5.1.2`, `@types/chrome`, `@types/kuromoji`, `@types/node@^22`

`tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `target: "ES2022"`, `module: "ESNext"`, `moduleResolution: "Bundler"`, `lib: ["ES2022", "DOM", "DOM.Iterable"]`, `types: ["chrome", "node"]`, `noEmit: true`, `include: ["src", "tests"]`.

Run:
```bash
export PATH=/opt/homebrew/opt/node@22/bin:$PATH
npm install
```
Expected: it finishes, and `package-lock.json` exists. If `tsc` from TypeScript 7 doesn't accept one of these options, adjust the option and name it in the task report.

- [ ] **Step 2: Write the failing test `tests/build.test.ts`**

`beforeAll` puts a file `dist/stale.txt` in place, then runs `node build.mjs` with `execFileSync` (timeout 60 s).

```ts
it("builds every file the manifest names", () => {
  const manifest = JSON.parse(readFileSync("dist/manifest.json", "utf8"));
  expect(manifest.manifest_version).toBe(3);
  expect(manifest.name).toBe("Romaji Captions");
  expect(manifest.permissions).toEqual(["storage"]);
  expect(manifest.host_permissions).toBeUndefined();
  const script = manifest.content_scripts[0];
  expect(script.matches).toEqual(["https://www.youtube.com/*"]);
  expect(script.all_frames).toBe(true);
  for (const file of script.js) expect(existsSync(`dist/${file}`)).toBe(true);
  expect(existsSync(`dist/${manifest.action.default_popup}`)).toBe(true);
});

it("copies all 12 dictionary files and makes them reachable from YouTube only", () => {
  const files = readdirSync("dist/dict").filter((f) => f.endsWith(".dat.gz"));
  expect(files).toHaveLength(12);
  const manifest = JSON.parse(readFileSync("dist/manifest.json", "utf8"));
  expect(manifest.web_accessible_resources).toEqual([
    { resources: ["dict/*.dat.gz"], matches: ["https://www.youtube.com/*"] },
  ]);
});

it("links the popup script and styles", () => {
  const html = readFileSync("dist/popup.html", "utf8");
  expect(html).toContain('src="popup.js"');
  expect(html).toContain('href="popup.css"');
  expect(existsSync("dist/popup.js")).toBe(true);
  expect(existsSync("dist/popup.css")).toBe(true);
});

it("empties dist before building", () => {
  expect(existsSync("dist/stale.txt")).toBe(false);
});

it("passes the type check", () => {
  expect(() => execFileSync("npx", ["tsc", "--noEmit"], { stdio: "pipe" })).not.toThrow();
});
```

- [ ] **Step 3: Run the test and make sure it fails**

Run: `npm test`
Expected: FAIL, because `build.mjs` doesn't exist yet (`Cannot find module` from `node build.mjs`).

- [ ] **Step 4: Write `src/manifest.json`**

- `manifest_version: 3`, `name: "Romaji Captions"`, `version: "0.1.0"`, `description: "Shows romaji under YouTube's Japanese captions."`
- `minimum_chrome_version: "116"`, the first version with Document PiP
- `permissions: ["storage"]`
- `action: { "default_popup": "popup.html" }`
- `content_scripts`: one entry, `matches ["https://www.youtube.com/*"]`, `js ["content.js"]`, `run_at "document_idle"`, `all_frames true`
- `web_accessible_resources` exactly as the test expects
- No icons, which is fine for personal use.

- [ ] **Step 5: Write the empty entry points and the popup page**

- `src/content/index.ts` and `src/popup/popup.ts`: `export {};` and nothing else.
- `src/popup/popup.html`: a page titled "Romaji Captions", with an `<h1>Romaji Captions</h1>`, `<link rel="stylesheet" href="popup.css">` and `<script type="module" src="popup.js"></script>`.
- `src/popup/popup.css`: `body { width: 280px; font-family: system-ui, sans-serif; }`

- [ ] **Step 6: Write `build.mjs`**

- Delete `dist/` with `rm(..., { recursive: true, force: true })`, then create it again.
- `buildOptions`: `entryPoints` `{ content: "src/content/index.ts", popup: "src/popup/popup.ts" }`, `outdir: "dist"`, `bundle: true`, `format: "iife"`, `target: "chrome116"`, `platform: "browser"`, `sourcemap: "linked"`, `logLevel: "info"`.
- Copy `src/manifest.json`, `src/popup/popup.html` and `src/popup/popup.css` to the top of `dist/`, and copy `node_modules/kuromoji/dict/` to `dist/dict/`.
- Without `--watch`: run `esbuild.build(buildOptions)` once, and exit with code 1 if it throws.
- With `--watch`: run `esbuild.context(buildOptions)` and call `.watch()`. Also watch the three static files with `fs.watch` and copy them again when they change. The dictionary is copied once at the start.

- [ ] **Step 7: Run the tests and make sure they pass**

Run: `npm test`
Expected: PASS, 5 tests.

Also run `npm run build`, then `ls dist`.
Expected: `content.js`, `content.js.map`, `dict`, `manifest.json`, `popup.css`, `popup.html`, `popup.js`, `popup.js.map`.

- [ ] **Step 8: Check `watch` by hand**

Run `npm run watch`, add a blank line to `src/popup/popup.css`, and see esbuild or the copy log a rebuild. Undo the change and stop watch.

- [ ] **Step 9: Commit**

`CLAUDE.md` goes in this commit too, because the project expects it to be checked in.

```bash
git add .gitignore .nvmrc package.json package-lock.json tsconfig.json build.mjs src tests CLAUDE.md
git commit -m "Scaffold: build, manifest, empty content script and popup

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Load it in Chrome (owner, about 2 minutes)

Only a person can do this. The implementer stops here and asks the owner.

- [ ] **Step 1:** Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick `/Users/yuda/StudioProjects/romaji-cc/dist`.
  Expected: the card "Romaji Captions 0.1.0" shows up with no red **Errors** button.
- [ ] **Step 2:** Click the extension's toolbar icon.
  Expected: a small popup that says "Romaji Captions".
- [ ] **Step 3:** Open any YouTube video, then open DevTools and its Console.
  Expected: no errors from the extension. The YouTube page works as usual.

If all three pass, milestone 1 is done. Stop and report to the owner before planning milestone 2.
