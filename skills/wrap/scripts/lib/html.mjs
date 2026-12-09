// wrap.json view model -> one self-contained static HTML file. No JavaScript.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { fmt } from './model.mjs'
import { resolveTheme, cssVars } from './themes.mjs'

// "1 turn", not "1 turns".
const unitFor = (n, unit) => (n === 1 && unit.endsWith('s') ? unit.slice(0, -1) : unit)

const tpl = (f) => readFileSync(fileURLToPath(new URL('../../templates/' + f, import.meta.url)), 'utf8')
const CSS = tpl('wrap.css'), ED_CSS = tpl('editorial.css')
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export function renderHtml(v, themeId) {
  const theme = resolveTheme(themeId)
  if (theme.layout === 'editorial') return renderEditorial(v, theme)
  const unit = v.unit
  const top = v.topLine
  const lede = top
    ? `Top ${top.kind}: <b>#1 ${esc(top.name)}</b> · ${fmt(top.turns)} ${esc(unitFor(top.turns, unit))}${top.sessions ? ` across ${fmt(top.sessions)} ${esc(top.sessionWord)}` : ''}`
    : ''

  const bars = v.bars.map((b) => `
        <div class="bar${b.rank === 1 ? ' first' : ''}">
          <div class="pct">${esc(b.pct)}</div>
          <div class="cnt">${fmt(b.turns)}</div>
          <div class="fill" style="height:${b.height}px;background:var(--bar${b.rank})"></div>
          <div class="rank">#${b.rank}</div>
          <div class="mname">${esc(b.lines[0])}${b.lines[1] ? '<br>' + esc(b.lines[1]) : ''}</div>
        </div>`).join('')

  const totals = v.totals.map((t) => `
        <div class="total"><div class="n${t.highlight ? ' amber' : ''}">${fmt(t.value)}</div><div class="t">${esc(t.label)}</div></div>`).join('')

  const many = v.grid.rows.length > 7
  const h = many ? 9 : v.grid.cellHeight
  const rows = v.grid.rows.map((r) => `
        <div class="row"${many ? ' style="margin-bottom:3px"' : ''}><div class="day">${esc(r.label)}</div><div class="cells">${r.cells
          .map((c, i) => `<i class="c c${c.b}" style="height:${h}px" title="${i}:00 · ${c.n}" data-n="${c.n}"></i>`).join('')}</div></div>`).join('')

  // Hour labels under cells 0, 6, 12, 18, 23 (cell width = (W - 23*4) / 24).
  const marks = [[0, '12a', 'left'], [6, '6a', 'center'], [12, '12p', 'center'], [18, '6p', 'center'], [23, '11p', 'right']]
  const hours = marks.map(([i, t, a]) => {
    const left = `calc((100% - 92px) / 24 * ${i} + ${i * 4}px${a === 'center' ? ' + (100% - 92px) / 48' : ''})`
    const style = a === 'right' ? 'right:0' : `left:${left};${a === 'center' ? 'transform:translateX(-50%)' : ''}`
    return `<span style="${style}">${t}</span>`
  }).join('')

  const groups = v.groups.items.map((g) => `
        <div class="g"><div><div class="gn">${esc(g.name)}</div>${g.topModel ? `<div class="gm">${esc(g.topModel)}</div>` : ''}</div><div class="gt">${fmt(g.turns)} ${esc(unitFor(g.turns, unit))}</div></div>`).join('')

  const footLeft = [v.ide ? `via ${esc(v.ide)}` : '', esc(v.coverageNote)].filter(Boolean).join(' · ')
  const title = `${v.title} · ${v.harness} · ${v.rangeText}`

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1200">
<meta name="color-scheme" content="${theme.id.endsWith('light') ? 'light' : 'dark'}">
<title>${esc(title)}</title>
<style>
${CSS}${Object.keys(theme.vars).length ? `:root { ${cssVars(theme)} }\n` : ''}</style>
</head>
<body>
<main class="canvas" data-theme="${theme.id}" data-harness="${esc(v.harness)}" data-ide="${esc(v.ide)}" data-cells="${v.grid.cellCount}" data-active="${v.grid.activeHours}">
  <div class="main">
    <section class="col">
      <header>
        <div class="kicker">${esc(v.kicker)}</div>
        <h1>${esc(v.title)}</h1>
        ${lede ? `<p class="lede">${lede}</p>` : ''}
      </header>
      <div class="chart">
        <div class="label">${esc(v.chartHeading)}</div>
        <div class="bars">${bars}
        </div>
      </div>
    </section>
    <section class="col">
      <div class="totals">${totals}
      </div>
      <div class="grid">
        <div class="label">${esc(v.grid.heading)}</div>${rows}
        <div class="hours">${hours}</div>
      </div>
      <div class="groups">
        ${v.groups.items.length ? `<div class="label">${esc(v.groups.heading)}</div>${groups}` : ''}
      </div>
    </section>
  </div>
  <footer class="footer"><span>${footLeft}</span><span>${esc(v.handle)}</span></footer>
</main>
</body>
</html>
`
}

// Hour labels under cells 0, 6, 12, 18, 23 (cell width = (W - 23*4) / 24).
function hourLabels() {
  const marks = [[0, '12a', 'left'], [6, '6a', 'center'], [12, '12p', 'center'], [18, '6p', 'center'], [23, '11p', 'right']]
  return marks.map(([i, t, a]) => {
    const left = `calc((100% - 92px) / 24 * ${i} + ${i * 4}px${a === 'center' ? ' + (100% - 92px) / 48' : ''})`
    const style = a === 'right' ? 'right:0' : `left:${left};${a === 'center' ? 'transform:translateX(-50%)' : ''}`
    return `<span style="${style}">${t}</span>`
  }).join('')
}

function renderEditorial(v, theme) {
  const unit = v.unit
  const top = v.topLine
  const title = `${v.title}.`
  const fs = Math.max(56, Math.min(92, Math.floor(1080 / (title.length * 0.62))))
  const maxTurns = v.bars[0]?.turns || 1
  const steps = v.bars.map((b, i) => `
      <li class="${i === 0 ? 'first' : ''}">
        <div class="num">${String(b.rank).padStart(2, '0')}${i < v.bars.length - 1 ? ' →' : ''}</div>
        <div class="nm">${esc(b.name)}</div>
        <div class="mt">${esc(b.pct)} · ${fmt(b.turns)} ${esc(unitFor(b.turns, unit))}</div>
        <div class="share"><i style="width:${Math.max(3, Math.round((100 * b.turns) / maxTurns))}%"></i></div>
      </li>`).join('')
  const totals = v.totals.map((t, i) => `<span><b${t.highlight ? ' class="hl"' : ''}>${fmt(t.value)}</b> ${esc(t.label.toLowerCase())}</span>`).join('')
  const n = v.grid.rows.length
  const h = n <= 2 ? 20 : n <= 4 ? 12 : n <= 7 ? 7 : 4
  const rows = v.grid.rows.map((r) => `
        <div class="row" style="margin-bottom:${n <= 2 ? 6 : n <= 7 ? 3 : 2}px"><div class="day"${n > 7 ? ' style="font-size:10px;line-height:11px"' : ''}>${esc(r.label)}</div><div class="cells">${r.cells
          .map((c, i) => `<i class="c c${c.b}" style="height:${h}px" title="${i}:00 · ${c.n}" data-n="${c.n}"></i>`).join('')}</div></div>`).join('')
  const groups = v.groups.items.slice(0, 4).map((g) => `
      <div><div class="t">${esc(g.name)}</div><div class="s"><b>${fmt(g.turns)} ${esc(unitFor(g.turns, unit))}</b>${g.topModel ? `<br>${esc(g.topModel)}` : ''}</div></div>`).join('')
  const page = `${v.title} · ${v.harness} · ${v.rangeText}`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1200">
<meta name="color-scheme" content="${theme.id.endsWith('light') ? 'light' : 'dark'}">
<title>${esc(page)}</title>
<style>
${ED_CSS}:root { ${cssVars(theme)} }
</style>
</head>
<body>
<main class="canvas ed" data-theme="${theme.id}" data-harness="${esc(v.harness)}" data-ide="${esc(v.ide)}" data-cells="${v.grid.cellCount}" data-active="${v.grid.activeHours}">
  <div class="top"><span class="k">${esc(v.kicker)}</span><span class="r">${esc([v.coverageNote, v.ide ? `via ${v.ide}` : '', v.handle].filter(Boolean).join(' · '))}</span></div>
  <header>
    <h1 style="font-size:${fs}px">${esc(title)}</h1>
    ${top ? `<p class="sub">Top ${esc(top.kind)}: <b>#1 ${esc(top.name)}</b> <span class="m">· ${fmt(top.turns)} ${esc(unitFor(top.turns, unit))}${top.sessions ? ` across ${fmt(top.sessions)} ${esc(top.sessionWord)}` : ''}</span></p>` : ''}
  </header>
  <ol class="steps${v.bars.some((b) => b.name.length > 15) ? ' tall' : ''}">${steps}
  </ol>
  <div class="band"><span class="k">Totals</span><span class="bv">${totals}</span></div>
  <section class="gridblock">
    <span class="k">${esc(v.grid.heading)}</span>${rows}
    <div class="hours">${hourLabels()}</div>
  </section>
  ${v.groups.items.length ? `<section class="themes">${groups}
  </section>` : ''}
</main>
</body>
</html>
`
}
