// Fallback for any IDE or harness: commit timestamps from local git repos. Counts commits, not turns,
// and knows nothing about models. Use it for the hourly grid and projects when no session logs exist.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { toDate, base } from './common.mjs'

export const name = 'git'

export function repos(dirs) {
  const found = new Set()
  for (const d of dirs) {
    const abs = resolve(d)
    if (existsSync(join(abs, '.git'))) { found.add(abs); continue }
    let entries = []
    try { entries = readdirSync(abs, { withFileTypes: true }) } catch { continue }
    for (const e of entries) if (e.isDirectory() && existsSync(join(abs, e.name, '.git'))) found.add(join(abs, e.name))
  }
  return [...found]
}

export function collect({ since, until, repoDirs = ['.'], author }) {
  const events = []
  for (const repo of repos(repoDirs)) {
    const args = ['-C', repo, 'log', '--all', '--no-merges', `--since=${since.toISOString()}`, `--until=${until.toISOString()}`, '--format=%aI']
    if (author) args.push(`--author=${author}`)
    const r = spawnSync('git', args, { encoding: 'utf8' })
    if (r.status !== 0) continue
    for (const line of r.stdout.split('\n')) {
      const ts = toDate(line.trim())
      if (ts) events.push({ ts, kind: 'turn', session: repo, project: base(repo), model: '' })
    }
  }
  return events
}
