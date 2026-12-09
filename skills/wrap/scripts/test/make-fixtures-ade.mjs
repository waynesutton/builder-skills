// SYNTHETIC fixtures (made-up data) for the opencode, T3 Code, Synara, bb, MonoCode and Paseo adapters.
// Table and column names follow the real schemas (see each adapter's header for sources); only the columns the adapters read are filled.
//   node make-fixtures-ade.mjs <dir>     -> <dir>/{xdg/opencode,opencode-v1,opencode-json,t3,synara,bb,monocode,paseo}
// Needs Node 22.5+ (node:sqlite) to write the databases.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const emit = process.emitWarning; process.emitWarning = () => {}
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite')
process.emitWarning = emit

const dir = process.argv[2] || './fixtures-ade'
rmSync(dir, { recursive: true, force: true })
const at = (day, hour, min = 0) => new Date(`2026-12-0${day}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00-08:00`)
const ms = (d) => +d
const iso = (d) => d.toISOString()
const db = (path) => { mkdirSync(join(path, '..'), { recursive: true }); return new DatabaseSync(path) }
// Planned turns per fixture: [day, hour, count]. Same shape everywhere so tests can assert exact totals.
const PLAN = [[5, 9, 3], [5, 10, 2], [6, 20, 4]] // 9 turns: SAT 9am x3, SAT 10am x2, SUN 8pm x4

