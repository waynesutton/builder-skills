// Shared reader for T3 Code and its forks (Synara). Both keep an Effect-SQL "projection" database under <home>/userdata/:
//   statev2.sqlite  (T3 Code 0.1.7+): orchestration_v2_projection_{threads,runs,messages,turn_items}, projection_projects
//   state.sqlite    (T3 Code v1, and Synara): projection_threads(model), projection_thread_messages(role, created_at), projection_projects
// Sources: https://github.com/pingdotgg/t3code/blob/main/apps/server/src/persistence/Migrations/055_OrchestrationV2.ts ,
//          https://github.com/pingdotgg/t3code/blob/main/apps/server/src/persistence/Migrations/005_Projections.ts ,
//          https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-migration.md ,
//          https://github.com/Emanuele-web04/synara/blob/main/apps/server/src/persistence/Migrations/005_Projections.ts
// Counts only: message text and prompts are never selected.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { open, tables, tryAll } from './sqlite.mjs'
import { base } from './common.mjs'

const TOOL_ITEMS = "('command_execution','file_change','file_search','web_search')"

export function collectT3(userdataDirs, since) {
  const events = []
  const iso = since.toISOString()
  for (const dir of userdataDirs) {
    const v2 = join(dir, 'statev2.sqlite'), v1 = join(dir, 'state.sqlite')
    const used = new Set()
    if (existsSync(v2)) { if (readV2(v2, iso, events)) used.add('v2') }
    // v1 is stale once T3 has copied it into statev2; Synara has no statev2, so it is read whenever v2 isn't.
    if (existsSync(v1) && !used.has('v2')) readV1(v1, iso, events)
  }
  return events
}

function projects(db, t) {
  if (!t.has('projection_projects')) return new Map()
  return new Map(tryAll(db, 'SELECT project_id AS id, workspace_root AS root FROM projection_projects').map((p) => [p.id, base(p.root)]))
}

function readV2(file, iso, events) {
  const db = open(file)
  if (!db) return false
  try {
    const t = tables(db)
    if (!t.has('orchestration_v2_projection_runs')) return false
    const proj = projects(db, t)
    const threads = new Map(tryAll(db, `SELECT thread_id AS id, project_id AS pid, json_extract(payload_json,'$.modelSelection.model') AS model, default_provider AS provider FROM orchestration_v2_projection_threads`).map((x) => [x.id, x]))
    const runs = tryAll(db, `SELECT thread_id AS tid, requested_at AS at, json_extract(payload_json,'$.modelSelection.model') AS model FROM orchestration_v2_projection_runs WHERE requested_at >= ? ORDER BY requested_at`, [iso])
    const withRuns = new Set()
    for (const r of runs) {
      const th = threads.get(r.tid) || {}
      withRuns.add(r.tid)
      events.push({ ts: new Date(r.at), kind: 'turn', session: r.tid, project: proj.get(th.pid) || '', model: r.model || th.model || th.provider || '' })
    }
    // Threads imported from v1 have messages but no runs: count their user messages.
    if (t.has('orchestration_v2_projection_messages')) {
      for (const m of tryAll(db, `SELECT thread_id AS tid, created_at AS at FROM orchestration_v2_projection_messages WHERE role = 'user' AND run_id IS NULL AND created_at >= ?`, [iso])) {
        if (withRuns.has(m.tid)) continue
        const th = threads.get(m.tid) || {}
        events.push({ ts: new Date(m.at), kind: 'turn', session: m.tid, project: proj.get(th.pid) || '', model: th.model || th.provider || '' })
      }
    }
    if (t.has('orchestration_v2_projection_turn_items')) {
      for (const i of tryAll(db, `SELECT thread_id AS tid, updated_at AS at FROM orchestration_v2_projection_turn_items WHERE type IN ${TOOL_ITEMS} AND updated_at >= ?`, [iso])) {
        const th = threads.get(i.tid) || {}
        events.push({ ts: new Date(i.at), kind: 'tool', session: i.tid, project: proj.get(th.pid) || '' })
      }
    }
    return true
  } finally { db.close() }
}

function readV1(file, iso, events) {
  const db = open(file)
  if (!db) return false
  try {
    const t = tables(db)
    if (!t.has('projection_thread_messages') || !t.has('projection_threads')) return false
    const proj = projects(db, t)
    const threads = new Map(tryAll(db, 'SELECT thread_id AS id, project_id AS pid, model FROM projection_threads').map((x) => [x.id, x]))
    for (const m of tryAll(db, `SELECT thread_id AS tid, created_at AS at FROM projection_thread_messages WHERE role = 'user' AND created_at >= ? ORDER BY created_at`, [iso])) {
      const th = threads.get(m.tid) || {}
      events.push({ ts: new Date(m.at), kind: 'turn', session: m.tid, project: proj.get(th.pid) || '', model: th.model || '' })
    }
    return true
  } finally { db.close() }
}
