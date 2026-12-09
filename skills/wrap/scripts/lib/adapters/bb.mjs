// bb (https://github.com/get-bb/bb, `bb-app`): ~/.bb/bb.db  ($BB_DATA_DIR, or --data-dir)
// Tables: projects(id,name) · threads(id,project_id,provider_id,model_override) · thread_turn_requests(thread_id,sent_at) ·
//         events(thread_id,type,item_kind,created_at); times are epoch ms.
// Sources: https://github.com/get-bb/bb/blob/main/packages/db/src/schema.ts , https://github.com/get-bb/bb/blob/af868d96/docs/configuration.md
// A turn = one thread_turn_requests row (kinds are not filtered). The model is model_override, else the provider id.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { open, tables, tryAll } from './sqlite.mjs'

export const name = 'bb'
export const dataDir = () => process.env.BB_DATA_DIR || join(homedir(), '.bb')
export const roots = () => [dataDir()]
export const detect = () => existsSync(join(dataDir(), 'bb.db'))

export function collect({ since }) {
  const events = []
  const db = open(join(dataDir(), 'bb.db'))
  if (!db) return events
  try {
    const t = tables(db)
    if (!t.has('thread_turn_requests') || !t.has('threads')) return events
    const ms = +since
    const names = new Map(t.has('projects') ? tryAll(db, 'SELECT id, name FROM projects').map((p) => [p.id, p.name]) : [])
    const threads = new Map(tryAll(db, 'SELECT id, project_id AS pid, provider_id AS provider, model_override AS model FROM threads').map((x) => [x.id, x]))
    for (const r of tryAll(db, 'SELECT thread_id AS tid, sent_at AS ts FROM thread_turn_requests WHERE sent_at >= ? ORDER BY sent_at', [ms])) {
      const th = threads.get(r.tid) || {}
      events.push({ ts: new Date(r.ts), kind: 'turn', session: r.tid, project: names.get(th.pid) || '', model: th.model || th.provider || '' })
    }
    if (t.has('events')) {
      for (const e of tryAll(db, `SELECT thread_id AS tid, created_at AS ts FROM events WHERE type = 'item/completed' AND item_kind = 'toolCall' AND created_at >= ?`, [ms])) {
        const th = threads.get(e.tid) || {}
        events.push({ ts: new Date(e.ts), kind: 'tool', session: e.tid, project: names.get(th.pid) || '' })
      }
    }
  } finally { db.close() }
  return events
}
