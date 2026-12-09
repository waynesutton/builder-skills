// Claude Code: ~/.claude/projects/<dir>/<session>.jsonl (or $CLAUDE_CONFIG_DIR/projects). Best-effort.
// A turn = one real user prompt (not a tool_result); its model = the next assistant reply's model.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { walk, jsonl, mtime, toDate, base } from './common.mjs'

export const name = 'Claude Code'
// CLAUDE_CONFIG_DIR replaces the default folders, as it does in Claude Code itself (and keeps tests off real logs).
export const roots = () => process.env.CLAUDE_CONFIG_DIR
  ? [join(process.env.CLAUDE_CONFIG_DIR, 'projects')]
  : [join(homedir(), '.claude', 'projects'), join(homedir(), '.config', 'claude', 'projects')]

export function collect({ since }) {
  const events = []
  for (const root of roots()) {
    for (const file of walk(root, (n) => n.endsWith('.jsonl'), 3)) {
      if (mtime(file) < since) continue
      const session = base(file).replace(/\.jsonl$/, '')
      let pending = null
      for (const o of jsonl(file)) {
        const ts = toDate(o.timestamp)
        if (!ts) continue
        const project = base(o.cwd)
        if (o.type === 'user' && !o.isMeta && !o.isSidechain) {
          const c = o.message?.content
          const isToolResult = Array.isArray(c) && c.some((x) => x?.type === 'tool_result')
          // Slash commands, their local output, and compaction summaries are not prompts.
          const text = typeof c === 'string' ? c : Array.isArray(c) ? (c.find((x) => x?.type === 'text')?.text || '') : ''
          const notPrompt = o.isCompactSummary || /^\s*<(command-name|command-message|local-command-stdout|local-command-caveat|local-command-stderr)>/.test(text)
          if (!isToolResult && !notPrompt) { pending = { ts, kind: 'turn', session, project, model: '' }; events.push(pending) }
        } else if (o.type === 'assistant') {
          const model = o.message?.model
          if (pending && !pending.model && model && model !== '<synthetic>') pending.model = model
          for (const x of o.message?.content || []) if (x?.type === 'tool_use') events.push({ ts, kind: 'tool', session, project })
        }
      }
    }
  }
  return events
}
