import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { z } from 'zod'
import { EXPORT_FORMAT, profileInputSchema, settingsSchema, type Inputs, type Place, type Profile, type Settings } from '@shared/contracts'
import type { Channel } from '@shared/channels'
import { ENGINE_VERSION, type CalcConfig, type PanchangConfig } from '@engine/config'
import type { GeoLocation } from '@engine/astro/sidereal'
import { localToUtc } from '@engine/astro/time'
import { buildKundali, planetIn, type RawChart } from '@engine/vedic/kundali'
import { mahadashas } from '@engine/dasha/vimshottari'
import { analyseLalKitab, lalKitabVarshphal, toLalKitabChart, type LalKitabChart } from '@engine/lalkitab'
import { ruleSetSchema, type LalKitabRuleSet } from '@engine/lalkitab/schema'
import type { KundaliMatch } from '@engine/matching/ashtakoota'
import type { CalendarDay } from '@engine/calendar'
import type { Panchang } from '@engine/panchang'
import type { Rashifal } from '@engine/rashifal'
import type { TajikaYear } from '@engine/varshphal/tajika'
import { Assistant, type ModelSpec } from '../ai/assistant'
import type { ModelRunner } from '../ai/protocol'
import type { Calculator } from '../calc/tasks'
import { integrityProblems, removeDatabaseFiles, type DatabaseHolder } from '../db/database'
import { AppError } from '../errors'
import { writeAtomic, type BackupService } from './backup'
import { Repository } from './repository'

export interface FileFilter { name: string; extensions: string[] }
export interface Deps {
  holder: DatabaseHolder
  backup: BackupService
  calc: Calculator
  /** Runs the local model, and which file it takes if not the tested one. */
  model: ModelRunner
  modelSpec?: ModelSpec
  /** The bundled place list. */
  placesFile: string
  /** Where this computer is now, from the operating system. */
  position: () => Promise<GeoLocation>
  renderPdf: (html: string) => Promise<Buffer>
  dialogs: {
    open(title: string, filters: FileFilter[]): Promise<string | null>
    save(title: string, name: string, filters: FileFilter[]): Promise<string | null>
  }
  /** The frameless window, driven by the title bar drawn in the page. */
  window: { maximized(): boolean; minimize(): void; toggleMaximize(): void; close(): void }
  /** Clears anything the browser layer kept on disk. */
  clearBrowserData: () => Promise<void>
  version: string
}

const BUILTIN = 'kundriva-condensed'
const MAX_IMPORT = 20 * 2 ** 20
const JSON_FILTER = [{ name: 'Kundriva JSON', extensions: ['json'] }]
const BACKUP_FILTER = [{ name: 'Kundriva backup', extensions: ['kundriva'] }]

const exportSchema = z.strictObject({
  format: z.literal(EXPORT_FORMAT),
  version: z.literal(1),
  exportedAt: z.string(),
  profiles: z.array(profileInputSchema.extend({ id: z.uuid(), createdAt: z.number(), updatedAt: z.number() })).max(10_000),
  settings: settingsSchema.partial().optional(),
  ruleSets: z.array(ruleSetSchema).max(20).optional(),
  kundali: z.unknown().optional(),
})

const hash = (...parts: unknown[]) => createHash('sha256').update(JSON.stringify([ENGINE_VERSION, ...parts])).digest('hex')
const calcConfig = (s: Settings): CalcConfig => ({ ayanamsa: s.ayanamsa, nodeType: s.nodeType })
const panchangConfig = (s: Settings): PanchangConfig => ({ ayanamsa: s.ayanamsa, provider: s.panchangProvider, monthSystem: s.monthSystem, yearStart: s.yearStart, sunrise: s.sunrise })
const birthKey = (p: Profile) => [p.birthDate, p.birthTime, p.timezone, p.latitude, p.longitude]
const safeName = (s: string) => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').slice(0, 100) || 'Kundriva'

