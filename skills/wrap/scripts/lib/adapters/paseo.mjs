// Paseo (https://paseo.sh, getpaseo/paseo): $PASEO_HOME (default ~/.paseo)/agents/<cwd-with-dashes>/<agent-id>.json, one file per agent:
//   { id, provider, cwd, createdAt, lastUserMessageAt, config.model, runtimeInfo.model, archivedAt } (ISO 8601).
// Per-turn history lives in paseo.db (timeline_* tables, schema not documented), so this adapter is COARSE: one turn per agent,
// at its last user message. Paseo drives Claude Code, Codex and opencode, whose own logs are far more precise, so Paseo is not
// in the default `auto` set. Use `--source paseo` only when nothing else is readable.
// Sources: https://github.com/getpaseo/paseo/blob/main/docs/data-model.md , https://github.com/getpaseo/paseo/blob/main/docs/architecture.md
import { homedir } from 'node:os'
import { join } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { walk, base, toDate } from './common.mjs'

export const name = 'Paseo'
export const home = () => (process.env.PASEO_HOME || join(homedir(), '.paseo')).replace(/^~/, homedir())
export const roots = () => [join(home(), 'agents')]
export const detect = () => existsSync(join(home(), 'agents'))
export const coarse = true

export function collect({ since }) {
  const events = []
  for (const f of walk(join(home(), 'agents'), (n) => n.endsWith('.json'), 2)) {
    let a
    try { a = JSON.parse(readFileSync(f, 'utf8')) } catch { continue }
    const ts = toDate(a.lastUserMessageAt || a.createdAt)
    if (!ts || ts < since || a.internal) continue
    events.push({ ts, kind: 'turn', session: a.id || f, project: base(a.cwd), model: a.runtimeInfo?.model || a.config?.model || a.provider || '' })
  }
  return events
}
