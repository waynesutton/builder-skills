// Themes: a layout + CSS variables. `obsidian` is the original Threadbear look and the default.
// All text colors are checked against their background at >= 4.5:1 (see scripts/test/wrap.test.mjs).
export const THEMES = {
  obsidian: {
    layout: 'obsidian',
    about: 'Amber on black. The original Threadbear Weekend wrapped look.',
    vars: {}, // wrap.css defaults
  },
  'obsidian-light': {
    layout: 'obsidian',
    about: 'Same layout and amber accents on a warm light background.',
    vars: {
      '--bg': '#f6f1e7', '--text': '#1c1a17', '--muted': '#625b51',
      '--a1': '#f0d49a', '--a2': '#d97706', '--a3': '#9a4a06',
      '--accent-text': '#9a4a06', '--c0-line': '#cdbf9f',
      '--bar1': '#b45309', '--bar2': '#d97706', '--bar3': '#1c1a17', '--bar4': '#e8c27a', '--bar5': '#8c857b',
    },
    checks: [['--text', '--bg'], ['--muted', '--bg'], ['--accent-text', '--bg']],
  },
  'editorial-light': {
    layout: 'editorial',
    about: 'Big bold headline on white, orange-red kickers, a pale peach band for totals.',
    vars: {
      '--bg': '#ffffff', '--text': '#111111', '--muted': '#666666',
      '--accent': '#e8461e', '--accent-text': '#c93a0e', '--band': '#fef0ea', '--line': '#e9e4e0',
      '--t1': '#fbd9cb', '--t2': '#f4a283', '--t3': '#e8461e', '--c0-line': '#e2d9d3', '--track': '#f1ece8',
    },
    checks: [['--text', '--bg'], ['--muted', '--bg'], ['--accent-text', '--bg'], ['--accent-text', '--band'], ['--muted', '--band'], ['--text', '--band']],
  },
  'editorial-dark': {
    layout: 'editorial',
    about: 'The editorial style inverted: near-black background, same orange-red accent.',
    vars: {
      '--bg': '#111111', '--text': '#f5f5f2', '--muted': '#9a9a95',
      '--accent': '#e8461e', '--accent-text': '#ff5a2c', '--band': '#2a1812', '--line': '#2b2b2a',
      '--t1': '#4a2518', '--t2': '#a63e1c', '--t3': '#e8461e', '--c0-line': '#34302d', '--track': '#242322',
    },
    checks: [['--text', '--bg'], ['--muted', '--bg'], ['--accent-text', '--bg'], ['--accent-text', '--band'], ['--muted', '--band'], ['--text', '--band']],
  },
}

export const DEFAULT_THEME = 'obsidian'
export const THEME_IDS = Object.keys(THEMES)

export function resolveTheme(id) {
  const key = String(id || DEFAULT_THEME).toLowerCase()
  if (!THEMES[key]) throw new Error(`Unknown theme "${id}". Use one of: ${THEME_IDS.join(', ')}`)
  return { id: key, ...THEMES[key] }
}

export const cssVars = (theme) => Object.entries(theme.vars).map(([k, v]) => `${k}: ${v};`).join(' ')

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
