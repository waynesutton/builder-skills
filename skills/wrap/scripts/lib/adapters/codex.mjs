// Codex CLI: ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl (or $CODEX_HOME). Best-effort; the format has changed before.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { walk, jsonl, mtime, toDate, base } from './common.mjs'

export const name = 'Codex'
export const roots = () => {
  const home = process.env.CODEX_HOME || join(homedir(), '.codex')
  return [join(home, 'sessions'), join(home, 'archived_sessions')]
}
const TOOL = new Set(['function_call', 'custom_tool_call', 'local_shell_call', 'web_search_call'])

export function collect({ since }) {
  const events = []
  for (const root of roots()) {
    for (const file of walk(root, (n) => n.endsWith('.jsonl'), 5)) {
      if (mtime(file) < since) continue
      const session = base(file).replace(/\.jsonl$/, '')
      let model = '', project = ''
      // Older logs mark each prompt with event_msg user_message. Newer ones (late 2026) dropped it and
      // write one turn_context per turn (with a turn_id). Count one marker per file, so no turn counts twice.
      const byContext = [], byMessage = [], seen = new Set()
      for (const o of jsonl(file)) {
        const ts = toDate(o.timestamp)
        const p = o.payload || {}
        if (o.type === 'session_meta') project = base(p.cwd)
        if (o.type === 'turn_context') { if (p.model) model = p.model; if (p.cwd) project = base(p.cwd) }
        if (!ts) continue
        if (o.type === 'turn_context' && !(p.turn_id && seen.has(p.turn_id))) {
          if (p.turn_id) seen.add(p.turn_id)
          byContext.push({ ts, kind: 'turn', session, project, model })
        }
        if (o.type === 'event_msg' && p.type === 'user_message') byMessage.push({ ts, kind: 'turn', session, project, model })
        if (o.type === 'response_item' && TOOL.has(p.type)) events.push({ ts, kind: 'tool', session, project })
      }
      // Pick whichever marker this file uses more, in case an old log has a single turn_context.
      events.push(...(byContext.length >= byMessage.length ? byContext : byMessage))
    }
  }
  return events
}
