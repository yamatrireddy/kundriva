import { SIGNS } from '@engine/names'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DatabaseHolder, integrityProblems, migrate, openDatabase } from '../../src/main/db/database'
import { MIGRATIONS } from '../../src/main/db/migrations'
import { inlineCalculator } from '../../src/main/calc/tasks'
import { dispatch } from '../../src/main/ipc'
import { BackupService, decrypt, encrypt } from '../../src/main/services/backup'
import { createHandlers, type Handlers } from '../../src/main/services/handlers'
import { resolveAsset } from '../../src/main/security/session'
import { CHANNELS } from '@shared/channels'
import { inputSchemas, type ProfileInput } from '@shared/contracts'
import { vi, type Mock } from 'vitest'
import { createHash } from 'node:crypto'
import type { ModelRunner } from '../../src/main/ai/protocol'

vi.mock('electron', () => ({ ipcMain: {}, net: {}, protocol: {}, session: {} }))

const person: ProfileInput = {
  name: 'Asha', relation: 'self', gender: 'female', birthDate: '1990-05-17', birthTime: '06:45', placeName: 'Pune, India', latitude: 18.5204, longitude: 73.8567, timezone: 'Asia/Kolkata', notes: '',
}
const other: ProfileInput = { ...person, name: "Ravi <b>O'Neil</b>", gender: 'male', birthDate: '1988-11-02', birthTime: '21:10' }

let dir: string
let holder: DatabaseHolder
let backup: BackupService
let h: Handlers
let openPath: string | null
let savePath: string | null
let html = ''
let model: { [K in keyof ModelRunner]: Mock<ModelRunner[K]> }
const MODEL = Buffer.from('a small stand-in for the model')

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'kundriva-'))
  holder = new DatabaseHolder(join(dir, 'kundriva.db'))
  backup = new BackupService(holder, join(dir, 'backups'))
  model = { understand: vi.fn(async () => ({ topic: 'tithi' as const })), explain: vi.fn(async () => 'Today is Purnima.'), cancel: vi.fn(), stop: vi.fn() }
  h = createHandlers({
    model, modelSpec: { name: 'Test model', file: 'test.gguf', size: MODEL.length, sha256: createHash('sha256').update(MODEL).digest('hex') },
    holder, backup, calc: inlineCalculator, placesFile: 'resources/places.tsv.br', position: async () => ({ latitude: 17.385, longitude: 78.4867 }), version: 'test', clearBrowserData: async () => {},
    window: { maximized: () => false, minimize() {}, toggleMaximize() {}, close() {} },
    renderPdf: async (x) => ((html = x), Buffer.from('%PDF-test')),
    dialogs: { open: async () => openPath, save: async () => savePath },
  })
})
afterEach(() => {
  holder.close()
  rmSync(dir, { recursive: true, force: true })
})
const count = (t: string) => (holder.db.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number }).n

describe('database', () => {
  it('is created with constraints on, and migrating twice changes nothing', () => {
    expect(holder.db.pragma('foreign_keys', { simple: true })).toBe(1)
    migrate(holder.db)
    expect(count('schema_migrations')).toBe(MIGRATIONS.length)
    expect(integrityProblems(holder.db)).toEqual([])
  })
  it('rolls back a failing migration completely', () => {
    const bad = [...MIGRATIONS, { version: 99, name: 'bad', sql: 'CREATE TABLE half (x); SELECT nonsense;' }]
    expect(() => migrate(holder.db, bad)).toThrow()
    expect(holder.db.pragma('user_version', { simple: true })).toBe(MIGRATIONS.length)
    expect(holder.db.prepare("SELECT 1 FROM sqlite_schema WHERE name = 'half'").get()).toBeUndefined()
  })
  it('refuses a database from a newer version or with edited migrations', () => {
    holder.db.pragma('user_version = 50')
    expect(() => migrate(holder.db)).toThrow(/newer version/)
    holder.db.pragma('user_version = 1')
    holder.db.prepare("UPDATE schema_migrations SET checksum = 'x'").run()
    expect(() => migrate(holder.db)).toThrow(/does not match/)
  })
  it('uses indexes for the frequent queries', () => {
    const plan = (sql: string) => JSON.stringify(holder.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all())
    expect(plan('SELECT * FROM reports ORDER BY created_at DESC')).toContain('idx_reports_created')
    expect(plan("SELECT * FROM kundali_records WHERE profile_id = 'a' AND input_hash = 'b'")).toContain('USING INDEX')
  })
})

