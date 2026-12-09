// Validate and normalize a wrap.json into the view model every renderer uses.
// Renderers never read raw input; they only read what normalize() returns.

const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']
const WEEKDAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT']
export const BAR_COLORS = ['#fbbf24', '#d97706', '#f5f2eb', '#5c3d0e', '#8c857b']
export const FORMATS = ['png', 'md', 'html']

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d } }
const nf = new Intl.NumberFormat('en-US')
export const fmt = (n) => nf.format(n)

function fail(errors) {
  const e = new Error('wrap.json is invalid:\n  - ' + errors.join('\n  - '))
  e.code = 'WRAP_INVALID'
  throw e
}

export function formatRange(start, end) {
  const a = parseDay(start), b = parseDay(end || start)
  const ma = MONTHS[a.m - 1], mb = MONTHS[b.m - 1]
  if (start === (end || start)) return `${ma} ${a.d}, ${a.y}`
  if (a.y === b.y && a.m === b.m) {
    const consecutive = b.d - a.d === 1
    return `${ma} ${a.d} ${consecutive ? '&' : '–'} ${b.d}, ${a.y}`
  }
  if (a.y === b.y) return `${ma} ${a.d} – ${mb} ${b.d}, ${a.y}`
  return `${ma} ${a.d}, ${a.y} – ${mb} ${b.d}, ${b.y}`
}

