# Tasks

Three sections. Items move down as they land. An item moves to Completed only after its verification step ran. Timestamps in `YYYY-MM-DD HH:mm UTC`.

## To Do

Owner steps. Full commands in `MIGRATING.md`.

- [ ] Publish the short name: `cd packages/builder-skills && npm publish`, then approve it on npmjs.com if npm holds it. npm still shows `builder-skills` at 3.0.0.
- [ ] Optional: publish `scripts/legacy-package/` as `@waynesutton/convex-skills` 1.1.0, then run the deprecate again.
- [ ] Test `claude plugin marketplace add waynesutton/builder-skills` then `claude plugin install builder-skills@waynesutton`.
- [ ] Update the link on waynesutton.ai.
- [ ] 4.0: delete the 12 retired stub folders, set `stub: false` on their manifest entries, and drop them from `plugin.json`.
- [ ] Optional: rename the local folder to `builder-skills`.

## In Progress

- [x] `wrap` skill added and pushed (4e561e4).
- [ ] `wrap` year cards and the options guide in `SKILL.md` and the README: done locally, not committed.

## Completed

- [x] 2026-12-24 `sec-check` updated from the Convex docs and Cloudflare's December report: Convex Auth v2, sign in functions in the ledger, bulk reads, rule 22 for previews, deploy key steps, dev usage limits, no firewall products by default. Files: `skills/sec-check/` (SKILL.md, references, `surface.cjs`, `sec-scan.sh`, `test.sh`), changelog.md, files.md. Verified: `test.sh` 61 passed; `npm run check` 0 errors.

- [x] 2026-12-22 `sec-check` counts client prefixed secrets again, and checks agent skills. Files: `skills/sec-check/` (`scripts/sec-scan.sh`, new `scripts/skills.cjs` and `scripts/test.sh`, SKILL.md, `references/rules.md`), `skills/lapis-sec-check/SKILL.md`, README.md, AGENTS.md, docs.md, files.md, changelog.md. Verified: `bash skills/sec-check/scripts/test.sh` 38 passed, and the old scanner fails 6 of them; `npm run check` 0 errors.

- [x] 2026-12-22 Removed skills.sh from the repo: badge, install section, `skills.sh.json`, `skills-lock.json`, the npm keyword, and its lint rule. Install commands for the official Convex skills are now `npx convex ai-files install`. Files: README.md, MIGRATING.md, AGENTS.md, CONTRIBUTING.md, docs.md, files.md, `bin/cli.js`, `index.js`, `scripts/`, the 12 retired stubs. Older changelog, PRD, and plan entries keep their mentions as history. Verified: `npm run check` 0 errors.

- [x] 2026-12-22 `sec-check` gets a "Tasks, guides and lists" section: numbered steps, one "User:" or "Agent:" owner each, user steps only when the agent cannot do them. Report asks use the labels. Files: `skills/sec-check/SKILL.md`, changelog.md. Verified: `npm run check` 0 errors; SKILL.md 284 lines.

- [x] 2026-12-22 `@waynesutton/builder-skills` 3.4.0 live on npm. Verified: `npm view` shows 3.4.0; `npx @waynesutton/builder-skills@3.4.0 add lapis-sec-check` in a scratch folder installs the skill.

- [x] 2026-12-21 README reorganized: skills tables first, then install, Convex setup, and a Skill details section. Dropped the wrap year card and the dark pr-evidence board from the README (files kept). Files: README.md, changelog.md, files.md. Verified: `npm run check` 0 errors; every `skills/` link and image path in the README resolves.

- [x] 2026-12-21 New `lapis-sec-check` skill (14 active), from `lapis-sec-check.md`. Security group. Files: `skills/lapis-sec-check/` (SKILL.md, agents/openai.yaml, assets copied from sec-check), `skills/manifest.json`, `.claude-plugin/plugin.json`, `marketplace.json`, `skills.sh.json`, `bin/cli.js`, `.codex/skills/lapis-sec-check`, README, AGENTS.md, GEMINI.md, docs.md, files.md, changelog.md. Not yet in a version; ships in the next publish. Verified: `npm run check` 0 errors; `node bin/cli.js list` shows 14; `add lapis-sec-check` into a scratch folder installs the folder.

- [x] 2026-12-09 Published `@waynesutton/builder-skills` 3.3.0 (ships `wrap` and `pr-evidence`; 3.2.0 was never published). npm staged it; owner approved on npmjs.com. Verified: `npm view` latest is 3.3.0 with `bin` intact; `npx @waynesutton/builder-skills@3.3.0 add pr-evidence` in a scratch dir installs the skill and its tests pass 83 of 83; `npx builder-skills add pr-evidence` works with an empty npm cache and fails with a cache that holds 3.1.0.

- [x] 2026-12-08 builder-skills 3.3.0. New `pr-evidence` skill (13 active): `capture.sh`, `compose.sh` with plain and `--style arrows` boards, `test.sh`. `prds/pr-evidence-skill.md`. Files: `skills/pr-evidence/`, `skills/manifest.json`, `plugin.json`, `marketplace.json`, `skills.sh.json`, `bin/cli.js`, `.codex/skills/pr-evidence`, README, AGENTS.md, GEMINI.md, docs.md, files.md, changelog.md, `package.json`. Verified: `bash skills/pr-evidence/scripts/test.sh` 80 passed 0 failed; `npm run check` 0 errors; `add pr-evidence` into a scratch folder installs the folder and its tests pass there.

