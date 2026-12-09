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

## Year cards (added 2026-12-08)

- `--period year`, `last-year`, or a bare `YYYY`. Title "Year wrapped", one grid row per month.
- A long period with months that have no data says which on the card, in the Markdown, and from `collect`, because old logs get deleted and the card would otherwise claim the whole range.
- `.jsonl` logs are read in chunks to keep memory down on a year of logs.
- `SKILL.md` and the README list every period, source, format, and theme option with the phrase that asks for it.
- Done when the tests pass, `npm run check` has 0 errors, and a real year card shows the months it covers and no repo names.
