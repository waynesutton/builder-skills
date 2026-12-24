# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `sec-check`: Convex Auth v2 support. Rule 20 and the fix patterns say to resolve the caller with `getAuthUserId(ctx)`, because a v2 token names a session. `tokenIdentifier` stays the advice for Clerk, WorkOS, and Auth0. The ledger lists files in a v2 app that read `subject` or `tokenIdentifier`.
- `sec-check`: the ledger lists the public sign in functions Convex Auth exports as a group, for v2 and v1. It used to skip them.
- `sec-check` rule 22, preview sites are public: own Convex deployment, fake data, test keys, no test reports or source maps on the site. The scanner checks `public/`, `static/`, the Vite and Next.js configs, and deploy keys in pull request workflows.
- `sec-check`: an optional manual step uses `npx convex insights` to rank functions that read too much data. It asks before reading production, and the scanner still works offline with no login.
- `sec-check`: 23 more checks in `scripts/test.sh`, 61 in total.

### Changed

- `sec-check`: a public query that calls `.collect()` is now `review` in the ledger, signed in or not, and so is a bulk export with no rate limit. Expect more review rows on the next run. Mark small result sets with `// sec-check: bounded`. `--strict` still fails on open rows only.
- `sec-check`: leaked deploy key steps now cover deleting the key from the CLI, limiting CI keys to `deployment:deploy`, and checking the deployment's history page.
- `sec-check`: usage limit advice covers dev deployments, which send no warning emails.
- `sec-check`: firewall and proxy products are no longer suggested. The skill links to the Convex abuse protection docs only when a user asks for more.

## [3.5.0] - 2026-12-22

### Added

- `sec-check`: `scripts/skills.cjs` reviews the agent skills and agent docs in a repo, and the scanner runs it. It flags downloads piped into a shell, scripts run on install or first use, browser cookie access, session transcripts sent out, hidden characters, broken or outside links, and docs that point at missing skills. It lists every source in `skills-lock.json`. `--accept NAME --reason TEXT` records a skill the owner reviewed, and flags it again if it changes.
- `sec-check`: `scripts/test.sh`, 38 checks for the scanner and the skills check.
- `lapis-sec-check`: a boundary for agent skills bundled with a device app.

### Fixed

- `sec-check`: secrets exposed by a client prefix now reach the summary and the exit code. The scanner printed the finding but counted 0, so `--strict` could pass. If you gate CI on it, rerun it.

### Changed

- `sec-check`: new "Tasks, guides and lists" section. Every fix plan, rotation guide, and list of asks is numbered in order, each step starts with "User:" or "Agent:", and the user only gets steps the agent cannot do. The report template's asks use the same labels.
- The CLI and the retired stubs now point to `npx convex ai-files install` for the official Convex skills.

### Removed

- skills.sh: the README badge and install section, `skills.sh.json`, `skills-lock.json`, the npm keyword, and the lint rule that kept the groups in sync. Install with `npx builder-skills` or the Claude Code plugin.

## [3.4.0] - 2026-12-21

### Added

- `lapis-sec-check` skill: a security review for Lapis device apps. Maps each sensitive action from trigger to effect, checks hardware access, focused input and fresh consent, background services, the local companion page, secrets, offline recovery, install and uninstall, and release contents, then gives a Hold, Needs verification, or Ready for reviewed scope call. Tests use fake devices and a practice mode. Security group, next to `sec-check`.
- `pr-evidence`: `compose.sh --style arrows --theme dark` draws the arrows board on a dark ground. Light stays the default.

### Changed

- README: the skills tables now come right after the intro, before install and Convex setup. Longer notes for `sec-check`, `lapis-sec-check`, `wrap`, and `pr-evidence` moved to a Skill details section, with one picture each.
- The short `builder-skills` npx package moves from 3.0.0 to 3.4.0, so npx stops reusing an old cached copy and people who ran it before get the new skills.

## [3.3.0] - 2026-12-08

### Added

- `pr-evidence` skill: picture proof for a GitHub issue or PR. Captures stills of a localhost or file page with headless Chrome, joins two to four into one labelled picture (plain tiles, or a `--style arrows` board with pill labels and arrows), writes a report, and drafts the comment and `gh` command. It never posts before the user says so. Capture refuses any address off the machine, runs Chrome with a temporary profile and no outside route, and compose refuses anything that is not a real PNG or JPEG. 80 checks in `scripts/test.sh`. Sharing group.