describe('ask kundriva', () => {
  const chooseModel = async (data: Buffer = MODEL) => { openPath = join(dir, 'test.gguf'); writeFileSync(openPath, data); return dispatch(h, 'ai:choose', undefined) }
  const ask = (question = 'What is the tithi?') => dispatch(h, 'ai:understand', { question })
  it('is off by default and never starts the model then', async () => {
    expect((await h['settings:get']()).ask).toBe(false)
    await chooseModel()
    expect(await ask()).toMatchObject({ ok: false, error: { code: 'AI' } })
    expect(await dispatch(h, 'ai:explain', { question: 'a', facts: ['b'] })).toMatchObject({ ok: false, error: { code: 'AI' } })
    expect(model.understand).not.toHaveBeenCalled()
    expect(model.explain).not.toHaveBeenCalled()
  })
  it('accepts only the tested file and does not reveal where it is', async () => {
    await h['settings:update']({ ask: true })
    expect(await ask()).toMatchObject({ ok: false, error: { message: expect.stringContaining('Choose the model file') } })
    const same = Buffer.from(MODEL); same[0]! ^= 1
    for (const bad of [Buffer.from('short'), same]) expect(await chooseModel(bad)).toMatchObject({ ok: false, error: { code: 'AI' } })
    expect(await h['ai:status']()).toEqual({ model: 'none' })
    expect(await chooseModel()).toEqual({ ok: true, data: { chosen: true } })
    expect(await h['ai:status']()).toEqual({ model: 'ready' })
    expect(JSON.stringify(await h['settings:get']())).not.toContain('test.gguf')
    expect(await ask()).toMatchObject({ ok: true, data: { topic: 'tithi' } })
    expect(model.understand).toHaveBeenCalledWith(openPath, 'What is the tithi?')
  })
  it('refuses a file that changed after it was chosen', async () => {
    await h['settings:update']({ ask: true })
    await chooseModel()
    writeFileSync(openPath!, 'something else')
    expect(await h['ai:status']()).toEqual({ model: 'missing' })
    expect(await ask()).toMatchObject({ ok: false, error: { message: expect.stringContaining('choose it again') } })
    rmSync(openPath!)
    expect(await h['ai:status']()).toEqual({ model: 'missing' })
  })
  it('frees the model when it is turned off and keeps no question', async () => {
    await h['settings:update']({ ask: true })
    await chooseModel()
    await ask('A very private question')
    await h['settings:update']({ ask: false })
    expect(model.stop).toHaveBeenCalled()
    expect(JSON.stringify([await h['history:list'](), holder.db.prepare('SELECT * FROM app_settings').all()])).not.toContain('private')
  })
  it('limits what can be sent to the model', async () => {
    expect(await ask(' ')).toMatchObject({ ok: false, error: { code: 'VALIDATION' } })
    expect(await ask('x'.repeat(301))).toMatchObject({ ok: false, error: { code: 'VALIDATION' } })
    expect(await dispatch(h, 'ai:explain', { question: 'a', facts: [] })).toMatchObject({ ok: false, error: { code: 'VALIDATION' } })
  })
})

describe('location and language', () => {
  it('finds the nearest listed place', async () => {
    const p = await h['places:current']()
    expect(p.placeName).toMatch(/Telangana, India$/)
    expect(p.timezone).toBe('Asia/Kolkata')
    expect(Math.abs(p.latitude - 17.385) + Math.abs(p.longitude - 78.4867)).toBeLessThan(0.2)
  })
  it('keeps a place that was chosen before the location could be found', async () => {
    expect((await h['settings:get']()).followLocation).toBe(true)
    await h['settings:update']({ place: { placeName: 'Pune, India', latitude: 18.5204, longitude: 73.8567, timezone: 'Asia/Kolkata' } })
    expect((await h['settings:get']()).followLocation).toBe(false)
    await h['settings:update']({ followLocation: true })
    expect((await h['settings:get']()).followLocation).toBe(true)
  })
  it.each([['hi', /[\u0900-\u097f]/, 'वैदिक कुंडली', 'ज्येष्ठ'], ['te', /[\u0c00-\u0c7f]/, 'వైదిక జాతకం', 'వైశాఖం']] as const)('writes the Kundali and its report in %s with the months of that Panchang', async (language, script, title, month) => {
    const { id } = await h['profiles:create'](person)
    const en = await h['kundali:get']({ profileId: id })
    await h['settings:update']({ language })
    const k = await h['kundali:get']({ profileId: id })
    expect(k.raw).toEqual(en.raw)
    expect(k.analysis.yogas.map((y) => y.present)).toEqual(en.analysis.yogas.map((y) => y.present))
    for (const text of [...k.analysis.readings.map((r) => r.text), ...[...k.analysis.yogas, ...k.analysis.doshas].flatMap((f) => [f.name, f.detail, ...f.mitigations])]) {
      expect(text).toMatch(script)
      expect(text).not.toMatch(/[A-Za-z]|undefined/)
    }
    const r = await h['reports:generate']({ kind: 'kundali', profileId: id })
    expect(r.title).toContain(title)
    expect(html).toContain(`<html lang="${language}">`)
    expect(html).toContain(month) // 17 May 1990 is in the dark half of the month.
    expect(html).not.toMatch(/undefined|Lagna|Nakshatra/)
  })
})

