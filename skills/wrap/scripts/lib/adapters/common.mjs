// Shared helpers for best-effort local adapters. Adapters only emit counts:
// { ts: Date, kind: 'turn' | 'tool', model?, session, project? }. No prompt text leaves an adapter.
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export function walk(root, test, depth = 6, out = []) {
  if (!existsSync(root) || depth < 0) return out
  let entries = []
  try { entries = readdirSync(root, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    const p = join(root, e.name)
    if (e.isDirectory()) walk(p, test, depth - 1, out)
    else if (test(e.name, p)) out.push(p)
  }
  return out
}

export function* jsonl(file) {
  let text = ''
  try { text = readFileSync(file, 'utf8') } catch { return }
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    try { yield JSON.parse(line) } catch { /* skip partial lines */ }
  }
}

export const mtime = (p) => { try { return statSync(p).mtime } catch { return new Date(0) } }
export const toDate = (v) => { const d = new Date(v); return Number.isNaN(+d) ? null : d }
export const base = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || ''
