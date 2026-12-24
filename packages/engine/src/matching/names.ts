import { ashtakoota, moonData, type MatchResult, type MoonData } from './ashtakoota'

/**
 * Matching by name (naam rashi). Each quarter of the 27 nakshatras owns a syllable, the Avakahada chakra,
 * so the first syllable of a name stands for a nakshatra, its pada and a rashi.
 */
type Vowel = 'a' | 'i' | 'u' | 'e' | 'o'
const VOWELS: Vowel[] = ['a', 'i', 'u', 'e', 'o']
/** Capitals are retroflex: T Th D Dh N S. `c` is च, `ch` is छ, `ng` ङ and `ny` ञ. `-` is no consonant. */
type Sound = '-' | 'k' | 'kh' | 'g' | 'gh' | 'ng' | 'c' | 'ch' | 'j' | 'jh' | 'ny' | 'T' | 'Th' | 'D' | 'Dh' | 'N' | 't' | 'th' | 'd' | 'dh' | 'n' | 'p' | 'ph' | 'b' | 'bh' | 'm' | 'y' | 'r' | 'l' | 'v' | 'sh' | 'S' | 's' | 'h'

/** Four per nakshatra from Ashwini. A sound with `*` has one place for every vowel. */
const CHAKRA = `cu ce co la|li lu le lo|-a -i -u -e|-o va vi vu|ve vo ka ki|ku gh* ng* ch*|ke ko ha hi|hu he ho Da|Di Du De Do
ma mi mu me|mo Ta Ti Tu|Te To pa pi|pu S* N* Th*|pe po ra ri|ru re ro ta|ti tu te to|na ni nu ne|no ya yi yu
ye yo bha bhi|bhu dh* ph* Dh*|bhe bho ja ji|ju,khi je,khu jo,khe kha,kho|ga gi gu ge|go sa si su|se so da di|du th* jh* ny*|de do ca ci`

const QUARTER = new Map<string, number>()
CHAKRA.split(/[|\n]/).forEach((star, s) => star.trim().split(' ').forEach((cell, p) => { for (const key of cell.split(',')) QUARTER.set(key, s * 4 + p) }))

/** B counts as V, and Sh as S, as almanacs do. */
const SAME: Partial<Record<Sound, Sound>> = { b: 'v', sh: 's' }
const quarterOf = (c: Sound, v: Vowel) => { const s = SAME[c] ?? c; return QUARTER.get(s + v) ?? QUARTER.get(`${s}*`)! }

const DEVANAGARI = 'कखगघङचछजझञटठडढणतथदधनऩपफबभमयरऱलळऴवशषसह'
const ORDER: Sound[] = ['k', 'kh', 'g', 'gh', 'ng', 'c', 'ch', 'j', 'jh', 'ny', 'T', 'Th', 'D', 'Dh', 'N', 't', 'th', 'd', 'dh', 'n', 'n', 'p', 'ph', 'b', 'bh', 'm', 'y', 'r', 'r', 'l', 'l', 'l', 'v', 'sh', 'S', 's', 'h']
const CONSONANT = new Map([...DEVANAGARI].map((c, i) => [c, ORDER[i]!]))
const INDEPENDENT: Record<string, Vowel> = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऍ: 'e', ऎ: 'e', ए: 'e', ऐ: 'e', ऑ: 'o', ऒ: 'o', ओ: 'o', औ: 'o' }
const SIGN: Record<string, Vowel> = { '\u093e': 'a', '\u093f': 'i', '\u0940': 'i', '\u0941': 'u', '\u0942': 'u', '\u0943': 'i', '\u0944': 'i', '\u0945': 'e', '\u0946': 'e', '\u0947': 'e', '\u0948': 'e', '\u0949': 'o', '\u094a': 'o', '\u094b': 'o', '\u094c': 'o' }
const VIRAMA = '\u094d'
const LATIN_CONSONANT: Record<Sound, string> = {
  '-': '', k: 'K', kh: 'Kh', g: 'G', gh: 'Gh', ng: 'Ng', c: 'Ch', ch: 'Chh', j: 'J', jh: 'Jh', ny: 'Ny', T: 'T', Th: 'Th', D: 'D', Dh: 'Dh', N: 'N', t: 'T', th: 'Th', d: 'D', dh: 'Dh', n: 'N',
  p: 'P', ph: 'Ph', b: 'B', bh: 'Bh', m: 'M', y: 'Y', r: 'R', l: 'L', v: 'V', sh: 'Sh', S: 'Sh', s: 'S', h: 'H',
}

export interface NameSyllable {
  id: string
  /** Such as "Ra". */
  latin: string
  /** Such as "रा", which tells apart the sounds that English writes alike. */
  devanagari: string
  telugu: string
  moon: MoonData
}

/** Telugu letters stand in the same order as Devanagari ones, 0x300 further on. */
const toTelugu = (s: string) => [...s].map((c) => String.fromCodePoint(c.codePointAt(0)! + 0x300)).join('')

