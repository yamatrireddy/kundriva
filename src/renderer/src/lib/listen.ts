import { create } from 'zustand'
import { answer } from './answers'
import { grammarOf, interpret, vocabulary, type Action, type Heard, type Vocabulary } from './commands'
import { SCREEN_NAMES, useApp } from './store'
import { chime, hush, say, useVoice } from './voice'

/** Offline voice commands. Sound goes from the microphone to a worker in this app and is never stored or sent. */
interface ListenState {
  state: 'off' | 'starting' | 'on'
  /** The command recognised so far. */
  heard: string
  /** A command is expected now, without the wake word. */
  direct: boolean
  help: boolean
}
export const useListen = create<ListenState>(() => ({ state: 'off', heard: '', direct: false, help: false }))

const RATE = 16000
const COMMAND_MS = 8000
/** The loaded model takes a few hundred megabytes of memory, so it is let go when idle. */
const IDLE_MS = 60_000

type Reply = { event: 'load' } | { event: 'error'; error: string } | { event: 'result'; recognizerId: string; result: Heard } | { event: 'partialresult'; recognizerId: string; result: { partial: string } } | undefined
let engine: Worker | null = null
let loaded: Promise<void> | null = null
let words: Promise<ReadonlySet<string>> | null = null
let vocab: Vocabulary | null = null
let mic: { stream: MediaStream; audio: AudioContext } | null = null
let recognizer = ''
let serial = 0
let run = 0
let commandTimer: ReturnType<typeof setTimeout> | undefined
let idleTimer: ReturnType<typeof setTimeout> | undefined

function unload() {
  engine?.terminate()
  engine = null
  loaded = null
  recognizer = ''
}
function load(): Promise<void> {
  clearTimeout(idleTimer)
  return (loaded ??= new Promise<void>((resolve, reject) => {
    const w = new Worker('/speech/engine.js')
    const fail = (m: string) => { console.warn(m); unload(); reject(new Error('The speech engine could not start.')) }
    engine = w
    w.onerror = (e) => { fail(e.message); if (useListen.getState().state === 'on') stopListening() }
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data?.event === 'load') resolve()
      else if (data?.event === 'error') fail(data.error)
      else if (data?.event === 'result' && data.recognizerId === recognizer) onResult(data.result)
      else if (data?.event === 'partialresult' && data.recognizerId === recognizer) onPartial(data.result.partial)
    }
    w.postMessage({ action: 'load', modelUrl: '/speech/model.tar.gz' })
  }))
}
const loadWords = () => (words ??= fetch('/speech/words.txt').then((r) => r.text()).then((t) => new Set(t.split('\n'))).catch((e: unknown) => { words = null; throw e }))

/** Listens for the people and screens that exist now. */
async function prepare() {
  const { profiles, settings } = useApp.getState()
  vocab = vocabulary(profiles, await loadWords())
  if (recognizer) engine?.postMessage({ action: 'remove', recognizerId: recognizer })
  recognizer = `r${++serial}`
  engine?.postMessage({ action: 'create', recognizerId: recognizer, sampleRate: RATE, grammar: grammarOf(vocab, settings.listen === 'wake') })
  engine?.postMessage({ action: 'set', recognizerId: recognizer, key: 'words', value: true })
}

const micProblem = (e: unknown) => {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotFoundError') return new Error('No microphone was found.')
  if (name === 'NotAllowedError') return new Error('The microphone is blocked. Allow desktop apps to use it in your system’s privacy settings.')
  if (name === 'NotReadableError') return new Error('Another program is using the microphone.')
  return e
}

async function open(mine: number) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch((e: unknown) => { throw micProblem(e) })
  if (mine !== run) { stream.getTracks().forEach((t) => t.stop()); return }
  const audio = new AudioContext({ sampleRate: RATE })
  mic = { stream, audio }
  await audio.audioWorklet.addModule('/speech/capture.js')
  if (mine !== run) return
  const node = new AudioWorkletNode(audio, 'capture')
  node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => { if (mine === run && recognizer) engine?.postMessage({ action: 'audioChunk', recognizerId: recognizer, data, sampleRate: RATE }) }
  audio.createMediaStreamSource(stream).connect(node).connect(audio.destination)
  stream.getAudioTracks()[0]!.onended = () => { if (mine === run) { stopListening(); useApp.getState().notify('The microphone was disconnected.', 'error') } }
}

/** Answers aloud, or on screen while the voice is muted. */
const reply = (text: string) => (useApp.getState().settings.voice ? say(text, 'screen') : useApp.getState().notify(text))
const handsFree = () => useApp.getState().settings.listen === 'wake'

/** Turns the microphone off at once. */
export function stopListening() {
  run++
  clearTimeout(commandTimer)
  mic?.stream.getTracks().forEach((t) => t.stop())
  void mic?.audio.close()
  mic = null
  useListen.setState({ state: 'off', heard: '', direct: false })
  clearTimeout(idleTimer)
  idleTimer = setTimeout(unload, IDLE_MS)
}

