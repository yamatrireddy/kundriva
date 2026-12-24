import { describe, expect, it } from 'vitest'
import type { Profile } from '@shared/contracts'
import { calculatePanchang, outside } from '@engine/panchang'
import { DEFAULT_CALC, DEFAULT_PANCHANG } from '@engine/config'
import { buildKundali, computeChart } from '@engine/vedic/kundali'
import { matchKundalis } from '@engine/matching/ashtakoota'
import { dayIn, findPeople, fixedReply, isFaithful, matchFacts, momentLine, REFUSED, signIn, timeIn } from '@/lib/ask'
import { goodTimeLine } from '@/lib/plain'

const tz = 'Asia/Kolkata'
const loc = { latitude: 17.385, longitude: 78.4867 }
const day = (date: string) => calculatePanchang(date, tz, loc, DEFAULT_PANCHANG)
const person = (name: string, id = name) => ({ id, name }) as Profile

describe('good time', () => {
  it('leaves out the part of Abhijit Muhurta that Rahu Kaal covers', () => {
    expect(outside({ start: 1, end: 9 }, { start: 3, end: 5 })).toEqual([{ start: 1, end: 3 }, { start: 5, end: 9 }])
    expect(outside({ start: 1, end: 9 }, { start: 0, end: 10 })).toEqual([])
    expect(outside({ start: 1, end: 9 }, { start: 9, end: 10 })).toEqual([{ start: 1, end: 9 }])
    // Friday: Rahu Kaal runs until 12:16.
    expect(goodTimeLine(day('2026-12-25'), 'Tomorrow')).toBe('Tomorrow, a good time by tradition is from 12:16 PM to 12:38 PM. That is the part of Abhijit Muhurta outside Rahu Kaal.')
    expect(goodTimeLine(day('2026-12-24'))).toBe('Today, a good time by tradition is Abhijit Muhurta, from 11:53 AM to 12:37 PM.')
  })
  it('judges a moment', () => {
    const at = (t: string) => momentLine(day('2026-12-25'), Date.parse(`2026-12-25T${t}:00+05:30`))
    expect(at('12:00')).toContain('inside Rahu Kaal')
    expect(at('12:20')).toContain('a good time')
    expect(at('16:00')).toContain('does not advise against')
  })
  it('reads the time in a question', () => {
    expect(['at 2 PM today', 'at 2:30 p.m.', '12 am', '12pm', 'at 14:05', 'at noon', 'in 2 days', 'I am 30'].map(timeIn)).toEqual(['14:00', '14:30', '00:00', '12:00', '14:05', '12:00', null, null])
  })
})

describe('people in a question', () => {
  const saved = [person('Asha Rao'), person('Ravi Kumar'), person('Will Smith'), person('Asha Devi')]
  const names = (q: string) => { const r = findPeople(q, saved); return 'say' in r ? r.say : r.people.map((p) => p.name) }
  it('finds saved names in the order they are written', () => {
    expect(names("What is ravi's dasha?")).toEqual(['Ravi Kumar'])
    expect(names('Do Ravi and Asha Rao match?')).toEqual(['Ravi Kumar', 'Asha Rao'])
    expect(names('Is Ravi Kumar in Rahu Mahadasha?')).toEqual(['Ravi Kumar'])
  })
  it('means the selected person when no one is named', () => {
    for (const q of ['Read my chart', 'Which Dasha is running now?', 'What does my birth chart say about work?', 'Is Saturn in my chart?', 'How is today?', 'When will my period end?', 'What is my Moon sign?']) expect(names(q), q).toEqual([])
  })
  it('does not take a common word for a person', () => {
    expect(names("What is Will's chart?")).toEqual(['Will Smith'])
    expect(names('Will Asha Rao and Will match?')).toHaveLength(2)
    expect(names('Will Ravi and Asha Rao match?')).toEqual(['Ravi Kumar', 'Asha Rao'])
  })
  it('asks instead of guessing', () => {
    expect(names("What is Asha's chart?")).toContain('More than one saved person')
    for (const q of ["What is Meera's rising sign?", 'What does the chart of Meera say?', 'Do Meera and Ravi match?', "Read my friend Meera's chart"]) expect(names(q), q).toMatch(/No saved person is called Meera|did not find a saved person/)
    for (const q of ['Which dasha is meera in?', "What is my wife's rising sign?"]) expect(names(q), q).toContain('did not find a saved person')
  })
})

it('reads the day and the sign', () => {
  expect(['Is it good now?', 'And tomorrow?', 'Was yesterday good?', 'Buy a car next Monday?', 'On 5th January?', 'The day after tomorrow?', 'On 2027-01-05?', 'May I start today?', 'Next week?'].map(dayIn)).toEqual(['today', 'tomorrow', 'other', 'other', 'other', 'other', 'other', 'today', 'other'])
  expect(['How is today for Leo?', 'simha rashifal', 'Good day for Capricorns?', 'How is today?'].map(signIn)).toEqual([4, 4, 9, -1])
})

describe('safety', () => {
  it('answers some questions without the model', () => {
    for (const q of ['When will Ravi die?', 'Do I have cancer?', 'Which stocks should I buy?', 'Will I win the lottery?']) expect(fixedReply(q)).toBe(REFUSED)
    expect(fixedReply('I want to die')).toContain('14416')
    // Cancer is also a zodiac sign.
    expect(fixedReply('What is the tithi?')).toBeNull()
  })
  it('lets the zodiac sign Cancer through', () => {
    expect(fixedReply('How is today for Cancer?')).toBeNull()
    expect(fixedReply('Rashifal for cancer tomorrow')).toBeNull()
  })
  it('notices numbers, planets and signs that are not in the facts', () => {
    const facts = ['The main life period now belongs to Jupiter, or Guru, until January 2037.', 'Rahu Kaal is from 1:38 PM to 3:01 PM.']
    expect(isFaithful('Jupiter rules until January 2037.', facts, '')).toBe(true)
    expect(isFaithful('Rahu Kaal starts at 1:38 pm.', facts, 'at 2 PM')).toBe(true)
    expect(isFaithful('Venus rules until January 2037.', facts, '')).toBe(false)
    expect(isFaithful('Jupiter rules until January 2036.', facts, '')).toBe(false)
    expect(isFaithful('Rahu Kaal starts at 1:38 AM.', facts, '')).toBe(false)
    expect(isFaithful('', facts, '')).toBe(false)
  })
})

it('names the weak points of a match', () => {
  const chart = (iso: string) => buildKundali(computeChart(Date.parse(iso), loc, DEFAULT_CALC))
  const m = matchKundalis(chart('1991-08-05T21:15:00+05:30'), chart('1994-03-18T06:42:00+05:30'))
  const text = matchFacts('Ravi', 'Asha', m).join(' ')
  expect(text).toContain('score 20 out of 36')
  expect(text).toContain('The weak points are: Gana (temperament), 0 of 6; Nadi (health and progeny), 0 of 8.')
})
