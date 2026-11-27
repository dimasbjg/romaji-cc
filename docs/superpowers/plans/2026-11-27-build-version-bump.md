# Version bump on every build Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run build` and `npm run watch` bump the patch version, `npm run build:minor` bumps minor,
and the content script logs its version at startup.

**Architecture:** A small Node helper (`scripts/version-bump.mjs`) computes and writes versions. An
esbuild plugin calls it after each successful build, then copies the manifest into `dist/`. `build.mjs`
adds the plugin only when it gets `--bump patch` or `--bump minor`.

**Tech Stack:** Node ESM scripts, esbuild, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-build-version-bump-design.md`

## Global Constraints

- Version files: `src/manifest.json`, `package.json`, `package-lock.json` (root `version` and
  `packages[""].version`).
- `src/manifest.json` keeps its hand-written layout. Only the top-level `"version"` line changes.
- `package.json` and `package-lock.json` are written as `JSON.stringify(data, null, 2) + "\n"`, which is
  npm's own format.
- `node build.mjs` with no flag never changes a version file.
- Run tests with Node 22 (`export PATH=/opt/homebrew/opt/node@22/bin:$PATH`).

## Review Focus

- A failed build (type or syntax error) must not bump the version.
- `npm run build:minor` in watch is not offered. Only one bump kind per command.
- A dependency in `package-lock.json` with the same version string as ours must stay untouched.
- A manifest with no version line should fail loudly, not build with the old number.

---

### Task 1: Version helper

**Files:**
- Create: `scripts/version-bump.mjs`
- Test: `tests/version-bump.test.ts`

**Interfaces:**
- Produces: `nextVersion(version: string, kind: "patch" | "minor"): string`,
  `bumpVersion(kind: "patch" | "minor", rootDir = "."): Promise<string>` (returns the new version)

- [ ] **Step 1: Write the failing tests**
  - `nextVersion("0.3.4", "patch")` is `"0.3.5"`; `nextVersion("0.3.7", "minor")` is `"0.4.0"`;
    `nextVersion("1.2", "patch")` throws.
  - `bumpVersion("patch", tmp)` on a temp copy of the three files (manifest with `"version": "0.3.0"`
    and an inline array `"permissions": ["storage"]`; lock with a dependency also at `"0.3.0"`)
    returns `"0.3.1"`. Afterwards: the manifest text equals the original with only the version
    changed; `package.json` version and lock root and `packages[""]` versions are `0.3.1`; the
    dependency stays `0.3.0`.
  - `bumpVersion` throws when the manifest has no top-level version line.
- [ ] **Step 2:** Run `npx vitest run tests/version-bump.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. The manifest version comes from the regex `/^  "version": "([^"]+)"/m`.
- [ ] **Step 4:** Run the same command. Expected: PASS.

### Task 2: Hook into the build, log the version, jump to 0.3.0

**Files:**
- Modify: `build.mjs`, `package.json` (scripts and version), `package-lock.json`, `src/manifest.json`,
  `src/content/index.ts`, `tests/build.test.ts`, `CLAUDE.md`

**Interfaces:**
- Consumes: `bumpVersion` from Task 1

- [ ] **Step 1: Write the failing test** in `tests/build.test.ts`: `node build.mjs` (already run in
  `beforeAll`) leaves `src/manifest.json`'s version unchanged (read it before the build, compare after),
  and `dist/manifest.json` has the same version as `src/manifest.json`.
- [ ] **Step 2:** Run `npx vitest run tests/build.test.ts`. Expected: the new test passes already,
  since nothing bumps yet. It guards the no-flag path, so this is the one test that isn't RED first.
- [ ] **Step 3:** In `build.mjs`, read `--bump <kind>`. With a kind, add an esbuild plugin whose
  `onEnd` skips results with errors, calls `bumpVersion(kind)` and copies `src/manifest.json` into
  `dist/`. Log `Version <x>`.
- [ ] **Step 4:** Scripts: `"build": "node build.mjs --bump patch"`,
  `"build:minor": "node build.mjs --bump minor"`, `"watch": "node build.mjs --watch --bump patch"`.
- [ ] **Step 5:** Set the version to `0.3.0` in `src/manifest.json`, `package.json` and both lock
  entries.
- [ ] **Step 6:** In `start()` in `src/content/index.ts`, log
  `started, version ${chrome.runtime.getManifest().version}` with `logDebug`.
- [ ] **Step 7:** CLAUDE.md commands: `npm run build` bumps patch, `npm run build:minor` bumps minor,
  `npm run watch` bumps on every rebuild. Add the rule: minor = the milestone being worked on, `1.0.0`
  when it's ready for other people, and commit the version change with the work.
- [ ] **Step 8:** Run the whole suite and typecheck. Expected: all pass. Then run `npm run build` twice.
  Expected: `0.3.1` then `0.3.2` in all three files and in `dist/manifest.json`. Then break a file on
  purpose, run `npm run build`, and expect a failed build with the version still `0.3.2`. Undo the
  break.
- [ ] **Step 9: Commit** both tasks with the spec and this plan.
