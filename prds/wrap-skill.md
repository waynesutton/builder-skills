# wrap skill

## Problem

Wayne wants a shareable "Weekend wrapped" card of his AI coding sessions in builder-skills. The version Grok Bot built read 0 Codex turns on real logs, counted Claude Code slash commands as turns, and showed real repo names on the card and in the examples.

## Scope

- Add `skills/wrap` from the Grok Bot build, registered in every list `npm run check` reads, in a new Sharing group.
- Never show repo or folder names. Projects render only with an alias or an explicit `privacy.showProjects: true`. Otherwise the slot shows busiest days.
- Fix the Codex reader for the late 2026 log format and the Claude Code reader for slash commands and compaction summaries.
- Smaller fixes: source names on the card, warning counts, Chrome error text, "1 turn", tests reading real logs.

## Out of scope

Cursor and Pi readers. Publishing, pushing, or npm release.

## Verify

- `node --test skills/wrap/scripts/test/wrap.test.mjs skills/wrap/scripts/test/adapters.test.mjs` passes.
- `npm run check` has 0 errors.
- A real Dec 5 to 6 card shows Codex turns and no repo names.
