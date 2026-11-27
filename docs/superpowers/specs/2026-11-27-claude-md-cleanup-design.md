# CLAUDE.md cleanup: design

## Why

The repo is going public on GitHub. CLAUDE.md is half product brief, half instructions, and parts of it
are out of date (file layout, open questions, "to be set up" commands). The owner wants it to hold only
instructions.

## Goals

- CLAUDE.md holds only working instructions, short and still true.
- The original brief is kept word for word, in `docs/requirements.md`.
- Nothing in the docs or tests points at a part of CLAUDE.md that's gone.
- No personal paths in the repo.

## Not goals

- Rewriting the brief or the spec. Their content stays as it is.
- README, LICENSE, NOTICE. Those are milestone 5.

## Approaches

- **Move the brief to `docs/requirements.md` and repoint references** (picked). Keeps the brief as a
  record and is a small, mechanical change.
- Merge the brief into the spec. A big rewrite, and it would blur what was asked for and what was decided
  later.
- Light touch: only fix the stale parts. The owner wanted instructions only.

## The change

1. `docs/requirements.md`: the current CLAUDE.md, unchanged except for its trailing spaces.
2. Where the spec, plans and `tests/romanize.test.ts` mean the requirements, say `docs/requirements.md`
   instead of `CLAUDE.md`. Leave the milestone 1 plan's lines about committing CLAUDE.md, since those
   mean the file itself.
3. Replace the owner's home path in the milestone 1 plan with `dist/`.
4. New CLAUDE.md, about 40 lines: what the project is, where the docs are, commands, loading it in
   Chrome, the rules that still apply, and a pointer to the manual test checklist.

## Left to the builder

Exact wording of the new CLAUDE.md, and which rules from the brief still count as current.
