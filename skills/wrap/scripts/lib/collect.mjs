// Turn adapter events into a wrap.json. Everything here is counts; no prompt text is read or kept.
import * as claude from './adapters/claude-code.mjs'
import * as codex from './adapters/codex.mjs'
import * as gemini from './adapters/gemini-cli.mjs'
import * as git from './adapters/git.mjs'
import * as opencode from './adapters/opencode.mjs'
import * as t3code from './adapters/t3code.mjs'
import * as synara from './adapters/synara.mjs'
import * as bb from './adapters/bb.mjs'
import * as monocode from './adapters/monocode.mjs'
import * as paseo from './adapters/paseo.mjs'
import { weekdayOf } from './model.mjs'

export const ADAPTERS = { 'claude-code': claude, codex, 'gemini-cli': gemini, opencode, t3code, synara, bb, monocode, paseo, git }
// Read by `--source auto`. Paseo (coarse) and git (commits, not turns) are opt-in.
export const AUTO = ['claude-code', 'codex', 'gemini-cli', 'opencode', 't3code', 'synara', 'bb', 'monocode']

const IDE_BY_TERM = { ghostty: 'Ghostty', 'iTerm.app': 'iTerm2', Apple_Terminal: 'Terminal', WarpTerminal: 'Warp', WezTerm: 'WezTerm', zed: 'Zed', vscode: 'VS Code', Hyper: 'Hyper', tmux: '', alacritty: 'Alacritty' }
// Cheap, best-effort hint for the footer when --ide isn't given. Returns '' when unsure.
export function detectIde(env = process.env) {
  if (env.CURSOR_TRACE_ID) return 'Cursor'
  return IDE_BY_TERM[env.TERM_PROGRAM] || ''
}

const localParts = (tz) => {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
  return (d) => {
    const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]))
    return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 }
  }
}

// True when a timestamp falls on a local date between start and end (inclusive).
export function inRange(ts, start, end, tz) { const { date } = localParts(tz)(ts); return date >= start && date <= end }

export function todayIn(tz) { return localParts(tz)(new Date()).date }
const addDays = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

export const PERIODS = {
  day: 'today',
  week: 'this calendar week, Monday through today',
  'last-7-days': 'the 7 days ending today',
  weekend: 'the most recent Saturday and Sunday (default)',
}
export const PERIOD_EXTRAS = 'yesterday · last-week · month · last-month · year · last-year · YYYY · last-N-days · YYYY-MM-DD · YYYY-MM-DD..YYYY-MM-DD'

