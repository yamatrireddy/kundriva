import { SIGNS_EN } from '@engine/names'
import type { Route } from './store'

/**
 * What can be said, and what it means. Commands only open, show, read or change the display.
 * Nothing that saves, sends, exports or deletes can be started by voice.
 */
export type Topic = 'tithi' | 'star' | 'rahu' | 'sunrise' | 'sunset' | 'goodTime' | 'day' | 'today' | 'time' | 'rashifal' | PersonTopic
type PersonTopic = 'rising' | 'moon' | 'birthStar' | 'period' | 'chart'
/** `id` names a person for questions about a birth chart. Without it the selected person is meant. `sign` names a rashi for the rashifal. */
export interface Question { topic: Topic; tomorrow?: boolean; id?: string; sign?: number }
export type Action =
  | { do: 'open'; route: Route; id?: string }
  | { do: 'person'; id: string }
  | ({ do: 'ask' } & Question)
  | { do: 'briefing' | 'repeat' | 'stop' | 'mute' | 'dark' | 'light' | 'menu' | 'help' | 'down' | 'up' }

export const WAKE = ['jarvis', 'computer']
/** The model has no Sanskrit words, so each is matched by English words that sound like it. */
const PANCHANG = ['punch on', 'pan chang', 'punch young', 'punjab', 'punch hung']
const KUNDALI = ['gondola', 'can the lee', 'criminally', 'kendall he', 'could the lee', 'can the way', 'google the']
const DASHA = ['the shah', 'dasa', 'da shah', 'sasha', 'dasher']
const VARSHPHAL = ['wishful', 'worship hall', 'worship full', 'worshipful', 'perish for', 'marsh fall']
const LAL_KITAB = ['lal kit up', 'lal get up', 'law kit up', 'lal kit are', 'lull kit up', 'lal kita']
const each = (list: string[], f: (w: string) => string) => list.map(f)

