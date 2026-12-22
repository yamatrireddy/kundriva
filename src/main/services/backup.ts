import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { chmodSync, closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import Database from 'better-sqlite3'
import { MIGRATIONS } from '../db/migrations'
import { APPLICATION_ID, integrityProblems, migrate, removeDatabaseFiles, SCHEMA_VERSION, type DatabaseHolder } from '../db/database'
import { AppError } from '../errors'

// Encrypted layout: magic (8) | salt (16) | iv (12) | GCM tag (16) | ciphertext.
const MAGIC = Buffer.from('KNDVENC1')
const HEADER = MAGIC.length + 16 + 12 + 16
const SQLITE_MAGIC = 'SQLite format 3\0'
const deriveKey = (pass: string, salt: Buffer) => scryptSync(pass.normalize('NFKC'), salt, 32, { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 2 ** 20 })

export function encrypt(data: Buffer, passphrase: string): Buffer {
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', deriveKey(passphrase, salt), iv)
  cipher.setAAD(MAGIC)
  const body = Buffer.concat([cipher.update(data), cipher.final()])
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body])
}

export function decrypt(file: Buffer, passphrase: string): Buffer {
  const salt = file.subarray(8, 24)
  const iv = file.subarray(24, 36)
  const d = createDecipheriv('aes-256-gcm', deriveKey(passphrase, salt), iv, { authTagLength: 16 })
  d.setAAD(MAGIC)
  d.setAuthTag(file.subarray(36, HEADER))
  try {
    return Buffer.concat([d.update(file.subarray(HEADER)), d.final()])
  } catch {
    throw new AppError('PASSPHRASE', 'The passphrase is wrong, or the backup file is damaged.')
  }
}

export const isEncrypted = (b: Buffer) => b.length > HEADER && b.subarray(0, 8).equals(MAGIC)

/** Write to a sibling file, flush it, then rename over the target. */
export function writeAtomic(path: string, data: Buffer | string): void {
  const tmp = `${path}.${randomBytes(4).toString('hex')}.tmp`
  try {
    writeFileSync(tmp, data, { mode: 0o600 })
    const fd = openSync(tmp, 'r+')
    fsyncSync(fd)
    closeSync(fd)
    renameSync(tmp, path)
  } finally {
    rmSync(tmp, { force: true })
  }
}

export interface AutoBackup {
  name: string
  size: number
  createdAt: number
}

export class BackupService {
  constructor(private readonly holder: DatabaseHolder, private readonly dir: string) {}

  /** Consistent snapshot through SQLite's online backup API, verified before it replaces `target`. */
  async create(target: string, passphrase?: string): Promise<void> {
    mkdirSync(dirname(target), { recursive: true })
    const staging = this.staging()
    try {
      await this.holder.db.backup(staging)
      this.verify(staging)
      const bytes = readFileSync(staging)
      writeAtomic(target, passphrase ? encrypt(bytes, passphrase) : bytes)
    } finally {
      removeDatabaseFiles(staging)
    }
  }

  /** Replace the current database. The previous one is kept as a safety copy and put back on failure. */
  async restore(source: string, passphrase?: string): Promise<{ safetyCopy: string }> {
    let bytes: Buffer = readFileSync(source)
    if (isEncrypted(bytes)) {
      if (!passphrase) throw new AppError('PASSPHRASE', 'This backup is encrypted. Enter its passphrase.')
      bytes = decrypt(bytes, passphrase)
    }
    if (bytes.subarray(0, 16).toString('latin1') !== SQLITE_MAGIC) throw new AppError('BACKUP', 'This file is not a Kundriva backup.')
    const staging = this.staging()
    try {
      writeAtomic(staging, bytes)
      this.verify(staging)
      const safetyCopy = join(this.dir, `before-restore-${stamp()}.kundriva`)
      await this.create(safetyCopy)
      const path = this.holder.path
      this.holder.close()
      try {
        removeDatabaseFiles(path)
        renameSync(staging, path)
        this.holder.reopen()
      } catch (e) {
        this.holder.close()
        removeDatabaseFiles(path)
        copyFileSync(safetyCopy, path)
        this.holder.reopen()
        throw e
      }
      return { safetyCopy: basename(safetyCopy) }
    } finally {
      removeDatabaseFiles(staging)
    }
  }

  listAuto(): AutoBackup[] {
    if (!existsSync(this.dir)) return []
    return readdirSync(this.dir).filter((n) => n.endsWith('.kundriva'))
      .map((name) => {
        const s = statSync(join(this.dir, name))
        return { name, size: s.size, createdAt: s.mtimeMs }
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }

  async auto(keep: number): Promise<AutoBackup[]> {
    await this.create(join(this.dir, `auto-${stamp()}.kundriva`))
    for (const old of this.listAuto().filter((b) => b.name.startsWith('auto-')).slice(keep)) rmSync(join(this.dir, old.name))
    return this.listAuto()
  }

  /** Run an automatic backup if the newest one is older than a day. */
  async autoIfDue(keep: number): Promise<boolean> {
    const last = this.listAuto().find((b) => b.name.startsWith('auto-'))
    if (last && Date.now() - last.createdAt < 86_400_000) return false
    await this.auto(keep)
    return true
  }

  deleteAll(): void {
    rmSync(this.dir, { recursive: true, force: true })
  }

  private staging(): string {
    mkdirSync(this.dir, { recursive: true })
    if (process.platform !== 'win32') chmodSync(this.dir, 0o700)
    return join(this.dir, `staging-${randomBytes(6).toString('hex')}.tmp`)
  }

  private verify(path: string): void {
    let db: Database.Database
    try {
      db = new Database(path, { fileMustExist: true })
    } catch {
      throw new AppError('BACKUP', 'The backup file could not be opened.')
    }
    try {
      // Refuse active content before anything else touches the file's schema.
      db.pragma('trusted_schema = OFF')
      const version = db.pragma('user_version', { simple: true }) as number
      if (db.pragma('application_id', { simple: true }) !== APPLICATION_ID || version < 1) throw new AppError('BACKUP', 'This file is not a Kundriva backup.')
      if (version > SCHEMA_VERSION) throw new AppError('BACKUP', 'This backup comes from a newer version of Kundriva. Update the application first.')
      // The schema must be exactly ours: no missing tables, and no added triggers or views.
      if (schemaOf(db) !== expectedSchema(version)) throw new AppError('BACKUP', 'This file does not have the structure of a Kundriva backup.')
      if (integrityProblems(db).length) throw new AppError('BACKUP', 'The backup file failed its integrity check.')
    } catch (e) {
      if (e instanceof AppError) throw e
      throw new AppError('BACKUP', 'The backup file is damaged.')
    } finally {
      db.close()
    }
  }
}

const schemaOf = (db: Database.Database) =>
  JSON.stringify(db.prepare("SELECT type, name, sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_stat%' ORDER BY type, name").all())

function expectedSchema(version: number): string {
  const db = new Database(':memory:')
  try {
    migrate(db, MIGRATIONS.filter((m) => m.version <= version))
    return schemaOf(db)
  } finally {
    db.close()
  }
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')
