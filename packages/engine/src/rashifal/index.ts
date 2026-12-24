import { DAY_MS, nextCrossing, signOf } from '../astro/math'
import { GRAHAS, type Graha } from '../astro/ephemeris'
import { grahaPositions, siderealBody } from '../astro/sidereal'
import { chartProvider, type CalcConfig } from '../config'
import { SIGN_LORDS } from '../names'

/**
 * Daily rashifal from gochar: where the grahas stand today, counted from each Moon sign.
 * The houses that count as good are the usual ones of the classical gochar rules. Vedha (obstruction) is not applied.
 */
export type Area = 'work' | 'money' | 'love' | 'health'
export const AREAS: Area[] = ['work', 'money', 'love', 'health']
export interface AreaReading { area: Area; score: number; text: string; helps: Graha[]; tests: Graha[] }
export interface SignReading {
  sign: number
  /** 1 to 5, the mean of the four areas. */
  score: number
  summary: string
  areas: AreaReading[]
  transits: { graha: Graha; sign: number; house: number; good: boolean; retrograde: boolean }[]
  /** The graha that supports this sign today, with its traditional colour and number. */
  support: { graha: Graha; colour: string; number: number }
}
export interface Rashifal {
  /** The moment the readings are made for. */
  at: number
  moonSign: number
  /** When the Moon leaves its sign, if that is before the next day begins. */
  moonLeaves: number | null
  signs: SignReading[]
}

