import { z } from 'zod'
import { AYANAMSA_IDS } from '@engine/astro/ayanamsa'
import { isValidTimezone } from '@engine/astro/time'
import { PROVIDER_IDS } from '@engine/astro/sidereal'
import { CALENDARS, LANGUAGES } from '@engine/i18n/names'
import { factsSchema, questionSchema } from './ai'
import type { Channel } from './channels'

const id = z.uuid()
const byId = z.strictObject({ id })
const byProfile = z.strictObject({ profileId: id })
const none = z.undefined()

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date').refine((s) => {
  const t = Date.parse(`${s}T00:00:00Z`)
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s
}, 'This date does not exist').refine((s) => s >= '1800-01-01' && s <= '2100-12-31', 'Use a date from 1800 to 2100')

export const placeSchema = z.strictObject({
  placeName: z.string().trim().min(1, 'Enter a place').max(120),
  latitude: z.number('Enter a latitude').min(-90, 'Between -90 and 90').max(90, 'Between -90 and 90'),
  longitude: z.number('Enter a longitude').min(-180, 'Between -180 and 180').max(180, 'Between -180 and 180'),
  timezone: z.string().max(64).refine(isValidTimezone, 'Use a zone such as Asia/Kolkata or an offset such as +05:30'),
})
export type Place = z.infer<typeof placeSchema>

export const RELATIONS = ['self', 'spouse', 'child', 'parent', 'sibling', 'relative', 'friend', 'other'] as const
export const profileInputSchema = placeSchema.extend({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  relation: z.enum(RELATIONS),
  gender: z.enum(['male', 'female', 'other']),
  birthDate: isoDate,
  birthTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Enter a time'),
  notes: z.string().max(2000),
})
export type ProfileInput = z.infer<typeof profileInputSchema>
export interface Profile extends ProfileInput {
  id: string
  createdAt: number
  updatedAt: number
}