export function weekdayOf(date) {
  const { y, m, d } = parseDay(date)
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

// Version-like tokens stay with the word before them: "Gemini 4 | Neon", "Claude | Opus 5.5".
export function splitName(name) {
  const units = []
  for (const w of String(name).split(/\s+/).filter(Boolean)) {
    if (units.length && /^[\d.]+[a-z]?$/i.test(w)) units[units.length - 1] += ' ' + w
    else units.push(w)
  }
  if (units.length <= 1) return [units[0] || '', '']
  return [units[0], units.slice(1).join(' ')]
}

export function pctLabel(part, total) {
  if (!total) return '0%'
  const p = (100 * part) / total
  if (p > 0 && p < 1) return '<1%'
  return Math.round(p) + '%'
}

export function bucketThresholds(grid, maxCount) {
  if (Array.isArray(grid?.buckets) && grid.buckets.length === 3) return grid.buckets.map(Number)
  if (maxCount >= 14 && maxCount <= 60) return [1, 6, 14] // the reference scale
  const t2 = Math.max(2, Math.round(maxCount * 0.3))
  const t3 = Math.max(t2 + 1, Math.round(maxCount * 0.65))
  return [1, t2, t3]
}

export const bucketOf = (n, [t1, t2, t3]) => (n >= t3 ? 3 : n >= t2 ? 2 : n >= t1 ? 1 : 0)

export function normalize(input) {
  const errors = []
  const w = input || {}
  const p = w.period || {}
  if (!isDate(p.start)) errors.push('period.start must be YYYY-MM-DD')
  if (p.end != null && !isDate(p.end)) errors.push('period.end must be YYYY-MM-DD')
  if (!w.harness || typeof w.harness !== 'string') errors.push('harness is required (e.g. "Claude Code", "Cursor", "Threadbear")')
  if (!Array.isArray(w.days) || !w.days.length) errors.push('days[] is required: one entry per day with 24 hourly counts')
  for (const [i, d] of (w.days || []).entries()) {
    if (!Array.isArray(d.hours) || d.hours.length !== 24 || d.hours.some((h) => !Number.isFinite(h) || h < 0))
      errors.push(`days[${i}].hours must be 24 non-negative numbers (midnight to 11 pm local)`)
  }
  for (const [i, m] of (w.models || []).entries()) {
    if (!m.name || !Number.isFinite(m.turns)) errors.push(`models[${i}] needs name and turns`)
  }
  if (errors.length) fail(errors)

  const unit = w.unit || 'turns'
  // Repo and folder names never reach the card unless the user opts in with showProjects: true.
  // Aliased items still show, since the alias is a name the user chose.
  const privacy = { showProjects: false, ...(w.privacy || {}) }
  const end = p.end || p.start
  const rangeText = p.display || formatRange(p.start, end)
  const periodLabel = p.label || (w.days.length === 1 ? 'Day' : w.days.length <= 3 ? 'Weekend' : w.days.length <= 7 ? 'Week' : w.days.length <= 31 ? 'Month' : w.days.length >= 360 ? 'Year' : `${w.days.length}-day`)

  // Models: rank by turns, keep the top 5 for bars.
  const models = (w.models || []).filter((m) => m.turns > 0).sort((a, b) => b.turns - a.turns)
  // Groups: themes or projects, with per-item hide / alias for privacy.
  const g = w.groups || {}
  const kind = g.kind === 'projects' ? 'projects' : 'themes'
  let items = (g.items || [])
    .filter((it) => !it.hide && !(kind === 'projects' && !privacy.showProjects && !it.alias))
    .map((it) => ({ name: it.alias || it.name, turns: Number(it.turns) || 0, topModel: it.topModel || '' }))
    .filter((it) => it.name)
    .sort((a, b) => b.turns - a.turns)
  const groupItems = items.slice(0, 4)

  const totals = w.totals || {}
  const totalTurns = Number.isFinite(totals.turns) ? totals.turns : models.reduce((s, m) => s + m.turns, 0)

  // Chart: models when known, else projects/themes (e.g. git fallback).
  let chartKind = 'model'
  let chartSource = models
  if (!models.length && items.length) { chartKind = kind === 'projects' ? 'project' : 'theme'; chartSource = items }
  const top = chartSource.slice(0, 5)
  const maxTurns = top[0]?.turns || 1
  const bars = top.map((m, i) => ({
    rank: i + 1,
    name: m.name,
    lines: splitName(m.name),
    turns: m.turns,
    pct: pctLabel(m.turns, totalTurns),
    height: Math.max(8, Math.round((230 * m.turns) / maxTurns)),
    color: BAR_COLORS[i],
  }))

  // Grid: one row per day. More than 7 days fold into weekday rows; more than 62 days (up to 12 months)
  // fold into month rows, so a year card shows which months have data.
  let rows = w.days.map((d) => ({ label: (d.label || weekdayOf(d.date || p.start)).toUpperCase().slice(0, 3), hours: d.hours.map(Number) }))
  const hoursCovered = rows.length * 24
  const activeHours = rows.reduce((s, r) => s + r.hours.filter((h) => h > 0).length, 0)
  let collapsed = false, mode = 'days'
  const monthKeys = [...new Set(w.days.map((d) => (isDate(d.date) ? d.date.slice(0, 7) : '')))]
  if (rows.length > 62 && monthKeys.length <= 12 && !monthKeys.includes('')) {
    collapsed = true; mode = 'months'
    const byMonth = new Map(monthKeys.map((k) => [k, new Array(24).fill(0)]))
    for (const d of w.days) { const acc = byMonth.get(d.date.slice(0, 7)); d.hours.forEach((h, i) => (acc[i] += Number(h))) }
    rows = [...byMonth].map(([k, hours]) => ({ label: MONTHS[Number(k.slice(5)) - 1], hours }))
  } else if (rows.length > 7) {
    collapsed = true; mode = 'weekdays'
    const byDay = new Map(WEEKDAYS.slice(1).concat('SUN').map((k) => [k, new Array(24).fill(0)]))
    for (const r of rows) { const acc = byDay.get(r.label) || byDay.get('MON'); r.hours.forEach((h, i) => (acc[i] += h)) }
    rows = [...byDay].map(([label, hours]) => ({ label, hours }))
  }
  const maxCount = Math.max(0, ...rows.flatMap((r) => r.hours))
  const thresholds = bucketThresholds(w.grid, maxCount)
  rows = rows.map((r) => ({ ...r, cells: r.hours.map((n) => ({ n, b: bucketOf(n, thresholds) })) }))

  // Coverage: a long period where the data starts late or stops early says so on the card,
  // because old logs get deleted and the card would otherwise claim the whole range.
  const active = w.days.filter((d) => isDate(d.date) && d.hours.some((h) => h > 0)).map((d) => d.date).sort()
  const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
  let coverageNote = ''
  const list = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '')
  if (typeof p.coverageNote === 'string') coverageNote = p.coverageNote
  else if (p.coverageNote !== false && mode === 'months' && active.length) {
    // Month rows: name the months, since one stray day would stretch a date range across empty months.
    const has = rows.filter((r) => r.hours.some((h) => h > 0)).map((r) => title(r.label))
    const none = rows.filter((r) => !r.hours.some((h) => h > 0)).map((r) => title(r.label))
    if (none.length) coverageNote = none.length <= 3 ? `No data for ${list(none)}` : `Data found for ${list(has)} only`
  }
  else if (p.coverageNote !== false && w.days.length > 31 && active.length
    && (gap(p.start, active[0]) >= 14 || gap(active[active.length - 1], end) >= 14))
    coverageNote = `Data found for ${formatRange(active[0], active[active.length - 1]).replace(/[A-Z]{3}/g, title)} only`

  const topBar = bars[0]
  const topSessions = chartKind === 'model' ? models[0]?.sessions : null
  const sessionWord = (totals.sessionsLabel || 'Threads').toLowerCase()

  return {
    harness: w.harness,
    ide: w.ide || '',
    handle: w.handle ? (String(w.handle).startsWith('@') ? w.handle : '@' + w.handle) : '',
    unit,
    periodLabel,
    title: `${periodLabel} wrapped`,
    kicker: `${w.harness} · ${rangeText}`.toUpperCase(),
    rangeText,
    start: p.start, end, timezone: p.timezone || '',
    coverageNote,
    topLine: topBar
      ? { name: topBar.name, turns: topBar.turns, sessions: topSessions, sessionWord, kind: chartKind }
      : null,
    chartHeading: `${chartKind === 'model' ? 'Model' : chartKind === 'project' ? 'Project' : 'Theme'} ranking · share of ${fmt(totalTurns)} ${unit}`,
    bars,
    models,
    totals: [
      { value: totalTurns, label: totals.turnsLabel || cap(unit), highlight: true },
      Number.isFinite(totals.sessions) ? { value: totals.sessions, label: totals.sessionsLabel || 'Threads' } : null,
      Number.isFinite(totals.toolCalls) ? { value: totals.toolCalls, label: totals.toolCallsLabel || 'Tool calls' } : null,
    ].filter(Boolean),
    grid: {
      heading: w.grid?.heading || (collapsed
        ? `Hour × ${mode === 'months' ? 'month' : 'weekday'} GitHub style grid · ${activeHours}h active`
        : `${hoursCovered} hour GitHub style grid · ${activeHours}h active`),
      rows, thresholds, activeHours, cellCount: rows.length * 24, collapsed, mode,
      cellHeight: rows.length <= 2 ? 22 : Math.max(10, Math.min(22, Math.floor(150 / rows.length) - 6)),
    },
    // With no themes or aliased projects to show, the slot falls back to busiest days.
    groups: chartKind === 'model' && groupItems.length
      ? {
          heading: g.heading || (kind === 'projects' ? `${periodLabel} projects & top model` : `${periodLabel} themes & top model`),
          items: groupItems,
          kind,
        }
      : { heading: 'Busiest days & peak hour', items: busiestDays(w.days, p.start), kind: 'days' },
    allGroupItems: items,
    showGroupsInImage: true,
  }
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

const hourName = (h) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`)
const title = (s) => s.charAt(0) + s.slice(1).toLowerCase()
function busiestDays(days, start) {
  return days
    .map((d) => {
      const total = d.hours.reduce((a, b) => a + b, 0)
      const peak = d.hours.indexOf(Math.max(...d.hours))
      const date = d.date || start
      const { m, d: dd } = parseDay(date)
      return { name: `${title(weekdayOf(date))}, ${title(MONTHS[m - 1])} ${dd}`, turns: total, topModel: `Peak hour ${hourName(peak)}` }
    })
    .filter((d) => d.turns > 0)
    .sort((a, b) => b.turns - a.turns)
    .slice(0, 4)
}