export const GOOD_HOUSES: Record<Graha, readonly number[]> = {
  Sun: [3, 6, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [3, 6, 11], Mercury: [2, 4, 6, 8, 10, 11], Jupiter: [2, 5, 7, 9, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12], Saturn: [3, 6, 11], Rahu: [3, 6, 11], Ketu: [3, 6, 11],
}
/** The slower grahas that speak for each area next to the Moon. */
const SPEAKERS: Record<Area, [Graha, Graha]> = { work: ['Saturn', 'Sun'], money: ['Jupiter', 'Mercury'], love: ['Venus', 'Rahu'], health: ['Mars', 'Ketu'] }
const LUCK: Record<Graha, [string, number]> = {
  Sun: ['Orange', 1], Moon: ['White', 2], Jupiter: ['Yellow', 3], Rahu: ['Smoky grey', 4], Mercury: ['Green', 5], Venus: ['Pale pink', 6], Ketu: ['Brown', 7], Saturn: ['Dark blue', 8], Mars: ['Red', 9],
}
const WEEKDAY_LORDS: Graha[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']

/** By house of the Moon: whether it helps (1), is mixed (0) or tests (-1), then the day and its four areas. */
const MOON: [number, string, Record<Area, string>][] = [
  [1, 'The Moon is in your own sign. You feel present and others notice you.', { work: 'Take the lead on something you have thought about for a while.', money: 'Spend on what you need and leave the rest for another day.', love: 'Say plainly how you feel. It is easily understood today.', health: 'Energy is good. Eat and rest at your usual times.' }],
  [0, 'Family, food and money matters fill the day.', { work: 'Choose your words well in meetings and messages.', money: 'Go through your accounts before you agree to a cost.', love: 'A shared meal does more than a long talk.', health: 'Keep meals light and drink enough water.' }],
  [1, 'Courage is high, and short trips and messages go well.', { work: 'Make the call or send the proposal you have put off.', money: 'Small efforts of your own bring small gains.', love: 'Brothers, sisters and friends are good company.', health: 'A brisk walk suits the day.' }],
  [-1, 'The mind looks for peace at home. Keep the day simple.', { work: 'Finish open tasks before you begin new ones.', money: 'Put off large purchases for the house or a vehicle.', love: 'Listen first. A small remark can hurt more than you mean.', health: 'Rest early and keep some quiet time for yourself.' }],
  [0, 'Ideas and feelings move quickly. Children and learning are in focus.', { work: 'Creative work goes well. Check the details twice.', money: 'Do not take risks on a mere feeling.', love: 'Be playful, but do not promise too much.', health: 'Set worries aside before you go to sleep.' }],
  [1, 'You can deal with whatever stands in your way.', { work: 'A good day for hard tasks and old problems.', money: 'Pay what is due and settle what is open.', love: 'Help with something practical. It is welcome.', health: 'A good day to return to a healthy habit.' }],
  [1, 'Other people bring out the best in you today.', { work: 'Work with a partner. Agreements come more easily.', money: 'A joint plan goes better than going alone.', love: 'Make time for the person closest to you.', health: 'Company and fresh air lift the mood.' }],
  [-1, 'The Moon is in the eighth sign from yours, a time called Chandrashtama. Go slowly.', { work: 'Keep to routine and put off important decisions.', money: 'Do not lend or invest in a hurry.', love: 'Let small quarrels pass.', health: 'Do not overdo things, and take care on the road.' }],
  [0, 'Thoughts turn to faith, teachers and distant places.', { work: 'Ask someone with experience before you go on.', money: 'Money may go to travel, study or a good cause.', love: 'Talk about plans you share.', health: 'Pause between tasks, as tiredness comes easily.' }],
  [1, 'Your work is seen, and tasks get done.', { work: 'A good day to show results or meet a senior.', money: 'Effort at work supports your income.', love: 'Leave some time for home at the end of the day.', health: 'You are active. Remember to take breaks.' }],
  [1, 'Gains, friends and good news are likely by tradition.', { work: 'Friends and contacts can open a door.', money: 'A good day to collect what is owed to you.', love: 'Meet people you like. The mood is warm.', health: 'Spirits are high. Sleep at your usual hour.' }],
  [-1, 'Expenses and tiredness ask for care. A quiet day serves you best.', { work: 'Work in the background and prepare for tomorrow.', money: 'Watch small expenses, as they add up.', love: 'Give each other some room.', health: 'Sleep comes first today.' }],
]

const house = (from: number, sign: number) => ((sign - from + 12) % 12) + 1

export function signReading(sign: number, now: { graha: Graha; sign: number; retrograde: boolean }[], weekday: number): SignReading {
  const transits = now.map((g) => { const h = house(sign, g.sign); return { ...g, house: h, good: GOOD_HOUSES[g.graha].includes(h) } })
  const good = (g: Graha) => transits.find((t) => t.graha === g)!.good
  const [mood, summary, lines] = MOON[transits.find((t) => t.graha === 'Moon')!.house - 1]!
  const areas = AREAS.map((area): AreaReading => {
    const helps = SPEAKERS[area].filter(good), tests = SPEAKERS[area].filter((g) => !good(g))
    return { area, score: 3 + mood + helps.length - 1, text: lines[area], helps, tests }
  })
  // The lord of the weekday comes first, then the lord of the sign, then the grahas in their usual order of kindness.
  const order: Graha[] = [WEEKDAY_LORDS[weekday]!, SIGN_LORDS[sign]!, 'Jupiter', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu']
  const graha = order.find(good) ?? SIGN_LORDS[sign]!
  return { sign, score: Math.round(areas.reduce((n, a) => n + a.score, 0) / areas.length), summary, areas, transits, support: { graha, colour: LUCK[graha][0], number: LUCK[graha][1] } }
}

/** Readings for the day that runs from `at` to `until`. `weekday` is 0 for Sunday. */
export function rashifal(at: number, until: number, weekday: number, cfg: CalcConfig): Rashifal {
  const now = grahaPositions(chartProvider, at, cfg.ayanamsa, cfg.nodeType).map((g) => ({ graha: g.graha, sign: signOf(g.longitude), retrograde: g.speed < 0 && g.graha !== 'Rahu' && g.graha !== 'Ketu' }))
  const moonSign = now[GRAHAS.indexOf('Moon')]!.sign
  const leaves = Math.round(nextCrossing((t) => siderealBody(chartProvider, 'Moon', t, cfg.ayanamsa), at, ((moonSign + 1) % 12) * 30, 13.1763965))
  return { at, moonSign, moonLeaves: leaves < Math.min(until, at + DAY_MS * 1.1) ? leaves : null, signs: Array.from({ length: 12 }, (_, s) => signReading(s, now, weekday)) }
}
