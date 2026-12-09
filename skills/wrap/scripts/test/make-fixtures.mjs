// Writes SYNTHETIC Claude Code and Codex session logs (made-up data) to a folder, for adapter tests.
//   node make-fixtures.mjs <dir>   then   CLAUDE_CONFIG_DIR=<dir>/claude CODEX_HOME=<dir>/codex node ../wrap.mjs collect ...
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2] || './fixtures'
let seed = 7
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const iso = (day, hour, min) => new Date(`2026-12-0${day}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00-08:00`).toISOString()

// Claude Code
const cc = join(dir, 'claude', 'projects', '-home-me-demo-app'); mkdirSync(cc, { recursive: true })
for (let s = 0; s < 6; s++) {
  const lines = []
  const day = 5 + (s % 2), start = 9 + s * 2
  for (let t = 0; t < 4 + s; t++) {
    const hour = Math.min(23, start + Math.floor(t / 3)), min = (t * 7) % 60
    const cwd = s % 3 === 0 ? '/home/me/demo-app' : '/home/me/landing-page'
    lines.push({ type: 'user', timestamp: iso(day, hour, min), cwd, sessionId: 's' + s, message: { role: 'user', content: 'SYNTHETIC prompt (never read by wrap)' } })
    const model = s % 2 ? 'claude-sonnet-4-5-20250929' : 'claude-opus-4-5-20251101'
    const tools = 1 + Math.floor(rand() * 4)
    lines.push({ type: 'assistant', timestamp: iso(day, hour, min + 1), cwd, message: { model, content: Array.from({ length: tools }, () => ({ type: 'tool_use', name: 'Bash' })) } })
    lines.push({ type: 'user', timestamp: iso(day, hour, min + 2), cwd, message: { role: 'user', content: [{ type: 'tool_result', content: 'ok' }] } })
  }
  // Not prompts: a slash command, its local output, and a compaction summary. wrap must skip all three.
  lines.push({ type: 'user', timestamp: iso(day, start, 58), cwd: '/home/me/demo-app', message: { role: 'user', content: '<command-name>/compact</command-name>' } })
  lines.push({ type: 'user', timestamp: iso(day, start, 58), cwd: '/home/me/demo-app', message: { role: 'user', content: '<local-command-stdout>SYNTHETIC</local-command-stdout>' } })
  lines.push({ type: 'user', isCompactSummary: true, timestamp: iso(day, start, 59), cwd: '/home/me/demo-app', message: { role: 'user', content: 'SYNTHETIC summary' } })
  writeFileSync(join(cc, `synthetic-${s}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
}

// Codex CLI
const cx = join(dir, 'codex', 'sessions', '2026', '12', '06'); mkdirSync(cx, { recursive: true })
for (let s = 0; s < 3; s++) {
  const lines = [{ type: 'session_meta', timestamp: iso(6, 20, 0), payload: { cwd: '/home/me/demo-app' } }, { type: 'turn_context', timestamp: iso(6, 20, 0), payload: { model: 'gpt-5.1-codex', cwd: '/home/me/demo-app' } }]
  for (let t = 0; t < 5; t++) {
    lines.push({ type: 'event_msg', timestamp: iso(6, 20 + s, t * 9), payload: { type: 'user_message', message: 'SYNTHETIC' } })
    lines.push({ type: 'response_item', timestamp: iso(6, 20 + s, t * 9 + 1), payload: { type: 'function_call', name: 'shell' } })
  }
  writeFileSync(join(cx, `rollout-synthetic-${s}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
}
// Codex, late 2026 format: no user_message events, one turn_context (with turn_id) per turn.
{
  const lines = [{ type: 'session_meta', timestamp: iso(6, 10, 0), payload: { cwd: '/home/me/demo-app' } }]
  for (let t = 0; t < 4; t++) {
    lines.push({ type: 'event_msg', timestamp: iso(6, 10, t * 10), payload: { type: 'task_started' } })
    lines.push({ type: 'turn_context', timestamp: iso(6, 10, t * 10), payload: { model: 'gpt-6.2-astra', cwd: '/home/me/demo-app', turn_id: 't' + t } })
    lines.push({ type: 'response_item', timestamp: iso(6, 10, t * 10 + 1), payload: { type: 'custom_tool_call', name: 'apply_patch' } })
  }
  writeFileSync(join(cx, 'rollout-synthetic-new.jsonl'), lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
}
console.log('wrote synthetic fixtures to ' + dir)
