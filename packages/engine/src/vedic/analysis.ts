import { DAY_MS, norm360, signOf } from '../astro/math'
import type { Graha } from '../astro/ephemeris'
import type { AyanamsaId } from '../astro/ayanamsa'
import { siderealBody } from '../astro/sidereal'
import { chartProvider } from '../config'
import { GRAHA_NAMES, nakshatraOf, NAKSHATRAS, SIGN_LORDS, SIGNS } from '../names'
import { countHouse, planetIn, type Kundali } from './kundali'
import { ASPECTS, BHAVA, KARAKA } from './tables'

export interface Finding {
  id: string
  name: string
  present: boolean
  detail: string
  /** Traditional mitigating factors found in this chart. */
  mitigations: string[]
}
export interface PlanetReading {
  graha: Graha
  text: string
}
export interface VedicAnalysis {
  readings: PlanetReading[]
  yogas: Finding[]
  doshas: Finding[]
}

const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const KENDRA = [1, 4, 7, 10]
const MANGAL_HOUSES = [1, 2, 4, 7, 8, 12]
const KAAL_SARP = ['Anant', 'Kulik', 'Vasuki', 'Shankhpal', 'Padma', 'Mahapadma', 'Takshak', 'Karkotak', 'Shankhachud', 'Ghatak', 'Vishdhar', 'Sheshnag']

export function aspectsSign(k: Kundali, from: Graha, sign: number): boolean {
  return (ASPECTS[from] ?? [7]).includes(countHouse(planetIn(k, from).sign, sign))
}

export function mangalDosha(k: Kundali): Finding {
  const mars = planetIn(k, 'Mars')
  const refs = [['Lagna', k.ascendantSign], ['Chandra', planetIn(k, 'Moon').sign], ['Shukra', planetIn(k, 'Venus').sign]] as const
  const hits = refs.map(([label, sign]) => ({ label, house: countHouse(sign, mars.sign) })).filter((h) => MANGAL_HOUSES.includes(h.house))
  const mitigations: string[] = []
  if (mars.dignity === 'own' || mars.dignity === 'moolatrikona' || mars.dignity === 'exalted') mitigations.push(`Mangal is ${mars.dignity === 'exalted' ? 'exalted' : 'in its own sign'}`)
  if (planetIn(k, 'Jupiter').sign === mars.sign) mitigations.push('Mangal is joined by Guru')
  else if (aspectsSign(k, 'Jupiter', mars.sign)) mitigations.push('Mangal is aspected by Guru')
  const present = hits.length > 0
  return {
    id: 'mangal', name: 'Mangal Dosha', present,
    detail: present
      ? `Mangal falls in the ${hits.map((h) => `${ordinal(h.house)} from ${h.label === 'Lagna' ? 'the Lagna' : h.label}`).join(', ')}.${hits.some((h) => h.label === 'Lagna') ? '' : ' It does not arise from the Lagna, which most authorities weigh highest.'}`
      : 'Mangal is outside houses 1, 2, 4, 7, 8 and 12 from the Lagna, Chandra and Shukra.',
    mitigations: present ? mitigations : [],
  }
}

function kaalSarp(k: Kundali): Finding {
  const rahu = planetIn(k, 'Rahu')
  const arcs = k.planets.filter((p) => p.graha !== 'Rahu' && p.graha !== 'Ketu').map((p) => norm360(p.longitude - rahu.longitude))
  const present = arcs.every((a) => a < 180) || arcs.every((a) => a > 180)
  return {
    id: 'kaalsarp', name: 'Kaal Sarp Dosha', present, mitigations: [],
    detail: present ? `All seven planets lie on one side of the Rahu-Ketu axis (${KAAL_SARP[rahu.house - 1]} type).` : 'Planets lie on both sides of the Rahu-Ketu axis.',
  }
}

