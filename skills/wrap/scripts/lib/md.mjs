// wrap.json view model -> Markdown summary with a text heatmap.
import { fmt } from './model.mjs'

// "1 turn", not "1 turns".
const unitFor = (n, unit) => (n === 1 && unit.endsWith('s') ? unit.slice(0, -1) : unit)

const GLYPH = ['·', '░', '▒', '█']

export function renderMd(v) {
  const u = v.unit
  const out = []
  out.push(`# ${v.title}`, '')
  out.push(`**${v.harness}**${v.ide ? ` via ${v.ide}` : ''} · ${v.rangeText}${v.timezone ? ` (${v.timezone})` : ''}${v.handle ? ` · ${v.handle}` : ''}`, '')
  if (v.coverageNote) out.push(`_${v.coverageNote}._`, '')
  if (v.topLine) {
    const t = v.topLine
    out.push(`Top ${t.kind}: **#1 ${t.name}** · ${fmt(t.turns)} ${unitFor(t.turns, u)}${t.sessions ? ` across ${fmt(t.sessions)} ${t.sessionWord}` : ''}`, '')
  }
  out.push('## Totals', '', v.totals.map((t) => `**${fmt(t.value)}** ${t.label}`).join(' · '), '')

  out.push(`## ${v.chartHeading.replace(/^./, (c) => c.toUpperCase())}`, '')
  out.push('| Rank | Name | ' + cap(u) + ' | Share |', '| ---: | --- | ---: | ---: |')
  for (const b of v.bars) out.push(`| #${b.rank} | ${b.name} | ${fmt(b.turns)} | ${b.pct} |`)
  out.push('')

  out.push(`## ${v.grid.heading}`, '')
  const [t1, t2, t3] = v.grid.thresholds
  out.push('```')
  const axis = new Array(48).fill(' ')
  for (const [col, t] of [[0, '12a'], [12, '6a'], [24, '12p'], [36, '6p'], [45, '11p']]) [...t].forEach((ch, k) => (axis[col + k] = ch))
  out.push('     ' + axis.join('').trimEnd())
  for (const r of v.grid.rows) out.push(r.label.padEnd(5) + r.cells.map((c) => GLYPH[c.b]).join(' '))
  out.push('```')
  out.push(`\`·\` 0 · \`░\` ${t1}–${t2 - 1} · \`▒\` ${t2}–${t3 - 1} · \`█\` ${t3}+ ${u} per hour`, '')

  if (v.groups.items.length) {
    out.push(`## ${v.groups.heading}`, '')
    for (const g of v.groups.items) out.push(`- **${g.name}** · ${fmt(g.turns)} ${unitFor(g.turns, u)}${g.topModel ? ` · ${g.topModel}` : ''}`)
    out.push('')
  }
  out.push(`<sub>Made with the wrap skill. No prompts, titles or code are included.</sub>`, '')
  return out.join('\n')
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
