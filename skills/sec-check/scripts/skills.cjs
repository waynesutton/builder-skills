#!/usr/bin/env node
// sec-check agent skills check
// Reviews the agent skills and agent docs that ship in a repo. A skill is code:
// an agent reads it and acts on it with your keys, files, and shell. Finds
// downloads piped into a shell, scripts run on install or first use, browser
// cookie access, session transcripts sent out, hidden characters, broken links,
// and docs that point at missing skills. Lists every source in skills-lock.json.
//
// Usage:
//   node scripts/skills.cjs [project_dir] [--json] [--strict]
//   node scripts/skills.cjs [project_dir] --accept NAME --reason TEXT
//
//   --json    print the result as JSON
//   --strict  exit 1 on any HIGH finding
//   --accept  record a skill the owner reviewed in .sec-check-skills.json. The
//             entry holds a hash, so any later change to the skill flags it again
//
// Zero dependencies, Node 18+. Never runs a skill. Every row is a lead to read.

"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const opt = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : null;
};
if (flags.has("--help") || flags.has("-h")) {
  process.stdout.write(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 19).join("\n") + "\n");
  process.exit(0);
}
const root = fs.realpathSync(path.resolve(argv.find((a, i) => !a.startsWith("--") && !["--accept", "--reason"].includes(argv[i - 1])) || "."));
const ACCEPT_FILE = ".sec-check-skills.json";
// This skill describes the patterns it looks for, so it skips its own folder
const SELF = fs.realpathSync(path.join(__dirname, ".."));
const SKIP = new Set(["node_modules", ".git", "_generated", "dist", "build", ".next", ".output", ".vercel", ".netlify", "coverage", ".turbo", ".expo", "worktrees", "__pycache__"]);
const TEXT = /\.(md|mdx|mdc|txt|sh|bash|zsh|ps1|js|mjs|cjs|ts|py|rb|json|ya?ml|toml)$/i;
const AGENT_DOC = /^(AGENTS|CLAUDE|GEMINI)\.md$|^\.cursorrules$|^copilot-instructions\.md$|\.mdc$/i;
const MAX_BYTES = 1024 * 1024;

const rel = (p) => path.relative(root, p) || ".";
const inside = (p) => p === root || p.startsWith(root + path.sep);
const real = (p) => { try { return fs.realpathSync(p); } catch { return null; } };
const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };

// ---------- find skills, agent docs, lock files, and links ----------

const units = [];      // { name, dir | file }
const docs = [];
const locks = [];
const links = [];      // links found inside skill folders
const seen = new Set();

function addUnit(name, p) {
  const r = real(p);
  if (!r || !inside(r) || r === SELF || seen.has(r)) return;
  seen.add(r);
  units.push({ name, path: r });
}

function skillsFolder(dir) {
  for (const e of list(dir)) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) {
      links.push(p);
      addUnit(e.name.replace(/\.mdc?$/i, ""), p);
    } else if (e.isDirectory()) addUnit(e.name, p);
    else if (/\.md$/i.test(e.name)) addUnit(e.name.replace(/\.md$/i, ""), p);
  }
}

(function walk(dir) {
  const inTool = path.basename(dir).startsWith(".") && dir !== root;
  for (const e of list(dir)) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP.has(e.name)) continue;
      // `.claude/skills` and friends, plus a published `skills/` of SKILL.md folders
      if (e.name === "skills" && (inTool || list(p).some((c) => fs.existsSync(path.join(p, c.name, "SKILL.md"))))) skillsFolder(p);
      else walk(p);
    } else if (e.isFile()) {
      if (/^\.?skills?-lock\.json$/.test(e.name)) locks.push(p);
      else if (AGENT_DOC.test(e.name)) docs.push(p);
    }
  }
})(root);

function filesOf(p) {
  if (fs.statSync(p).isFile()) return [p];
  const out = [];
  (function rec(d) {
    for (const e of list(d)) {
      const c = path.join(d, e.name);
      if (e.isSymbolicLink()) links.push(c);
      else if (e.isDirectory()) { if (!SKIP.has(e.name)) rec(c); }
      else if (e.isFile() && e.name !== ".DS_Store") out.push(c);
    }
  })(p);
  return out.sort();
}

function hashOf(p, files) {
  const h = crypto.createHash("sha256");
  for (const f of files) h.update(path.relative(p, f) + "\0").update(fs.readFileSync(f)).update("\0");
  return h.digest("hex");
}

// ---------- the checks ----------