const SCREENS: [Route, string[]][] = [
  ['dashboard', ['dashboard', 'home']],
  ['generate', ['new chart', 'new horoscope', 'new profile', 'birth details', ...each(KUNDALI, (k) => `new ${k}`), ...each(KUNDALI, (k) => `generate ${k}`), ...each(KUNDALI, (k) => `create ${k}`)]],
  ['matching', ['matching', 'marriage matching', 'match making', ...each(KUNDALI, (k) => `${k} matching`)]],
  ['lalkitab', ['red book', ...LAL_KITAB]],
  ['vedic', ['astrology', 'chart', 'birth chart', 'veda astrology', 'various astrology', ...KUNDALI]],
  ['panchang', ['calendar', ...PANCHANG]],
  ['rashifal', ['horoscope', 'horoscopes', 'daily horoscope', 'predictions', 'forecast', 'rushing fall', 'rash fall']],
  ['dasha', ['periods', 'planetary periods', ...DASHA]],
  ['varshphal', ['annual chart', 'yearly chart', ...VARSHPHAL]],
  ['profiles', ['profiles', 'saved profiles', 'people', 'family']],
  ['reports', ['reports', 'my reports']],
  ['settings', ['settings']],
]
const OTHERS: [Exclude<Action['do'], 'open' | 'person' | 'ask'>, string[]][] = [
  ['briefing', ["today's briefing", 'briefing', 'read the briefing', "today's report"]],
  ['repeat', ['repeat', 'repeat that', 'say that again', 'read this', 'explain this', 'explain it', 'what does this mean', 'what does it mean', 'explain in simple words', 'read it out']],
  ['stop', ['stop', 'stop talking', 'be quiet', 'cancel', 'never mind']],
  ['mute', ['mute', 'mute the voice', 'voice off']],
  ['dark', ['dark mode', 'dark theme']],
  ['light', ['light mode', 'light theme']],
  ['menu', ['hide the menu', 'show the menu', 'toggle the menu']],
  ['help', ['help', 'what can i say', 'what can you do', 'help me', 'show the commands']],
  ['down', ['scroll down', 'page down']],
  ['up', ['scroll up', 'page up']],
]
/** Things that can be asked about, again with words that sound like the Sanskrit ones. */
const TOPICS: [Topic, string[]][] = [
  ['tithi', ['tidy', 'tithe', 'did he', 'tee tea', 'lunar day', 'moon day']],
  ['star', ['not sure', 'not shut', 'not shatter', 'nutshell', 'knock shatter', 'not shut her', 'not shut your', 'star today', 'star']],
  ['rahu', ['ragu call', 'rahul call', 'rag call', 'raw who call', 'rah who call', 'who call', 'her call', 'rahul cal', 'ragu cal', 'ragu kale', 'bad time', 'time to avoid']],
  ['sunrise', ['sunrise', 'sun rise', 'sunrise time', 'sun rise time']],
  ['sunset', ['sunset', 'sun set', 'sunset time', 'sun set time']],
  ['goodTime', ['good time', 'auspicious time', 'lucky time', 'best time']],
  ['day', ['date', 'day']],
  ['time', ['time']],
  ['rising', ['rising sign', 'ascendant', 'laguna', 'lagoon', 'lag now']],
  ['moon', ['moon sign']],
  ['birthStar', ['birth star', 'birth not sure', 'birth not shut']],
  ['rashifal', ['horoscope', 'daily horoscope', 'prediction', 'forecast', 'rushing fall', 'rash fall']],
  ['period', ['running period', 'current period', 'period', 'life period', ...DASHA]],
]
const ASK = ['what is', "what's", 'what is the', "what's the", 'what is my', 'what are the', "what is today's", "what is tomorrow's", 'when is', 'when is the', "when is today's", 'which', 'which is the', 'tell me', 'tell me the', 'tell me my', "tell me today's"]
const DATED = new Set<Topic>(['tithi', 'star', 'rahu', 'sunrise', 'sunset', 'goodTime', 'day', 'today', 'rashifal'])
const PERSONAL = new Set<Topic>(['rising', 'moon', 'birthStar', 'period', 'chart', 'rashifal'])
/** Whole questions that do not follow the pattern above. */
const QUESTIONS: [Topic, string[]][] = [
  ['time', ['what time is it', "what's time is it", "what's the time now", 'what is the time now']],
  ['day', ['what day is it', 'which day is it', 'what is the date today']],
  ['tithi', ['which tidy is it', 'which tithe is it']],
  ['rahu', ['is it ragu call now', 'is it rahul call now', 'is it rag call now', 'is it her call now', 'is it a bad time', 'when should i not start']],
  ['goodTime', ['is it a good time', 'is this a good time', 'when should i start', 'when can i start', 'when should i start new work']],
  ['today', ['how is today', 'how is my day', 'how is the day', 'tell me about today', 'tell me about tomorrow', 'how is tomorrow', 'what about today', 'what about tomorrow']],
  ['period', ['which period is running', 'which period is running now', 'what period is running', ...DASHA.flatMap((d) => [`which ${d} is running`, `which ${d} is running now`])]],
  ['chart', ['explain my chart', 'explain the chart', 'explain my birth chart', 'tell me about my chart', 'explain the birth chart', 'read my chart']],
]
/** Politeness and other words around a request that do not change it. Longer ones come first. */
const BEFORE = ['i would like you to', 'could you please', 'can you please', 'would you please', 'i would like to', 'i want you to', 'will you please', 'please can you', 'please could you', 'i want to', 'i want you', 'i need to', 'could you', 'can you', 'would you', 'will you', 'let me', 'let us', 'please', 'kindly', 'hello', 'namaste', 'okay', 'now', 'and', 'so'].sort((a, b) => b.length - a.length)
const AFTER = ['thank you', 'for today', 'right now', 'for me', 'please', 'thanks', 'today', 'screen', 'page', 'now', 'once', 'again'].sort((a, b) => b.length - a.length)
const VERBS = ['open', 'show', 'show me', 'go to', 'open the', 'show the', 'go to the', 'open my', 'show my', 'see', 'see the', 'see my', 'look at', 'look at the', 'check', 'check the', 'take me to', 'take me to the', 'go back to', 'give me', 'give me the', "show me today's", "open today's", 'show me the', 'show me my']

/** Shown to the user, in the words they would use. */
export const EXAMPLES: [string, string][] = [
  ['What is today’s tithi?', 'also nakshatra, sunrise, sunset and the date'], ['When is Rahu Kaal tomorrow?', 'today or tomorrow'], ['Is it a good time now?', 'good and avoided times'], ['What is the Moon sign of Asha?', 'also rising sign, birth star and Dasha'], ['Please explain my chart', 'the selected person'],
  ['Please open Panchang', 'any screen by name'], ['What is the horoscope for Leo?', 'today or tomorrow, any sign or person'], ['New Kundali', 'an empty birth form'], ['Open Asha', 'a saved person'], ['Today’s briefing', 'tithi, nakshatra and Rahu Kaal'],
  ['Repeat that', 'the last answer'], ['Stop', 'ends the voice'], ['Dark mode or light mode', 'the display'], ['Scroll down or scroll up', 'the open screen'], ['Hide the menu', 'hides or shows the menu labels'], ['Mute', 'turns the voice off'],
]

export interface Person { id: string; name: string }

