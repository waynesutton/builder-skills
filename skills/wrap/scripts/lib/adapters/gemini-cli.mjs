// Gemini CLI: ~/.gemini/tmp/<project-hash>/chats/session-*.json. Best-effort; project names are hashed on disk.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { walk, mtime, toDate, base } from './common.mjs'

export const name = 'Gemini CLI'
export const roots = () => [join(homedir(), '.gemini', 'tmp')]

export function collect({ since }) {
  const events = []
  for (const root of roots()) {
    for (const file of walk(root, (n, p) => n.endsWith('.json') && /[\\/]chats[\\/]/.test(p), 3)) {
      if (mtime(file) < since) continue
      let doc
      try { doc = JSON.parse(readFileSync(file, 'utf8')) } catch { continue }
      const session = doc.sessionId || base(file)
      let pending = null
      for (const m of doc.messages || []) {
        const ts = toDate(m.timestamp)
        if (!ts) continue
        if (m.type === 'user') { pending = { ts, kind: 'turn', session, project: '', model: '' }; events.push(pending) }
        else if (m.type === 'gemini') {
          if (pending && !pending.model && m.model) pending.model = m.model
          for (const _ of m.toolCalls || []) events.push({ ts, kind: 'tool', session, project: '' })
        }
      }
    }
  }
  return events
}
