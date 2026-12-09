// node --test scripts/test/adapters.test.mjs
// Runs every adapter against SYNTHETIC fixtures (made-up data written by make-fixtures-ade.mjs and make-fixtures.mjs).
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sqliteAvailable } from '../lib/adapters/sqlite.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const wrap = join(here, '..', 'wrap.mjs')
const dir = mkdtempSync(join(tmpdir(), 'wrap-fx-'))
const since = new Date('2026-12-03T00:00:00Z')
const haveDb = sqliteAvailable()
const skipDb = haveDb ? false : 'no SQLite reader (needs Node 22.5+ or the sqlite3 CLI)'
let writable = true

before(() => {
  try { execFileSync('node', [join(here, 'make-fixtures-ade.mjs'), join(dir, 'ade')], { stdio: 'pipe' }) } catch { writable = false } // writing needs node:sqlite
  execFileSync('node', [join(here, 'make-fixtures.mjs'), join(dir, 'cli')], { stdio: 'pipe' })
})

async function run(mod, env) {
  const saved = {}
  for (const [k, v] of Object.entries(env)) { saved[k] = process.env[k]; process.env[k] = v }
  try {
    const m = await import(`../lib/adapters/${mod}.mjs`)
    const ev = m.collect({ since })
    const turns = ev.filter((e) => e.kind === 'turn')
    const models = {}
    for (const t of turns) models[t.model] = (models[t.model] || 0) + 1
    return { turns: turns.length, tools: ev.length - turns.length, models, projects: [...new Set(ev.map((e) => e.project))], ev }
  } finally { for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : (process.env[k] = v) }
}
const ade = (p) => join(dir, 'ade', p)

test('opencode 2.x (session_v2 + session_message): turns, models, tools, subagents skipped', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const r = await run('opencode', { XDG_DATA_HOME: ade('opencode-v2') })
  assert.equal(r.turns, 9)
  assert.equal(r.tools, 18)
  assert.deepEqual(r.models, { 'claude-opus-4-5': 5, 'gpt-5.1-codex': 4 })
  assert.deepEqual(r.projects, ['web-app'])
})

test('opencode 1.x (session + message + part)', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const r = await run('opencode', { XDG_DATA_HOME: ade('opencode-v1') })
  assert.equal(r.turns, 9)
  assert.equal(r.tools, 9)
  assert.deepEqual(r.models, { 'gemini-2.5-pro': 9 })
})

test('opencode pre-1.2 JSON tree (no SQLite needed)', async () => {
  // The JSON-tree fixture is plain files, but make-fixtures-ade writes it with the DBs; skip if the script couldn't run.
  if (!writable) return
  const r = await run('opencode', { XDG_DATA_HOME: ade('opencode-json') })
  assert.equal(r.turns, 9)
  assert.equal(r.tools, 9)
  assert.deepEqual(r.models, { 'qwen2.5-coder': 9 })
})

test('opencode honors OPENCODE_DB', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const r = await run('opencode', { XDG_DATA_HOME: join(dir, 'nowhere'), OPENCODE_DB: ade('opencode-v1/opencode/opencode.db') })
  assert.equal(r.turns, 9)
})

test('T3 Code v2 (statev2.sqlite): runs, imported v1 messages, tool items', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const r = await run('t3code', { T3CODE_BASE_DIR: ade('t3'), T3CODE_STATE_DIR: '' })
  assert.equal(r.turns, 10) // 9 runs + 1 imported user message
  assert.equal(r.tools, 9)
  assert.equal(r.models['gpt-5.1-codex'], 5)
  assert.deepEqual(r.projects, ['t3-app'])
})

test('Synara (T3 v1 schema, state.sqlite)', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const r = await run('synara', { HOME: ade('synara'), USERPROFILE: ade('synara') })
  assert.equal(r.turns, 9)
  assert.deepEqual(r.models, { 'claude-opus-4-5': 9 })
  assert.deepEqual(r.projects, ['synara-app'])
})

test('bb (~/.bb/bb.db)', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const r = await run('bb', { BB_DATA_DIR: ade('bb/.bb') })
  assert.equal(r.turns, 9)
  assert.equal(r.tools, 9)
  assert.deepEqual(r.models, { 'claude-opus-4-5': 5, codex: 4 })
})

test('MonoCode (monocode.db blocks_json): drafts skipped', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const r = await run('monocode', { MONOCODE_DATA_DIR: ade('monocode/com.monocode.desktop') })
  assert.equal(r.turns, 9)
  assert.equal(r.tools, 18)
  assert.deepEqual(r.models, { 'claude-opus-4-5': 5, 'claude-sonnet-4-5': 4 })
})

