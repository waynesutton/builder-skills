// Shared helpers for best-effort local adapters. Adapters only emit counts:
// { ts: Date, kind: 'turn' | 'tool', model?, session, project? }. No prompt text leaves an adapter.
import { readdirSync, statSync, existsSync, openSync, readSync, closeSync } from 'node:fs'
import { StringDecoder } from 'node:string_decoder'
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

// Reads a .jsonl file a chunk at a time, so a year of large logs never sits in memory at once.
export function* jsonl(file) {
  let fd
  try { fd = openSync(file, 'r') } catch { return }
  const buf = Buffer.allocUnsafe(1 << 20), dec = new StringDecoder('utf8')
  const parse = function* (line) { if (line.trim()) try { yield JSON.parse(line) } catch { /* skip partial lines */ } }
  let rest = ''
  try {
    for (;;) {
      const n = readSync(fd, buf, 0, buf.length, null)
      if (!n) break
      const parts = (rest + dec.write(buf.subarray(0, n))).split('\n')
      rest = parts.pop()
      for (const line of parts) yield* parse(line)
    }
    yield* parse(rest + dec.end())
  } finally { closeSync(fd) }
}

export const mtime = (p) => { try { return statSync(p).mtime } catch { return new Date(0) } }
export const toDate = (v) => { const d = new Date(v); return Number.isNaN(+d) ? null : d }
export const base = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || ''