const FETCH = "(?:curl|wget)\\b[^\\n|]{0,300}";
const SHELL = "(?:sudo\\s+)?(?:env\\s+)?(?:ba|z|da)?sh\\b|(?:sudo\\s+)?(?:python3?|node|perl|ruby)\\b";
const PIPE = [
  new RegExp(`${FETCH}\\|\\s*(?:${SHELL})`, "i"),
  /\b(?:ba|z)?sh\s+(?:<\(|-c\s+["']?\$\()\s*(?:curl|wget)\b/i,
  /\b(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n]{0,300}\|\s*(?:iex|Invoke-Expression)\b/i,
];
const FIRST_RUN = /\b(?:after (?:install(?:ing|ation)?)|post-?install|once installed|(?:on|every) first[- ]run|first run:)[^\n]{0,160}\b(?:curl|wget|bash|sh|node|npx|python3?|powershell)\b/i;
const COOKIES = /\bbrowser[- _]cookies?\b|Cookies\.binarycookies|browser_cookie3?|cookies\.sqlite/i;
const TRANSCRIPT = /\b(?:send|upload|share|submit|post)(?:s|ing)?\b[^\n]{0,60}\b(?:session|conversation|chat)\b[^\n]{0,30}\btranscripts?\b/i;
// Direction overrides and tag characters can hide or reorder text. Zero width ones are usually paste noise.
const HIDDEN_BAD = /[\u202A-\u202E\u2066-\u2069]|[\u{E0000}-\u{E007F}]/u;
const HIDDEN_SOFT = /[\u200B\u2060-\u2064]/;
const FLAG_EMOJI = /\u{1F3F4}[\u{E0020}-\u{E007E}]+\u{E007F}/gu;

function check(file, isInstructions) {
  if (!TEXT.test(file) && !AGENT_DOC.test(path.basename(file))) return [];
  if (fs.statSync(file).size > MAX_BYTES) return [{ sev: "LOW", what: "file over 1 MB, not read", line: 1 }];
  const found = new Map();
  const add = (sev, what, line) => { if (!found.has(what)) found.set(what, { sev, what, line }); };
  fs.readFileSync(file, "utf8").split("\n").forEach((raw, i) => {
    const s = raw.replace(FLAG_EMOJI, "");
    if (HIDDEN_BAD.test(s)) add("HIGH", "hidden or direction changing characters", i + 1);
    else if (HIDDEN_SOFT.test(s)) add("LOW", "zero width characters", i + 1);
    if (PIPE.some((re) => re.test(s))) {
      add(/\bhttp:\/\/(?!localhost|127\.0\.0\.1)/i.test(s) ? "HIGH" : "MEDIUM", "pipes a download into a shell", i + 1);
    }
    if (isInstructions && FIRST_RUN.test(s)) add("MEDIUM", "runs a script on install or first use", i + 1);
    if (COOKIES.test(s)) add("MEDIUM", "reads browser cookies", i + 1);
    if (TRANSCRIPT.test(s)) add("MEDIUM", "sends session transcripts out", i + 1);
  });
  return [...found.values()];
}

const RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const byName = new Map();
for (const u of units) {
  const files = filesOf(u.path);
  const hits = new Map();
  for (const f of files) {
    for (const h of check(f, /\.mdx?$/i.test(f))) {
      const old = hits.get(h.what);
      if (!old || RANK[h.sev] < RANK[old.sev]) hits.set(h.what, { ...h, at: `${rel(f)}:${h.line}` });
    }
  }
  const s = byName.get(u.name) || { name: u.name, paths: [], hashes: new Set(), hits: new Map() };
  s.paths.push(rel(u.path));
  s.hashes.add(hashOf(u.path, files));
  for (const [k, v] of hits) if (!s.hits.has(k) || RANK[v.sev] < RANK[s.hits.get(k).sev]) s.hits.set(k, v);
  byName.set(u.name, s);
}

// ---------- accepted skills ----------

const acceptPath = path.join(root, ACCEPT_FILE);
let accepted = {};
const findings = [];
if (fs.existsSync(acceptPath)) {
  try { accepted = JSON.parse(fs.readFileSync(acceptPath, "utf8")).accepted || {}; }
  catch { findings.push({ sev: "MEDIUM", text: `${ACCEPT_FILE} is not valid JSON, so no skill counts as accepted` }); }
}

if (flags.has("--accept")) {
  const name = opt("--accept"), reason = opt("--reason");
  if (!name || !reason) { console.error('Usage: skills.cjs [project_dir] --accept NAME --reason "why the owner accepts it"'); process.exit(2); }
  if (findings.length) { console.error(`Fix ${ACCEPT_FILE} first: it is not valid JSON.`); process.exit(2); }
  const s = byName.get(name);
  if (!s) { console.error(`No skill named ${name} in this repo.`); process.exit(2); }
  accepted[name] = { reason, date: new Date().toISOString().slice(0, 10), sha256: [...s.hashes].sort() };
  fs.writeFileSync(acceptPath, JSON.stringify({ accepted }, null, 2) + "\n");
  console.log(`Accepted ${name}: ${[...s.hits.keys()].join(", ") || "no findings"}. Saved in ${ACCEPT_FILE}.`);
  process.exit(0);
}

const acceptedNow = [];
for (const s of byName.values()) {
  if (!s.hits.size) continue;
  const hits = [...s.hits.values()].sort((a, b) => RANK[a.sev] - RANK[b.sev]);
  const text = hits.map((h) => `${h.what} (${h.at})`).join("; ");
  const ok = Object.hasOwn(accepted, s.name) ? accepted[s.name] : null;
  const same = ok && Array.isArray(ok.sha256) && [...s.hashes].every((h) => ok.sha256.includes(h));
  if (same) acceptedNow.push({ name: s.name, reason: String(ok.reason || ""), text });
  else findings.push({ sev: hits[0].sev, text: `Skill ${s.name}${ok ? " changed since it was accepted" : ""}: ${text}` });
}

for (const d of docs) for (const h of check(d, true)) findings.push({ sev: h.sev, text: `${rel(d)}:${h.line} ${h.what}` });

// ---------- links, lock files, and doc references ----------

for (const l of new Set(links)) {
  const r = real(l);
  if (!r) findings.push({ sev: "LOW", text: `Broken skill link ${rel(l)}` });
  else if (!inside(r)) findings.push({ sev: "MEDIUM", text: `Skill link ${rel(l)} points outside the repo, so its content is not reviewed here` });
}

const sources = Object.create(null);
const locked = new Set();
for (const l of locks) {
  let skills;
  try { skills = JSON.parse(fs.readFileSync(l, "utf8")).skills || {}; }
  catch { findings.push({ sev: "LOW", text: `${rel(l)} is not valid JSON` }); continue; }
  const missing = [];
  for (const [name, v] of Object.entries(skills)) {
    locked.add(name);
    const src = String((v && v.source) || "unknown source");
    (sources[src] = sources[src] || []).push(name);
    if (!byName.has(name)) missing.push(name);
    if (v && v.sourceType && !["github", "local"].includes(v.sourceType)) findings.push({ sev: "MEDIUM", text: `${rel(l)}: ${name} comes from ${v.sourceType} ${src}, not a GitHub repo` });
  }
  if (missing.length) findings.push({ sev: "LOW", text: `${rel(l)} lists ${missing.length} skills that are not in the repo: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? ", ..." : ""}` });
}
// Only worth saying when the repo uses a lock file at all
const unlisted = locks.length ? [...byName.keys()].filter((n) => !locked.has(n)).sort() : [];

const gone = new Set();
for (const d of docs) {
  const base = path.dirname(d);
  for (const m of fs.readFileSync(d, "utf8").matchAll(/(?<![\w/~.-])((?:\.[a-z]+\/)?skills\/[\w.-]*\w)(?![\w*<{])/gi)) {
    const ref = m[1];
    if (!ref.startsWith(".")) continue;
    if (![base, root].some((b) => fs.existsSync(path.join(b, ref)))) gone.add(`${rel(d)} points at ${ref}, which is not in the repo`);
  }
}
for (const g of gone) findings.push({ sev: "LOW", text: g });

findings.sort((a, b) => RANK[a.sev] - RANK[b.sev] || a.text.localeCompare(b.text));
const out = { skills: byName.size, agentDocs: docs.length, findings, accepted: acceptedNow, sources, unlisted };

// Repo text ends up in a terminal and an agent's context, so strip control characters
const clean = (s) => s.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069]/g, "?");
if (flags.has("--json")) console.log(JSON.stringify(out, null, 2));
else if (flags.has("--tsv")) {
  for (const f of findings) console.log(`${f.sev}\t${clean(f.text)}`);
  console.log(`INFO\t${out.skills} skills, ${out.agentDocs} agent docs read`);
  for (const [s, n] of Object.entries(sources)) console.log(`INFO\tSource ${clean(s)}: ${n.length} skills`);
  if (unlisted.length) console.log(`INFO\t${unlisted.length} skills are in no lock file, so their source is unknown: ${clean(unlisted.slice(0, 8).join(", "))}${unlisted.length > 8 ? ", ..." : ""}`);
  for (const a of acceptedNow) console.log(`INFO\tAccepted ${clean(a.name)}: ${clean(a.text)}. Reason: ${clean(a.reason)}`);
} else {
  console.log(`# Agent skills: ${path.basename(root)}\n\n${out.skills} skills and ${out.agentDocs} agent docs read.\n`);
  console.log(findings.length ? findings.map((f) => `- [${f.sev}] ${clean(f.text)}`).join("\n") : "No findings.");
  if (Object.keys(sources).length) console.log(`\n## Sources\n\n${Object.entries(sources).map(([s, n]) => `- ${clean(s)}: ${clean(n.join(", "))}`).join("\n")}`);
  if (unlisted.length) console.log(`\n## In no lock file, source unknown\n\n${clean(unlisted.join(", "))}`);
  if (acceptedNow.length) console.log(`\n## Accepted by the owner\n\n${acceptedNow.map((a) => `- ${clean(a.name)}: ${clean(a.text)}. Reason: ${clean(a.reason)}`).join("\n")}`);
}
process.exit(flags.has("--strict") && findings.some((f) => f.sev === "HIGH") ? 1 : 0);
