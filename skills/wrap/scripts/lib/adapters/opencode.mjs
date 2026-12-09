// opencode (sst/anomalyco): one SQLite database for every project and client.
//   ~/.local/share/opencode/opencode.db  ($XDG_DATA_HOME/opencode, or $OPENCODE_DB; same path shape on Windows)
//   2.x: session_v2 + session_message (assistant content inline).  1.2-1.x: session + message + part (JSON in `data`).
//   Before 1.2: JSON files under storage/{session,message,part}.
// Sources: https://opencode.ai/docs/troubleshooting/ , https://seanthegeek.net/doubleagent/research/opencode.html ,
//          https://github.com/repowise-dev/skiplevel/blob/main/docs/schema-notes-opencode.md
// Counts only: ids, timestamps, models, directories (basename). Message text is never selected.
import { homedir } from 'node:os'
import { join, isAbsolute, resolve } from 'node:path'
import { existsSync, readdirSync } from 'node:fs'
import { open, tables, tryAll } from './sqlite.mjs'
import { walk, jsonl, base, toDate } from './common.mjs'
import { readFileSync } from 'node:fs'

export const name = 'opencode'

export const dataDir = () => join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'opencode')

export function dbFiles() {
  const dir = dataDir()
  const out = []
  if (process.env.OPENCODE_DB) out.push(isAbsolute(process.env.OPENCODE_DB) ? process.env.OPENCODE_DB : resolve(dir, process.env.OPENCODE_DB))
  try { for (const f of readdirSync(dir)) if (/^opencode(-[\w.-]+)?\.db$/.test(f)) out.push(join(dir, f)) } catch {}
  return [...new Set(out)].filter((f) => existsSync(f))
}

export const roots = () => [dataDir()]
export const detect = () => dbFiles().length > 0 || existsSync(join(dataDir(), 'storage', 'message'))

const modelId = (m) => (typeof m === 'string' ? m : m?.id || m?.modelID || '')

export function collect({ since }) {
  const events = []
  const ms = +since
  for (const file of dbFiles()) {
    const db = open(file)
    if (!db) continue
    try {
      const t = tables(db)
      const seen = new Set() // sessions already read from session_message (2.x), so a 1.x copy isn't counted twice
      if (t.has('session_message')) {
        const rows = tryAll(db, `
          SELECT m.session_id AS sid, m.type AS type, m.seq AS seq, m.time_created AS ts,
                 json_extract(m.data,'$.model.id') AS model,
                 (SELECT count(*) FROM json_each(m.data,'$.content') j WHERE json_extract(j.value,'$.type') = 'tool') AS tools
          FROM session_message m WHERE m.type IN ('user','assistant') AND m.time_created >= ? ORDER BY m.session_id, m.seq`, [ms])
        const sess = new Map(tryAll(db, t.has('session_v2') ? 'SELECT id, directory, parent_id, model FROM session_v2' : 'SELECT 1 AS id WHERE 0').map((s) => [s.id, s]))
        let cur = null, pending = null
        for (const r of rows) {
          if (r.sid !== cur) { cur = r.sid; pending = null }
          const s = sess.get(r.sid) || {}
          const project = base(s.directory)
          let fallback = ''
          try { fallback = modelId(JSON.parse(s.model || 'null')) } catch {}
          const ts = new Date(r.ts)
          seen.add(r.sid)
          if (r.type === 'user') {
            if (s.parent_id) { pending = null; continue } // subagent sessions: the "prompt" is the parent agent's task, not a person
            pending = { ts, kind: 'turn', session: r.sid, project, model: fallback }
            events.push(pending)
          } else {
            if (pending && r.model) pending.model = r.model
            for (let i = 0; i < (r.tools || 0); i++) events.push({ ts, kind: 'tool', session: r.sid, project })
          }
        }
      }
      if (t.has('message') && t.has('session')) {
        const skip = seen
        const sess = new Map(tryAll(db, 'SELECT id, directory, parent_id FROM session').map((s) => [s.id, s]))
        const msgs = tryAll(db, `
          SELECT id, session_id AS sid, time_created AS ts, json_extract(data,'$.role') AS role,
                 coalesce(json_extract(data,'$.model.modelID'), json_extract(data,'$.modelID')) AS model,
                 json_extract(data,'$.parentID') AS parent
          FROM message WHERE time_created >= ? ORDER BY session_id, time_created`, [ms])
        const byId = new Map()
        for (const m of msgs) {
          if (skip.has(m.sid) || sess.get(m.sid)?.parent_id) continue
          if (m.role === 'user') {
            const ev = { ts: new Date(m.ts), kind: 'turn', session: m.sid, project: base(sess.get(m.sid)?.directory), model: m.model || '' }
            byId.set(m.id, ev); events.push(ev)
          } else if (m.role === 'assistant' && m.parent && byId.has(m.parent) && !byId.get(m.parent).model && m.model) byId.get(m.parent).model = m.model
        }
        if (t.has('part')) {
          const tools = tryAll(db, `SELECT session_id AS sid, time_created AS ts FROM part WHERE time_created >= ? AND json_extract(data,'$.type') = 'tool'`, [ms])
          for (const p of tools) if (!skip.has(p.sid)) events.push({ ts: new Date(p.ts), kind: 'tool', session: p.sid, project: base(sess.get(p.sid)?.directory) })
        }
      }
    } finally { db.close() }
  }
  if (!events.length && !dbFiles().length) events.push(...collectJsonTree(ms))
  return events
}

// Pre-1.2 layout: storage/session/<projectID>/ses_*.json, storage/message/<sessionID>/msg_*.json, storage/part/<messageID>/prt_*.json
function collectJsonTree(ms) {
  const root = join(dataDir(), 'storage')
  const events = []
  const read = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return null } }
  const sessions = new Map()
  for (const f of walk(join(root, 'session'), (n) => /^ses_.*\.json$/.test(n), 3)) { const s = read(f); if (s?.id) sessions.set(s.id, s) }
  const msgs = []
  for (const f of walk(join(root, 'message'), (n) => /^msg_.*\.json$/.test(n), 3)) { const m = read(f); if (m?.id) msgs.push(m) }
  msgs.sort((a, b) => (a.time?.created || 0) - (b.time?.created || 0))
  const users = new Map()
  for (const m of msgs) {
    const created = m.time?.created
    if (!created || created < ms) continue
    const sid = m.sessionID, project = base(sessions.get(sid)?.directory)
    if (m.role === 'user') { const ev = { ts: new Date(created), kind: 'turn', session: sid, project, model: m.model?.modelID || '' }; users.set(m.id, ev); events.push(ev) }
    else if (m.role === 'assistant' && users.has(m.parentID) && !users.get(m.parentID).model) users.get(m.parentID).model = m.modelID || ''
    for (const p of walk(join(root, 'part', m.id), (n) => /^prt_.*\.json$/.test(n), 1)) { if (read(p)?.type === 'tool') events.push({ ts: new Date(created), kind: 'tool', session: sid, project }) }
  }
  return events
}
