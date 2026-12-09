// MonoCode (https://www.usemono.dev, hardbeat920/monocode, Tauri): monocode.db in the Tauri app-data dir for bundle id com.monocode.desktop
//   macOS ~/Library/Application Support/com.monocode.desktop/ · Linux ${XDG_DATA_HOME:-~/.local/share}/com.monocode.desktop/ · Windows %APPDATA%\com.monocode.desktop\
//   sessions(id, cwd, harness, model, blocks_json, created_at, updated_at); blocks_json is a list of {role, startedAt(ms), turnModel:{id}, ...}.
// Sources: https://github.com/hardbeat920/monocode/blob/main/src-tauri/src/session_store.rs ,
//          https://github.com/hardbeat920/monocode/blob/main/src/features/sessions/model/session.ts ,
//          https://github.com/hardbeat920/monocode/blob/main/src-tauri/tauri.conf.json , https://v2.tauri.app/reference/javascript/api/namespacepath/
// Only block roles and timestamps are read; block text is never touched.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { open, tables, tryAll } from './sqlite.mjs'
import { base } from './common.mjs'

export const name = 'MonoCode'
const ID = 'com.monocode.desktop'
export function dataDir() {
  if (process.env.MONOCODE_DATA_DIR) return process.env.MONOCODE_DATA_DIR
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', ID)
  if (process.platform === 'win32') return join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), ID)
  return join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), ID)
}
export const roots = () => [dataDir()]
export const detect = () => existsSync(join(dataDir(), 'monocode.db'))

export function collect({ since }) {
  const events = []
  const db = open(join(dataDir(), 'monocode.db'))
  if (!db) return events
  try {
    if (!tables(db).has('sessions')) return events
    const ms = +since
    for (const s of tryAll(db, 'SELECT id, cwd, harness, model, blocks_json AS blocks FROM sessions WHERE updated_at >= ?', [ms])) {
      let blocks
      try { blocks = JSON.parse(s.blocks) } catch { continue }
      const project = base(s.cwd)
      let last = null
      for (const b of blocks) {
        if (b?.role === 'user' && !b.draft && Number.isFinite(b.startedAt ?? b.sentAt)) {
          last = new Date(b.startedAt ?? b.sentAt)
          if (+last < ms) { last = null; continue }
          events.push({ ts: last, kind: 'turn', session: s.id, project, model: b.turnModel?.id || s.model || s.harness || '' })
        } else if (b?.role === 'tool' && last) events.push({ ts: last, kind: 'tool', session: s.id, project })
      }
    }
  } finally { db.close() }
  return events
}
