// Read-only SQLite with no dependencies: node:sqlite (Node 22.5+), else the `sqlite3` CLI, else null.
// open() returns { all(sql, params?) -> rows[], close(), via } or null (and sets lastError).
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
export let lastError = ''
// Databases that exist but could not be read, for the CLI to report instead of silently counting 0.
export const unreadable = []

let nodeSqlite
function loadNodeSqlite() {
  if (nodeSqlite !== undefined) return nodeSqlite
  const emit = process.emitWarning
  process.emitWarning = (w, ...rest) => { if (String(rest[0]?.type ?? rest[0]).includes('Experimental') || /SQLite/i.test(String(w))) return; return emit.call(process, w, ...rest) }
  try { nodeSqlite = require('node:sqlite') } catch { nodeSqlite = null } finally { process.emitWarning = emit }
  return nodeSqlite
}

export const hasSqlite3Cli = () => spawnSync('sqlite3', ['-version'], { encoding: 'utf8' }).status === 0
export const sqliteAvailable = () => !!loadNodeSqlite() || hasSqlite3Cli()

function viaNode(file) {
  const m = loadNodeSqlite()
  if (!m) return null
  const db = new m.DatabaseSync(file, { readOnly: true })
  db.exec('PRAGMA query_only = ON')
  return {
    via: 'node:sqlite',
    all: (sql, params = []) => db.prepare(sql).all(...params),
    close: () => db.close(),
  }
}

function viaCli(file) {
  if (!hasSqlite3Cli()) return null
  return {
    via: 'sqlite3 CLI',
    all(sql, params = []) {
      let i = 0
      const text = sql.replace(/\?/g, () => { const v = params[i++]; return typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'` })
      const r = spawnSync('sqlite3', ['-readonly', '-json', file, text], { encoding: 'utf8', maxBuffer: 1 << 30 })
      if (r.status !== 0) throw new Error((r.stderr || 'sqlite3 failed').trim())
      return r.stdout.trim() ? JSON.parse(r.stdout) : []
    },
    close() {},
  }
}

// Opens `file` read-only, in place. It never copies the database: a copy would leave a second set of
// chats on disk, even briefly. If the app has it locked, the caller gets null and a message to quit the app.
export function open(file) {
  lastError = ''
  if (!existsSync(file)) { lastError = `missing: ${file}`; return null }
  // A read-only open of a WAL database with no -wal file makes SQLite create empty -wal and -shm files
  // beside it. immutable=1 stops that, and is safe here because no -wal means nothing is waiting to be
  // merged. When a -wal exists (the app is open), those files are already there, so a plain open adds nothing.
  const targets = existsSync(file + '-wal') ? [file] : [pathToFileURL(file).href + '?immutable=1', file]
  let error
  for (const target of targets) {
    try {
      const h = viaNode(target) || viaCli(target)
      if (!h) { lastError = 'no SQLite reader: need Node 22.5+ (node:sqlite) or the sqlite3 CLI'; return null }
      h.all('SELECT count(*) AS n FROM sqlite_master') // probe
      return h
    } catch (e) { error = e }
  }
  {
    lastError = `could not read ${basename(file)} in place (${error.message}). Quit the app that owns it and run again.`
    unreadable.push(lastError)
    return null
  }
}

export function tables(db) {
  return new Set(db.all("SELECT name FROM sqlite_master WHERE type IN ('table','view')").map((r) => r.name))
}

// Run a query and return [] if it fails (schema drift), so one bad table never sinks the whole adapter.
export function tryAll(db, sql, params) {
  try { return db.all(sql, params) } catch (e) { lastError = e.message; return [] }
}
