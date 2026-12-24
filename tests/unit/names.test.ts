import { describe, expect, it } from 'vitest'
import { ALL_SYLLABLES, matchNames, nameSyllables } from '@engine/matching/names'
import { NAKSHATRAS, SIGNS } from '@engine/names'

const place = (name: string) => { const s = nameSyllables(name)[0]; return s ? `${NAKSHATRAS[s.moon.nakshatra]} ${s.moon.pada} ${SIGNS[s.moon.sign]}` : null }

describe('name syllables', () => {
  it.each([
    ['Ravi', 'Chitra 3 Tula'], ['Asha', 'Krittika 1 Mesha'], ['Lakshmi', 'Ashwini 4 Mesha'], ['Rahul', 'Chitra 3 Tula'], ['Priya', 'Uttara Phalguni 4 Kanya'], ['Krishna', 'Mrigashira 4 Mithuna'],
    ['Suresh', 'Shatabhisha 4 Kumbha'], ['Shiva', 'Shatabhisha 3 Kumbha'], ['Deepak', 'Purva Bhadrapada 4 Meena'], ['Mahesh', 'Magha 1 Simha'], ['Bharat', 'Mula 3 Dhanu'], ['Babu', 'Rohini 2 Vrishabha'],
    ['Venkat', 'Mrigashira 1 Vrishabha'], ['Harish', 'Punarvasu 3 Mithuna'], ['Hema', 'Pushya 2 Karka'], ['Yamini', 'Jyeshtha 2 Vrishchika'], ['Gayatri', 'Dhanishta 1 Makara'], ['Gopal', 'Shatabhisha 1 Kumbha'],
    ['Aishwarya', 'Krittika 4 Vrishabha'], ['Vyshnavi', 'Mrigashira 1 Vrishabha'], ['Gnaneshwar', 'Dhanishta 1 Makara'], ['Jyothi', 'Shravana 3 Makara'], ['Uma', 'Krittika 3 Vrishabha'], ['Omkar', 'Rohini 1 Vrishabha'], ['Chandra', 'Revati 3 Meena'], ['Tanvi', 'Swati 4 Tula'],
  ])('%s is %s', (name, want) => expect(place(name)).toBe(want))

  it.each([['Ravi', 'रवि', 'రవి'], ['Lakshmi', 'लक्ष्मी', 'లక్ష్మి'], ['Krishna', 'कृष्ण', 'కృష్ణ'], ['Srinivas', 'श्रीनिवास', 'శ్రీనివాస్'], ['Priya', 'प्रिया', 'ప్రియ'], ['Gnana', 'ज्ञान', 'జ్ఞాన'], ['Aishwarya', 'ऐश्वर्या', 'ఐశ్వర్య'], ['Rishi', 'ऋषि', 'ఋషి'], ['Venkat', 'वेंकट', 'వెంకట్']])(
    '%s reads the same in Hindi and Telugu letters', (a, b, c) => { expect(place(b)).toBe(place(a)); expect(place(c)).toBe(place(a)) })

  it('passes over titles and initials', () => {
    for (const n of ['Dr. Ravi Kumar', 'K. Ravi', 'Mr Ravi', 'K.Ravi', 'ravi']) expect(place(n)).toBe('Chitra 3 Tula')
  })
  it('offers the other sounds that English letters can mean', () => {
    expect(nameSyllables('Tara').map((s) => s.devanagari)).toEqual(['ता', 'टा'])
    expect(nameSyllables('Thirupathi').map((s) => s.telugu)).toContain('తీ')
    expect(nameSyllables('तारा')).toHaveLength(1)
  })
  it('gives nothing for text without a readable syllable', () => {
    for (const n of ['', '  ', '123', '李']) expect(nameSyllables(n)).toEqual([])
  })
  it('covers all 108 quarters', () => {
    const seen = new Set(ALL_SYLLABLES.map((s) => (s.moon.nakshatra * 4) + s.moon.pada))
    expect(seen.size).toBe(108)
    expect(ALL_SYLLABLES.every((s) => /^[\u0c00-\u0c7f]+$/.test(s.telugu))).toBe(true)
  })
})

describe('matching by name', () => {
  it('scores with the same eight kootas', () => {
    const r = matchNames(nameSyllables('Ravi')[0]!, nameSyllables('Asha')[0]!)
    expect(r.kootas).toHaveLength(8)
    expect(r.total).toBe(r.kootas.reduce((s, k) => s + k.score, 0))
    expect(r.kootas.find((k) => k.id === 'bhakoot')).toMatchObject({ groom: 'Tula', bride: 'Mesha', score: 7 })
  })
})
