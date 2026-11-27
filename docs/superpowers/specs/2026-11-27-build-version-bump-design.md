# Version bump on every build: design

## Why

After a rebuild, the owner can't tell whether Chrome loaded the new build. The extension card always
shows `0.1.0`.

## Goals

- Every build gets a new version number, shown on the extension card.
- The content script logs its version at startup. That shows whether the YouTube tab runs the new
  code, which reloading the extension card alone doesn't do.
- The minor number follows the milestone being worked on. We're in milestone 3, so the version jumps
  to `0.3.0` now. `1.0.0` comes when it's ready for other people.

## Not goals

- Major bumps, git tags, or commits made by the build.

## Approaches

- **Bump the real version on every build** (picked by the owner). Simple, and the card always shows
  a new number. Costs a version change in git after every build.
- A release-candidate label in Chrome's `version_name` (`0.1.1-rc.3`), with a gitignored counter. No
  git changes, but the owner preferred plain numbers.

## The design

| Command | What happens |
|---|---|
| `npm run build` | bump patch, then build |
| `npm run watch` | bump patch on every rebuild |
| `npm run build:minor` | bump minor, set patch to 0, build |
| `node build.mjs` (tests) | build without bumping |

- The bump writes the same version to `src/manifest.json`, `package.json` and `package-lock.json`
  (its root and `packages[""]` entries).
- `src/manifest.json` changes only on its version line, so its hand-written layout stays.
- After the bump, `dist/manifest.json` gets the new version too.
- Startup log: `[Romaji Captions] started, version X`, read from `chrome.runtime.getManifest()`.
- CLAUDE.md explains the commands and the "minor = milestone" rule.

## Left to the builder

How build.mjs hooks the bump into esbuild's watch rebuilds, and the helper's file layout.