function expectCommand() {
  useListen.setState({ direct: true, heard: '' })
  clearTimeout(commandTimer)
  commandTimer = setTimeout(() => {
    if (handsFree()) useListen.setState({ direct: false, heard: '' })
    else { stopListening(); reply('I did not hear a command.') }
  }, COMMAND_MS)
}

async function begin() {
  const mine = ++run
  useListen.setState({ state: 'starting', heard: '' })
  try {
    await load()
    if (mine !== run) return
    await prepare()
    if (mine !== run) return
    await open(mine)
    if (mine === run) useListen.setState({ state: 'on' })
  } catch (e) {
    if (mine !== run) return
    stopListening()
    useApp.getState().notify(e instanceof Error ? e.message : String(e), 'error')
  }
}

/** The microphone button: expects one command, or stops. */
export async function askForCommand() {
  const s = useListen.getState()
  if (s.direct || s.state === 'starting') {
    if (handsFree() && s.state === 'on') { clearTimeout(commandTimer); useListen.setState({ direct: false, heard: '' }) } else stopListening()
    return
  }
  hush()
  if (s.state === 'off') await begin()
  if (useListen.getState().state === 'on') { chime('tick'); expectCommand() }
}

/** Keeps the microphone in step with the setting and with the saved people. */
export async function syncListening() {
  const { state } = useListen.getState()
  if (!handsFree()) { if (state !== 'off' && (!useListen.getState().direct || useApp.getState().settings.listen === 'off')) stopListening(); return }
  if (state === 'off') await begin()
  else if (state === 'on') await prepare()
}

const ASKED = 'Finding the answer…'
function onPartial(text: string) {
  const { heard, direct } = useListen.getState()
  if (!direct || !vocab) return
  // The engine's own words are sound-alikes such as "punch on", so show what they stand for.
  const actions = interpret({ text }, vocab, false)
  const [a] = Array.isArray(actions) ? actions : []
  const shown = !a ? '' : a.do === 'person' ? (useApp.getState().profiles.find((p) => p.id === a.id)?.name ?? '') : a.do === 'open' ? SCREEN_NAMES[a.route] : a.do === 'ask' ? ASKED : `${a.do[0]!.toUpperCase()}${a.do.slice(1)}`
  if (shown !== heard) useListen.setState({ heard: shown })
}

function onResult(h: Heard) {
  const { direct, state } = useListen.getState()
  if (!h.text || !vocab || state !== 'on') return
  const actions = interpret(h, vocab, !direct)
  // While the assistant talks, only a request to be quiet counts. The rest may be its own voice.
  if (useVoice.getState().line && (!Array.isArray(actions) || !actions.some((a) => a.do === 'stop' || a.do === 'mute'))) return
  if (actions === 'woken') { hush(); chime('tick'); expectCommand(); return }
  if (!direct && !actions) return
  clearTimeout(commandTimer)
  if (handsFree()) useListen.setState({ direct: false, heard: '' })
  else stopListening()
  if (actions) perform(actions)
  else reply('Sorry, I did not understand. You can ask, for example, “what is today’s tithi”, or say “help”.')
}

export function perform(actions: Action[]) {
  const { go, route, saveSettings, settings } = useApp.getState()
  const [a] = actions
  if (!a) return
  if (actions.length > 1) { go('profiles'); reply('More than one person sounds like that. Please choose.'); return }
  const main = document.querySelector('main')
  switch (a.do) {
    case 'open': return go(a.route, a.id)
    case 'ask': void useApp.getState().attempt(async () => { const text = await answer(a); useVoice.setState({ summary: text }); reply(text) }); return
    // Stay on the screen when it shows a person already.
    case 'person': return go(['vedic', 'lalkitab', 'dasha', 'varshphal'].includes(route) ? route : 'vedic', a.id)
    case 'briefing':
      if (route === 'dashboard') say(useVoice.getState().summary, 'screen')
      else { useVoice.setState({ briefed: false }); go('dashboard') }
      return
    case 'repeat': return say(useVoice.getState().summary, 'screen')
    case 'stop': return hush()
    case 'mute': hush(); void saveSettings({ voice: false }); return
    case 'dark': case 'light': void saveSettings({ theme: a.do }); return say(a.do === 'dark' ? 'Dark display.' : 'Light display.', 'screen')
    case 'menu': void saveSettings({ navCollapsed: !settings.navCollapsed }); return
    case 'help': useListen.setState({ help: true }); return say('Here is what you can say.', 'screen')
    case 'down': case 'up': main?.scrollBy({ top: (a.do === 'down' ? 0.8 : -0.8) * main.clientHeight, behavior: 'smooth' })
  }
}
