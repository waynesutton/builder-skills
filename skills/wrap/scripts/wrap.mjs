#!/usr/bin/env node
// wrap: a "<Period> wrapped" card for AI coding sessions, from any IDE, agent or CLI.
//   node wrap.mjs collect  [--period weekend|week|last-7-days|day|month|year|<custom>] [--since D --until D] [--source auto|claude-code|codex|gemini-cli|opencode|t3code|synara|bb|monocode|paseo|git] ...
//   node wrap.mjs render   <wrap.json> [--formats png,md,html] [--theme obsidian|obsidian-light|editorial-light|editorial-dark|all] [--out DIR] [--name BASENAME]
//   node wrap.mjs check    <wrap.json>
import { readFileSync, writeFileSync, mkdirSync, unlinkSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { normalize, FORMATS } from './lib/model.mjs'
import { renderHtml } from './lib/html.mjs'
import { THEME_IDS, resolveTheme } from './lib/themes.mjs'
import { renderMd } from './lib/md.mjs'
import { renderPng, pngSize } from './lib/png.mjs'
import { ADAPTERS, AUTO, buildWrap, periodRange, detectIde, inRange } from './lib/collect.mjs'
import { sqliteAvailable, unreadable } from './lib/adapters/sqlite.mjs'

function args(argv) {
  const o = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=')
      o[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true)
    } else o._.push(a)
  }
  return o
}

const slug = (v) => `${v.periodLabel}-wrapped-${v.rangeText}`.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

async function render(file, o) {
  const raw0 = JSON.parse(readFileSync(file, 'utf8'))
  const want = String(o.theme || raw0.theme || 'obsidian')
  const themes = want === 'all' ? THEME_IDS : want.split(',').map((t) => resolveTheme(t.trim()).id)
  for (const t of themes) await renderOne(file, { ...o, theme: t, suffix: themes.length > 1 })
}

async function renderOne(file, o) {
  const raw = JSON.parse(readFileSync(file, 'utf8'))
  const v = normalize(raw)
  const formats = String(o.formats || o.format || 'png,md,html').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  const bad = formats.filter((f) => !FORMATS.includes(f))
  if (bad.length) throw new Error(`Unknown format(s): ${bad.join(', ')}. Use any of: ${FORMATS.join(', ')}`)
  const out = resolve(o.out || dirname(resolve(file)))
  mkdirSync(out, { recursive: true })
  const name = (o.name || slug(v)) + (o.suffix ? '-' + o.theme : '')
  const written = []
  const htmlFile = join(out, name + '.html')
  const html = renderHtml(v, o.theme)
  if (formats.includes('html') || formats.includes('png')) writeFileSync(htmlFile, html)
  if (formats.includes('html')) written.push(htmlFile)
  if (formats.includes('md')) { const f = join(out, name + '.md'); writeFileSync(f, renderMd(v)); written.push(f) }
  if (formats.includes('png')) {
    const f = join(out, name + '.png')
    try {
      const how = await renderPng(htmlFile, f)
      const { width, height } = pngSize(f)
      written.push(`${f}  (${width}x${height}, ${how})`)
      if (!formats.includes('html')) unlinkSync(htmlFile)
    } catch (e) {
      if (e.code !== 'WRAP_NO_BROWSER') throw e
      written.push(htmlFile + '  (kept for a manual 2x screenshot)')
      process.exitCode = 2
      console.error('PNG skipped: ' + e.message)
    }
  }
  console.log(`${v.title} · ${v.harness} · ${v.rangeText} · theme ${o.theme}`)
  console.log(`grid: ${v.grid.cellCount} cells, ${v.grid.activeHours} active · bars: ${v.bars.length}`)
  for (const w of written) console.log('wrote ' + w)
}

function check(file) {
  const raw = JSON.parse(readFileSync(file, 'utf8'))
  const v = normalize(raw)
  const sumModels = (raw.models || []).reduce((s, m) => s + m.turns, 0)
  const sumGroups = (raw.groups?.items || []).reduce((s, g) => s + (g.turns || 0), 0)
  const turns = v.totals[0].value
  const report = {
    ok: true, title: v.title, kicker: v.kicker, cells: v.grid.cellCount, activeHours: v.grid.activeHours,
    turns, modelsSum: sumModels, groupsSum: sumGroups,
    warnings: [
      sumModels && sumModels !== turns ? `models add up to ${sumModels}, totals.turns is ${turns}` : null,
      sumGroups && sumGroups !== turns ? `groups add up to ${sumGroups}, totals.turns is ${turns}` : null,
      (raw.models || []).length > 5 ? `${raw.models.length} models: only the top 5 get bars` : null,
      (raw.groups?.items || []).length > 4 ? `only the top 4 groups fit on the card` : null,
    ].filter(Boolean),
  }
  console.log(JSON.stringify(report, null, 2))
}