// opencode 2.x: session_v2 + session_message
{
  const d = db(join(dir, 'opencode-v2', 'opencode', 'opencode.db'))
  d.exec(`CREATE TABLE session_v2 (id TEXT PRIMARY KEY, project_id TEXT, parent_id TEXT, directory TEXT, title TEXT, model TEXT, time_created INTEGER);
          CREATE TABLE session_message (id TEXT PRIMARY KEY, session_id TEXT, type TEXT, seq INTEGER, time_created INTEGER, data TEXT);`)
  d.prepare('INSERT INTO session_v2 VALUES (?,?,?,?,?,?,?)').run('ses_a', 'p1', null, '/home/me/web-app', 'SYNTHETIC', JSON.stringify({ id: 'claude-sonnet-4-5', providerID: 'anthropic' }), ms(at(5, 9)))
  d.prepare('INSERT INTO session_v2 VALUES (?,?,?,?,?,?,?)').run('ses_sub', 'p1', 'ses_a', '/home/me/web-app', 'SYNTHETIC subagent', null, ms(at(5, 9)))
  let seq = 0
  const ins = d.prepare('INSERT INTO session_message VALUES (?,?,?,?,?,?)')
  for (const [day, hour, n] of PLAN) for (let i = 0; i < n; i++) {
    const t = at(day, hour, i * 7)
    ins.run('m' + ++seq, 'ses_a', 'user', seq, ms(t), JSON.stringify({ text: 'SYNTHETIC prompt (never read)', time: { created: ms(t) } }))
    ins.run('m' + ++seq, 'ses_a', 'assistant', seq, ms(t) + 1000, JSON.stringify({ model: { id: i % 3 ? 'claude-opus-4-5' : 'gpt-5.1-codex', providerID: 'x' }, content: [{ type: 'text', text: 'SYNTHETIC' }, { type: 'tool', name: 'shell' }, { type: 'tool', name: 'read' }] }))
  }
  // a subagent turn that must NOT count as a person's turn
  ins.run('m' + ++seq, 'ses_sub', 'user', 1, ms(at(5, 9, 30)), JSON.stringify({ text: 'SYNTHETIC task from parent agent' }))
  d.close()
}
// opencode 1.x: session + message + part
{
  const d = db(join(dir, 'opencode-v1', 'opencode', 'opencode.db'))
  d.exec(`CREATE TABLE session (id TEXT PRIMARY KEY, project_id TEXT, parent_id TEXT, directory TEXT, title TEXT, time_created INTEGER);
          CREATE TABLE message (id TEXT PRIMARY KEY, session_id TEXT, time_created INTEGER, data TEXT);
          CREATE TABLE part (id TEXT PRIMARY KEY, message_id TEXT, session_id TEXT, time_created INTEGER, data TEXT);`)
  d.prepare('INSERT INTO session VALUES (?,?,?,?,?,?)').run('ses_old', 'p1', null, '/home/me/api', 'SYNTHETIC', ms(at(5, 9)))
  let n = 0
  for (const [day, hour, c] of PLAN) for (let i = 0; i < c; i++) {
    const t = at(day, hour, i * 7), u = 'msg_u' + ++n, a = 'msg_a' + n
    d.prepare('INSERT INTO message VALUES (?,?,?,?)').run(u, 'ses_old', ms(t), JSON.stringify({ role: 'user', time: { created: ms(t) } }))
    d.prepare('INSERT INTO message VALUES (?,?,?,?)').run(a, 'ses_old', ms(t) + 500, JSON.stringify({ role: 'assistant', parentID: u, modelID: 'gemini-2.5-pro', providerID: 'google', time: { created: ms(t) + 500 } }))
    d.prepare('INSERT INTO part VALUES (?,?,?,?,?)').run('prt_t' + n, a, 'ses_old', ms(t) + 800, JSON.stringify({ type: 'tool', tool: 'bash', state: { status: 'completed' } }))
    d.prepare('INSERT INTO part VALUES (?,?,?,?,?)').run('prt_x' + n, a, 'ses_old', ms(t) + 900, JSON.stringify({ type: 'text', text: 'SYNTHETIC' }))
  }
  d.close()
}
// opencode pre-1.2: JSON tree
{
  const root = join(dir, 'opencode-json', 'opencode', 'storage')
  mkdirSync(join(root, 'session', 'p1'), { recursive: true })
  writeFileSync(join(root, 'session', 'p1', 'ses_j.json'), JSON.stringify({ id: 'ses_j', directory: '/home/me/legacy' }))
  let n = 0
  for (const [day, hour, c] of PLAN) for (let i = 0; i < c; i++) {
    const t = at(day, hour, i * 7), u = 'msg_u' + ++n, a = 'msg_a' + n
    mkdirSync(join(root, 'message', 'ses_j'), { recursive: true })
    writeFileSync(join(root, 'message', 'ses_j', u + '.json'), JSON.stringify({ id: u, sessionID: 'ses_j', role: 'user', time: { created: ms(t) } }))
    writeFileSync(join(root, 'message', 'ses_j', a + '.json'), JSON.stringify({ id: a, sessionID: 'ses_j', role: 'assistant', parentID: u, modelID: 'qwen2.5-coder', time: { created: ms(t) + 500 } }))
    mkdirSync(join(root, 'part', a), { recursive: true })
    writeFileSync(join(root, 'part', a, `prt_${n}.json`), JSON.stringify({ id: 'prt_' + n, type: 'tool', tool: 'bash' }))
  }
}
// T3 Code v2: statev2.sqlite
{
  const d = db(join(dir, 't3', 'userdata', 'statev2.sqlite'))
  d.exec(`CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, default_model TEXT, scripts_json TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT);
          CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT, created_at TEXT, updated_at TEXT, payload_json TEXT);
          CREATE TABLE orchestration_v2_projection_runs (run_id TEXT PRIMARY KEY, thread_id TEXT, ordinal INTEGER, provider TEXT, status TEXT, requested_at TEXT, payload_json TEXT);
          CREATE TABLE orchestration_v2_projection_messages (message_id TEXT PRIMARY KEY, thread_id TEXT, run_id TEXT, role TEXT, created_at TEXT, payload_json TEXT);
          CREATE TABLE orchestration_v2_projection_turn_items (turn_item_id TEXT PRIMARY KEY, thread_id TEXT, run_id TEXT, ordinal INTEGER, type TEXT, status TEXT, updated_at TEXT, payload_json TEXT);`)
  d.prepare('INSERT INTO projection_projects VALUES (?,?,?,?,?,?,?,?)').run('proj1', 'SYNTHETIC title', '/home/me/t3-app', null, '[]', iso(at(5, 8)), iso(at(5, 8)), null)
  d.prepare('INSERT INTO orchestration_v2_projection_threads VALUES (?,?,?,?,?,?,?)').run('thr1', 'proj1', 'SYNTHETIC', 'codex', iso(at(5, 9)), iso(at(5, 9)), JSON.stringify({ modelSelection: { model: 'gpt-5.1-codex' } }))
  d.prepare('INSERT INTO orchestration_v2_projection_threads VALUES (?,?,?,?,?,?,?)').run('thr_imp', 'proj1', 'SYNTHETIC imported', 'claudeAgent', iso(at(5, 9)), iso(at(5, 9)), JSON.stringify({}))
  let n = 0
  for (const [day, hour, c] of PLAN) for (let i = 0; i < c; i++) {
    const t = at(day, hour, i * 7); n++
    d.prepare('INSERT INTO orchestration_v2_projection_runs VALUES (?,?,?,?,?,?,?)').run('run' + n, 'thr1', n, 'codex', 'completed', iso(t), JSON.stringify({ modelSelection: { instanceId: 'codex', model: n % 2 ? 'gpt-5.1-codex' : 'claude-opus-4-5' } }))
    d.prepare('INSERT INTO orchestration_v2_projection_turn_items VALUES (?,?,?,?,?,?,?,?)').run('ti' + n, 'thr1', 'run' + n, 1, 'command_execution', 'done', iso(new Date(+t + 5000)), '{}')
    d.prepare('INSERT INTO orchestration_v2_projection_turn_items VALUES (?,?,?,?,?,?,?,?)').run('tj' + n, 'thr1', 'run' + n, 2, 'assistant_message', 'done', iso(new Date(+t + 6000)), '{}')
  }
  // imported-from-v1 thread: user messages without runs
  d.prepare('INSERT INTO orchestration_v2_projection_messages VALUES (?,?,?,?,?,?)').run('im1', 'thr_imp', null, 'user', iso(at(6, 12)), '{}')
  d.prepare('INSERT INTO orchestration_v2_projection_messages VALUES (?,?,?,?,?,?)').run('im2', 'thr_imp', null, 'assistant', iso(at(6, 12, 1)), '{}')
  d.close()
}
// Synara (T3 v1 schema): state.sqlite
{
  const d = db(join(dir, 'synara', '.synara', 'userdata', 'state.sqlite'))
  d.exec(`CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, default_model TEXT, scripts_json TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT);
          CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, model TEXT, branch TEXT, worktree_path TEXT, latest_turn_id TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT);
          CREATE TABLE projection_thread_messages (message_id TEXT PRIMARY KEY, thread_id TEXT, turn_id TEXT, role TEXT, text TEXT, is_streaming INTEGER, created_at TEXT, updated_at TEXT);`)
  d.prepare('INSERT INTO projection_projects VALUES (?,?,?,?,?,?,?,?)').run('p1', 'SYNTHETIC', '/home/me/synara-app', null, '[]', iso(at(5, 8)), iso(at(5, 8)), null)
  d.prepare('INSERT INTO projection_threads VALUES (?,?,?,?,?,?,?,?,?,?)').run('t1', 'p1', 'SYNTHETIC', 'claude-opus-4-5', null, null, null, iso(at(5, 9)), iso(at(5, 9)), null)
  let n = 0
  for (const [day, hour, c] of PLAN) for (let i = 0; i < c; i++) {
    const t = at(day, hour, i * 7); n++
    d.prepare('INSERT INTO projection_thread_messages VALUES (?,?,?,?,?,?,?,?)').run('u' + n, 't1', null, 'user', 'SYNTHETIC prompt (never read)', 0, iso(t), iso(t))
    d.prepare('INSERT INTO projection_thread_messages VALUES (?,?,?,?,?,?,?,?)').run('a' + n, 't1', null, 'assistant', 'SYNTHETIC', 0, iso(new Date(+t + 3000)), iso(t))
  }
  d.close()
}
// bb
{
  const d = db(join(dir, 'bb', '.bb', 'bb.db'))
  d.exec(`CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT);
          CREATE TABLE threads (id TEXT PRIMARY KEY, project_id TEXT, provider_id TEXT, model_override TEXT, title TEXT, created_at INTEGER);
          CREATE TABLE thread_turn_requests (request_id TEXT PRIMARY KEY, thread_id TEXT, kind TEXT, phase TEXT, host_id TEXT, sent_at INTEGER);
          CREATE TABLE events (id TEXT PRIMARY KEY, thread_id TEXT, sequence INTEGER, type TEXT, item_kind TEXT, data TEXT, created_at INTEGER);`)
  d.prepare('INSERT INTO projects VALUES (?,?)').run('pr1', 'SYNTHETIC bb project')
  d.prepare('INSERT INTO threads VALUES (?,?,?,?,?,?)').run('th1', 'pr1', 'claude', 'claude-opus-4-5', 'SYNTHETIC', ms(at(5, 9)))
  d.prepare('INSERT INTO threads VALUES (?,?,?,?,?,?)').run('th2', 'pr1', 'codex', null, 'SYNTHETIC', ms(at(5, 9)))
  let n = 0
  for (const [day, hour, c] of PLAN) for (let i = 0; i < c; i++) {
    const t = at(day, hour, i * 7); n++
    d.prepare('INSERT INTO thread_turn_requests VALUES (?,?,?,?,?,?)').run('rq' + n, n % 2 ? 'th1' : 'th2', 'message', 'sent', 'h', ms(t))
    d.prepare('INSERT INTO events VALUES (?,?,?,?,?,?,?)').run('ev' + n, 'th1', n, 'item/completed', 'toolCall', '{}', ms(t) + 2000)
    d.prepare('INSERT INTO events VALUES (?,?,?,?,?,?,?)').run('ew' + n, 'th1', 100 + n, 'item/completed', 'agentMessage', '{}', ms(t) + 3000)
  }
  d.close()
}
// MonoCode
{
  const d = db(join(dir, 'monocode', 'com.monocode.desktop', 'monocode.db'))
  d.exec(`CREATE TABLE sessions (id TEXT PRIMARY KEY, cwd TEXT NOT NULL, harness TEXT NOT NULL, model TEXT NOT NULL, model_settings TEXT NOT NULL DEFAULT '{}', runtime_mode TEXT NOT NULL, title TEXT NOT NULL, provider_session_id TEXT, blocks_json TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);`)
  const blocks = []
  let n = 0
  for (const [day, hour, c] of PLAN) for (let i = 0; i < c; i++) {
    const t = at(day, hour, i * 7); n++
    blocks.push({ id: 'b' + n, role: 'user', text: 'SYNTHETIC prompt (never read)', startedAt: ms(t), turnModel: { harness: 'claude', id: n % 2 ? 'claude-opus-4-5' : 'claude-sonnet-4-5', name: 'x' } })
    blocks.push({ id: 'c' + n, role: 'assistant', text: 'SYNTHETIC' }, { id: 'd' + n, role: 'tool', text: '' }, { id: 'e' + n, role: 'tool', text: '' })
  }
  blocks.push({ id: 'draft', role: 'user', text: 'SYNTHETIC', draft: true, startedAt: ms(at(6, 23)) })
  d.prepare('INSERT INTO sessions VALUES (?,?,?,?,?,?,?,?,?,?,?)').run('s1', '/home/me/mono-app', 'claude', 'claude-opus-4-5', '{}', 'supervised', 'SYNTHETIC', null, JSON.stringify(blocks), ms(at(5, 9)), ms(at(6, 21)))
  d.close()
}
// Paseo
{
  const base = join(dir, 'paseo', '.paseo', 'agents', 'home-me-paseo-app')
  mkdirSync(base, { recursive: true })
  writeFileSync(join(base, 'a1.json'), JSON.stringify({ id: 'a1', provider: 'claude', cwd: '/home/me/paseo-app', createdAt: iso(at(5, 9)), lastUserMessageAt: iso(at(5, 11)), config: { model: 'claude-opus-4-5' } }))
  writeFileSync(join(base, 'a2.json'), JSON.stringify({ id: 'a2', provider: 'codex', cwd: '/home/me/paseo-app', createdAt: iso(at(5, 9)), lastUserMessageAt: iso(at(6, 15)), runtimeInfo: { provider: 'codex', model: 'gpt-5.1-codex' } }))
}
console.log('wrote synthetic ADE fixtures to ' + dir)