// Resolve a period name to { start, end, label } in the user's time zone. Throws on a phrase it doesn't know,
// so the agent can translate "since Friday" or "my last sprint" into --since/--until itself.
export function periodRange(spec, tz) {
  const today = todayIn(tz)
  const dow = new Date(today + 'T12:00:00Z').getUTCDay() // 0 = Sun
  const sinceMonday = (dow + 6) % 7
  const key = String(spec || 'weekend').trim().toLowerCase().replace(/[\s_]+/g, '-')
  const lastN = key.match(/^(?:last|past)-(\d{1,3})-days?$/)
  const range = key.match(/^(\d{4}-\d{2}-\d{2})(?:\.\.|-to-)(\d{4}-\d{2}-\d{2})$/)
  if (key === 'day' || key === 'today') return { start: today, end: today, label: 'Day' }
  if (key === 'yesterday') { const y = addDays(today, -1); return { start: y, end: y, label: 'Day' } }
  if (key === 'week' || key === 'this-week') return { start: addDays(today, -sinceMonday), end: today, label: 'Week' }
  if (key === 'last-week') { const mon = addDays(today, -sinceMonday - 7); return { start: mon, end: addDays(mon, 6), label: 'Week' } }
  if (key === 'last-7-days' || key === 'last7' || key === 'last-7') return { start: addDays(today, -6), end: today, label: '7-day' }
  if (lastN) return { start: addDays(today, -(Number(lastN[1]) - 1)), end: today, label: Number(lastN[1]) >= 365 ? 'Year' : `${lastN[1]}-day` }
  // Years: 'year' is January 1 to today; 'last-year' and a bare YYYY are the whole year (up to today).
  const yearOf = key === 'year' || key === 'this-year' || key === 'ytd' ? today.slice(0, 4)
    : key === 'last-year' ? String(Number(today.slice(0, 4)) - 1) : /^\d{4}$/.test(key) ? key : null
  if (yearOf) {
    const start = `${yearOf}-01-01`, dec31 = `${yearOf}-12-31`
    if (start > today) { const e = new Error(`${yearOf} has not started yet.`); e.code = 'WRAP_PERIOD'; throw e }
    return { start, end: dec31 > today ? today : dec31, label: 'Year' }
  }
  if (key === 'month' || key === 'this-month') return { start: today.slice(0, 8) + '01', end: today, label: 'Month' }
  if (key === 'last-month') {
    const first = new Date(today.slice(0, 8) + '01T12:00:00Z'); first.setUTCMonth(first.getUTCMonth() - 1)
    const start = first.toISOString().slice(0, 10), end = addDays(today.slice(0, 8) + '01', -1)
    return { start, end, label: 'Month' }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return { start: key, end: key, label: 'Day' }
  if (range) return { start: range[1], end: range[2], label: undefined }
  if (key === 'weekend' || key === 'last-weekend') {
    // today Sat -> today..tomorrow (clamped to today), Sun -> yesterday..today, else the last Sat-Sun
    const sat = dow === 6 ? today : dow === 0 ? addDays(today, -1) : addDays(today, -(dow + 1))
    const end = addDays(sat, 1) > today ? today : addDays(sat, 1)
    return { start: sat, end, label: 'Weekend' }
  }
  const e = new Error(`Unknown period "${spec}". Use day, week, last-7-days, weekend, ${PERIOD_EXTRAS}, or pass --since/--until.`)
  e.code = 'WRAP_PERIOD'
  throw e
}

// "claude-opus-4-5-20251101" -> "Claude Opus 4.5", "gpt-5.1-codex" -> "GPT-5.1 Codex". Best-effort.
export function prettyModel(id) {
  if (!id) return 'Unknown model'
  let s = String(id).replace(/^.*\//, '').replace(/[-_@](\d{8}|\d{4}-\d{2}-\d{2}|latest|preview)$/i, '')
  const parts = s.split(/[-_ ]+/)
  const out = []
  for (const p of parts) {
    if (/^\d+$/.test(p) && out.length && /\d$/.test(out[out.length - 1]) && !/^gpt/i.test(out[out.length - 1])) out[out.length - 1] += '.' + p
    else if (/^\d/.test(p) && out.length && /^gpt$/i.test(out[out.length - 1])) out[out.length - 1] += '-' + p
    else out.push(p)
  }
  return out.map((w) => (/^(gpt|glm|hy\d*|o\d)$/i.test(w.split('-')[0]) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
}

export function buildWrap(events, opts) {
  const { start, end, tz, harness, ide, handle, label, unit = 'turns', aliases = {}, sessionsLabel } = opts
  const at = localParts(tz)
  const dates = []
  for (let d = start; d <= end; d = addDays(d, 1)) dates.push(d)
  const hours = new Map(dates.map((d) => [d, new Array(24).fill(0)]))
  const models = new Map(), projects = new Map(), sessions = new Set()
  let toolCalls = 0, turns = 0
  for (const e of events) {
    const { date, hour } = at(e.ts)
    if (!hours.has(date)) continue
    sessions.add(e.session)
    if (e.kind === 'tool') { toolCalls++; continue }
    turns++
    hours.get(date)[hour]++
    if (e.model !== undefined && e.model !== '') {
      const name = aliases[e.model] || prettyModel(e.model)
      const m = models.get(name) || { name, turns: 0, sessions: new Set() }
      m.turns++; m.sessions.add(e.session); models.set(name, m)
      e._model = name
    }
    if (e.project) {
      const p = projects.get(e.project) || { name: e.project, turns: 0, byModel: new Map() }
      p.turns++
      if (e._model) p.byModel.set(e._model, (p.byModel.get(e._model) || 0) + 1)
      projects.set(e.project, p)
    }
  }
  const topOf = (map) => [...map].sort((a, b) => b[1] - a[1])[0]?.[0] || ''
  return {
    version: 1,
    period: { label, start, end, timezone: tz },
    harness, ...(ide ? { ide } : {}), handle: handle || null,
    unit,
    totals: { turns, sessions: sessions.size, sessionsLabel: sessionsLabel || 'Sessions', toolCalls: unit === 'turns' ? toolCalls : null },
    models: [...models.values()].map((m) => ({ name: m.name, turns: m.turns, sessions: m.sessions.size })).sort((a, b) => b.turns - a.turns),
    days: dates.map((d) => ({ date: d, label: weekdayOf(d), hours: hours.get(d) })),
    groups: { kind: 'projects', items: [...projects.values()].sort((a, b) => b.turns - a.turns).map((p) => ({ name: p.name, turns: p.turns, topModel: topOf(p.byModel) })) },
    // Folder names stay in wrap.json so the agent can group them into themes; the renderer keeps them off the card.
    privacy: { showProjects: false },
  }
}
