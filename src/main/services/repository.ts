import { randomUUID } from 'node:crypto'
import { DEFAULT_SETTINGS, settingsSchema, type Profile, type ProfileInput, type Settings } from '@shared/contracts'
import type { RawChart } from '@engine/vedic/kundali'
import type { DashaPeriod } from '@engine/dasha/vimshottari'
import type { Graha } from '@engine/astro/ephemeris'
import type { LalKitabRules, LalKitabRuleSet } from '@engine/lalkitab/schema'
import type { Db, DatabaseHolder } from '../db/database'
import { AppError, notFound } from '../errors'

const PROFILE_COLUMNS = `id, name, relation, gender, birth_date AS birthDate, birth_time AS birthTime, place_name AS placeName,
  latitude, longitude, timezone, notes, created_at AS createdAt, updated_at AS updatedAt`
/** Fields that change calculated results. */
const BIRTH_FIELDS = ['birthDate', 'birthTime', 'latitude', 'longitude', 'timezone'] as const
const PANCHANG_CACHE = 400
const HISTORY_LIMIT = 500

export interface MatchRow { id: string; groomId: string; brideId: string; groomName: string; brideName: string; total: number; createdAt: number }
export interface ReportRow { id: string; kind: string; title: string; size: number; createdAt: number }
export interface HistoryRow { id: number; kind: string; detail: string; durationMs: number; createdAt: number; profileName: string | null }
export interface RuleSetRow { id: string; name: string; edition: string; version: string; source: string; builtin: boolean; installedAt: number }