/** Rough sound of a name written in Latin letters, with Indian spellings brought together. */
const sound = (w: string) => w.toLowerCase().replace(/[^a-z]/g, '').replace(/ee|ii|ie|ea|y/g, 'i').replace(/oo|ou/g, 'u').replace(/ph/g, 'f').replace(/([bcdgjkt])h/g, '$1').replace(/w/g, 'v').replace(/ck|c|q/g, 'k').replace(/z/g, 's').replace(/x/g, 'ks').replace(/(.)\1+/g, '$1')
const bones = (s: string) => s.replace(/[aeiou]+/g, 'a')
const distance = (a: string, b: string) => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}
const soundIndex = new WeakMap<ReadonlySet<string>, Map<string, string[]>>()
const bySound = (words: ReadonlySet<string>) => {
  let ix = soundIndex.get(words)
  if (!ix) {
    ix = new Map()
    for (const w of words) { const s = bones(sound(w)); if (s && w[0] !== "'") { const list = ix.get(s); if (list) list.push(w); else ix.set(s, [w]) } }
    soundIndex.set(words, ix)
  }
  return ix
}
/** What the model may hear for a first name: the name itself, near words, or two words that together sound like it. The best come first. */
export function heardAs(name: string, words: ReadonlySet<string>): string[] {
  const first = name.trim().toLowerCase().split(/\s+/)[0]!.replace(/[^a-z']/g, '')
  if (first.length < 2) return []
  const s = sound(first)
  const near: [string, number][] = []
  const pairs: [string, number][] = []
  const ix = bySound(words)
  if (!words.has(first)) for (let i = 2; i < s.length; i++) {
    // The two closest words for each half.
    const half = (part: string) => (ix.get(bones(part)) ?? []).map((w): [string, number] => [w, distance(sound(w), part) * 4 + w.length]).sort((a, b) => a[1] - b[1]).slice(0, 2)
    for (const [a, da] of half(s.slice(0, i))) for (const [b, db] of half(s.slice(i))) pairs.push([`${a} ${b}`, da + db])
  }
  for (const w of ix.get(bones(s)) ?? []) {
    if (w !== first && Math.abs(w.length - first.length) <= 3) near.push([w, distance(sound(w), s) * 4 + distance(w, first)])
  }
  return [...(words.has(first) ? [first] : []), ...near.sort((a, b) => a[1] - b[1]).slice(0, words.has(first) ? 2 : 4).map(([w]) => w), ...pairs.sort((a, b) => a[1] - b[1]).slice(0, 8).map(([p]) => p)]
}

export interface Vocabulary { phrases: string[]; meaning: Map<string, Action[]> }
/** Every phrase that is listened for. Phrases with unknown words are dropped, as the engine would mangle them. */
export function vocabulary(people: Person[], words: ReadonlySet<string>): Vocabulary {
  const meaning = new Map<string, Action[]>()
  const rank = new Map<string, number>()
  const add = (phrase: string, a: Action) => {
    if (!phrase.split(' ').every((w) => words.has(w))) return
    const has = meaning.get(phrase) ?? []
    if (!has.some((x) => JSON.stringify(x) === JSON.stringify(a))) meaning.set(phrase, [...has, a])
  }
  const ask = (phrase: string, topic: Topic) => {
    const tomorrow = /\btomorrow\b/.test(phrase)
    if (!tomorrow || DATED.has(topic)) add(phrase, { do: 'ask', topic, ...(tomorrow ? { tomorrow } : {}) })
  }
  for (const [route, names] of SCREENS) for (const n of names) for (const v of ['', ...VERBS]) add(`${v} ${n}`.trim(), { do: 'open', route })
  for (const [topic, names] of TOPICS) for (const n of names) for (const a of ASK) ask(`${a} ${n}`, topic)
  for (const [topic, lines] of QUESTIONS) for (const l of lines) ask(l, topic)
  for (const [what, names] of OTHERS) for (const n of names) add(n, { do: what })
  for (const p of people.slice(0, 200)) for (const [i, w] of heardAs(p.name, words).entries()) for (const v of ['open', 'show', 'show me', 'select', 'of', 'for']) {
    const phrase = `${v} ${w}`
    // A person never takes over the name of a screen, and the closest name wins. Equal names stay ambiguous.
    if (meaning.get(phrase)?.some((a) => a.do !== 'person')) continue
    const old = rank.get(phrase) ?? Infinity
    if (i < old) { meaning.delete(phrase); rank.set(phrase, i) }
    if (i <= old) add(phrase, { do: 'person', id: p.id })
  }
  // "horoscope for leo", "leo horoscope". Signs the model does not know are matched by sound. A person of the same name wins.
  SIGNS_EN.forEach((name, sign) => {
    const w = name.toLowerCase()
    const topic = { do: 'ask', topic: 'rashifal', sign } as const
    for (const heard of words.has(w) ? [w] : heardAs(name, words).slice(0, 4)) {
      for (const v of ['of', 'for']) if (!meaning.has(`${v} ${heard}`)) add(`${v} ${heard}`, topic)
      for (const v of ['', ...ASK, ...VERBS]) add(`${v} ${heard} horoscope`.trim(), { ...topic, ...(v.includes('tomorrow') ? { tomorrow: true } : {}) })
    }
  })
  return { phrases: [...meaning.keys()], meaning }
}

export interface Heard { text: string; result?: { word: string; conf: number }[] }
const PLAIN = new Set([...WAKE, ...[...VERBS, ...ASK, ...BEFORE, ...AFTER].flatMap((v) => v.split(' ')), 'select', 'of', 'for'])
/** `today` in "star today" and the like is part of a name, so whole phrases are tried before anything is taken away. */
function understand(text: string, v: Vocabulary): Action[] | null {
  const found = v.meaning.get(text)
  if (found) return found
  const drop = (list: string[], t: string, front: boolean) => { const w = list.find((x) => (front ? t.startsWith(`${x} `) : t.endsWith(` ${x}`))); return w ? (front ? t.slice(w.length + 1) : t.slice(0, -w.length - 1)) : t }
  const front = drop(BEFORE, text, true)
  if (front !== text) return understand(front, v)
  if (/ tomorrow$| tomorrow's /.test(text)) {
    const rest = understand(text.replace(/ (for )?tomorrow$/, '').replace(/ tomorrow's /, " today's "), v)
    const [a] = rest ?? []
    return a?.do === 'ask' && DATED.has(a.topic) ? [{ ...a, tomorrow: true }] : null
  }
  // "moon sign of asha", "show the chart for ravi"
  const who = / (of|for) (?!me$|today$)(.+)$/.exec(text)
  if (who) {
    const people = v.meaning.get(`${who[1]} ${who[2]}`)
    const what = people && understand(text.slice(0, who.index), v)
    const [a] = what ?? []
    if (!people || !a) return null
    // A sign can be named only for the rashifal.
    const named = (sign: boolean) => { const all = people.flatMap((p): Action[] => (p.do === 'person' ? [{ ...a, id: p.id } as Action] : sign ? [p] : [])); return all.length ? all : null }
    if (a.do === 'ask' && PERSONAL.has(a.topic)) return named(a.topic === 'rashifal')
    if (a.do === 'open') return named(a.route === 'rashifal')
    return null
  }
  const back = drop(AFTER, text, false)
  return back !== text ? understand(back, v) : null
}
/** What was meant: actions, `woken` for the wake word alone, or null when it was no command or lacked a needed wake word. */
export function interpret(h: Heard, v: Vocabulary, needWake: boolean): Action[] | 'woken' | null {
  let words = h.text.split(' ').filter((w) => w && w !== '[unk]')
  const woken = WAKE.includes(words[0] ?? '')
  if (needWake && !woken) return null
  if (h.text.includes('[unk]') && needWake) return null
  if (woken) words = words.slice(1)
  if (woken && !words.length) return h.text.includes('[unk]') ? null : 'woken'
  // Judge by the words that carry the meaning: "open" is nearly always heard well.
  const key = (h.result ?? []).filter((r) => r.word !== '[unk]' && !PLAIN.has(r.word))
  if (key.length && key.reduce((n, r) => n + r.conf, 0) / key.length < 0.45) return null
  const text = words.join(' ')
  // A name on its own, as in "of asha", is only part of a sentence.
  return /^(of|for) /.test(text) ? null : understand(text, v)
}
/** Joins between the parts of a sentence. The engine combines them with the phrases by itself. */
const GLUE = [...BEFORE.flatMap((b) => [b, ...['open', 'show me', 'tell me', 'explain'].map((x) => `${b} ${x}`)]), ...AFTER, 'tomorrow', 'for tomorrow', ...['moon sign', 'rising sign', 'birth star', 'chart', 'birth chart', 'period', 'horoscope'].flatMap((x) => [`${x} of`, `${x} for`])]
/** The phrase list for the engine. `[unk]` catches everything else. */
export const grammarOf = (v: Vocabulary, wake: boolean) => JSON.stringify([...v.phrases, ...GLUE, ...WAKE, ...(wake ? v.phrases.map((p) => `${WAKE[0]} ${p}`) : []), '[unk]'])
