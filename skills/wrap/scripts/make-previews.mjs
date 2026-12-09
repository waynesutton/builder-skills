#!/usr/bin/env node
// Renders the Threadbear example in every theme into assets/previews/ (obsidian.png, obsidian-light.png, editorial-light.png,
// editorial-dark.png) and composes preview-grid.png (2x2). Needs Chrome/Chromium/Playwright, like the PNG output.
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
import { normalize } from './lib/model.mjs'
import { renderHtml } from './lib/html.mjs'
import { renderPng, pngSize } from './lib/png.mjs'
import { THEME_IDS } from './lib/themes.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'assets', 'previews')
mkdirSync(out, { recursive: true })
const v = normalize(JSON.parse(readFileSync(join(root, 'examples', 'threadbear-weekend.json'), 'utf8')))

for (const id of THEME_IDS) {
  const html = join(tmpdir(), `wrap-preview-${id}.html`)
  writeFileSync(html, renderHtml(v, id))
  await renderPng(html, join(out, `${id}.png`))
  unlinkSync(html)
  const { width, height } = pngSize(join(out, `${id}.png`))
  console.log(`${id}.png ${width}x${height}`)
}

// 2x2 grid: one CSS pixel per source pixel / 2, 24 px gutters.
const cell = (id) => `<img src="${pathToFileURL(join(out, id + '.png')).href}" width="1200" height="675">`
const page = join(tmpdir(), 'wrap-preview-grid.html')
writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{background:#cfcfcf;padding:24px;display:grid;grid-template-columns:1200px 1200px;gap:24px}img{display:block}</style>${['obsidian', 'obsidian-light', 'editorial-light', 'editorial-dark'].map(cell).join('')}`)
await renderPng(page, join(out, 'preview-grid.png'), { width: 2472, height: 1398, scale: 1 })
unlinkSync(page)
const g = pngSize(join(out, 'preview-grid.png'))
console.log(`preview-grid.png ${g.width}x${g.height}`)