export const settingsSchema = z.strictObject({
  /** Used in the welcome. May be empty. */
  userName: z.string().trim().max(60),
  theme: z.enum(['system', 'light', 'dark']),
  chartStyle: z.enum(['north', 'south']),
  ayanamsa: z.enum(AYANAMSA_IDS),
  nodeType: z.enum(['mean', 'true']),
  dashaYearDays: z.union([z.literal(365.25), z.literal(360)]),
  panchangProvider: z.enum(PROVIDER_IDS),
  monthSystem: z.enum(['amanta', 'purnimanta']),
  yearStart: z.enum(['chaitra', 'kartika']),
  sunrise: z.enum(['upperLimb', 'discCentre']),
  place: placeSchema,
  /** Look for the current place each time the app starts. Choosing a place by hand turns this off. */
  followLocation: z.boolean(),
  /** For Kundali details, their PDF report and the Panchang. */
  language: z.enum(LANGUAGES),
  calendar: z.enum(CALENDARS),
  lalKitabRuleSet: z.string().max(50),
  navCollapsed: z.boolean(),
  /** Speak screens and results with a voice installed on this computer. */
  voice: z.boolean(),
  /** Empty chooses one automatically. */
  voiceName: z.string().max(200),
  voiceRate: z.union([z.literal(0.9), z.literal(1), z.literal(1.15)]),
  sounds: z.boolean(),
  /** Voice commands: never, after the button, or always after the wake word. The microphone is refused while this is off. */
  listen: z.enum(['off', 'button', 'wake']),
  startScreen: z.boolean(),
  /** Typed questions, answered with a local model that the user supplies. */
  ask: z.boolean(),
  autoBackup: z.boolean(),
  autoBackupKeep: z.number().int().min(1).max(30),
})
export type Settings = z.infer<typeof settingsSchema>
export const DEFAULT_SETTINGS: Settings = {
  userName: 'Yamatri',
  theme: 'dark', chartStyle: 'north', ayanamsa: 'lahiri', nodeType: 'mean', dashaYearDays: 365.25,
  panchangProvider: 'astronomy-engine', monthSystem: 'purnimanta', yearStart: 'chaitra', sunrise: 'upperLimb',
  place: { placeName: 'New Delhi, India', latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata' },
  followLocation: true, language: 'en', calendar: 'hindu',
  lalKitabRuleSet: 'kundriva-condensed', navCollapsed: false, voice: true, voiceName: '', voiceRate: 1, sounds: true, listen: 'button', startScreen: true, ask: false, autoBackup: true, autoBackupKeep: 7,
}

export const REPORT_KINDS = ['kundali', 'lalkitab', 'varshphal', 'matching'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]
const age = z.number().int().min(0).max(119)
const passphrase = z.string().min(8, 'Use at least 8 characters').max(256)

export const inputSchemas = {
  'app:info': none,
  'app:integrity': none,
  'window:state': none,
  'window:control': z.strictObject({ action: z.enum(['minimize', 'toggleMaximize', 'close']) }),
  'profiles:list': z.strictObject({ query: z.string().max(120).optional() }),
  'profiles:get': byId,
  'profiles:create': profileInputSchema,
  'profiles:update': z.strictObject({ id, data: profileInputSchema }),
  'profiles:delete': byId,
  'kundali:get': byProfile,
  'lalkitab:get': byProfile,
  'lalkitab:varshphal': z.strictObject({ profileId: id, runningYear: z.number().int().min(1).max(120) }),
  'varshphal:tajika': z.strictObject({ profileId: id, age }),
  'matching:run': z.strictObject({ groomId: id, brideId: id }).refine((v) => v.groomId !== v.brideId, 'Choose two different profiles'),
  'matching:list': none,
  'matching:delete': byId,
  'panchang:day': z.strictObject({ date: isoDate, place: placeSchema }),
  'panchang:month': z.strictObject({ year: z.number().int().min(1800).max(2100), month: z.number().int().min(1).max(12), place: placeSchema, calendar: z.enum(CALENDARS) }),
  'sky:now': none,
  'rashifal:day': z.strictObject({ date: isoDate, place: placeSchema }),
  'places:countries': none,
  'places:current': none,
  'places:search': z.strictObject({ query: z.string().max(120), country: z.string().regex(/^[A-Z]{2}$/).optional() }),
  'reports:generate': z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('kundali'), profileId: id }),
    z.strictObject({ kind: z.literal('lalkitab'), profileId: id }),
    z.strictObject({ kind: z.literal('varshphal'), profileId: id, age }),
    z.strictObject({ kind: z.literal('matching'), matchId: id }),
  ]),
  'reports:list': none,
  'reports:save': byId,
  'reports:delete': byId,
  'rulesets:list': none,
  'rulesets:activate': z.strictObject({ id: z.string().max(50) }),
  'rulesets:import': none,
  'rulesets:exportTemplate': z.strictObject({ id: z.string().max(50) }),
  'rulesets:delete': z.strictObject({ id: z.string().max(50) }),
  'settings:get': none,
  'settings:update': settingsSchema.partial(),
  'history:list': none,
  'history:clear': none,
  'backup:create': z.strictObject({ passphrase: passphrase.optional() }),
  'backup:restore': z.strictObject({ passphrase: z.string().max(256).optional() }),
  'backup:auto': none,
  'backup:listAuto': none,
  'ai:status': none,
  'ai:choose': none,
  'ai:understand': z.strictObject({ question: questionSchema }),
  'ai:explain': z.strictObject({ question: questionSchema, facts: factsSchema }),
  'ai:cancel': none,
  'data:exportAll': none,
  'data:exportProfile': byProfile,
  'data:import': none,
  'data:deleteAll': z.strictObject({ confirm: z.literal('DELETE') }),
} satisfies Record<Channel, z.ZodType>

export type Inputs = { [C in Channel]: z.infer<(typeof inputSchemas)[C]> }
export type ErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'CALCULATION' | 'BACKUP' | 'PASSPHRASE' | 'LOCATION' | 'AI' | 'INTERNAL'
export type Result<T> = { ok: true; data: T } | { ok: false; error: { code: ErrorCode; message: string } }

export const EXPORT_FORMAT = 'kundriva-export'
