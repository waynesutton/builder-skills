# builder-skills

[![skills.sh](https://skills.sh/b/waynesutton/builder-skills)](https://skills.sh/waynesutton/builder-skills)
[![npm](https://img.shields.io/npm/v/@waynesutton/builder-skills)](https://www.npmjs.com/package/@waynesutton/builder-skills)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

Workflow, building, and writing skills for builders shipping Convex apps. By [Wayne Sutton](https://waynesutton.ai).

Fourteen skills that teach a coding agent how to run a project: triage before code, write a PRD, keep `task.md`, `changelog.md`, and `files.md` true from git, never run a git command that destroys work, check security before you ship, write like you, post a recap of your week, and show a fix with a before and after picture. They work with Threadbear, Claude Code, Codex, Cursor, OpenCode, and any agent that reads a `SKILL.md`.

```bash
npx builder-skills
```

## Set up Convex first

Convex knowledge (functions, schema, auth, crons, migrations, components) now comes from the official Convex skills and plugins. Use those for Convex APIs. Use builder-skills for everything around them.

The fastest way in is to tell your agent:

```
Read https://www.convex.dev/agent-setup.md and follow it.
```

That installs the Convex AI files (`convex/_generated/ai/guidelines.md` and `.agents/skills`) and the Convex plugin for each coding agent on your machine. To do it by hand:

```bash
npx convex ai-files install                         # in a Convex project
npx skills add convex/agent-skills                  # official Convex skills, any agent

claude plugin marketplace add anthropics/claude-plugins-official
claude plugin install convex@claude-plugins-official --scope user

codex plugin marketplace add convex/convex-codex-plugin
codex plugin add convex@convex-codex-plugin
```

For Cursor, see [convex/convex-agent-plugins](https://github.com/convex/convex-agent-plugins). The full list of official skills is at [docs.convex.dev/ai/agent-skills](https://docs.convex.dev/ai/agent-skills).

## Install

Run it with no arguments and pick what you want:

```
$ npx builder-skills

builder-skills 3.0.0
Workflow
   1  workflow               Triage, PRD, task.md, docs sync, lessons loop
   2  create-prd             Write a PRD in prds/ before non trivial work
   ...
Skills to add [Enter = all, or 1,3,9 or 1-6]:

Agents
   1  Claude Code            .claude/skills  (found)
   2  Codex                  .codex/skills
   ...
Install for [Enter = Claude Code]:

Add project starters (AGENTS.md, task.md, changelog.md, files.md, SECURITY.md, prds/)? [y/N]:
```

It finds the agent folders already in your project and selects them by default. Nothing is installed until you answer the last prompt.

Or skip the prompts:

```bash
npx builder-skills add --all
npx builder-skills add workflow create-prd update-project-docs sec-check
npx builder-skills add --all --target claude,codex
npx builder-skills init                 # project starters only
npx builder-skills list                 # what is available (--json for agents)
npx builder-skills update               # refresh what you installed
npx builder-skills start                # a short router an agent can follow
```

`--target` takes `claude` (`.claude/skills`), `codex` (`.codex/skills`), `cursor` (`.cursor/skills`), `opencode` (`.opencode/skills`), `agents` (`.agents/skills`), a path, or a comma separated list. `--link` symlinks instead of copying. `npx @waynesutton/builder-skills` works the same as `npx builder-skills`.

<details>
<summary><strong>skills.sh</strong></summary>

```bash
npx skills add waynesutton/builder-skills
npx skills add waynesutton/builder-skills --skill sec-check --skill write
```

The installer asks which skills and which agents. It writes ordinary files you can edit. Pull updates with `npx skills update`.

</details>

<details>
<summary><strong>Claude Code plugin</strong></summary>

```bash
claude plugin marketplace add waynesutton/builder-skills
claude plugin install builder-skills@waynesutton
```

</details>

## Skills

### Workflow

| Skill | Use when |
| --- | --- |
| [workflow](skills/workflow/SKILL.md) | Multi step work. Triage, PRD, `task.md`, docs sync, lessons loop |
| [create-prd](skills/create-prd/SKILL.md) | Before a multi file feature, a schema change, or a hard bug |
| [update-project-docs](skills/update-project-docs/SKILL.md) | A change landed. `/update` syncs the three docs from git and prints the commit message |
| [git-safety](skills/git-safety/SKILL.md) | Any git command that could discard work |
| [avoid-feature-creep](skills/avoid-feature-creep/SKILL.md) | Scope is drifting past the request |
| [what-i-need-from-you](skills/what-i-need-from-you/SKILL.md) | Every turn. Ends with the exact asks, logged by id in `prds/` |

### Coding

| Skill | Use when |
| --- | --- |
| [think-first](skills/think-first/SKILL.md) | A bug, a fix that did not work, or a vague request. Root cause first |
| [dev](skills/dev/SKILL.md) | Writing app code in my house style: React, Convex, Convex Auth, Resend. Edit it to make it yours |
| [state-machines](skills/state-machines/SKILL.md) | Auditing status fields and flows. Reports every state, every move, who can make it, and what is wrong |

### Security

| Skill | Use when |
| --- | --- |
| [sec-check](skills/sec-check/SKILL.md) | Before a deploy, before a repo goes public, after AI generated code, or to verify a fix |
| [lapis-sec-check](skills/lapis-sec-check/SKILL.md) | Building or changing a Lapis device app, adding a companion page or background service, verifying a fix, or preparing a release |

`sec-check` ships a secret scanner and a per function ledger in `scripts/`, then makes the agent prove an attacker path before it calls anything a finding. It covers leaked keys, client prefixed secrets, public functions with no auth, identity taken from args, paid AI spend, unsigned webhooks, open uploads, unsafe HTML, prompt injection into agent tools, and CI deploy keys. Every rule comes from a mistake that shipped.

`lapis-sec-check` reviews what a device app does to the device, not just the screen that asks. It maps each sensitive action from trigger to effect, then checks hardware access, focused input and fresh consent, background services, the local companion page, secret handling, offline recovery, install and uninstall, and release contents. Tests run against fake devices and a practice mode, never a live action. It ends with one call: Hold, Needs verification, or Ready for reviewed scope. It uses `sec-check` for the general checks when both are installed.

```bash
npx builder-skills add lapis-sec-check sec-check
```

### Writing

| Skill | Use when |
| --- | --- |
| [write](skills/write/SKILL.md) | Drafting or proofing posts, docs, READMEs, emails, and commit messages |

### Sharing

| Skill | Use when |
| --- | --- |
| [pr-evidence](skills/pr-evidence/SKILL.md) | An issue or PR needs a picture: before and after, mockup beside the build, or steps in order. Drafts the comment, never posts on its own |
| [wrap](skills/wrap/SKILL.md) | You want a "wrapped" card of your AI coding sessions for a day, weekend, week, month, or year: models ranked by turns, an hourly grid, and themes instead of repo names |

`wrap` reads local logs from Claude Code, Codex, opencode, Gemini CLI, T3 Code and others, or git, and renders a 2400x1350 PNG, Markdown, or a static HTML page in four themes. Node only, no dependencies. Repo and folder names never go on the card.

It only reads. No network calls, no uploads, no copies of your chat databases, and the card itself has no JavaScript, web fonts, or remote files. The one program it starts is a local headless Chrome for the PNG; ask for Markdown or HTML only to skip that. `wrap.json` holds counts and folder names, so delete it when you are done.

![wrap in four themes: obsidian, obsidian-light, editorial-light, editorial-dark](skills/wrap/assets/previews/preview-grid.png)

Weekend is only the default. Ask your agent for any period, source, format, or look:

| Ask for | What you get |
| --- | --- |
| "weekend wrapped" or `/wrap` | The most recent Saturday and Sunday |
| "wrap today", "wrap yesterday" | One day |
| "my week wrapped", "last week wrapped" | Monday to today, or last Monday to Sunday |
| "last 7 days wrapped", "last 30 days" | That many days ending today |
| "month wrapped", "wrap November" | This month, last month, or the month you name |
| "year wrapped", "wrap my 2026" | January 1 to today, or the whole year you name, with one grid row per month |
| "wrap Dec 1 to Dec 4" | Any date range |
| "only Claude Code", "just Codex" | One tool instead of every tool found |
| "just the PNG", "markdown only" | Any mix of PNG, Markdown, and HTML |
| "the light one", "all four themes" | `obsidian`, `obsidian-light`, `editorial-light`, `editorial-dark` |
| "add my handle @you" | Your X handle on the card |

A year card can only count the logs still on your machine. Claude Code deletes session logs after 30 days unless you raise `cleanupPeriodDays` in its settings, and other tools prune too. When months are missing, the card says so itself, for example "Data found for Nov and Dec only".

![a year wrapped card with one grid row per month](skills/wrap/assets/previews/year.png)

### pr-evidence

A reviewer believes a picture faster than a paragraph. `pr-evidence` takes stills of a page running on your machine, joins them into one labelled image, writes a short report, and drafts the issue or PR comment. It posts nothing until you say so.

![A before and after board made by pr-evidence: the old page dimmed on the left, an arrow, the fixed page outlined on the right](skills/pr-evidence/assets/example-before-after.png)

The same board with `--theme dark`:

![The same before and after board on a dark ground](skills/pr-evidence/assets/example-before-after-dark.png)

Install it, start your dev server, then ask your agent in plain words:

```bash
npx builder-skills add pr-evidence
```

```
pr evidence: the unread badge no longer clips the title. Before is main, after is this branch. PR 42.
```

```
screenshot for the issue: show the new empty state on /inbox at phone size, dark theme
```

```
mockup beside the build for the settings page, mockup is design/settings.html
```

The agent then:

1. States the claim in one sentence.
2. Captures each still from `http://localhost` or a local file.
3. Joins two to four stills into one picture, with arrows or as plain labelled tiles.
4. Looks at a small copy to confirm the picture shows the claim and no secret or private text.
5. Writes `report.md` beside the picture and drafts the comment and the exact `gh` command.
6. Stops with "Not posted. Waiting for you." You say post, or you drag the picture into GitHub yourself.

You can also run the two scripts by hand:

```bash
cd skills/pr-evidence   # or .claude/skills/pr-evidence after install
bash scripts/capture.sh "http://localhost:5173/inbox" before.png
bash scripts/capture.sh "http://localhost:5173/inbox" after.png --size 390x844 --theme dark --wait 2000
bash scripts/compose.sh --style arrows --out fix.png "Before=before.png" "After=after.png"
bash scripts/compose.sh --style arrows --theme dark --out fix-dark.png "Before=before.png" "After=after.png"
bash scripts/compose.sh --out flow.png "1 Start=a.png" "2 Open=b.png" "3 Done=c.png"
bash scripts/test.sh    # 83 checks, no outside request
```

What it needs: Chrome, Chromium, Edge, or Brave already installed. The arrows board needs nothing else, and is light unless you add `--theme dark`. The plain tile style also needs ImageMagick or ffmpeg. Posting with a picture needs a `gh` that has `--attach` and push access to the repo. Without those the agent posts text and you add the picture by hand. It installs nothing.

What it will not do: record the screen, drive your real browser, capture a page on another machine, upload to an image host, or run a writing `gh` command before you say post. Chrome runs with an empty temporary profile, every outside host name mapped to nothing, and non loopback traffic sent to a dead proxy, so a captured page cannot load or send anything off your machine. No web fonts and no outside scripts. Labels use fonts already on the machine.

## Project starters

`npx builder-skills init` (or `y` at the last picker prompt) adds these to your project root. Nothing that exists is overwritten.

| File | What it is |
| --- | --- |
| `AGENTS.md` (+ `CLAUDE.md` symlink) | Stack, commands, Convex rules, which skill to load when |
| `task.md` | To Do, In Progress, Completed, with UTC timestamps |
| `changelog.md` | Keep a Changelog. Dates from `git log`, never invented |
| `files.md` | One line per file. What it is for |
| `SECURITY.md` | What is public by design, who can do what, accepted risks. `sec-check` reads it first |
| `prds/lessons.md` | One line per lesson. Read at session start |
| `prds/what-i-need-from-you.md` | The asks log for `what-i-need-from-you` |

## How I build with these

The loop is short. Ask for the change. The agent triages, writes a PRD in `prds/`, builds against it, and moves the task through `task.md`. When it lands, `/update` reads the git evidence, syncs the three docs, and prints a commit message. Before a deploy, `sec-check`. I commit.

A project run this way ends up with these next to the code:

```
prds/          one PRD per non trivial change, lessons.md, what-i-need-from-you.md
task.md        what is queued, in flight, and done, with UTC timestamps
changelog.md   what shipped, dated from git log
files.md       what every file is for
SECURITY.md    the policy sec-check checks against
```

## Why this exists next to the official Convex skills

Convex's own skills know Convex best, so this repo no longer tries to. It covers the parts of shipping that are not Convex APIs: planning, tracking, docs that match the code, git habits, security review, and writing.

## Moved in 3.0

The Convex skills that used to live here moved to the official set. Each of the old folders below (except `convex`) still ships for one release as a short stub that names its replacement, so `npx skills update` tells you where to go. Run `npx builder-skills add <old-name>` and the CLI prints the replacement too. The old content is at [commit 82d1ce2](https://github.com/waynesutton/builder-skills/tree/82d1ce2/skills).

| Old skill | Use instead |
| --- | --- |
| `convex` | official `convex` |
| `convex-functions`, `convex-schema-validator`, `convex-realtime`, `convex-http-actions`, `convex-file-storage` | official `convex-design`, plus `convex/_generated/ai/guidelines.md` |
| `convex-best-practices` | official `convex-reviewer`, `convex-optimize` |
| `convex-cron-jobs` | official `convex-crons` |
| `convex-migrations` | official `convex-migrate`, `convex-migrate-rehearse` |
| `convex-agents` | official `convex-agent` |
| `convex-component-authoring` | official `convex-create-component` |
| `convex-security-check`, `convex-security-audit` | `sec-check`, plus official `convex-authz` |
| `project-workflow` | `workflow` and `create-prd` |
| `project-docs` | `update-project-docs` |
| `help` (template) | `think-first` |

Coming from the old npm package? See [MIGRATING.md](MIGRATING.md).

## How a skill is built

```
skills/sec-check/
  SKILL.md               under 300 lines: when to use it, the steps, the checklist
  references/rules.md    loaded only when the task needs it
  scripts/sec-scan.sh    run with bash, so file modes do not matter
  agents/openai.yaml     icon metadata for Codex
  assets/                icons
```

Frontmatter is `name` and a quoted `description` only. The description says what the skill does and ends with a `Use when ...` sentence, because that is what the agent reads to decide whether to load it. Deep material sits one hop away in `references/`. This follows Anthropic's [skill authoring guide](https://github.com/anthropics/skills/tree/main/skills/skill-creator) and the [OpenCode skills docs](https://opencode.ai/docs/skills/).

`skills/manifest.json` is the one list of skills, groups, and retired names. The CLI, `index.js`, and the lint read it.

## Programmatic use

```js
import { listSkills, getSkill, getSkillMeta, listRetired, GROUPS } from "@waynesutton/builder-skills";

listSkills();                     // ["workflow", "create-prd", ...]
getSkillMeta("sec-check");        // { name, description }
getSkill("git-safety");           // raw SKILL.md
listRetired();                    // [{ name, stub, replacement }]
```

## Repo layout

```
skills/              the 14 skills, 12 retired stubs, manifest.json
templates/           starters copied by init
bin/cli.js           the CLI
index.js             programmatic API
packages/builder-skills/  the short npx name, forwards to the main package
scripts/             check-skills.mjs (npm run check), the redirect package for the old npm name
skills.sh.json       how the skills.sh page groups skills
.claude-plugin/      plugin.json and marketplace.json
.codex/skills/       symlinks into skills/ so Codex finds them in this repo
prds/                PRDs for this repo and lessons.md
AGENTS.md            agent context for this repo (CLAUDE.md symlinks here)
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). In short: keep `SKILL.md` under 300 lines, quote the description, link every reference file, and make sure `npm run check` passes.

## Related

- [Convex docs](https://docs.convex.dev) and [llms.txt](https://docs.convex.dev/llms.txt)
- [convex/agent-skills](https://github.com/convex/agent-skills), the official Convex skills
- [convex/convex-agent-plugins](https://github.com/convex/convex-agent-plugins), the official Convex plugins
- [Convex agent setup](https://www.convex.dev/agent-setup.md)
- [skills.sh](https://skills.sh), the installer
- [ui-skills](https://www.ui-skills.com), the CLI shape this one borrows

## License

Apache-2.0. See [LICENSE](LICENSE).