describe('profiles', () => {
  it('creates, searches, edits and deletes', async () => {
    const a = await h['profiles:create'](person)
    await h['profiles:create'](other)
    expect((await h['profiles:list']({ query: 'ash' })).map((p) => p.name)).toEqual(['Asha'])
    expect(await h['profiles:list']({ query: '%' })).toEqual([]) // wildcards are literal
    expect((await h['profiles:update']({ id: a.id, data: { ...person, name: 'Asha K' } })).name).toBe('Asha K')
    await h['profiles:delete']({ id: a.id })
    await expect(h['profiles:get']({ id: a.id })).rejects.toThrow(/not found/)
  })
  it('deleting a profile removes everything derived from it', async () => {
    const a = await h['profiles:create'](person)
    const b = await h['profiles:create'](other)
    await h['kundali:get']({ profileId: a.id })
    await h['varshphal:tajika']({ profileId: a.id, age: 30 })
    const m = await h['matching:run']({ groomId: b.id, brideId: a.id })
    await h['reports:generate']({ kind: 'matching', matchId: m.id })
    await h['profiles:delete']({ id: a.id })
    for (const t of ['varshphal_records', 'matching_results', 'reports']) expect(count(t), t).toBe(0)
    expect(count('kundali_records')).toBe(1)
    expect(count('planetary_positions')).toBe(9)
    expect(integrityProblems(holder.db)).toEqual([])
  })
})