## [3.2.0] - 2026-12-07

### Added

- `wrap` skill: a Wrapped-style recap card of AI coding sessions (models ranked by turns, totals, an hourly grid, themes, optional X handle) as a 2400x1350 PNG, Markdown, or a static HTML page in four themes. Node only, no dependencies. Reads Claude Code, Codex, opencode, Gemini CLI, T3 Code, Synara, bb, MonoCode, Paseo, or git. New Sharing group.
- `wrap` year cards: `--period year`, `last-year`, or a bare year like `2025`. The title reads "Year wrapped" and the grid has one row per month. When months in a long period have no data, the card and `collect` say which ("Data found for Nov and Dec only"). New `examples/synthetic-year.json`.
- `wrap` docs list every period, source, format, and theme option with the phrase that asks for it, in `SKILL.md` and the README.
- The npm package now ships each skill's `templates/` and `examples/*.json`, which `wrap` needs to render.

### Fixed

- `wrap` never puts repo or folder names on the card. Project items show only with an alias, or when `privacy.showProjects` is set to true on purpose; otherwise the slot shows busiest days. Examples use themes.
- `wrap` reads the late 2026 Codex log format (one `turn_context` per turn, no `user_message`), which read as 0 turns before.
- `wrap` no longer counts Claude Code slash commands, their output, or compaction summaries as turns.
- `wrap` names only sources with turns in the period, counts the warning line inside the period, prints Chrome's error when the PNG fails, and writes "1 turn".
- `wrap` cards make no outside request: the Google Fonts link is gone and the card uses the system font.
- `wrap` no longer copies a locked SQLite database to a temp folder. It reads in place, opens cleanly closed databases as immutable so no `-wal` or `-shm` files appear, and prints `skipped:` when an app has the database locked.
- `wrap` reads `.jsonl` logs a chunk at a time instead of whole files, which roughly halves memory on a year of logs.
- `wrap` titles a 32 to 359 day range by its length ("90-day wrapped") instead of "Month wrapped".
- `wrap` tests no longer read real Claude Code logs: `CLAUDE_CONFIG_DIR` replaces the default folders.

## [3.1.0] - 2026-11-13

### Added

- `state-machines` skill: a report only audit that finds implicit state machines (status fields, boolean groups, timestamp flags, flows across mutations, webhooks, and crons), lists every state, every move, who can trigger it, and the problems, then proposes a transition map. Security hits hand off to `sec-check` rule 21.
- `sec-check` rule 21, status moves are checked on the server: find implicit state machines (`status` fields and boolean groups), check the current value before every move, never take the new status from args, keep money and approval moves internal, make one time moves idempotent, and schedule side effects from the mutation that commits the move. Fix pattern 20 has the transition map helper. New pre ship gate line.

### Fixed

- README agent list spacing.

## [3.0.1] - 2026-11-09

### Changed

