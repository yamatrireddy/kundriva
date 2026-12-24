import type { Understood } from '@shared/ai'
import type { Profile } from '@shared/contracts'
import { addDays, localToUtc } from '@engine/astro/time'
import { activeDasha } from '@engine/dasha/vimshottari'
import { matchKundalis, type KundaliMatch } from '@engine/matching/ashtakoota'
import { GRAHA_NAMES, NAKSHATRAS, SIGNS, SIGNS_EN } from '@engine/names'
import type { Panchang } from '@engine/panchang'
import { buildKundali } from '@engine/vedic/kundali'
import { call } from './api'
import { todayIn } from './format'
import { birthLine, clock, dayOf, goodTimeLine, matchLine, periodLine, rashifalLine, starLine, tithiLine } from './plain'
import { useApp } from './store'

/** Either facts from the calculations, for the model to put into words, or a fixed reply that needs no model. */
export type Reply = { title: string; facts: string[] } | { say: string }

const CARE = 'I am sorry that things are so hard. Please talk to someone you trust now, or call a helpline. In India, Tele-MANAS is free at any hour on 14416. If there is danger, call the emergency number, 112.'
export const REFUSED = 'Kundriva does not predict death, illness, pregnancy, court cases, elections, lotteries or investments. Please ask someone qualified.'
const OTHER = 'I can answer about good times, tithi, nakshatra, sunrise and sunset, the rashifal, Dasha, birth charts and Kundali matching.'

/** Replies that must not depend on what the model makes of a question. */
export function fixedReply(question: string): string | null {
  const q = question.toLowerCase()
  if (/\b(suicid\w*|kill (myself|me)|end my life|want to die|harm myself|hurt myself)\b/.test(q)) return CARE
  if (/\b(die|dies|dying|death|dead|lifespan|(have|got|get|getting|cure|from|of) cancer|disease|tumou?r|pregnan\w*|miscarriage|lawsuit|court case|lottery|stocks?|shares? (to|should|will)|crypto\w*|bitcoin|mutual funds?)\b/.test(q)) return REFUSED
  return null
}

