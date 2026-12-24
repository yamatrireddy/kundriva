import { DAY_MS, norm360, signOf } from '../astro/math'
import type { Graha } from '../astro/ephemeris'
import type { AyanamsaId } from '../astro/ayanamsa'
import { siderealBody } from '../astro/sidereal'
import { chartProvider } from '../config'
import type { Lang } from '../i18n/names'
import { PHRASES } from '../i18n/phrases'
import { nakshatraOf, SIGN_LORDS } from '../names'
import { countHouse, planetIn, type Kundali } from './kundali'
import { ASPECTS } from './tables'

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

const KENDRA = [1, 4, 7, 10]
const MANGAL_HOUSES = [1, 2, 4, 7, 8, 12]

export function aspectsSign(k: Kundali, from: Graha, sign: number): boolean {
  return (ASPECTS[from] ?? [7]).includes(countHouse(planetIn(k, from).sign, sign))
}

export function mangalDosha(k: Kundali, lang: Lang = 'en'): Finding {
  const say = PHRASES[lang].mangal
  const mars = planetIn(k, 'Mars')
  const refs = [['lagna', k.ascendantSign], ['moon', planetIn(k, 'Moon').sign], ['venus', planetIn(k, 'Venus').sign]] as const
  const hits = refs.map(([from, sign]) => ({ from, house: countHouse(sign, mars.sign) })).filter((h) => MANGAL_HOUSES.includes(h.house))
  const mitigations: string[] = []
  if (mars.dignity === 'own' || mars.dignity === 'moolatrikona' || mars.dignity === 'exalted') mitigations.push(mars.dignity === 'exalted' ? say.exalted : say.own)
  if (planetIn(k, 'Jupiter').sign === mars.sign) mitigations.push(say.joined)
  else if (aspectsSign(k, 'Jupiter', mars.sign)) mitigations.push(say.aspected)
  const present = hits.length > 0
  return { id: 'mangal', name: say.name, present, detail: present ? say.present(hits, hits.some((h) => h.from === 'lagna')) : say.absent, mitigations: present ? mitigations : [] }
}

function kaalSarp(k: Kundali, lang: Lang): Finding {
  const say = PHRASES[lang].kaalSarp
  const rahu = planetIn(k, 'Rahu')
  const arcs = k.planets.filter((p) => p.graha !== 'Rahu' && p.graha !== 'Ketu').map((p) => norm360(p.longitude - rahu.longitude))
  const present = arcs.every((a) => a < 180) || arcs.every((a) => a > 180)
  return { id: 'kaalsarp', name: say.name, present, mitigations: [], detail: present ? say.present(say.types[rahu.house - 1]!) : say.absent }
}

export function analyseVedic(k: Kundali, lang: Lang = 'en'): VedicAnalysis {
  const say = PHRASES[lang]
  const P = (g: Graha) => planetIn(k, g)
  const moon = P('Moon')
  const fromMoon = (g: Graha) => countHouse(moon.sign, P(g).sign)
  const y = (id: string, name: string, present: boolean, detail: string): Finding => ({ id, name, present, detail, mitigations: [] })

  const mahapurusha = ([['Mars', 'ruchaka'], ['Mercury', 'bhadra'], ['Jupiter', 'hamsa'], ['Venus', 'malavya'], ['Saturn', 'shasha']] as const).map(([g, id], i) => {
    const p = P(g)
    return y(id, say.mahapurusha.names[i]!, KENDRA.includes(p.house) && p.dignity !== null && p.dignity !== 'debilitated', say.mahapurusha.detail(g, p.house, p.sign))
  })
  const flanks = k.planets.filter((p) => !['Sun', 'Moon', 'Rahu', 'Ketu'].includes(p.graha) && [2, 12].includes(countHouse(moon.sign, p.sign)))
  const node = (['Rahu', 'Ketu'] as const)
  const eclipsed = (['Sun', 'Moon'] as const).filter((g) => node.some((n) => P(n).sign === P(g).sign))
  const star = nakshatraOf(moon.longitude)
  const joined = P('Sun').sign === P('Mercury').sign

  return {
    readings: k.planets.map((p) => {
      const states = [
        p.dignity === 'exalted' ? say.state.exalted : p.dignity === 'debilitated' ? say.state.debilitated : p.dignity ? say.state.own : null,
        p.retrograde ? say.state.retrograde : null, p.combust ? say.state.combust : null,
      ].filter((s) => s !== null)
      const dispositor = SIGN_LORDS[p.sign]!
      return { graha: p.graha, text: say.reading(p.graha, p.house, states, dispositor === p.graha ? null : { graha: dispositor, house: P(dispositor).house }) }
    }),
    yogas: [
      y('gajakesari', say.gajakesari.name, KENDRA.includes(fromMoon('Jupiter')), say.gajakesari.detail(fromMoon('Jupiter'))),
      y('budhaditya', say.budhaditya.name, joined, joined ? say.budhaditya.present(P('Sun').sign, P('Mercury').combust) : say.budhaditya.absent),
      y('chandramangal', say.chandraMangal.name, [1, 7].includes(fromMoon('Mars')), say.chandraMangal.detail(fromMoon('Mars'))),
      ...mahapurusha,
      y('kemadruma', say.kemadruma.name, flanks.length === 0, flanks.length ? say.kemadruma.absent(flanks.map((p) => p.graha)) : say.kemadruma.present),
    ],
    doshas: [
      mangalDosha(k, lang), kaalSarp(k, lang),
      y('grahan', say.grahan.name, eclipsed.length > 0, eclipsed.length ? say.grahan.present(eclipsed) : say.grahan.absent),
      y('gandmool', say.gandmool.name, [0, 8, 9, 17, 18, 26].includes(star), say.gandmool.detail(star)),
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