function syllable(c: Sound, v: Vowel): NameSyllable {
  const letter = [...CONSONANT].find(([, s]) => s === c)?.[0]
  const devanagari = letter ? letter + { a: '\u093e', i: '\u0940', u: '\u0942', e: '\u0947', o: '\u094b' }[v] : { a: 'अ', i: 'ई', u: 'ऊ', e: 'ए', o: 'ओ' }[v]
  // The middle of the quarter: enough for the sign, nakshatra and pada, which is all that matching reads.
  return { id: c + v, latin: letter ? LATIN_CONSONANT[c] + v : v.toUpperCase(), devanagari, telugu: toTelugu(devanagari), moon: moonData((quarterOf(c, v) + 0.5) * (10 / 3)) }
}

/** Letters of the Latin spelling and the sounds they can stand for, the most common in names first. */
const LATIN: [string, Sound[]][] = [
  ['chh', ['ch']], ['ksh', ['k', 'S']], ['gny', ['g']], ['gy', ['g']], ['gn', ['g']], ['jn', ['g']], ['sh', ['sh', 'S']], ['ch', ['c', 'ch']], ['th', ['th', 't', 'Th']], ['dh', ['dh', 'Dh']],
  ['kh', ['kh']], ['gh', ['gh']], ['ph', ['ph']], ['bh', ['bh']], ['jh', ['jh']], ['t', ['t', 'T']], ['d', ['d', 'D']], ['k', ['k']], ['q', ['k']], ['c', ['k', 'c']], ['g', ['g']], ['j', ['j']], ['z', ['j']],
  ['x', ['j']], ['n', ['n']], ['p', ['p']], ['f', ['ph']], ['b', ['b']], ['m', ['m']], ['y', ['y']], ['r', ['r']], ['l', ['l']], ['v', ['v']], ['w', ['v']], ['s', ['s']], ['h', ['h']],
]
const LATIN_VOWELS: [RegExp, Vowel[]][] = [
  [/^(ai|ay(?![aeiou])|ei|ey(?![aeiou])|ae)/, ['e', 'a']], [/^(au|aw(?![aeiou])|ou|ow(?![aeiou])|oa)/, ['o']], [/^(ee|ii|ea|ie)/, ['i']], [/^(oo|uu)/, ['u']],
  [/^a/, ['a']], [/^i/, ['i']], [/^u/, ['u']], [/^e/, ['e']], [/^o/, ['o']],
  // "Vyshnavi" and "Mythili" write ai as y.
  [/^y(?![aeiou])/, ['e', 'i']],
]
const TITLES = /^(mr|mrs|ms|miss|dr|smt|shrimati|srimati|kum|kumari|chi|chiranjeevi|late)\.?$/i

function fromLatin(word: string): NameSyllable[] {
  let rest = word
  let sounds: Sound[] = ['-']
  if (!/^[aeiou]/.test(rest)) {
    const hit = LATIN.find(([letters]) => rest.startsWith(letters))
    if (!hit) return []
    sounds = hit[1]
    rest = rest.slice(hit[0].length)
    // In "Priya" and "Krishna" the first letter takes the vowel of the whole syllable.
    while (rest && !LATIN_VOWELS.some(([r]) => r.test(rest))) rest = rest.slice(1)
  }
  const vowels = LATIN_VOWELS.find(([r]) => r.test(rest))?.[1]
  return vowels ? vowels.flatMap((v) => sounds.map((s) => syllable(s, v))) : []
}

function fromIndic(word: string): NameSyllable[] {
  const s = [...word].map((c) => { const code = c.codePointAt(0)!; return code >= 0xc00 && code <= 0xc7f ? String.fromCodePoint(code - 0x300) : c }).join('').normalize('NFD').replace(/\u093c/g, '')
  const first = s[0]!
  // ऋ is counted with रि.
  if (first === 'ऋ' || first === 'ॠ') return [syllable('r', 'i')]
  if (INDEPENDENT[first]) return [syllable('-', INDEPENDENT[first])]
  let sound = CONSONANT.get(first)
  if (!sound) return []
  // ज्ञ is spoken gya.
  if (s.startsWith(`ज${VIRAMA}ञ`)) sound = 'g'
  let i = 1
  while (s[i] === VIRAMA && CONSONANT.has(s[i + 1] ?? '')) i += 2
  return [syllable(sound, SIGN[s[i] ?? ''] ?? 'a')]
}

/**
 * What the first syllable of a name can be, the likeliest first. Empty when it cannot be read.
 * Written in Hindi or Telugu there is one answer; English letters can stand for several sounds.
 */
export function nameSyllables(name: string): NameSyllable[] {
  const parts = name.normalize('NFC').trim().split(/[\s,]+/).flatMap((w) => w.split('.')).filter((w) => w && !TITLES.test(w))
  // Initials such as "K. Ravi" are passed over.
  const word = parts.find((w) => /[\u0900-\u097f\u0c00-\u0c7f]/.test(w) || w.length > 1) ?? parts[0]
  if (!word) return []
  const list = /^[\u0900-\u097f\u0c00-\u0c7f]/.test(word) ? fromIndic(word) : fromLatin(word.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase())
  return list.filter((x, i) => list.findIndex((y) => y.id === x.id) === i)
}

/** Every syllable, for choosing one by hand. */
export const ALL_SYLLABLES: NameSyllable[] = ([...new Set<Sound>(['-', ...ORDER])]).flatMap((c) => VOWELS.map((v) => syllable(c, v)))

/** Ashtakoota for two names. Without birth charts there is no Mangal Dosha to compare. */
export const matchNames = (groom: NameSyllable, bride: NameSyllable): MatchResult => ashtakoota(groom.moon, bride.moon)
