import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { grammarOf, heardAs, interpret, vocabulary } from '../../src/renderer/src/lib/commands'

const words: ReadonlySet<string> = new Set(readFileSync('src/renderer/public/speech/words.txt', 'utf8').split('\n'))
const v = vocabulary([{ id: 'a', name: 'Asha Rao' }, { id: 'k', name: 'Kiran' }, { id: 'n', name: 'Karan' }, { id: 'r1', name: 'Ravi' }, { id: 'r2', name: 'Ravi Kumar' }], words)
const said = (text: string, conf = 1) => ({ text, result: text.split(' ').map((word) => ({ word, conf })) })

describe('voice commands', () => {
  it('gives every screen a phrase the model can hear', () => {
    const routes = new Set([...v.meaning.values()].flat().flatMap((a) => (a.do === 'open' ? [a.route] : [])))
    expect(routes.size).toBe(12)
    for (const p of v.phrases) for (const w of p.split(' ')) expect(words.has(w), p).toBe(true)
  })
  it('never lets one phrase mean two screens', () => {
    for (const [p, a] of v.meaning) if (a.some((x) => x.do !== 'person')) expect(a, p).toHaveLength(1)
  })
  it('opens screens and people', () => {
    expect(interpret(said('open punch on'), v, false)).toEqual([{ do: 'open', route: 'panchang' }])
    expect(interpret(said('open asha'), v, false)).toEqual([{ do: 'person', id: 'a' }])
    expect(interpret(said('open karan'), v, false)).toEqual([{ do: 'person', id: 'n' }])
    expect(interpret(said('open ravi'), v, false)).toHaveLength(2)
  })
  it('ignores conversation, doubtful words and, hands-free, anything without the wake word', () => {
    expect(interpret(said('can new open the family'), v, false)).toBeNull()
    expect(interpret({ text: 'open periods', result: [{ word: 'open', conf: 1 }, { word: 'periods', conf: 0.3 }] }, v, false)).toBeNull()
    expect(interpret(said('open settings'), v, true)).toBeNull()
    expect(interpret(said('jarvis [unk] settings'), v, true)).toBeNull()
    expect(interpret(said('jarvis open settings'), v, true)).toEqual([{ do: 'open', route: 'settings' }])
    expect(interpret(said('jarvis'), v, true)).toBe('woken')
  })
  it('understands full sentences', () => {
    const ask = (t: string) => interpret(said(t), v, false)
    expect(ask("could you please show me today's punch on")).toEqual([{ do: 'open', route: 'panchang' }])
    expect(ask('i want to see my reports please')).toEqual([{ do: 'open', route: 'reports' }])
    expect(ask("what is today's tidy")).toEqual([{ do: 'ask', topic: 'tithi' }])
    expect(ask('when is ragu call')).toEqual([{ do: 'ask', topic: 'rahu' }])
    expect(ask('which dasa is running now')).toEqual([{ do: 'ask', topic: 'period' }])
    expect(ask('what is the moon sign of asha')).toEqual([{ do: 'ask', topic: 'moon', id: 'a' }])
    expect(ask('show the birth chart of asha')).toEqual([{ do: 'open', route: 'vedic', id: 'a' }])
    expect(ask('what is the moon sign of ravi')).toHaveLength(2)
    expect(interpret(said("jarvis what is today's tidy"), v, true)).toEqual([{ do: 'ask', topic: 'tithi' }])
    expect(interpret(said("what is today's tidy"), v, true)).toBeNull()
  })
  it('gives the rashifal for a sign, a person or the selected one', () => {
    const ask = (t: string) => interpret(said(t), v, false)
    expect(ask('what is my horoscope today')).toEqual([{ do: 'ask', topic: 'rashifal' }])
    expect(ask('what is the horoscope for leo')).toEqual([{ do: 'ask', topic: 'rashifal', sign: 4 }])
    expect(ask('what is the horoscope for leo tomorrow')).toEqual([{ do: 'ask', topic: 'rashifal', sign: 4, tomorrow: true }])
    expect(ask('what is the horoscope of asha')).toEqual([{ do: 'ask', topic: 'rashifal', id: 'a' }])
    expect(ask("open today's horoscope")).toEqual([{ do: 'open', route: 'rashifal' }])
    expect(ask('new horoscope')).toEqual([{ do: 'open', route: 'generate' }])
    expect(ask('what is the birth star of leo')).toBeNull()
    const signs = new Set([...v.meaning.values()].flat().flatMap((a) => (a.do === 'ask' && a.sign !== undefined ? [a.sign] : [])))
    expect(signs.size).toBe(12)
  })
  it('never answers for today when tomorrow was asked', () => {
    for (const t of ["what is tomorrow's tidy", 'what is the tidy tomorrow', 'when is ragu call tomorrow', 'how is tomorrow', 'tell me about tomorrow', 'what is the tidy for tomorrow']) {
      const a = interpret(said(t), v, false)
      expect(a, t).toHaveLength(1)
      expect(Array.isArray(a) && a[0], t).toMatchObject({ do: 'ask', tomorrow: true })
    }
    // A birth chart does not change tomorrow.
    expect(interpret(said('what is my moon sign tomorrow'), v, false)).toBeNull()
    for (const [p, a] of v.meaning) if (/tomorrow/.test(p)) expect(a[0], p).toMatchObject({ tomorrow: true })
  })
  it('joins sentences only with words the model can hear', () => {
    for (const p of JSON.parse(grammarOf(v, true)) as string[]) if (p !== '[unk]') for (const w of p.split(' ')) expect(words.has(w), p).toBe(true)
  })
  it('builds unknown names from words that sound alike', () => {
    expect(heardAs('Asha', words)[0]).toBe('asha')
    expect(heardAs('Yamatri', words).length).toBeGreaterThan(0)
    expect(heardAs('Priya', words).length).toBeGreaterThan(0)
    expect(heardAs('आशा', words)).toEqual([])
  })
})