function detect() {
  console.log(`SQLite reader: ${sqliteAvailable() ? 'available' : 'MISSING (need Node 22.5+ or the sqlite3 CLI) - SQLite-backed tools will be skipped'}`)
  for (const [key, a] of Object.entries(ADAPTERS)) {
    const found = a.detect ? a.detect() : a.roots ? a.roots().some((r) => existsSync(r)) : null
    console.log(`${found ? 'found  ' : found === false ? 'absent ' : 'n/a    '} ${key.padEnd(12)} ${a.name}${a.coarse ? ' (coarse)' : ''}${a.roots ? '  ' + a.roots().join(', ') : ''}`)
  }
}

function collect(o) {
  const tz = o.tz || Intl.DateTimeFormat().resolvedOptions().timeZone
  const r = o.since ? { start: o.since, end: o.until || o.since, label: undefined } : periodRange(o.period || 'weekend', tz)
  const start = r.start, end = r.end
  const label = o.label || r.label
  const since = new Date(new Date(start + 'T00:00:00Z').getTime() - 2 * 864e5)
  const until = new Date(new Date(end + 'T00:00:00Z').getTime() + 3 * 864e5)
  const want = String(o.source || 'auto')
  let names = want === 'auto' ? AUTO : want.split(',')
  let events = [], used = [], counts = []
  for (const n of names) {
    const a = ADAPTERS[n]
    if (!a) throw new Error(`Unknown source "${n}". Use: ${Object.keys(ADAPTERS).join(', ')}`)
    const ev = a.collect({ since, until, repoDirs: String(o.repos || '.').split(','), author: o.author })
    // Count only turns inside the period (the read window is padded for time zones), and only
    // name a source on the card when it has turns there, not just tool calls.
    const inPeriod = ev.filter((e) => e.kind === 'turn' && inRange(e.ts, start, end, tz)).length
    if (ev.length) { events = events.concat(ev); counts.push(`${a.name}: ${inPeriod}`) }
    if (inPeriod || (n === 'git' && ev.length)) used.push(a.name)
  }
  for (const msg of new Set(unreadable)) console.error(`skipped: ${msg}`)
  if (counts.length > 1) console.error(`sources with data (turns): ${counts.join(', ')}\nIf one of these apps drives another (e.g. T3 Code or an ADE running Claude Code), its turns may be counted twice. Pick one with --source.`)
  let unit = 'turns'
  if (!events.length && want === 'auto') {
    events = ADAPTERS.git.collect({ since, until, repoDirs: String(o.repos || '.').split(','), author: o.author })
    if (events.length) used.push('git')
  }
  if (used.length === 1 && used[0] === 'git') unit = 'commits'
  const aliases = o.aliases ? JSON.parse(readFileSync(o.aliases, 'utf8')) : {}
  const wrap = buildWrap(events, {
    start, end, tz, label, unit, aliases,
    harness: o.harness || used.filter((n) => n !== 'git').join(' + ') || 'Git',
    ide: o.ide || detectIde(), handle: o.handle,
    sessionsLabel: unit === 'commits' ? 'Repos' : o['sessions-label'],
  })
  if (o.themes) wrap.groups.kind = 'themes'
  if (o['hide-projects']) wrap.privacy.showProjects = false
  const cover = normalize(wrap).coverageNote
  if (cover) console.error(`note: ${cover}. Older logs may be gone (Claude Code deletes session logs after 30 days unless cleanupPeriodDays is raised), or on another machine. The card says this too.`)
  const text = JSON.stringify(wrap, null, 2) + '\n'
  if (o.out) { writeFileSync(o.out, text); console.error(`wrote ${o.out} from ${used.join(', ') || 'no sources (fill it in by hand)'}: ${wrap.totals.turns} ${unit}`) }
  else process.stdout.write(text)
}

const [cmd, ...rest] = process.argv.slice(2)
const o = args(rest)
try {
  if (cmd === 'render') { if (!o._[0]) throw new Error('usage: wrap.mjs render <wrap.json> [--formats png,md,html] [--out DIR]'); await render(o._[0], o) }
  else if (cmd === 'check') check(o._[0])
  else if (cmd === 'collect') collect(o)
  else if (cmd === 'detect') detect()
  else {
    console.log('usage:\n  node wrap.mjs collect [--period weekend|day|week|last-7-days|month|last-month|year|last-year|YYYY|<custom>] [--since YYYY-MM-DD --until YYYY-MM-DD] [--tz Area/City]\n                        [--source auto|claude-code|codex|gemini-cli|opencode|t3code|synara|bb|monocode|paseo|git] [--repos DIR,DIR] [--harness NAME] [--ide NAME] [--handle @you] [--hide-projects] [--out wrap.json]\n  node wrap.mjs detect                       # which tools have readable data on this machine\n  node wrap.mjs check  <wrap.json>\n  node wrap.mjs render <wrap.json> [--formats png,md,html] [--theme obsidian|obsidian-light|editorial-light|editorial-dark|all] [--out DIR] [--name BASENAME]')
    process.exit(cmd ? 1 : 0)
  }
} catch (e) { console.error(e.message); process.exit(1) }
