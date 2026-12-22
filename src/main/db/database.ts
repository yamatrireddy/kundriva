import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'
import { MIGRATIONS, type Migration } from './migrations'

export type Db = Database.Database

/** "KNDV": marks files created by this application. */
export const APPLICATION_ID = 0x4b4e4456
export const SCHEMA_VERSION = MIGRATIONS.at(-1)!.version

const checksum = (m: Migration) => createHash('sha256').update(m.sql).digest('hex')

export function migrate(db: Db, migrations: readonly Migration[] = MIGRATIONS): void {
  const current = db.pragma('user_version', { simple: true }) as number
  const latest = migrations.at(-1)!.version
  if (current > latest) throw new Error(`This database was created by a newer version of Kundriva (schema ${current}). Please update the application.`)
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL) STRICT')
  const applied = db.prepare('SELECT version, checksum FROM schema_migrations').all() as { version: number; checksum: string }[]
  for (const a of applied) {
    const m = migrations.find((x) => x.version === a.version)
    if (m && checksum(m) !== a.checksum) throw new Error(`Migration ${m.version} (${m.name}) does not match the one recorded in this database.`)
  }
  for (const m of migrations.filter((x) => x.version > current)) {
    db.transaction(() => {
      db.exec(m.sql)
      db.prepare('INSERT INTO schema_migrations VALUES (?, ?, ?, ?)').run(m.version, m.name, checksum(m), Date.now())
      db.pragma(`user_version = ${m.version}`)
    }).immediate()
  }
}

export function openDatabase(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path)
  try {
    db.pragma('journal_mode = WAL')
    db.pragma('synchronous = FULL')
    db.pragma('foreign_keys = ON')
    db.pragma('trusted_schema = OFF')
    // Overwrite deleted personal data instead of leaving it in free pages.
    db.pragma('secure_delete = ON')
    db.pragma(`application_id = ${APPLICATION_ID}`)
    migrate(db)
  } catch (e) {
    db.close()
    throw e
  }
  if (path !== ':memory:' && process.platform !== 'win32') chmodSync(path, 0o600)
  return db
}

/** Returns a list of problems; empty means healthy. */
export function integrityProblems(db: Db): string[] {
  const rows = db.pragma('integrity_check') as { integrity_check: string }[]
  const problems = rows.map((r) => r.integrity_check).filter((r) => r !== 'ok')
  const fk = db.pragma('foreign_key_check') as { table: string }[]
  return [...problems, ...fk.map((r) => `Broken reference in ${r.table}`)]
}

export const removeDatabaseFiles = (path: string) => {
  for (const suffix of ['', '-wal', '-shm']) if (existsSync(path + suffix)) rmSync(path + suffix)
}

/** Owns the open connection, so that restoring a backup can swap the file underneath. */
export class DatabaseHolder {
  private connection: Db
  constructor(readonly path: string) {
    this.connection = openDatabase(path)
  }
  get db(): Db {
    return this.connection
  }
  close(): void {
    if (this.connection.open) this.connection.close()
  }
  reopen(): void {
    this.close()
    this.connection = openDatabase(this.path)
  }
}
