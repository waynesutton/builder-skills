// node --test skills/wrap/scripts/test/wrap.test.mjs  — end to end with the Threadbear reference data.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalize } from '../lib/model.mjs'
import { findChrome, pngSize } from '../lib/png.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const wrap = join(here, '..', 'wrap.mjs')
const example = join(here, '..', '..', 'examples', 'threadbear-weekend.json')
const data = JSON.parse(readFileSync(example, 'utf8'))

test('reference numbers add up', () => {
  const v = normalize(data)
  assert.equal(v.grid.cellCount, 48)
  assert.equal(v.grid.activeHours, 39)
  assert.equal(data.models.reduce((s, m) => s + m.turns, 0), 389)
  assert.equal(data.groups.items.reduce((s, g) => s + g.turns, 0), 389)
  assert.deepEqual(v.bars.map((b) => b.pct), ['35%', '32%', '27%', '6%', '<1%'])
  assert.deepEqual(v.bars.map((b) => b.height), [230, 211, 176, 39, 8])
  assert.equal(v.kicker, 'THREADBEAR · DEC 5 & 6, 2026')
})

test('renders md + html (+ png when a browser exists)', () => {
  const out = mkdtempSync(join(tmpdir(), 'wrap-'))
  const formats = findChrome() ? 'png,md,html' : 'md,html'
  execFileSync('node', [wrap, 'render', example, '--out', out, '--formats', formats])
  const html = readFileSync(join(out, 'weekend-wrapped-dec-5-6-2026.html'), 'utf8')
  assert.ok(!/<script/i.test(html), 'html has no JavaScript')
  assert.equal((html.match(/class="c c\d"/g) || []).length, 48)
  assert.equal((html.match(/class="c c[123]"/g) || []).length, 39)
  assert.ok(html.includes('@waynesutton'))
  const md = readFileSync(join(out, 'weekend-wrapped-dec-5-6-2026.md'), 'utf8')
  assert.ok(md.includes('Gemini 4 Neon') && md.includes('SAT'))
  if (formats.includes('png')) assert.deepEqual(pngSize(join(out, 'weekend-wrapped-dec-5-6-2026.png')), { width: 2400, height: 1350 })
})

test('privacy: hidden and renamed projects', () => {
  const v = normalize({ ...data, privacy: { showProjects: true }, groups: { kind: 'projects', items: [{ name: 'client-x', turns: 9, hide: true }, { name: 'secret-repo', alias: 'Side project', turns: 5 }] } })
  assert.deepEqual(v.groups.items.map((g) => g.name), ['Side project'])
  const off = normalize({ ...data, privacy: { showProjects: false }, groups: { kind: 'projects', items: [{ name: 'a', turns: 1 }] } })
  assert.ok(!off.groups.items.some((g) => g.name === 'a'))
  // No privacy block at all: repo names stay off the card, aliases still show, and the slot falls back to busiest days.
  const dflt = normalize({ ...data, privacy: undefined, groups: { kind: 'projects', items: [{ name: 'my-repo', turns: 9 }, { name: 'other-repo', alias: 'Side project', turns: 3 }] } })
  assert.deepEqual(dflt.groups.items.map((g) => g.name), ['Side project'])
  const none = normalize({ ...data, privacy: undefined, groups: { kind: 'projects', items: [{ name: 'my-repo', turns: 9 }] } })
  assert.equal(none.groups.kind, 'days')
})

test('bad input is rejected with a clear message', () => {
  assert.throws(() => normalize({ period: { start: 'dec 5' }, days: [] }), /period.start|harness|days/)
})

// ---- themes ----
import { THEME_IDS, THEMES, contrast, resolveTheme } from '../lib/themes.mjs'
import { renderHtml } from '../lib/html.mjs'
import { periodRange } from '../lib/collect.mjs'
import { weekdayOf } from '../lib/model.mjs'

test('four themes, obsidian is the default', () => {
  assert.deepEqual(THEME_IDS, ['obsidian', 'obsidian-light', 'editorial-light', 'editorial-dark'])
  assert.equal(resolveTheme().id, 'obsidian')
  assert.throws(() => resolveTheme('neon'), /Unknown theme/)
})