test('Paseo agent records (coarse: one turn per agent)', async (t) => {
  if (!writable) return t.skip('fixtures not written')
  const r = await run('paseo', { PASEO_HOME: ade('paseo/.paseo') })
  assert.equal(r.turns, 2)
  assert.deepEqual(r.models, { 'claude-opus-4-5': 1, 'gpt-5.1-codex': 1 })
})

test('Claude Code and Codex adapters still read their logs', async () => {
  const r = await run('claude-code', { CLAUDE_CONFIG_DIR: join(dir, 'cli', 'claude') })
  // 4 + 5 + ... + 9 real prompts; slash commands, their output and compaction summaries are skipped.
  assert.equal(r.turns, 39)
  assert.ok(r.tools > 0)
  const c = await run('codex', { CODEX_HOME: join(dir, 'cli', 'codex') })
  // 15 from user_message logs + 4 from the turn_context-only format.
  assert.equal(c.turns, 19)
})

test('missing data is not an error: every adapter returns nothing', async () => {
  const empty = { HOME: join(dir, 'empty'), USERPROFILE: join(dir, 'empty'), XDG_DATA_HOME: join(dir, 'empty'), T3CODE_BASE_DIR: join(dir, 'empty'), T3CODE_STATE_DIR: '', BB_DATA_DIR: join(dir, 'empty'), MONOCODE_DATA_DIR: join(dir, 'empty'), PASEO_HOME: join(dir, 'empty'), CLAUDE_CONFIG_DIR: join(dir, 'empty'), CODEX_HOME: join(dir, 'empty') }
  for (const m of ['opencode', 't3code', 'synara', 'bb', 'monocode', 'paseo', 'claude-code', 'codex']) assert.equal((await run(m, empty)).turns, 0, m)
})

test('end to end: collect --source opencode -> check -> render md with the right hourly grid', { skip: skipDb }, (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const env = { ...process.env, XDG_DATA_HOME: ade('opencode-v2') }
  const out = join(dir, 'oc.json')
  execFileSync('node', [wrap, 'collect', '--source', 'opencode', '--since', '2026-12-05', '--until', '2026-12-06', '--tz', 'America/Los_Angeles', '--out', out], { env, stdio: 'pipe' })
  const w = JSON.parse(readFileSync(out, 'utf8'))
  assert.equal(w.harness, 'opencode')
  // A fresh collect must never put folder names on the card.
  assert.equal(w.privacy.showProjects, false)
  assert.equal(w.totals.turns, 9)
  assert.deepEqual([w.days[0].hours[9], w.days[0].hours[10], w.days[1].hours[20]], [3, 2, 4])
  assert.equal(w.models[0].name, 'Claude Opus 4.5')
  execFileSync('node', [wrap, 'render', out, '--formats', 'md,html', '--out', join(dir, 'o')], { stdio: 'pipe' })
  const md = readFileSync(join(dir, 'o', readdirSync(join(dir, 'o')).find((f) => f.endsWith('.md'))), 'utf8')
  for (const g of w.groups.items) assert.ok(!md.includes(g.name), `folder name ${g.name} leaked into the card`)
})

test('detect lists every adapter', () => {
  const out = execFileSync('node', [wrap, 'detect'], { env: { ...process.env, HOME: join(dir, 'empty'), XDG_DATA_HOME: join(dir, 'empty') }, encoding: 'utf8' })
  for (const k of ['claude-code', 'codex', 'gemini-cli', 'opencode', 't3code', 'synara', 'bb', 'monocode', 'paseo', 'git']) assert.ok(out.includes(k), k)
})

test('SQLite reads leave nothing behind: no temp copy, no -wal or -shm beside a closed database', { skip: skipDb }, async (t) => {
  if (!writable) return t.skip('fixtures need node:sqlite')
  const { DatabaseSync } = await import('node:sqlite')
  const { open } = await import('../lib/adapters/sqlite.mjs')
  const d = mkdtempSync(join(tmpdir(), 'wrap-ro-'))
  const f = join(d, 'app.db')
  const w = new DatabaseSync(f); w.exec('PRAGMA journal_mode=WAL; CREATE TABLE t(x); INSERT INTO t VALUES (1)'); w.close()
  const before = readdirSync(tmpdir()).filter((n) => n.startsWith('wrap-db-')).length
  const h = open(f)
  assert.equal(h.all('SELECT count(*) AS n FROM t')[0].n, 1)
  h.close()
  assert.deepEqual(readdirSync(d), ['app.db'])
  assert.equal(readdirSync(tmpdir()).filter((n) => n.startsWith('wrap-db-')).length, before)
})
