# Romaji Captions

A Chrome extension (Manifest V3) that shows romaji under YouTube's Japanese captions while the video
plays, kanji included. Everything runs in the browser. It uses kuromoji.js to read the Japanese and
WanaKana to turn kana into romaji.

## Docs

- `docs/requirements.md`: the original brief. Settings, romanization rules, milestones and the manual
  test checklist are there.
- `docs/superpowers/specs/2026-11-26-romaji-captions-design.md`: decisions made since the brief. Where
  the two disagree, the spec wins.
- `docs/superpowers/plans/`: one plan per milestone.

## Commands

Needs Node 22.12 or later (see `.nvmrc`). On older Node, `npm test` stops and tells you what to do.

- `npm install`
- `npm run build`: build into `dist/`
- `npm run watch`: rebuild on change
- `npm test`: run the unit tests
- `npm run typecheck`

To try it in Chrome: open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and
pick `dist/`. After each build, click the reload icon on the extension card and refresh the YouTube tab.

## Rules

- Ask before adding a runtime dependency.
- No network requests, telemetry, remote code or `eval`. The kuromoji dictionary ships inside the
  extension.
- Keep every YouTube selector in `src/content/youtube-selectors.ts`.
- When YouTube's page changes and a selector breaks, fail quietly. Don't break the player.
- Console messages start with `[Romaji Captions]`. Status messages use `console.debug`. `console.warn`
  is only for real failures. Never log once per caption line.
- Strict TypeScript, small modules with clear names.
- If IPADIC gives a different reading than a test expects, check the reading and fix the expectation.
  Don't bend the code to match.
- Before calling a milestone done, run the manual test checklist in `docs/requirements.md`, plus the
  extra PiP checks in the spec.