- [x] 2026-11-13 builder-skills 3.1.0. New `state-machines` skill (11 active) and `sec-check` rule 21 with fix pattern 20, from the implicit state machines brief. Files: `skills/state-machines/`, `skills/sec-check/SKILL.md`, `references/rules.md`, `references/patterns.md`, `skills/manifest.json`, `plugin.json`, `marketplace.json`, `skills.sh.json`, `bin/cli.js`, README, AGENTS.md, GEMINI.md, docs.md, files.md, changelog.md. Verified: `npm run check` 0 errors; `node bin/cli.js list` shows 11; `add state-machines` installs the folder with `references/problems.md`.

- [x] 2026-11-09 Deprecated every version of `@waynesutton/convex-skills` with the rename notice. Verified: `npm view @waynesutton/convex-skills deprecated` shows it.

- [x] 2026-11-09 08:10 UTC Published `@waynesutton/builder-skills` 3.0.0. First publish failed with E402 because scoped packages default to private; added `publishConfig.access: public`. npm staged the new package behind a `0.0.0-stage` placeholder; owner approved 3.0.0 on npmjs.com. Verified: `npm view` latest is 3.0.0; `npx @waynesutton/builder-skills@3.0.0 add --all` in a scratch dir installs 10 skills with `sec-check/scripts`; retired names print replacements. Ran one skills.sh install (found 22) so the page reads `skills.sh.json`.

- [x] 2026-11-09 Confirmed stubs reach old installs. Scratch project with the 2.x `convex-functions` SKILL.md and its original lock entry (`skillPath` plus old hash); `npx skills update -p -y` (telemetry off) reported "Updated convex-functions" and the file is now the retired stub.

- [x] 2026-11-09 GitHub triage, approved by owner after the 3.0 push (`9e56a51`). Closed #4 and #8 with comments, commented on #11 (already closed by #12), closed PRs #6, #9, #10 with comments, set the repo description and topics. `prds/github-triage.md`. Verified: `gh issue list` and `gh pr list` show nothing open.

- [x] 2026-11-09 07:40 UTC builder-skills 3.0.0. `prds/builder-skills-3.md`. Convex API skills retired (12 stubs, `convex` deleted). New `sec-check`, `write`, `workflow`, `create-prd`, `update-project-docs`, `think-first`, `dev`, `what-i-need-from-you`. `skills/manifest.json`, CLI picker and commands, `packages/builder-skills` alias, `scripts/legacy-package`, `skills.sh.json`, `templates/SECURITY.md`, `templates/prds/what-i-need-from-you.md`, `MIGRATING.md`, lint rewrite, docs. Verified: `npm run check` 0 errors 0 warnings; `npx skills add <copy> --list` finds 22 with no skips; picker driven through a pty installs into the detected `.cursor`; `add --all --target claude,codex` writes 10 each; retired names print replacements and exit 1; `update` skips edited `dev`; `init` skips on rerun; packed tarballs install and `npx builder-skills` runs; sec-check scripts run on a sample.

- [x] 2026-09-28 05:50 UTC GitHub steps approved by owner. `git mv agents.md AGENTS.md` so the `CLAUDE.md` symlink resolves. Committed `82d1ce2`. Renamed repo `waynesutton/convexskills` to `waynesutton/builder-skills` with `gh repo rename`, set `origin` to the new URL, pushed `main`. Set repo description, homepage, and topics. Verified with `gh repo view`.

- [x] 2026-09-16 02:20 UTC Rename to builder-skills and rewrite every skill. `prds/builder-skills-rename.md`. Files: `package.json`, `bin/cli.js`, `index.js`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` (new), `.gitignore`, `.npmignore`, `scripts/check-skills.mjs` (new), all 14 `skills/*/SKILL.md`, 13 new `references/*.md`, 3 new skills (`project-workflow`, `project-docs`, `git-safety`) with `agents/` and `assets/`, 3 new `.codex/skills/` symlinks, `templates/` restructured (5 starters, `dev` and `help` as folders, `CLAUDE.md` and flat skill files removed), `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `GEMINI.md`, `docs.md`, `command/convex.md`, `.codex/README.md`, `changelog.md`, `files.md`, `task.md`, `prds/lessons.md` (new), `prds/archive/` (3 finished PRDs moved, `convex-skills-updates-plan.md` renamed `builder-skills-updates-plan.md`). Verified: `node bin/cli.js list` prints 17; `install-templates` into `/tmp/bs-test` creates 8 files and skips all 8 on rerun; `install-all --target cursor` writes 17 folders with references to `.cursor/skills`; `npm run check` exits 0; every `SKILL.md` under 300 lines; no old name outside `changelog.md` and `prds/`.

## Earlier work (1.x)

Kept for history. Details in `changelog.md`.

- [x] 2026-02-05 README and npm description point at official Convex Agent Plugins
- [x] 2026-02-05 Consolidated `convex-eslint` into `convex-best-practices`
- [x] 2026-02-03 `.agents/skills` install target and `--link` flag
- [x] 2026-02-02 Removed unsupported frontmatter fields for Pi skill parser
- [x] 2026-02-02 Codex skill icons via `agents/openai.yaml`
- [x] 2026-02-02 Retrieval led reasoning and llms.txt index in AGENTS.md, CLAUDE.md, GEMINI.md
- [x] 2026-01-23 Skill `name` field matches folder name so slash commands resolve
- [x] 2026-01-18 OpenCode slash command support
- [x] 2026-01-17 AI agents as stakeholders in `avoid-feature-creep`
- [x] 2026-01-14 Initial 12 skills, templates, CLAUDE.md strategy, docs index