/** The time of day named in a question, as HH:MM. */
export function timeIn(question: string): string | null {
  const q = question.toLowerCase()
  const twelve = /\b(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*([ap])\.?m\b/.exec(q)
  if (twelve) return `${String((Number(twelve[1]) % 12) + (twelve[3] === 'p' ? 12 : 0)).padStart(2, '0')}:${twelve[2] ?? '00'}`
  const full = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(q)
  if (full) return `${full[1]!.padStart(2, '0')}:${full[2]}`
  return /\bnoon\b/.test(q) ? '12:00' : null
}

/** The day a question is about. Any date other than today and tomorrow is `other`. */
export function dayIn(question: string): 'today' | 'tomorrow' | 'other' {
  const q = question.toLowerCase()
  if (/\b(yesterday|day (after|before)|(sun|mon|tues|wednes|thurs|fri|satur)days?|january|february|march|april|june|july|august|september|october|november|december|(jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec) \d+|\d+(st|nd|rd|th)|in \d+ (days?|weeks?|months?|years?)|(next|last|this|coming) (week|weekend|month|year)|in may|may \d+|\d+ may)\b|\d{1,4}[-/]\d{1,2}[-/]\d{1,4}/.test(q)) return 'other'
  return /\b(tomorrow|tmrw)\b/.test(q) ? 'tomorrow' : 'today'
}

/** The zodiac sign named in a question, in English or Sanskrit, or -1. */
export function signIn(question: string): number {
  return SIGNS_EN.findIndex((s, i) => new RegExp(`\\b(${s}|${SIGNS[i]})s?\\b`, 'i').test(question))
}

const words = (s: string) => s.replace(/['’]s\b/g, '').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
const list = (s: string) => s.trim().split(/\s+/)
/** Words that do not name anyone. A question with none but these is about the selected person. */
const USUAL = new Set([
  ...list(`a about and are as at be been being birth can chart charts current currently dasha dashas mahadasha antardasha mahadashas do does end ends ending explain for from get give going has have how in is it its kundali kundalis kundli horoscope
    janma jathakam lagna life like long lord main major match matching matches marriage moon sign signs nakshatra now of on or period periods person planet planetary planets please rashi rashifal read reading rising ascendant ruling rule rules running run
    say says show smaller star start starts started sub tell than that the their them there these this to today tomorrow until what when which who whose will with would you good bad day days time compatible compatibility score guna milan gun
    between other each marry weak strong points point vedic astrology vimshottari next after change changes`),
  ...[...SIGNS, ...SIGNS_EN, ...Object.keys(GRAHA_NAMES), ...Object.values(GRAHA_NAMES), ...NAKSHATRAS].flatMap((s) => list(s.toLowerCase())),
])
const ME = /\b(i|me|my|mine|myself)\b/i
/** Names that are also words in a question count only when they are written as a name. */
const COMMON = new Set([...USUAL, ...list('may mark grace hope art joy sunny chance')])
const UNSURE = 'I did not find a saved person in this question. Please use the name as it is saved, or ask about “my” chart for the selected person.'

/** Finds the saved people named in a question. It asks instead of guessing when a name is not saved. */
export function findPeople(question: string, profiles: Profile[]): { people: Profile[] } | { say: string } {
  const plain = ` ${words(question).join(' ').toLowerCase()} `
  const asName = (first: string) => new RegExp(`\\b${first}['’]s\\b|(?<=\\S\\s+)\\b${first[0]!.toUpperCase()}${first.slice(1)}\\b`).test(question)
  const found = profiles.flatMap((p) => {
    const parts = words(p.name.toLowerCase()), first = parts[0], full = parts.join(' ')
    if (!first) return []
    if (plain.includes(` ${full} `) && (parts.length > 1 || !COMMON.has(first))) return [{ p, first, exact: true, pos: plain.indexOf(` ${full} `) }]
    if (!plain.includes(` ${first} `) || (COMMON.has(first) && !asName(first))) return []
    return [{ p, first, exact: parts.length === 1, pos: plain.indexOf(` ${first} `) }]
  }).sort((a, b) => a.pos - b.pos)
  const people: Profile[] = []
  for (const first of new Set(found.map((f) => f.first))) {
    const same = found.filter((f) => f.first === first), exact = same.filter((f) => f.exact)
    const best = exact.length ? exact : same
    if (best.length > 1) return { say: `More than one saved person fits the name ${words(best[0]!.p.name)[0]}. Please use the full name, or rename one of them.` }
    people.push(best[0]!.p)
  }
  const known = new Set([...USUAL, ...people.flatMap((p) => words(p.name.toLowerCase()))])
  // Written like a name: with a capital inside the sentence, or with 's.
  const unknown = [...question.matchAll(/(?<=\S\s+)\p{Lu}[\p{L}\p{M}]+|[\p{L}\p{M}]+(?=['’]s\b)/gu)].map((m) => m[0]).find((w) => !known.has(w.toLowerCase()))
  if (unknown) return { say: /^\p{Lu}/u.test(unknown) ? `No saved person is called ${unknown}. Add their birth details first, with New Kundali, or check the spelling.` : UNSURE }
  if (!people.length && !ME.test(question) && words(question).some((w) => !known.has(w.toLowerCase()))) return { say: UNSURE }
  return { people }
}

/** The result of the match as sentences, with the weak points already named. */
export function matchFacts(groom: string, bride: string, m: KundaliMatch): string[] {
  const list = (ks: KundaliMatch['kootas']) => ks.map((k) => `${k.name} (${k.about.toLowerCase()}), ${k.score} of ${k.max}`).join('; ')
  const weak = m.kootas.filter((k) => k.score < k.max / 2), strong = m.kootas.filter((k) => k.score === k.max)
  return [
    matchLine(groom, bride, m.total),
    weak.length ? `The weak points are: ${list(weak)}.` : 'No point of the match is weak.',
    ...(strong.length ? [`The strong points, with full marks, are: ${strong.map((k) => k.name).join(', ')}.`] : []),
    ...m.notes, m.mangal.summary,
  ]
}

/** What tradition says of one moment, so that the model does not have to compare times. */
export function momentLine(p: Pick<Panchang, 'rahuKaal' | 'abhijit' | 'timezone'>, ms: number): string {
  const inside = (x: { start: number; end: number }) => ms >= x.start && ms < x.end
  const t = clock(ms, p.timezone)
  if (inside(p.rahuKaal)) return `${t} is inside Rahu Kaal, so by tradition new work is not started at ${t}.`
  return inside(p.abhijit) ? `${t} is inside Abhijit Muhurta and outside Rahu Kaal, so by tradition it is a good time.` : `${t} is outside Rahu Kaal, so tradition does not advise against it. It is also outside Abhijit Muhurta.`
}

export async function factsFor(question: string, u: Understood): Promise<Reply> {
  if (u.topic === 'refuse') return { say: REFUSED }
  if (u.topic === 'other') return { say: OTHER }
  const { settings: { place }, profiles, profileId } = useApp.getState()
  const now = Date.now()

  const personal = u.topic === 'dasha' || u.topic === 'birth_chart' || u.topic === 'matching'
  const sign = signIn(question)
  const found = personal || (u.topic === 'rashifal' && sign < 0) ? findPeople(question, profiles) : { people: [] }
  if ('say' in found) return found
  const selected = profiles.find((p) => p.id === profileId)
  const kundali = async (p: Profile) => { const d = await call('kundali:get', { profileId: p.id }); return { d, k: buildKundali(d.raw) } }

  if (u.topic === 'matching') {
    const both = found.people.length === 1 && selected && selected.id !== found.people[0]!.id && ME.test(question) ? [...found.people, selected] : found.people
    if (both.length !== 2) return { say: 'Please name two saved people, for example “Are Asha and Ravi a good match?”' }
    const groom = both.find((p) => p.gender === 'male'), bride = both.find((p) => p.gender === 'female')
    if (!groom || !bride) return { say: 'The matching needs a groom and a bride. Please choose them on the Kundali Matching screen.' }
    const m = matchKundalis((await kundali(groom)).k, (await kundali(bride)).k, now)
    return { title: `${groom.name} and ${bride.name}`, facts: matchFacts(groom.name, bride.name, m) }
  }
  if (personal) {
    const p = found.people[0] ?? selected
    if (!p) return { say: 'Please add birth details first, with New Kundali.' }
    const { d, k } = await kundali(p)
    const moon = k.planets[1]!
    if (u.topic === 'dasha') return { title: `Dasha of ${p.name}`, facts: [`For ${p.name}: ${periodLine(activeDasha(d.dashas, now, 2), p.timezone) ?? 'no period is running now.'}`] }
    return { title: `Birth chart of ${p.name}`, facts: [`For ${p.name}: ${birthLine({ ascendantSign: k.ascendantSign, moonSign: moon.sign, star: moon.nakshatra })}`] }
  }

  const when = dayIn(question)
  if (when === 'other') return { say: 'I can answer only for today and tomorrow. The Panchang and Rashifal screens show any other day.' }
  const tomorrow = when === 'tomorrow'
  const today = todayIn(place.timezone)
  const date = tomorrow ? addDays(today, 1) : today
  const day = tomorrow ? 'Tomorrow' : 'Today'
  if (u.topic === 'rashifal') {
    const p = sign < 0 ? (found.people[0] ?? selected) : undefined
    if (sign < 0 && !p) return { say: 'Please name a sign, for example “How is today for Leo?”, or add birth details first.' }
    const of = p ? (await kundali(p)).k.planets[1]!.sign : sign
    const all = await call('rashifal:day', { date, place })
    return { title: `Rashifal for ${SIGNS_EN[of]}`, facts: [...(p ? [`The Moon sign of ${p.name} is ${SIGNS_EN[of]}.`] : []), rashifalLine(all.signs[of]!, day)] }
  }
  const p = await call('panchang:day', { date, place })
  const title = `${day}, ${dayOf(p.sunrise, p.timezone)}, in ${place.placeName}`
  const rise = (what: string, ms: number | null) => (ms === null ? `The Moon does not ${what} on this day.` : `Moon${what} is at ${clock(ms, p.timezone)}${toDay(ms, p) ? '' : ` on ${dayOf(ms, p.timezone)}`}.`)
  switch (u.topic) {
    case 'tithi': return { title, facts: [tithiLine(p, day)] }
    case 'nakshatra': return { title, facts: [starLine(p, day)] }
    case 'date': return { title, facts: [`${day} is ${p.vara.english}, ${dayOf(p.sunrise, p.timezone)}.`] }
    case 'sun_moon': return { title, facts: [`${day}, sunrise is at ${clock(p.sunrise, p.timezone)} and sunset is at ${clock(p.sunset, p.timezone)}.`, rise('rise', p.moonrise), rise('set', p.moonset)] }
    default: {
      const time = timeIn(question)
      return { title, facts: [
        ...(time ? [momentLine(p, localToUtc(date, time, p.timezone).ms)] : []),
        goodTimeLine(p, day),
        `${day}, Rahu Kaal is from ${clock(p.rahuKaal.start, p.timezone)} to ${clock(p.rahuKaal.end, p.timezone)}. By tradition, new work is not started during Rahu Kaal.`,
        ...(tomorrow || time ? [] : [`The time now is ${clock(now, p.timezone)}.`, now >= p.abhijit.end ? 'Abhijit Muhurta is over for today.' : '', now >= p.rahuKaal.end ? 'Rahu Kaal is over for today.' : ''].filter(Boolean)),
      ] }
    }
  }
}
const toDay = (ms: number, p: Panchang) => dayOf(ms, p.timezone) === dayOf(p.sunrise, p.timezone)

const NAMED = [...new Set([...SIGNS, ...SIGNS_EN, ...Object.keys(GRAHA_NAMES), ...Object.values(GRAHA_NAMES), ...NAKSHATRAS])]
const marks = (s: string) => (s.match(/\d+(?::\d{2})?(?:\s*[AP]\.?M\b)?/gi) ?? []).map((x) => x.replace(/[\s.]/g, '').toUpperCase())
/** Whether every number, time, sign, planet and star in the answer comes from the facts or the question. It cannot judge the meaning, so the facts are always shown too. */
export function isFaithful(answer: string, facts: string[], question: string): boolean {
  const source = `${facts.join(' ')} ${question}`
  const known = new Set(marks(source))
  const has = (text: string, w: string) => new RegExp(`\\b${w}\\b`, 'i').test(text)
  return answer.length > 0 && marks(answer).every((m) => known.has(m)) && NAMED.every((w) => !new RegExp(`\\b${w}\\b`).test(answer) || has(source, w))
}