export function createHandlers(deps: Deps) {
  const repo = new Repository(deps.holder)
  const assistant = new Assistant(repo, deps.model, deps.modelSpec)
  /** Derived analyses, kept in memory for the session only. */
  const memo = new Map<string, unknown>()
  const cached = async <T>(key: string, make: () => Promise<T>): Promise<T> => {
    if (memo.has(key)) return memo.get(key) as T
    const v = await make()
    if (memo.size >= 60) memo.delete(memo.keys().next().value!)
    memo.set(key, v)
    return v
  }

  const loadBuiltin = async () => ruleSetSchema.parse((await import('@engine/lalkitab/ruleset.condensed.json')).default)
  /** Installs the bundled rules when Lal Kitab is first used, not at startup. */
  const activeRuleSet = async (): Promise<string> => {
    if (repo.ruleSetVersion(BUILTIN) === null) repo.saveRuleSet(await loadBuiltin(), true)
    const wanted = repo.getSettings().lalKitabRuleSet
    return repo.ruleSetVersion(wanted) !== null ? wanted : BUILTIN
  }

  async function timed<T>(kind: string, detail: string, profileId: string | null, fn: () => Promise<T>): Promise<T> {
    const t = performance.now()
    const v = await fn()
    repo.addHistory(kind, detail, performance.now() - t, profileId)
    return v
  }

  async function chartFor(p: Profile, cfg: CalcConfig): Promise<{ id: string; raw: RawChart }> {
    const h = hash('chart', cfg, birthKey(p))
    const hit = repo.findChart(p.id, h)
    if (hit) return hit
    const raw = await timed('Kundali', `${cfg.ayanamsa}, ${cfg.nodeType} node`, p.id, () => deps.calc('chart', { birth: p, cfg }))
    // Another request may have stored the same chart while this one was calculating.
    return repo.findChart(p.id, h) ?? { id: repo.saveChart(p.id, h, ENGINE_VERSION, cfg.ayanamsa, cfg.nodeType, raw), raw }
  }

  async function vedicBundle(profileId: string) {
    const profile = repo.getProfile(profileId)
    const s = repo.getSettings()
    const { id, raw } = await chartFor(profile, calcConfig(s))
    const pc = panchangConfig(s)
    const { timezone, latitude, longitude } = profile
    const task = { raw, cfg: pc, lang: s.language, timezone, loc: { latitude, longitude } }
    const extra = await cached(hash('vedic', task), () => deps.calc('vedic', task))
    const time = localToUtc(profile.birthDate, profile.birthTime, profile.timezone)
    return {
      profile, raw, ayanamsa: s.ayanamsa, nodeType: s.nodeType, lang: s.language, timeStatus: time.status, offsetMinutes: time.offsetMinutes,
      dashas: repo.dashas(id, s.dashaYearDays, () => mahadashas(raw.utc, planetIn(buildKundali(raw), 'Moon').longitude, s.dashaYearDays)),
      ...extra,
    }
  }

  async function lalKitabBundle(profileId: string) {
    const profile = repo.getProfile(profileId)
    const ruleSetId = await activeRuleSet()
    const { raw } = await chartFor(profile, calcConfig(repo.getSettings()))
    const rules = repo.getRules(ruleSetId)
    const chart = toLalKitabChart(buildKundali(raw).planets)
    return { profile, ruleSet: { id: rules.id, name: rules.name, edition: rules.edition, version: rules.version, source: rules.source }, ...describeLalKitab(chart, ruleSetId) }
  }
  function describeLalKitab(chart: LalKitabChart, ruleSetId: string) {
    const analysis = analyseLalKitab(chart, repo.getRules(ruleSetId))
    return { analysis, placements: analysis.planets.map((p) => ({ graha: p.graha, house: p.house, ...repo.placement(ruleSetId, p.graha, p.house) })) }
  }

  async function lalKitabYear(profileId: string, runningYear: number) {
    const base = await lalKitabBundle(profileId)
    const h = hash('lk-year', base.analysis.chart)
    let chart = repo.findVarshphal<LalKitabChart>(profileId, 'lalkitab', runningYear, h)
    if (!chart) {
      chart = lalKitabVarshphal(base.analysis.chart, runningYear)
      repo.saveVarshphal(profileId, 'lalkitab', runningYear, h, chart)
    }
    return { runningYear, natal: base.analysis.chart, ruleSet: base.ruleSet, ...describeLalKitab(chart, base.ruleSet.id) }
  }

  async function tajika(profileId: string, age: number) {
    const profile = repo.getProfile(profileId)
    const cfg = calcConfig(repo.getSettings())
    const { raw } = await chartFor(profile, cfg)
    const h = hash('tajika', cfg, birthKey(profile))
    let year = repo.findVarshphal<TajikaYear>(profileId, 'tajika', age, h)
    if (!year) {
      year = await timed('Varshphal', `Age ${age}`, profileId, () => deps.calc('tajika', { raw, age, loc: profile, cfg }))
      repo.saveVarshphal(profileId, 'tajika', age, h, year)
    }
    return { profile, year }
  }

  async function matchView(id: string) {
    const m = repo.getMatch<KundaliMatch>(id)
    return { id, groom: repo.getProfile(m.groomId), bride: repo.getProfile(m.brideId), result: m.result }
  }

  function fullRuleSet(id: string): LalKitabRuleSet {
    const rules = repo.getRules(id)
    const effects = Object.fromEntries(Object.keys(rules.pakkaGhar).map((g) => [g, Array.from({ length: 12 }, (_, i) => repo.placement(id, g, i + 1))]))
    return { ...rules, effects } as LalKitabRuleSet
  }

  const readJson = (path: string): unknown => {
    if (statSync(path).size > MAX_IMPORT) throw new AppError('VALIDATION', 'This file is too large to import.')
    try {
      return JSON.parse(readFileSync(path, 'utf8'))
    } catch {
      throw new AppError('VALIDATION', 'This file is not valid JSON.')
    }
  }
  const exportFile = async (title: string, name: string, data: unknown) => {
    const path = await deps.dialogs.save(title, `${safeName(name)}.json`, JSON_FILTER)
    if (path) writeAtomic(path, JSON.stringify(data, null, 2))
    return { path }
  }
  const envelope = () => ({ format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString() })
  const today = () => new Date().toISOString().slice(0, 10)

  const handlers = {
    'app:info': async () => {
      const path = deps.holder.path
      const size = ['', '-wal'].reduce((s, x) => s + (existsSync(path + x) ? statSync(path + x).size : 0), 0)
      return { version: deps.version, engineVersion: ENGINE_VERSION, databasePath: path, databaseSize: size, counts: repo.counts() }
    },
    'app:integrity': async () => ({ problems: integrityProblems(deps.holder.db) }),

    'window:state': async () => ({ maximized: deps.window.maximized() }),
    'window:control': async (i) => { deps.window[i.action]() },

    'profiles:list': async (i) => repo.listProfiles(i.query),
    'profiles:get': async (i) => repo.getProfile(i.id),
    'profiles:create': async (i) => repo.insertProfile(i),
    'profiles:update': async (i) => repo.updateProfile(i.id, i.data),
    'profiles:delete': async (i) => repo.deleteProfile(i.id),

    'kundali:get': async (i) => vedicBundle(i.profileId),
    'lalkitab:get': async (i) => lalKitabBundle(i.profileId),
    'lalkitab:varshphal': async (i) => lalKitabYear(i.profileId, i.runningYear),
    'varshphal:tajika': async (i) => tajika(i.profileId, i.age),

    'matching:run': async (i) => {
      const [groom, bride] = [repo.getProfile(i.groomId), repo.getProfile(i.brideId)]
      const cfg = calcConfig(repo.getSettings())
      const [g, b] = [await chartFor(groom, cfg), await chartFor(bride, cfg)]
      const result = await timed('Matching', `${groom.name} and ${bride.name}`, groom.id, () => deps.calc('match', { groom: g.raw, bride: b.raw }))
      return matchView(repo.saveMatch(groom.id, bride.id, hash('match', cfg, birthKey(groom), birthKey(bride)), result.total, result))
    },
    'matching:list': async () => repo.listMatches(),
    'matching:delete': async (i) => repo.deleteMatch(i.id),

    /** Live positions for the default place. Not stored, because they are out of date within minutes. */
    'sky:now': async (): Promise<RawChart> => {
      const s = repo.getSettings()
      return deps.calc('sky', { utc: Date.now(), loc: { latitude: s.place.latitude, longitude: s.place.longitude }, cfg: calcConfig(s) })
    },

    'panchang:day': async (i): Promise<Panchang> => {
      const cfg = panchangConfig(repo.getSettings())
      const { timezone, latitude, longitude } = i.place
      const loc = { latitude, longitude }
      const h = hash('panchang', cfg, i.date, timezone, loc)
      const hit = repo.findPanchang<Panchang>(h)
      if (hit) return hit
      const r = await deps.calc('panchang', { date: i.date, timezone, loc, cfg })
      if (!r.ok) throw new AppError('CALCULATION', r.reason)
      repo.savePanchang(h, i.date, r.value)
      return r.value
    },
    'rashifal:day': async (i): Promise<Rashifal> => {
      const s = repo.getSettings()
      const { timezone, latitude, longitude } = i.place
      const task = { date: i.date, timezone, loc: { latitude, longitude }, cfg: calcConfig(s), panchang: panchangConfig(s) }
      return cached(hash('rashifal', task), () => deps.calc('rashifal', task))
    },
    'panchang:month': async (i): Promise<CalendarDay[]> => {
      const cfg = panchangConfig(repo.getSettings())
      const { timezone, latitude, longitude } = i.place
      const task = { calendar: i.calendar, year: i.year, month: i.month, timezone, loc: { latitude, longitude }, cfg }
      return cached(hash('month', task), () => deps.calc('panchangMonth', task))
    },

    'places:countries': async () => deps.calc('countries', { file: deps.placesFile }),
    /** The nearest listed place is returned, never the exact position. */
    'places:current': async (): Promise<Place> => {
      const found = await deps.calc('nearest', { file: deps.placesFile, ...(await deps.position()) })
      if (!found) throw new AppError('LOCATION', 'No listed place is near the current location. Please choose the place in Settings.')
      const { placeName, latitude, longitude, timezone } = found
      return { placeName, latitude, longitude, timezone }
    },
    'places:search': async (i) => deps.calc('places', { file: deps.placesFile, ...i }),

    'reports:generate': async (i) => {
      const R = await import('@engine/report')
      const s = repo.getSettings()
      let doc: { title: string; html: string }
      let ids: { profileId: string | null; matchId: string | null }
      if (i.kind === 'matching') {
        const m = await matchView(i.matchId)
        doc = R.matchingReport(m)
        ids = { profileId: null, matchId: m.id }
      } else {
        ids = { profileId: i.profileId, matchId: null }
        if (i.kind === 'kundali') doc = R.kundaliReport({ ...(await vedicBundle(i.profileId)), style: s.chartStyle })
        else if (i.kind === 'lalkitab') doc = R.lalKitabReport(await lalKitabBundle(i.profileId))
        else doc = R.varshphalReport({ ...(await tajika(i.profileId, i.age)), style: s.chartStyle })
      }
      return repo.saveReport({ ...ids, kind: i.kind, title: doc.title, pdf: await deps.renderPdf(doc.html) })
    },
    'reports:list': async () => repo.listReports(),
    'reports:save': async (i) => {
      const r = repo.getReport(i.id)
      const path = await deps.dialogs.save('Save report', `${safeName(r.title)}.pdf`, [{ name: 'PDF document', extensions: ['pdf'] }])
      if (path) writeAtomic(path, r.pdf)
      return { path }
    },
    'reports:delete': async (i) => repo.deleteReport(i.id),

    'rulesets:list': async () => {
      const active = await activeRuleSet()
      return repo.listRuleSets().map((r) => ({ ...r, active: r.id === active }))
    },
    'rulesets:activate': async (i) => {
      if (repo.ruleSetVersion(i.id) === null) throw new AppError('NOT_FOUND', 'The rule set was not found.')
      repo.updateSettings({ lalKitabRuleSet: i.id })
    },
    'rulesets:import': async () => {
      const path = await deps.dialogs.open('Import a Lal Kitab rule set', JSON_FILTER)
      if (!path) return { imported: null }
      const parsed = ruleSetSchema.safeParse(readJson(path))
      if (!parsed.success) throw new AppError('VALIDATION', `This rule set is not valid. ${z.prettifyError(parsed.error).slice(0, 400)}`)
      if (parsed.data.id === BUILTIN) throw new AppError('CONFLICT', `Change the "id" first: "${BUILTIN}" is reserved for the built-in rules.`)
      repo.saveRuleSet(parsed.data, false)
      return { imported: parsed.data.name }
    },
    'rulesets:exportTemplate': async (i) => {
      await activeRuleSet()
      return exportFile('Export rule set', `lal-kitab-${i.id}`, fullRuleSet(i.id))
    },
    'rulesets:delete': async (i) => {
      repo.deleteRuleSet(i.id)
      if (repo.getSettings().lalKitabRuleSet === i.id) repo.updateSettings({ lalKitabRuleSet: BUILTIN })
    },

    'settings:get': async () => repo.getSettings(),
    'settings:update': async (i) => {
      if (i.ask === false) assistant.stop()
      return repo.updateSettings(i)
    },
    'history:list': async () => repo.listHistory(),
    'history:clear': async () => repo.clearHistory(),

    'backup:create': async (i) => {
      const path = await deps.dialogs.save('Save backup', `Kundriva-backup-${today()}.kundriva`, BACKUP_FILTER)
      if (path) await deps.backup.create(path, i.passphrase)
      return { path }
    },
    'backup:restore': async (i) => {
      const path = await deps.dialogs.open('Restore from backup', BACKUP_FILTER)
      if (!path) return { restored: false, safetyCopy: null }
      const { safetyCopy } = await deps.backup.restore(path, i.passphrase)
      memo.clear()
      return { restored: true, safetyCopy }
    },
    'backup:auto': async () => deps.backup.auto(repo.getSettings().autoBackupKeep),
    'backup:listAuto': async () => deps.backup.listAuto(),

    'ai:status': async () => assistant.status(),
    'ai:choose': async () => {
      const path = await deps.dialogs.open('Choose the model file', [{ name: 'Model', extensions: ['gguf'] }])
      if (path) await assistant.choose(path)
      return { chosen: !!path }
    },
    'ai:understand': async (i) => assistant.understand(i.question),
    'ai:explain': async (i) => ({ text: await assistant.explain(i.question, i.facts) }),
    'ai:cancel': async () => assistant.cancel(),

    'data:exportAll': async () =>
      exportFile('Export all data', `Kundriva-export-${today()}`, {
        ...envelope(), profiles: repo.listProfiles(), settings: repo.getSettings(),
        ruleSets: repo.listRuleSets().filter((r) => !r.builtin).map((r) => fullRuleSet(r.id)),
      }),
    'data:exportProfile': async (i) => {
      const b = await vedicBundle(i.profileId)
      return exportFile('Export Kundali', `${b.profile.name} Kundali`, { ...envelope(), profiles: [b.profile], kundali: { ayanamsa: b.ayanamsa, nodeType: b.nodeType, ...b.raw } })
    },
    'data:import': async () => {
      const path = await deps.dialogs.open('Import data', JSON_FILTER)
      if (!path) return null
      const parsed = exportSchema.safeParse(readJson(path))
      if (!parsed.success) throw new AppError('VALIDATION', `This is not a valid Kundriva export. ${z.prettifyError(parsed.error).slice(0, 400)}`)
      const { profiles, ruleSets = [] } = parsed.data
      const fresh = profiles.filter((p) => !repo.hasProfile(p.id))
      repo.transaction(() => {
        for (const { id, createdAt, updatedAt: _, ...input } of fresh) repo.insertProfile(input, id, createdAt)
      })
      for (const r of ruleSets) if (r.id !== BUILTIN) repo.saveRuleSet(r, false)
      return { imported: fresh.length, skipped: profiles.length - fresh.length }
    },
    'data:deleteAll': async (_confirmed) => {
      assistant.stop()
      deps.holder.close()
      removeDatabaseFiles(deps.holder.path)
      deps.backup.deleteAll()
      deps.holder.reopen()
      memo.clear()
      await deps.clearBrowserData()
    },
  } satisfies { [C in Channel]: (input: Inputs[C]) => Promise<unknown> }

  return handlers
}

export type Handlers = ReturnType<typeof createHandlers>
export type Outputs = { [C in Channel]: Awaited<ReturnType<Handlers[C]>> }
export type { Place }