- `dev` skill links Convex Auth v2 (https://auth-v2.previews.convex.dev/) next to the Convex Auth docs, with the docs as the tiebreaker.
- Scoped packages publish with `publishConfig.access: public`, so `npm publish` no longer fails with E402.
- `MIGRATING.md` covers npm staged publishing: approve the real version in the Staged Packages tab on npmjs.com.

## [3.0.0] - 2026-11-09

The Convex API skills moved to the official Convex set (convex/agent-skills, convex/convex-agent-plugins, and https://www.convex.dev/agent-setup.md). builder-skills now ships ten skills for the work around Convex: planning, tracking, docs, git, security, and writing. First release on npm under this name.

### Added

- `sec-check` skill: a secret scanner (`scripts/sec-scan.sh`), a per function ledger (`scripts/surface.cjs`), and a run log (`scripts/changelog.cjs`), then a gate that needs a real attacker path before anything gets a severity. 20 rules, full audit mode, fix patterns, and deployment probes in `references/`.
- `write` skill: write, proof, and scan modes, voice matching, evidence rules, format recipes, and an editing watchlist.
- `workflow`, `create-prd`, and `update-project-docs` skills. They replace `project-workflow` and `project-docs`, keeping their git evidence rules, Convex detection, redaction, and lessons loop. `update-project-docs` answers `/update` and prints the commit message as plain text.
- `think-first` skill (from the `help` template): root cause first, 98 percent confidence bar, minimal scope, Convex Auth docs.
- `dev` skill (from the `dev` template): house style for React, Convex, Convex Auth, and Resend.
- `what-i-need-from-you` skill: ends each turn with numbered asks and logs them by id in `prds/what-i-need-from-you.md`.
- CLI picker: `npx builder-skills` with no arguments in a terminal asks which skills, which agents (it finds `.claude`, `.codex`, `.cursor`, `.opencode`, `.agents`), and whether to add starters.
- CLI commands `add`, `list --json`, `update`, `start`, `init`, and `--target` with a comma separated list, `--yes`, and `--force`. Retired names print their replacement.
- `builder-skills` unscoped npm alias in `packages/builder-skills/`, so `npx builder-skills` works.
- `skills/manifest.json` as the single list of skills, groups, and retired names. The CLI, `index.js`, and the lint read it.
- `skills.sh.json` groups the skills.sh repo page.
- Templates: `SECURITY.md` (read first by `sec-check`) and `prds/what-i-need-from-you.md`. `AGENTS.md` now points to the Convex agent setup and the new skills.
- `MIGRATING.md` with the old to new map and the npm publish and deprecate steps.
- `scripts/legacy-package/`: a final `@waynesutton/convex-skills` 1.1.0 that prints where everything moved.
- `index.js`: `listRetired()`, `GROUPS`, `MANIFEST`. `getSkillMeta()` reads single quoted values too.

### Changed

- `--target opencode` writes to `.opencode/skills`, OpenCode's own folder.
- `install`, `install-all`, and `install-templates` still work as aliases for `add`, `add --all`, and `init`.
- `npm run check` fails on unquoted frontmatter values with `: `, ` #`, or a leading YAML indicator, on em dashes, and when `plugin.json`, `.codex/skills/`, the README tables, `skills.sh.json`, versions, or the alias dependency disagree with the manifest.
- README, AGENTS.md, GEMINI.md, CONTRIBUTING.md, docs.md, and .codex/README.md rewritten for 3.0.

### Removed

- The 13 Convex API skills. `convex` is deleted because it shares a name with the official skill. The other 12 ship one more release as short stubs that name their replacement, so `npx skills update` delivers the redirect. The stubs go in 4.0.
- `project-workflow`, `project-docs`, and `templates/skills/` (`dev` and `help` are real skills now).
- `command/convex.md`, the OpenCode `/convex` router. OpenCode finds skills on its own.

### Fixed

- Skill descriptions are quoted so strict YAML parsers accept them. `npx skills add waynesutton/builder-skills` found only 7 of 17 skills before (#11, fixed by #12 from cgalo, merged 2026-11-08).

## [2.0.0] - 2026-09-16

Renamed from `@waynesutton/convex-skills` to `@waynesutton/builder-skills`. Convex now ships official skills at get-convex/convex-agent-plugins, so this set is named for who it serves. Every skill was rewritten against the current Anthropic and OpenAI skill authoring guidance.

### Added

- `project-workflow` skill: triage, PRD in `prds/`, `task.md` tracking, docs sync, `prds/lessons.md` loop. Ships `references/prd-template.md`.
- `project-docs` skill: syncs `task.md`, `changelog.md`, `files.md` from git evidence. Convex feature detection rules (a component counts only if `convex.config.ts` registers it) and a redaction pass borrowed from get-convex/convex-hackathon-skill. Ships `references/evidence-rules.md` and `references/convex-detection.md`.
- `git-safety` skill, replacing the `gitrules.md` template. Approval table for destructive commands, "undo means edit" rule, diff before discard.
- `references/` folders for `convex-http-actions`, `convex-migrations`, `convex-cron-jobs`, `convex-security-audit`, `convex-agents`, `convex-best-practices`. Deep material loads on demand instead of in every prompt.
- `.claude-plugin/marketplace.json` so `claude plugins marketplace add waynesutton/builder-skills` works.
- `scripts/check-skills.mjs` and `npm run check`. Verifies frontmatter shape, name matches folder, line budgets, linked references, banned words, stale name references, and that `bin/cli.js`, `index.js`, and `plugin.json` agree with `skills/`. Runs on `prepublishOnly`.
- Templates: `AGENTS.md`, `files.md`, `changelog.md`, `task.md`, `prds/lessons.md` starters. `dev` and `help` now ship as skill folders.
- CLI: `install` takes multiple skills, `--target cursor` and `--target opencode` aliases, `install-templates` symlinks `CLAUDE.md` to `AGENTS.md`.
- `index.js`: `getSkillDir()` and `getSkillMeta()`.
- `prds/` and `task.md` are tracked in git. Finished PRDs moved to `prds/archive/`, `convex-skills-updates-plan.md` renamed `builder-skills-updates-plan.md`. `prds/lessons.md` added.

### Changed

- Package name `@waynesutton/builder-skills`, binary `builder-skills`, plugin `builder-skills`, repo `waynesutton/builder-skills`. Author is Wayne Sutton in every manifest.
- All 14 existing `SKILL.md` files: frontmatter is `name` and `description` only. Descriptions are third person with a `Use when` trigger. Bodies under 300 lines. Boilerplate ESLint and documentation source blocks removed.
- `convex` skill rewritten as a router for all 17 skills.
- CLI `install` copies the whole skill folder so `references/` and `agents/openai.yaml` travel with `SKILL.md`. `--link` symlinks the folder.
- `README.md` rewritten: badge, three install paths, why the skills exist, skills table, how a skill is built.
- `AGENTS.md` cut from 206 to under 80 lines. `CLAUDE.md` still symlinks to it.
- `command/convex.md` is now a routing table for all 17 skills.
- `GEMINI.md`, `.codex/README.md`, `CONTRIBUTING.md`, `docs.md` rewritten for the new name and structure.
- `.gitignore` ignores `.agents/` and no longer ignores `prds/` or `task.md`.

### Removed

- `templates/CLAUDE.md`. `install-templates` links `CLAUDE.md` to `AGENTS.md` instead.
- `templates/skills/dev.md`, `help.md`, `gitrules.md` flat files. Claude Code no longer reads flat skill files.
- `displayName`, `version`, `author`, `tags` frontmatter keys from every skill.
- The unofficial pointer text from `package.json` description. The README carries it instead.

### Fixed

- `bin/cli.js` and `index.js` listed 12 skills while `skills/` held 14. Now 17 and checked by script.
- `.claude-plugin/plugin.json` claimed author Convex and repo get-convex/skills.
- `CONTRIBUTING.md` said MIT and pointed at a Convex security email. It is Apache-2.0 and points at the repo owner.

## [1.0.9] - 2026-02-05

### Changed

- Updated README.md to reference official Convex Agent Plugins repo as the primary resource
- Fixed typo in README heading ("offical" to "official")
- Removed banned word "comprehensive" from README description
- Updated package.json npm description to reference official Convex Agent Plugins

### Added

- Support for `.agents/skills` installs via CLI `--target`
- Optional `--link` flag to symlink SKILL.md files instead of copying

### Changed

- Consolidated `convex-eslint` skill into `convex-best-practices` Code Quality section
- ESLint setup instructions now include config example and rules table in one place
- Updated cross-references in `convex-functions`, README, AGENTS.md, and .codex/README.md

### Removed

- Deleted standalone `skills/convex-eslint/` directory (content merged into convex-best-practices)
- Removed `convex-eslint` from SKILLS constants in index.js and bin/cli.js

### Fixed

- Removed unsupported frontmatter fields from `skills/convex-best-practices/SKILL.md` to avoid Pi skill parser conflicts

## [1.0.7] - 2026-02-02

### Added

- Codex skill icons via `agents/openai.yaml` in every skill folder
- `assets/small-logo.svg` and `assets/large-logo.png` for Codex UI display

## [1.0.6] - 2026-02-02

### Added

- Retrieval-led reasoning pattern in AGENTS.md, CLAUDE.md, and GEMINI.md
  - Compressed Convex docs index pointing to https://docs.convex.dev/llms.txt
  - Instruction to prefer retrieval over pre-training for Convex tasks
- Quick Reference section with common code patterns (function syntax, schema, queries)
- `prds/how-it-works.md`: Internal documentation explaining AGENTS.md vs Skills approach
- Dual-approach architecture: passive context (AGENTS.md) + on-demand skills

### Changed

- Updated AGENTS.md with Convex Documentation Index section
- Updated CLAUDE.md with matching documentation index
- Updated GEMINI.md with llms.txt reference and retrieval instruction

### Fixed

- Added missing convex-eslint to bin/cli.js SKILLS object

### Notes

Based on Vercel's research showing AGENTS.md with docs index achieves 100% pass rate vs 53% for skills alone.
See: https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals

## [1.0.5] - 2026-02-02

### Added

- `skills/convex-eslint/SKILL.md`: ESLint compliance skill for writing linter-clean Convex code
  - Covers all four @convex-dev/eslint-plugin rules
  - Setup instructions for eslint.config.js
  - Code examples for each rule (no-old-registered-function-syntax, require-argument-validators, explicit-table-ids, import-wrong-runtime)
- `.codex/README.md`: Codex CLI integration instructions
- Code Quality sections in `convex-functions` and `convex-best-practices` skills
- Linting section in `templates/CLAUDE.md`
- Code Quality section in `README.md`

### Changed

- Updated all db.get, db.patch, db.delete, db.replace calls in skills to use explicit table names
- Updated `README.md` Available Skills table to include convex-eslint
- Updated `AGENTS.md` and `CLAUDE.md` to include convex-eslint in skills list
- Updated `index.js` SKILLS constant with convex-eslint
- Updated `package.json` version to 1.0.5, added eslint and linting keywords
- Updated `files.md` to document convex-eslint skill and .codex directory
- Updated repository structure in README to include .codex folder

## [1.0.4] - 2026-01-14

### Added

- Template skills for developers who fork the repository
  - `templates/skills/README.md`: Installation and usage guide
  - `templates/skills/dev.md`: Full-stack development practices template
  - `templates/skills/help.md`: Problem-solving methodology template
  - `templates/skills/gitrules.md`: Git safety protocols template
- `files.md`: Codebase structure reference
- `task.md`: Completed task tracking
- `docs.md`: Documentation index
- `skills/convex/SKILL.md`: Umbrella skill indexing all Convex skills

### Changed

- Updated `README.md` with templates section and repository structure

### Fixed

- Skill `name` field now matches folder name for `/skill` commands to work
  - Changed from human readable (e.g., `Convex Best Practices`) to kebab-case (e.g., `convex-best-practices`)
  - Added `displayName` field for human readable names
  - Affects all 12 Convex skill files

## [1.0.0] - 2026-01-14

### Added

- Initial repository structure mirroring getsentry/skills pattern
- 9 core Convex skills:
  - `convex-best-practices`: Production-ready app guidelines, error handling, OCC
  - `convex-functions`: Queries, mutations, actions, HTTP actions
  - `convex-realtime`: Reactive patterns, subscriptions, optimistic updates
  - `convex-schema-validator`: Schema definition, typing, validation, migrations
  - `convex-file-storage`: File upload, storage, serving, metadata
  - `convex-agents`: AI agents with thread management and tools
  - `convex-security-check`: Quick security audit checklist
  - `convex-security-audit`: Deep security review patterns
  - `convex-component-authoring`: Creating reusable Convex components
- Skill template following Anthropic approved format
- Terminal UI for skill browsing with amber/gold tree design
- GEMINI.md for Gemini CLI integration
- agents.md specification for Convex agents
- CLAUDE.md template for Convex projects
- Future skills exploration document
- OpenCode plugin for Convex sync:
  - Plugin hooks for session, file, and tool events
  - Custom tools (schema_suggest, function_test, migration_plan)
  - Agent templates (convex-build.md, convex-debug.md)
  - Command templates (convex-init, convex-deploy, convex-logs)
  - Installation script
- Phase 3 documentation recommendations for Convex docs
- Phase 4 documentation recommendations for convex.dev/ai
- Project tracking files (files.md, changelog.md)
- README.md with installation instructions
- CONTRIBUTING.md with guidelines
- MIT License