/** All SQL lives here. Every statement is parameterised. */
export class Repository {
  constructor(private readonly holder: DatabaseHolder) {}
  private get db(): Db {
    return this.holder.db
  }
  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn).immediate()
  }

  // Profiles
  listProfiles(query = ''): Profile[] {
    const like = `%${query.trim().replace(/[\\%_]/g, '\\$&')}%`
    return this.db.prepare(`SELECT ${PROFILE_COLUMNS} FROM birth_profiles WHERE name LIKE @like ESCAPE '\\' OR place_name LIKE @like ESCAPE '\\' ORDER BY name COLLATE NOCASE`).all({ like }) as Profile[]
  }
  getProfile(id: string): Profile {
    const p = this.db.prepare(`SELECT ${PROFILE_COLUMNS} FROM birth_profiles WHERE id = ?`).get(id) as Profile | undefined
    if (!p) throw notFound('The profile')
    return p
  }
  hasProfile(id: string): boolean {
    return this.db.prepare('SELECT 1 FROM birth_profiles WHERE id = ?').get(id) !== undefined
  }
  insertProfile(input: ProfileInput, id: string = randomUUID(), createdAt = Date.now()): Profile {
    this.db.prepare(`INSERT INTO birth_profiles VALUES (@id, @name, @relation, @gender, @birthDate, @birthTime, @placeName, @latitude, @longitude, @timezone, @notes, @createdAt, @now)`)
      .run({ ...input, id, createdAt, now: Date.now() })
    return this.getProfile(id)
  }
  updateProfile(id: string, input: ProfileInput): Profile {
    return this.transaction(() => {
      const old = this.getProfile(id)
      this.db.prepare(`UPDATE birth_profiles SET name=@name, relation=@relation, gender=@gender, birth_date=@birthDate, birth_time=@birthTime, place_name=@placeName,
        latitude=@latitude, longitude=@longitude, timezone=@timezone, notes=@notes, updated_at=@now WHERE id=@id`).run({ ...input, id, now: Date.now() })
      if (BIRTH_FIELDS.some((f) => old[f] !== input[f])) {
        // Stored results no longer describe this person. Saved PDF reports are kept as issued.
        this.db.prepare('DELETE FROM kundali_records WHERE profile_id = ?').run(id)
        this.db.prepare('DELETE FROM varshphal_records WHERE profile_id = ?').run(id)
        this.db.prepare('UPDATE reports SET match_id = NULL WHERE match_id IN (SELECT id FROM matching_results WHERE groom_id = @id OR bride_id = @id)').run({ id })
        this.db.prepare('DELETE FROM matching_results WHERE groom_id = @id OR bride_id = @id').run({ id })
      }
      return this.getProfile(id)
    })
  }
  deleteProfile(id: string): void {
    if (this.db.prepare('DELETE FROM birth_profiles WHERE id = ?').run(id).changes === 0) throw notFound('The profile')
  }

  // Kundali
  findChart(profileId: string, hash: string): { id: string; raw: RawChart } | null {
    const k = this.db.prepare('SELECT id, utc_ms AS utc, ascendant, midheaven, ayanamsa_value AS ayanamsaValue FROM kundali_records WHERE profile_id = ? AND input_hash = ?').get(profileId, hash) as (Omit<RawChart, 'positions'> & { id: string }) | undefined
    if (!k) return null
    const positions = this.db.prepare(`SELECT graha, longitude, latitude, speed FROM planetary_positions WHERE kundali_id = ?`).all(k.id) as RawChart['positions']
    const order: Graha[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']
    positions.sort((a, b) => order.indexOf(a.graha) - order.indexOf(b.graha))
    const { id, ...rest } = k
    return { id, raw: { ...rest, positions } }
  }
  saveChart(profileId: string, hash: string, version: string, ayanamsa: string, nodeType: string, raw: RawChart): string {
    const id = randomUUID()
    this.transaction(() => {
      this.db.prepare('INSERT INTO kundali_records VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(id, profileId, hash, version, ayanamsa, nodeType, raw.utc, raw.ascendant, raw.midheaven, raw.ayanamsaValue, Date.now())
      const ins = this.db.prepare('INSERT INTO planetary_positions VALUES (?, ?, ?, ?, ?)')
      for (const p of raw.positions) ins.run(id, p.graha, p.longitude, p.latitude, p.speed)
    })
    return id
  }
  dashas(kundaliId: string, yearDays: number, compute: () => DashaPeriod[]): DashaPeriod[] {
    const rows = this.db.prepare('SELECT lord, 1 AS level, start_ms AS start, end_ms AS "end" FROM dasha_records WHERE kundali_id = ? AND year_days = ? ORDER BY sequence').all(kundaliId, yearDays) as DashaPeriod[]
    if (rows.length) return rows
    const list = compute()
    this.transaction(() => {
      const ins = this.db.prepare('INSERT INTO dasha_records VALUES (?, ?, ?, ?, ?, ?)')
      list.forEach((d, i) => ins.run(kundaliId, yearDays, i, d.lord, d.start, d.end))
    })
    return list
  }

  // Varshphal
  findVarshphal<T>(profileId: string, system: 'tajika' | 'lalkitab', year: number, hash: string): T | null {
    const r = this.db.prepare('SELECT result_json AS j FROM varshphal_records WHERE profile_id = ? AND system = ? AND year = ? AND input_hash = ?').get(profileId, system, year, hash) as { j: string } | undefined
    return r ? (JSON.parse(r.j) as T) : null
  }
  saveVarshphal(profileId: string, system: 'tajika' | 'lalkitab', year: number, hash: string, result: unknown): void {
    this.db.prepare('INSERT OR IGNORE INTO varshphal_records VALUES (?, ?, ?, ?, ?, ?, ?)').run(randomUUID(), profileId, system, year, hash, JSON.stringify(result), Date.now())
  }

  // Matching
  saveMatch(groomId: string, brideId: string, hash: string, total: number, result: unknown): string {
    const r = this.db.prepare(`INSERT INTO matching_results VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (groom_id, bride_id, input_hash) DO UPDATE SET total = excluded.total, result_json = excluded.result_json, created_at = excluded.created_at RETURNING id`)
      .get(randomUUID(), groomId, brideId, hash, total, JSON.stringify(result), Date.now()) as { id: string }
    return r.id
  }
  getMatch<T>(id: string): { groomId: string; brideId: string; result: T } {
    const r = this.db.prepare('SELECT groom_id AS groomId, bride_id AS brideId, result_json AS j FROM matching_results WHERE id = ?').get(id) as { groomId: string; brideId: string; j: string } | undefined
    if (!r) throw notFound('The matching result')
    return { groomId: r.groomId, brideId: r.brideId, result: JSON.parse(r.j) as T }
  }
  listMatches(): MatchRow[] {
    return this.db.prepare(`SELECT m.id, m.groom_id AS groomId, m.bride_id AS brideId, g.name AS groomName, b.name AS brideName, m.total, m.created_at AS createdAt
      FROM matching_results m JOIN birth_profiles g ON g.id = m.groom_id JOIN birth_profiles b ON b.id = m.bride_id ORDER BY m.created_at DESC`).all() as MatchRow[]
  }
  deleteMatch(id: string): void {
    if (this.db.prepare('DELETE FROM matching_results WHERE id = ?').run(id).changes === 0) throw notFound('The matching result')
  }

  // Panchang cache
  findPanchang<T>(hash: string): T | null {
    const r = this.db.prepare('SELECT result_json AS j FROM panchang_results WHERE input_hash = ?').get(hash) as { j: string } | undefined
    return r ? (JSON.parse(r.j) as T) : null
  }
  savePanchang(hash: string, date: string, result: unknown): void {
    this.transaction(() => {
      this.db.prepare('INSERT OR REPLACE INTO panchang_results VALUES (?, ?, ?, ?)').run(hash, date, JSON.stringify(result), Date.now())
      this.db.prepare('DELETE FROM panchang_results WHERE input_hash IN (SELECT input_hash FROM panchang_results ORDER BY created_at DESC LIMIT -1 OFFSET ?)').run(PANCHANG_CACHE)
    })
  }

  // Lal Kitab rule sets
  listRuleSets(): RuleSetRow[] {
    const rows = this.db.prepare('SELECT id, name, edition, version, source, builtin, installed_at AS installedAt FROM astrology_rule_sets ORDER BY builtin DESC, name').all() as (Omit<RuleSetRow, 'builtin'> & { builtin: number })[]
    return rows.map((r) => ({ ...r, builtin: r.builtin === 1 }))
  }
  ruleSetVersion(id: string): string | null {
    return (this.db.prepare('SELECT version FROM astrology_rule_sets WHERE id = ?').get(id) as { version: string } | undefined)?.version ?? null
  }
  saveRuleSet(rs: LalKitabRuleSet, builtin: boolean): void {
    const { effects, ...rules } = rs
    this.transaction(() => {
      this.db.prepare('DELETE FROM astrology_rule_sets WHERE id = ?').run(rs.id)
      this.db.prepare('INSERT INTO astrology_rule_sets VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(rs.id, 'lalkitab', rs.name, rs.edition, rs.version, rs.source, JSON.stringify(rules), builtin ? 1 : 0, Date.now())
      const place = this.db.prepare('INSERT INTO lal_kitab_placements VALUES (?, ?, ?, ?)')
      const remedy = this.db.prepare('INSERT INTO lal_kitab_remedies VALUES (?, ?, ?, ?, ?)')
      for (const [graha, houses] of Object.entries(effects))
        houses.forEach((h, i) => {
          place.run(rs.id, graha, i + 1, h.effect)
          h.remedies.forEach((r, n) => remedy.run(rs.id, graha, i + 1, n, r))
        })
    })
  }
  getRules(id: string): LalKitabRules {
    const r = this.db.prepare('SELECT rules_json AS j FROM astrology_rule_sets WHERE id = ?').get(id) as { j: string } | undefined
    if (!r) throw notFound('The Lal Kitab rule set')
    return JSON.parse(r.j) as LalKitabRules
  }
  placement(ruleSetId: string, graha: string, house: number): { effect: string; remedies: string[] } {
    const e = this.db.prepare('SELECT effect FROM lal_kitab_placements WHERE rule_set_id = ? AND graha = ? AND house = ?').get(ruleSetId, graha, house) as { effect: string }
    const rem = this.db.prepare('SELECT remedy FROM lal_kitab_remedies WHERE rule_set_id = ? AND graha = ? AND house = ? ORDER BY position').all(ruleSetId, graha, house) as { remedy: string }[]
    return { effect: e.effect, remedies: rem.map((x) => x.remedy) }
  }
  deleteRuleSet(id: string): void {
    const r = this.listRuleSets().find((x) => x.id === id)
    if (!r) throw notFound('The rule set')
    if (r.builtin) throw new AppError('CONFLICT', 'The built-in rule set cannot be deleted.')
    this.db.prepare('DELETE FROM astrology_rule_sets WHERE id = ?').run(id)
  }

  // Reports
  saveReport(r: { profileId: string | null; matchId: string | null; kind: string; title: string; pdf: Buffer }): ReportRow {
    const row = { id: randomUUID(), createdAt: Date.now() }
    this.db.prepare('INSERT INTO reports VALUES (?, ?, ?, ?, ?, ?, ?)').run(row.id, r.profileId, r.matchId, r.kind, r.title, r.pdf, row.createdAt)
    return { ...row, kind: r.kind, title: r.title, size: r.pdf.length }
  }
  listReports(): ReportRow[] {
    return this.db.prepare('SELECT id, kind, title, length(pdf) AS size, created_at AS createdAt FROM reports ORDER BY created_at DESC').all() as ReportRow[]
  }
  getReport(id: string): { title: string; pdf: Buffer } {
    const r = this.db.prepare('SELECT title, pdf FROM reports WHERE id = ?').get(id) as { title: string; pdf: Buffer } | undefined
    if (!r) throw notFound('The report')
    return r
  }
  deleteReport(id: string): void {
    if (this.db.prepare('DELETE FROM reports WHERE id = ?').run(id).changes === 0) throw notFound('The report')
  }

  // History
  addHistory(kind: string, detail: string, durationMs: number, profileId: string | null): void {
    this.db.prepare('INSERT INTO calculation_history (profile_id, kind, detail, duration_ms, created_at) VALUES (?, ?, ?, ?, ?)').run(profileId, kind, detail, durationMs, Date.now())
    this.db.prepare('DELETE FROM calculation_history WHERE id <= (SELECT max(id) FROM calculation_history) - ?').run(HISTORY_LIMIT)
  }
  listHistory(): HistoryRow[] {
    return this.db.prepare(`SELECT h.id, h.kind, h.detail, h.duration_ms AS durationMs, h.created_at AS createdAt, p.name AS profileName
      FROM calculation_history h LEFT JOIN birth_profiles p ON p.id = h.profile_id ORDER BY h.id DESC LIMIT 100`).all() as HistoryRow[]
  }
  clearHistory(): void {
    this.db.prepare('DELETE FROM calculation_history').run()
  }

  // Settings
  getSettings(): Settings {
    const rows = this.db.prepare('SELECT key, value_json AS v FROM app_settings').all() as { key: string; v: string }[]
    const out: Record<string, unknown> = { ...DEFAULT_SETTINGS }
    // One unreadable value falls back to its default instead of blocking the app.
    for (const { key, v } of rows) {
      const field = settingsSchema.shape[key as keyof Settings]
      const parsed = field?.safeParse(JSON.parse(v))
      if (parsed?.success) out[key] = parsed.data
    }
    // A place chosen before the app could find it by itself is kept.
    if (rows.some((r) => r.key === 'place') && !rows.some((r) => r.key === 'followLocation')) out['followLocation'] = false
    return out as Settings
  }
  /** Values the renderer cannot read or set. They are not part of the settings and are never exported. */
  getInternal(key: string): unknown {
    const row = this.db.prepare('SELECT value_json AS v FROM app_settings WHERE key = ?').get(key) as { v: string } | undefined
    return row && JSON.parse(row.v)
  }
  setInternal(key: string, value: unknown): void {
    this.db.prepare('INSERT INTO app_settings VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json').run(key, JSON.stringify(value))
  }
  updateSettings(patch: Partial<Settings>): Settings {
    this.transaction(() => {
      const put = this.db.prepare('INSERT INTO app_settings VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json')
      for (const [k, v] of Object.entries(patch)) if (v !== undefined) put.run(k, JSON.stringify(v))
    })
    return this.getSettings()
  }

  counts() {
    return this.db.prepare(`SELECT (SELECT count(*) FROM birth_profiles) AS profiles, (SELECT count(*) FROM kundali_records) AS kundalis,
      (SELECT count(*) FROM matching_results) AS matches, (SELECT count(*) FROM reports) AS reports`).get() as { profiles: number; kundalis: number; matches: number; reports: number }
  }
}
