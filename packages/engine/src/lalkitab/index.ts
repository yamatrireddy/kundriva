import type { Graha } from '../astro/ephemeris'
import type { LalKitabRules } from './schema'
import { VARSHPHAL_TABLE } from './varshphalTable'

/** Houses 1-12 keyed by planet. Lal Kitab ignores signs: Aries is always the first house. */
export type LalKitabChart = Record<Graha, number>

export interface LalKitabPlanet {
  graha: Graha
  house: number
  status: ('exalted' | 'debilitated' | 'own' | 'pakka')[]
  companions: { graha: Graha; relation: 'friend' | 'enemy' | 'neutral' }[]
  aspecting: { graha: Graha; house: number; strength: number }[]
  /** No planet stands in any house this planet aspects, and it is not in its pakka ghar. */
  asleep: boolean
  condition: 'strong' | 'mixed' | 'afflicted'
}
export interface LalKitabHouse {
  house: number
  planets: Graha[]
  lords: Graha[]
  /** Empty and receiving no aspect. */
  asleep: boolean
}
export interface LalKitabDebt {
  id: string
  name: string
  causedBy: { graha: Graha; house: number }[]
  afflicts: Graha
  indication: string
  remedy: string
}
export interface ChartType {
  name: string
  detail: string
}
export interface LalKitabAnalysis {
  chart: LalKitabChart
  planets: LalKitabPlanet[]
  houses: LalKitabHouse[]
  debts: LalKitabDebt[]
  artificial: { pair: [Graha, Graha]; house: number; acts: string }[]
  chartTypes: ChartType[]
}

export const toLalKitabChart = (planets: { graha: Graha; house: number }[]) =>
  Object.fromEntries(planets.map((p) => [p.graha, p.house])) as LalKitabChart

export function analyseLalKitab(chart: LalKitabChart, rules: LalKitabRules): LalKitabAnalysis {
  const grahas = Object.keys(chart) as Graha[]
  const inHouse = (h: number) => grahas.filter((g) => chart[g] === h)
  const relation = (a: Graha, b: Graha) => (rules.enemies[a]!.includes(b) ? 'enemy' : rules.friends[a]!.includes(b) ? 'friend' : 'neutral')

  const planets = grahas.map((graha): LalKitabPlanet => {
    const house = chart[graha]
    const status: LalKitabPlanet['status'] = []
    if (rules.exalted[graha]!.includes(house)) status.push('exalted')
    if (rules.debilitated[graha]!.includes(house)) status.push('debilitated')
    if (rules.own[graha]!.includes(house)) status.push('own')
    if (rules.pakkaGhar[graha]!.includes(house)) status.push('pakka')
    const companions = inHouse(house).filter((g) => g !== graha).map((g) => ({ graha: g, relation: relation(graha, g) }) as const)
    const aspecting = rules.aspects.filter((a) => a.from === house).flatMap((a) => inHouse(a.to).map((g) => ({ graha: g, house: a.to, strength: a.strength })))
    const good = status.filter((s) => s !== 'debilitated').length + companions.filter((c) => c.relation === 'friend').length
    const bad = (status.includes('debilitated') ? 2 : 0) + companions.filter((c) => c.relation === 'enemy').length
    return {
      graha, house, status, companions, aspecting,
      asleep: aspecting.length === 0 && !status.includes('pakka'),
      condition: bad === 0 && good > 0 ? 'strong' : bad > good ? 'afflicted' : 'mixed',
    }
  })

  const aspected = new Set(rules.aspects.filter((a) => inHouse(a.from).length > 0).map((a) => a.to))
  const houses = Array.from({ length: 12 }, (_, i): LalKitabHouse => {
    const house = i + 1
    const here = inHouse(house)
    return { house, planets: here, lords: grahas.filter((g) => rules.pakkaGhar[g]!.includes(house)), asleep: here.length === 0 && !aspected.has(house) }
  })

  return {
    chart, planets, houses,
    debts: rules.debts.flatMap((d) => {
      const causedBy = d.planets.filter((g) => d.houses.includes(chart[g])).map((g) => ({ graha: g, house: chart[g] }))
      return causedBy.length ? [{ id: d.id, name: d.name, causedBy, afflicts: d.afflicts, indication: d.indication, remedy: d.remedy }] : []
    }),
    artificial: rules.artificial.filter((a) => chart[a.pair[0]] === chart[a.pair[1]]).map((a) => ({ pair: a.pair, house: chart[a.pair[0]], acts: a.acts })),
    chartTypes: chartTypes(chart, inHouse, relation),
  }
}

function chartTypes(chart: LalKitabChart, inHouse: (h: number) => Graha[], relation: (a: Graha, b: Graha) => string): ChartType[] {
  const out: ChartType[] = []
  const tenth = inHouse(10)
  if (tenth.some((a) => tenth.some((b) => a !== b && relation(a, b) === 'enemy')))
    out.push({ name: 'Andha Teva (blind chart)', detail: 'Mutually hostile planets share the 10th house, so results come without clear direction.' })
  if (chart.Sun === 4 && chart.Saturn === 7)
    out.push({ name: 'Ratandha Teva (night-blind chart)', detail: 'Sun in the 4th with Saturn in the 7th: effort by day and results by night do not meet easily.' })
  if (chart.Jupiter === chart.Saturn)
    out.push({ name: 'Dharmi Teva (righteous chart)', detail: 'Jupiter and Saturn are together, which softens the harm of malefic planets.' })
  const kendra = [1, 4, 7, 10].flatMap(inHouse)
  if (kendra.length === 0 || kendra.every((g) => ['Saturn', 'Rahu', 'Ketu'].includes(g)) || (kendra.length === 1 && kendra[0] === 'Mercury'))
    out.push({ name: 'Nabalig Teva (minor chart)', detail: 'Houses 1, 4, 7 and 10 are empty, hold only Saturn, Rahu or Ketu, or hold Mercury alone. Results are traditionally unsettled until about age twelve.' })
  return out
}

/** Annual chart for a running year of life (1 = birth to first birthday). */
export function lalKitabVarshphal(chart: LalKitabChart, runningYear: number): LalKitabChart {
  const row = VARSHPHAL_TABLE[runningYear - 1]
  if (!row) throw new RangeError('The Lal Kitab annual table covers running years 1 to 120.')
  return Object.fromEntries(Object.entries(chart).map(([g, h]) => [g, row[h - 1]])) as LalKitabChart
}
