import { outside, type Panchang } from '@engine/panchang'
import type { Graha } from '@engine/astro/ephemeris'
import type { SignReading } from '@engine/rashifal'
import type { DashaPeriod } from '@engine/dasha/vimshottari'
import { NAMES, type Lang } from '@engine/i18n/names'
import { GRAHA_NAMES, SIGNS, SIGNS_EN } from '@engine/names'
import { toLocal } from '@engine/astro/time'

/** Results in everyday words, for the voice and for the "In simple words" notes. The traditional name always follows. */

const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** 1:38 PM is easier to follow by ear than 13:38. */
export const clock = (ms: number, tz: string) => { const { hour, minute } = toLocal(ms, tz); return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}` }
export const dayOf = (ms: number, tz: string) => { const { day, month } = toLocal(ms, tz); return `${day} ${MONTHS[month - 1]}` }
export const monthOf = (ms: number, tz: string) => { const { month, year } = toLocal(ms, tz); return `${MONTHS[month - 1]} ${year}` }

export const sign = (i: number) => `${SIGNS_EN[i]}, called ${SIGNS[i]}`
/** "Jupiter, or Guru". Rahu and Ketu have no other common name. */
export const planet = (g: Graha) => (GRAHA_NAMES[g] === g ? g : `${g}, or ${GRAHA_NAMES[g]}`)

/** `index` runs from 0, the day after new moon, to 29, the new moon. */
export function tithi(index: number, name: string): string {
  if (index === 14) return `the full moon day, called ${name}`
  if (index === 29) return `the new moon day, called ${name}`
  return `the ${NTH[index % 15]} lunar day after the ${index < 15 ? 'new' : 'full'} moon, called ${name}`
}

export function rahuKaal(p: Pick<Panchang, 'rahuKaal' | 'timezone'>, now: number | null): string {
  const [from, to] = [clock(p.rahuKaal.start, p.timezone), clock(p.rahuKaal.end, p.timezone)]
  if (now !== null && now >= p.rahuKaal.end) return `Rahu Kaal is over for today. It was from ${from} to ${to}.`
  if (now !== null && now >= p.rahuKaal.start) return `Rahu Kaal is running now, until ${to}. By tradition, new work waits until it ends.`
  return `Rahu Kaal is from ${from} to ${to}. By tradition, new work is not started in that time.`
}

/** On some weekdays Rahu Kaal covers a part of Abhijit Muhurta. Then only the clear part counts as good. */
export function goodTimeLine(p: Pick<Panchang, 'abhijit' | 'rahuKaal' | 'timezone'>, day = 'Today'): string {
  const span = (x: { start: number; end: number }) => `from ${clock(x.start, p.timezone)} to ${clock(x.end, p.timezone)}`
  // Less than a minute would read as the same time twice.
  const clear = outside(p.abhijit, p.rahuKaal).filter((x) => x.end - x.start >= 60_000)
  if (clear.length === 1 && clear[0]!.start === p.abhijit.start && clear[0]!.end === p.abhijit.end) return `${day}, a good time by tradition is Abhijit Muhurta, ${span(p.abhijit)}.`
  if (!clear.length) return `${day}, Rahu Kaal covers all of Abhijit Muhurta, so it gives no good time.`
  return `${day}, a good time by tradition is ${clear.map(span).join(' and ')}. That is the part of Abhijit Muhurta outside Rahu Kaal.`
}

/** Tithi and nakshatra change during the day, so each is given with its end. */
export const tithiLine = (p: Panchang, day = 'Today') => `${day} starts on ${tithi(p.tithi[0]!.index, p.tithi[0]!.name)}. It lasts until ${until(p.tithi[0]!.end, p)}.`
export const starLine = (p: Panchang, day = 'Today') => `${day} starts with the Moon in the star group, or nakshatra, ${p.nakshatra[0]!.name}, until ${until(p.nakshatra[0]!.end, p)}.`
const until = (ms: number, p: Panchang) => `${clock(ms, p.timezone)}${ms >= p.nextSunrise || toLocal(ms, p.timezone).day !== Number(p.date.slice(8)) ? ` on ${dayOf(ms, p.timezone)}` : ''}`

export const dayLine = (p: Panchang, now: number | null) =>
  `${p.vara.english} starts on ${tithi(p.tithi[0]!.index, p.tithi[0]!.name)}. The Moon is in the star group ${p.nakshatra[0]!.name}. ${rahuKaal(p, now)}`

export const birthLine = (k: { ascendantSign: number; moonSign: number; star: string }) =>
  `The rising sign is ${sign(k.ascendantSign)}. By tradition it describes the person and their outlook. The Moon, which stands for the mind and feelings, is in ${sign(k.moonSign)}. The birth star is ${k.star}.`

/** The same line in the language of the Kundali, to be read. The voice speaks English. */
export function birthLineIn(lang: Lang, k: { ascendantSign: number; moonSign: number; star: number }): string {
  const { signs, nakshatras } = NAMES[lang]
  const [rising, moon, star] = [signs[k.ascendantSign]!, signs[k.moonSign]!, nakshatras[k.star]!]
  if (lang === 'hi') return `लग्न राशि ${rising} है। परंपरा में यह व्यक्ति और उसके दृष्टिकोण को दर्शाती है। चंद्र, जो मन और भावनाओं का प्रतीक है, ${moon} राशि में है। जन्म नक्षत्र ${star} है।`
  if (lang === 'te') return `లగ్న రాశి ${rising}. సంప్రదాయం ప్రకారం ఇది వ్యక్తిని, వారి దృక్పథాన్ని తెలుపుతుంది. మనస్సుకు, భావాలకు ప్రతీక అయిన చంద్రుని రాశి ${moon}. జన్మ నక్షత్రం ${star}.`
  return birthLine({ ...k, star })
}

export function periodLine([maha, antar]: DashaPeriod[], tz: string): string | null {
  if (!maha) return null
  return `The main life period now belongs to ${planet(maha.lord)}, until ${monthOf(maha.end, tz)}.${antar ? ` The smaller period inside it belongs to ${planet(antar.lord)}, until ${monthOf(antar.end, tz)}.` : ''}`
}

export const matchLine = (a: string, b: string, total: number) =>
  `${a} and ${b} score ${total} out of 36. ${total >= 18 ? 'That meets' : 'That is below'} the traditional minimum of 18. The score compares only their Moon signs and birth stars.`

export const nameMatchLine = (a: string, b: string, total: number) =>
  `${a} and ${b} score ${total} out of 36 by their names. ${total >= 18 ? 'That meets' : 'That is below'} the traditional minimum of 18. The first syllable of each name stands for a Moon sign and a star.`

export const scoreWord = (score: number) => ['A day to go slowly', 'A day for care', 'A mixed day', 'A good day', 'A very good day'][score - 1]!
export const rashifalLine = (r: SignReading, day = 'Today') =>
  `${day} for ${sign(r.sign)}: ${scoreWord(r.score).toLowerCase()}. ${r.summary} ${r.areas.map((a) => a.text).join(' ')}`
