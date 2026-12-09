// HTML file -> 2400x1350 PNG. Tries Playwright (if installed), then a local Chrome/Chromium/Edge/Brave.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge', '/usr/bin/brave-browser', '/snap/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean)

export function findChrome() {
  if (process.env.WRAP_NO_CHROME) return null
  for (const p of CANDIDATES) if (existsSync(p)) return p
  for (const name of ['google-chrome', 'chromium', 'chromium-browser', 'chrome', 'msedge']) {
    const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' })
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().split(/\r?\n/)[0]
  }
  return null
}

export function pngSize(file) {
  const b = readFileSync(file)
  if (b.toString('ascii', 1, 4) !== 'PNG') throw new Error(`${file} is not a PNG`)
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
}

async function viaPlaywright(htmlFile, outFile, { width, height, scale }) {
  let pw
  try { pw = await import('playwright') } catch { return false }
  const browser = await pw.chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
    await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: outFile, clip: { x: 0, y: 0, width, height } })
    return true
  } finally { await browser.close() }
}

function viaChrome(htmlFile, outFile, { width, height, scale }) {
  const chrome = findChrome()
  if (!chrome) return false
  const args = [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--no-first-run',
    '--default-background-color=121110ff', `--force-device-scale-factor=${scale}`,
    `--window-size=${width},${height}`, '--virtual-time-budget=8000', '--run-all-compositor-stages-before-draw',
    `--screenshot=${outFile}`, pathToFileURL(htmlFile).href,
  ]
  // Keep Chrome's stderr so a failed launch (sandboxed shell, missing permissions) says why.
  const r = spawnSync(chrome, args, { stdio: ['ignore', 'ignore', 'pipe'], timeout: 60000, encoding: 'utf8' })
  if (r.status !== 0 && !existsSync(outFile)) {
    const tail = String(r.stderr || r.error?.message || '').trim().split('\n').slice(-3).join('\n')
    throw new Error(`Chrome failed to render the PNG (exit ${r.status}).\n${tail}`)
  }
  return existsSync(outFile)
}

export async function renderPng(htmlFile, outFile, opts = {}) {
  const o = { width: 1200, height: 675, scale: 2, ...opts }
  if (!process.env.WRAP_NO_CHROME && process.env.WRAP_RENDERER !== 'chrome' && (await viaPlaywright(htmlFile, outFile, o).catch(() => false))) return 'playwright'
  if (viaChrome(htmlFile, outFile, o)) return 'chrome'
  const e = new Error('No headless browser found. Set CHROME_PATH, install Chrome/Chromium, or `npm i -D playwright && npx playwright install chromium`. The HTML file is ready: open it at 1200x675 and take a 2x screenshot.')
  e.code = 'WRAP_NO_BROWSER'
  throw e
}