test('theme text colors meet WCAG AA (4.5:1)', () => {
  const dark = THEMES.obsidian // defaults live in wrap.css
  assert.ok(contrast('#f5f2eb', '#121110') >= 4.5 && contrast('#8c857b', '#121110') >= 4.5 && contrast('#fbbf24', '#121110') >= 4.5)
  for (const id of ['obsidian-light', 'editorial-light', 'editorial-dark']) {
    const { vars, checks } = THEMES[id]
    for (const [fg, bg] of checks) assert.ok(contrast(vars[fg], vars[bg]) >= 4.5, `${id}: ${fg} on ${bg} = ${contrast(vars[fg], vars[bg]).toFixed(2)}`)
  }
})

test('every theme renders the same data: 48 cells, 39 active, 5 models, handle, no JavaScript, no gradients', () => {
  const v = normalize(data)
  for (const id of THEME_IDS) {
    const html = renderHtml(v, id)
    assert.ok(!/<script/i.test(html) && !/(linear|radial)-gradient\(/i.test(html), id)
    assert.equal((html.match(/class="c c\d"/g) || []).length, 48, id)
    assert.equal((html.match(/class="c c[123]"/g) || []).length, 39, id)
    assert.ok(html.includes('@waynesutton') && html.includes('Gemini 4 Neon') && html.includes('HY4'), id)
    assert.ok(html.includes(`data-theme="${id}"`), id)
  }
})

test('default theme output is unchanged from the original Threadbear look', () => {
  const html = renderHtml(normalize(data))
  assert.ok(!html.includes(':root { --'), 'obsidian adds no variable overrides')
  assert.ok(html.includes('class="canvas"'))
})

test('editorial layout: headline, 01-05 columns, band, themes', () => {
  const html = renderHtml(normalize(data), 'editorial-light')
  assert.ok(html.includes('Weekend wrapped.'))
  assert.ok(['01 →', '02 →', '03 →', '04 →', '05<'].every((s) => html.includes(s)))
  assert.ok(html.includes('class="band"') && html.includes('Cloud runners'))
})

test('--theme all renders every theme with a suffix', { skip: !findChrome() && 'no browser' }, () => {
  const out = mkdtempSync(join(tmpdir(), 'wrap-th-'))
  execFileSync('node', [wrap, 'render', example, '--theme', 'all', '--formats', 'png', '--out', out])
  for (const id of THEME_IDS) assert.deepEqual(pngSize(join(out, `weekend-wrapped-dec-5-6-2026-${id}.png`)), { width: 2400, height: 1350 })
})

// ---- periods ----
test('period presets: day, week, last-7-days, weekend (default)', () => {
  const tz = 'America/Los_Angeles'
  const day = periodRange('day', tz), week = periodRange('week', tz), l7 = periodRange('last-7-days', tz), we = periodRange(undefined, tz)
  assert.equal(day.start, day.end)
  assert.equal(weekdayOf(week.start), 'MON')
  assert.equal(week.end, day.end)
  assert.equal((Date.parse(l7.end) - Date.parse(l7.start)) / 864e5, 6)
  assert.equal(we.label, 'Weekend')
  assert.equal(weekdayOf(we.start), 'SAT')
  assert.ok(we.end === periodRange('weekend', tz).end && (Date.parse(we.end) - Date.parse(we.start)) / 864e5 <= 1)
})

test('custom periods and unknown phrases', () => {
  const tz = 'America/Los_Angeles'
  assert.deepEqual(periodRange('2026-12-01..2026-12-04', tz), { start: '2026-12-01', end: '2026-12-04', label: undefined })
  assert.equal(periodRange('last 3 days', tz).label, '3-day')
  assert.equal(periodRange('2026-12-05', tz).start, '2026-12-05')
  assert.equal(weekdayOf(periodRange('last-week', tz).start), 'MON')
  assert.throws(() => periodRange('since friday', tz), /Unknown period/)
})

test('the card makes no outside request: no scripts, no remote fonts, styles or images', () => {
  for (const id of THEME_IDS) {
    const html = renderHtml(normalize(data), id)
    assert.ok(!/<script|<link|@import|url\(\s*['"]?https?:|(src|href)=["']https?:/i.test(html), id)
    assert.ok(!/fonts\.googleapis|fonts\.gstatic|Sora/.test(html), id)
  }
})