describe('calculations', () => {
  it('stores a chart once and returns the identical result from storage', async () => {
    const a = await h['profiles:create'](person)
    const first = await h['kundali:get']({ profileId: a.id })
    const second = await h['kundali:get']({ profileId: a.id })
    expect(second).toEqual(first)
    expect(count('kundali_records')).toBe(1)
    expect(first.dashas).toHaveLength(9)
  })
  it('recalculates after birth details change, but not after a rename', async () => {
    const a = await h['profiles:create'](person)
    const first = await h['kundali:get']({ profileId: a.id })
    await h['profiles:update']({ id: a.id, data: { ...person, name: 'New' } })
    expect(count('kundali_records')).toBe(1)
    await h['profiles:update']({ id: a.id, data: { ...person, birthTime: '09:45' } })
    expect(count('kundali_records')).toBe(0)
    expect((await h['kundali:get']({ profileId: a.id })).raw.ascendant).not.toBe(first.raw.ascendant)
  })
  it('keeps charts per ayanamsa', async () => {
    const a = await h['profiles:create'](person)
    const lahiri = await h['kundali:get']({ profileId: a.id })
    await h['settings:update']({ ayanamsa: 'raman' })
    const raman = await h['kundali:get']({ profileId: a.id })
    expect(raman.raw.ayanamsaValue).toBeLessThan(lahiri.raw.ayanamsaValue - 1)
    expect(count('kundali_records')).toBe(2)
  })
  it('returns Lal Kitab placements with remedies and annual charts', async () => {
    const a = await h['profiles:create'](person)
    const lk = await h['lalkitab:get']({ profileId: a.id })
    expect(lk.placements).toHaveLength(9)
    for (const p of lk.placements) expect(p.remedies.length).toBeGreaterThan(0)
    const y = await h['lalkitab:varshphal']({ profileId: a.id, runningYear: 36 })
    expect(Object.keys(y.analysis.chart)).toHaveLength(9)
  })
  it('caches Panchang days and explains polar failures', async () => {
    const place = { placeName: 'Pune', latitude: 18.52, longitude: 73.86, timezone: 'Asia/Kolkata' }
    const one = await h['panchang:day']({ date: '2026-12-22', place })
    expect(await h['panchang:day']({ date: '2026-12-22', place })).toEqual(one)
    expect(count('panchang_results')).toBe(1)
    const r = await dispatch(h, 'panchang:day', { date: '2026-12-22', place: { ...place, latitude: 80 } })
    expect(r).toMatchObject({ ok: false, error: { code: 'CALCULATION' } })
  })
  it('gives a rashifal for all twelve signs, also where the Sun does not rise', async () => {
    const place = { placeName: 'Pune', latitude: 18.52, longitude: 73.86, timezone: 'Asia/Kolkata' }
    const r = await h['rashifal:day']({ date: '2026-12-24', place })
    expect(r.signs.map((s) => s.sign)).toEqual(Array.from({ length: 12 }, (_, i) => i))
    const p = await h['panchang:day']({ date: '2026-12-24', place })
    expect(r.at).toBe(p.sunrise)
    expect(SIGNS[r.moonSign]).toBe(p.moonSign)
    expect((await h['rashifal:day']({ date: '2026-12-24', place: { ...place, latitude: 80 } })).signs).toHaveLength(12)
  })
  it('escapes names in every report', async () => {
    const a = await h['profiles:create'](person)
    const b = await h['profiles:create'](other)
    const m = await h['matching:run']({ groomId: b.id, brideId: a.id })
    for (const r of [{ kind: 'kundali', profileId: b.id }, { kind: 'lalkitab', profileId: b.id }, { kind: 'varshphal', profileId: b.id, age: 3 }, { kind: 'matching', matchId: m.id }] as const) {
      await h['reports:generate'](r)
      expect(html).toContain('&lt;b&gt;O&#39;Neil')
      expect(html).not.toContain('<b>O')
      expect(html).not.toMatch(/undefined|NaN|\[object/)
    }
    savePath = join(dir, 'r.pdf')
    await h['reports:save']({ id: (await h['reports:list']())[0]!.id })
    expect(readFileSync(savePath, 'utf8')).toBe('%PDF-test')
  })
})

describe('rule sets', () => {
  it('round-trips an edited edition and falls back when it is deleted', async () => {
    await h['rulesets:list']()
    savePath = openPath = join(dir, 'rules.json')
    await h['rulesets:exportTemplate']({ id: 'kundriva-condensed' })
    await expect(h['rulesets:import']()).rejects.toThrow(/reserved/)
    const rs = JSON.parse(readFileSync(savePath, 'utf8'))
    writeFileSync(savePath, JSON.stringify({ ...rs, id: 'my-edition', name: 'Mine' }))
    await h['rulesets:import']()
    await h['rulesets:activate']({ id: 'my-edition' })
    const a = await h['profiles:create'](person)
    expect((await h['lalkitab:get']({ profileId: a.id })).ruleSet.id).toBe('my-edition')
    await h['rulesets:delete']({ id: 'my-edition' })
    expect((await h['lalkitab:get']({ profileId: a.id })).ruleSet.id).toBe('kundriva-condensed')
    await expect(h['rulesets:delete']({ id: 'kundriva-condensed' })).rejects.toThrow(/cannot be deleted/)
  })
})

describe('backup and restore', () => {
  it.each([undefined, 'correct horse'])('restores the exact data (passphrase: %s)', async (passphrase) => {
    await h['profiles:create'](person)
    savePath = openPath = join(dir, 'b.kundriva')
    await h['backup:create']({ passphrase })
    expect(readFileSync(savePath).includes('Asha')).toBe(passphrase === undefined)
    await h['profiles:create'](other)
    const r = await h['backup:restore']({ passphrase })
    expect(r.restored).toBe(true)
    expect((await h['profiles:list']({})).map((p) => p.name)).toEqual(['Asha'])
    expect(backup.listAuto().some((b) => b.name === r.safetyCopy)).toBe(true)
  })
  it('rejects wrong passphrases, tampering and foreign files, and keeps current data', async () => {
    await h['profiles:create'](person)
    openPath = savePath = join(dir, 'b.kundriva')
    await h['backup:create']({ passphrase: 'correct horse' })
    await expect(h['backup:restore']({})).rejects.toMatchObject({ code: 'PASSPHRASE' })
    await expect(h['backup:restore']({ passphrase: 'wrong horse' })).rejects.toMatchObject({ code: 'PASSPHRASE' })
    const bytes = readFileSync(openPath)
    bytes[bytes.length - 5]! ^= 1
    writeFileSync(openPath, bytes)
    await expect(h['backup:restore']({ passphrase: 'correct horse' })).rejects.toMatchObject({ code: 'PASSPHRASE' })
    writeFileSync(openPath, 'hello')
    await expect(h['backup:restore']({})).rejects.toMatchObject({ code: 'BACKUP' })
    rmSync(openPath)
    const foreign = new Database(openPath)
    foreign.exec('CREATE TABLE x (y)')
    foreign.close()
    await expect(h['backup:restore']({})).rejects.toMatchObject({ code: 'BACKUP' })
    expect(await h['profiles:list']({})).toHaveLength(1)
  })
  it('rejects a backup carrying a trigger', async () => {
    openPath = join(dir, 'evil.kundriva')
    const evil = openDatabase(openPath)
    evil.exec('CREATE TRIGGER t AFTER INSERT ON birth_profiles BEGIN DELETE FROM reports; END')
    evil.close()
    await expect(h['backup:restore']({})).rejects.toMatchObject({ code: 'BACKUP' })
  })
  it('keeps only the newest automatic backups', async () => {
    for (let i = 0; i < 4; i++) await backup.auto(2)
    expect(backup.listAuto()).toHaveLength(2)
    expect(await backup.autoIfDue(2)).toBe(false)
  })
  it('encryption is authenticated and salted', () => {
    const data = Buffer.from('birth details')
    const [a, b] = [encrypt(data, 'pass word 1'), encrypt(data, 'pass word 1')]
    expect(a.equals(b)).toBe(false)
    expect(decrypt(a, 'pass word 1').equals(data)).toBe(true)
  })
})

describe('export, import and deletion', () => {
  it('exports everything, deletes everything, and imports it back', async () => {
    const a = await h['profiles:create'](person)
    await h['profiles:create'](other)
    savePath = openPath = join(dir, 'e.json')
    await h['data:exportAll']()
    await backup.auto(3)
    await h['data:deleteAll']({ confirm: 'DELETE' })
    expect(await h['profiles:list']({})).toEqual([])
    expect(existsSync(join(dir, 'backups'))).toBe(false)
    expect(readFileSync(holder.path).includes('Asha')).toBe(false)
    expect(await h['data:import']()).toEqual({ imported: 2, skipped: 0 })
    expect(await h['data:import']()).toEqual({ imported: 0, skipped: 2 })
    expect((await h['profiles:get']({ id: a.id })).birthTime).toBe('06:45')
  })
  it('exports one Kundali and rejects invalid files', async () => {
    const a = await h['profiles:create'](person)
    savePath = openPath = join(dir, 'k.json')
    await h['data:exportProfile']({ profileId: a.id })
    expect(JSON.parse(readFileSync(savePath, 'utf8')).kundali.positions).toHaveLength(9)
    writeFileSync(openPath, '{"format":"other"}')
    await expect(h['data:import']()).rejects.toMatchObject({ code: 'VALIDATION' })
  })
})

describe('ipc boundary', () => {
  it('has one schema and one handler per allowed channel', () => {
    expect(Object.keys(inputSchemas).sort()).toEqual([...CHANNELS].sort())
    expect(Object.keys(h).sort()).toEqual([...CHANNELS].sort())
  })
  it.each([
    ['profiles:create', { ...person, birthDate: '1990-02-30' }],
    ['profiles:create', { ...person, latitude: 91 }],
    ['profiles:create', { ...person, timezone: 'Nowhere/Land' }],
    ['profiles:create', { ...person, admin: true }],
    ['profiles:get', { id: "x' OR 1=1" }],
    ['lalkitab:varshphal', { profileId: 'nope', runningYear: 500 }],
    ['data:deleteAll', { confirm: 'yes' }],
    ['settings:update', { ayanamsa: 'made-up' }],
  ] as const)('%s rejects invalid input', async (channel, input) => {
    expect(await dispatch(h, channel, input)).toMatchObject({ ok: false, error: { code: 'VALIDATION' } })
  })
  it('hides internal error details', async () => {
    holder.close()
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await dispatch(h, 'history:list', undefined)
    expect(r).toMatchObject({ ok: false, error: { code: 'INTERNAL' } })
    expect(JSON.stringify(r)).not.toMatch(/database connection/i)
    spy.mockRestore()
  })
  it('never serves files outside the renderer folder', () => {
    const root = join(dir, 'renderer')
    expect(resolveAsset(root, '/')).toBe(join(root, 'index.html'))
    for (const p of ['/../secret', '/%2e%2e/secret', '/..%5csecret', '/%00', '/%']) expect(resolveAsset(root, p)?.startsWith(root) ?? true, p).toBe(true)
  })
})