export function analyseVedic(k: Kundali): VedicAnalysis {
  const P = (g: Graha) => planetIn(k, g)
  const moon = P('Moon')
  const fromMoon = (g: Graha) => countHouse(moon.sign, P(g).sign)
  const y = (id: string, name: string, present: boolean, detail: string): Finding => ({ id, name, present, detail, mitigations: [] })

  const mahapurusha = ([['Mars', 'Ruchaka'], ['Mercury', 'Bhadra'], ['Jupiter', 'Hamsa'], ['Venus', 'Malavya'], ['Saturn', 'Shasha']] as const).map(([g, name]) => {
    const p = P(g)
    return y(name.toLowerCase(), `${name} Yoga`, KENDRA.includes(p.house) && p.dignity !== null && p.dignity !== 'debilitated',
      `${GRAHA_NAMES[g]} is in the ${ordinal(p.house)} house in ${SIGNS[p.sign]}. This yoga needs it in its own or exaltation sign in a kendra.`)
  })
  const flanks = k.planets.filter((p) => !['Sun', 'Moon', 'Rahu', 'Ketu'].includes(p.graha) && [2, 12].includes(countHouse(moon.sign, p.sign)))
  const node = (['Rahu', 'Ketu'] as const)
  const eclipsed = (['Sun', 'Moon'] as const).filter((g) => node.some((n) => P(n).sign === P(g).sign))
  const gandmool = [0, 8, 9, 17, 18, 26].includes(nakshatraOf(moon.longitude))

  return {
    readings: k.planets.map((p) => {
      const [bhava, topic] = BHAVA[p.house - 1]!
      const state = [
        p.dignity === 'exalted' ? 'exalted, so its results come strongly' : p.dignity === 'debilitated' ? 'debilitated, so its results ask for extra effort'
          : p.dignity ? 'in its own sign, so it acts with confidence' : null,
        p.retrograde ? 'retrograde, turning its energy inward' : null,
        p.combust ? 'combust, overshadowed by Surya' : null,
      ].filter(Boolean)
      const dispositor = SIGN_LORDS[p.sign]!
      return {
        graha: p.graha,
        text: `${GRAHA_NAMES[p.graha]} signifies ${KARAKA[p.graha]}. In the ${ordinal(p.house)} house (${bhava} bhava) it works through ${topic}.` +
          `${state.length ? ` It is ${state.join('; ')}.` : ''}${dispositor === p.graha ? '' : ` Its dispositor is ${GRAHA_NAMES[dispositor]}, in the ${ordinal(P(dispositor).house)} house.`}`,
      }
    }),
    yogas: [
      y('gajakesari', 'Gajakesari Yoga', KENDRA.includes(fromMoon('Jupiter')), `Guru is in the ${ordinal(fromMoon('Jupiter'))} from Chandra. A kendra (1, 4, 7, 10) forms this yoga.`),
      y('budhaditya', 'Budhaditya Yoga', P('Sun').sign === P('Mercury').sign, P('Sun').sign === P('Mercury').sign ? `Surya and Budha join in ${SIGNS[P('Sun').sign]}${P('Mercury').combust ? ', though Budha is combust' : ''}.` : 'Surya and Budha are in different signs.'),
      y('chandramangal', 'Chandra-Mangal Yoga', [1, 7].includes(fromMoon('Mars')), `Mangal is in the ${ordinal(fromMoon('Mars'))} from Chandra. Conjunction or opposition forms this yoga.`),
      ...mahapurusha,
      y('kemadruma', 'Kemadruma Yoga', flanks.length === 0, flanks.length ? `Chandra is not isolated: ${flanks.map((p) => GRAHA_NAMES[p.graha]).join(', ')} in the 2nd or 12th from it.` : 'No planet other than Surya and the nodes is in the 2nd or 12th from Chandra.'),
    ],
    doshas: [
      mangalDosha(k), kaalSarp(k),
      y('grahan', 'Grahan Dosha', eclipsed.length > 0, eclipsed.length ? `${eclipsed.map((g) => GRAHA_NAMES[g]).join(' and ')} shares a sign with a lunar node.` : 'Neither Surya nor Chandra shares a sign with Rahu or Ketu.'),
      y('gandmool', 'Gand Mool Nakshatra', gandmool, `Chandra is in ${NAKSHATRAS[nakshatraOf(moon.longitude)]}.`),
    ],
  }
}

export interface SadeSatiPhase {
  phase: 'Rising (12th from Moon)' | 'Peak (over the Moon)' | 'Setting (2nd from Moon)'
  start: number
  end: number
}

/** Saturn's transits through the 12th, 1st and 2nd signs from the natal Moon. */
export function sadeSati(moonSign: number, from: number, to: number, id: AyanamsaId): SadeSatiPhase[] {
  const phaseAt = (t: number): SadeSatiPhase['phase'] | null => {
    const h = countHouse(moonSign, signOf(siderealBody(chartProvider, 'Saturn', t, id)))
    return h === 12 ? 'Rising (12th from Moon)' : h === 1 ? 'Peak (over the Moon)' : h === 2 ? 'Setting (2nd from Moon)' : null
  }
  const out: SadeSatiPhase[] = []
  const step = 10 * DAY_MS
  let phase = phaseAt(from)
  let start = from
  for (let t = from; t < to; t += step) {
    const next = phaseAt(t + step)
    if (next === phase) continue
    let [a, b] = [t, t + step]
    while (b - a > 60_000) {
      const m = (a + b) / 2
      if (phaseAt(m) === phase) a = m
      else b = m
    }
    if (phase) out.push({ phase, start, end: b })
    phase = next
    start = b
  }
  if (phase) out.push({ phase, start, end: to })
  return out
}
