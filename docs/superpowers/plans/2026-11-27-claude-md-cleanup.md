# CLAUDE.md cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** CLAUDE.md holds only working instructions, and the original brief lives in `docs/requirements.md`.

**Architecture:** Move the brief word for word, repoint every reference that means "the requirements", then
write a short new CLAUDE.md.

**Tech Stack:** Markdown, Vitest (only to check the renamed test still runs).

**Spec:** `docs/superpowers/specs/2026-11-27-claude-md-cleanup-design.md`

## Global Constraints

- The brief's content doesn't change. Only its trailing spaces go.
- Work on the current branch, `milestone-3-caption-overlay`. It merges with milestone 3.
- The owner's writing style applies: plain words, short sentences.

## Review Focus

- A reference still says `CLAUDE.md` but means the requirements. Task 1's grep catches it.
- The new CLAUDE.md lists a command or file that doesn't exist. Task 2 checks each one.
- The renamed test no longer runs. Task 1 runs `npm test`.

---

### Task 1: Move the brief and repoint references

**Files:**
- Create: `docs/requirements.md` (from `CLAUDE.md`, with `git mv` so history follows it)
- Modify: `docs/superpowers/specs/2026-11-26-romaji-captions-design.md` lines 3, 8, 23, 105, 141, 180, 209, 267, 274, 311
- Modify: `docs/superpowers/plans/2026-11-26-milestone-1-scaffold.md` lines 11, 189
- Modify: `docs/superpowers/plans/2026-11-26-milestone-2-romanizer.md` lines 20, 211
- Modify: `docs/superpowers/plans/2026-11-26-milestone-3-caption-overlay.md` line 14
- Modify: `tests/romanize.test.ts:29`

- [ ] **Step 1:** `git mv CLAUDE.md docs/requirements.md`, then strip trailing spaces from it.
- [ ] **Step 2:** In the lines above, change `` `CLAUDE.md` `` to `` `docs/requirements.md` ``. Leave
  milestone 1 plan lines 174 and 177 alone, since they mean the file itself.
- [ ] **Step 3:** In milestone 1 plan line 189, replace the home path with `` `dist/` `` (the project's `dist/` folder).
- [ ] **Step 4:** Rename the test to `"requirements starter: %s"`.
- [ ] **Step 5:** Check. `grep -rn "CLAUDE.md" docs tests` shows only milestone 1 plan lines 174 and 177,
  plus the cleanup spec and this plan. `grep -rn "/Users/" docs` shows nothing. `npm test` passes.

### Task 2: Write the new CLAUDE.md

**Files:**
- Create: `CLAUDE.md`

- [ ] **Step 1:** Write it, about 40 lines, with these parts:
  - What it is: a Chrome extension (Manifest V3) that shows romaji under YouTube's Japanese captions,
    all in the browser.
  - Docs: `docs/requirements.md` (the original brief, with the manual test checklist),
    the romaji captions design spec (wins where the two disagree), and the plans folder.
  - Commands: `npm install`, `npm run build`, `npm run watch`, `npm test`, `npm run typecheck`. Node 22
    (`.nvmrc`).
  - Trying it in Chrome: Load unpacked from `dist/`, then reload the extension and the YouTube tab
    after each build.
  - Rules: ask before adding a runtime dependency; no network requests, telemetry, remote code or
    `eval`; YouTube selectors stay in `src/content/youtube-selectors.ts`; fail silently when YouTube's
    page changes; console messages start with `[Romaji Captions]`, status uses `console.debug`,
    `console.warn` only for real failures; strict TypeScript, small modules; when IPADIC disagrees
    with a test, check the reading and fix the expectation, not the code.
- [ ] **Step 2:** Check each command against `package.json` and each path with `ls`.
- [ ] **Step 3:** Run `grep -niw` on the new file for the owner's banned words.
- [ ] **Step 4:** Commit Task 1 and Task 2 together, with the cleanup spec and this plan.
