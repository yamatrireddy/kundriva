import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useApp } from './store'

/** Spoken lines use only voices installed on this computer. Voices that run on a server are never chosen, because the text can hold personal details. */
type Kind = 'screen' | 'result'
interface VoiceState {
  /** The line being spoken, also shown as a caption. */
  line: string | null
  voices: SpeechSynthesisVoice[]
  /** What the assistant repeats on request. */
  summary: string
  /** The briefing is read once per start, and again on request. */
  briefed: boolean
}
export const useVoice = create<VoiceState>(() => ({ line: null, voices: [], summary: '', briefed: false }))

export interface VoiceInfo { name: string; lang: string; localService: boolean }
export const isIndian = (v: VoiceInfo) => /^en[-_]IN/i.test(v.lang)
/** The wanted voice, else an Indian English one, else the nearest English voice. */
export function chooseVoice<V extends VoiceInfo>(voices: V[], wanted: string): V | null {
  const local = voices.filter((v) => v.localService)
  const rank = (v: V) => {
    const male = /george|ryan|thomas|daniel|david|mark|guy|ravi|\bmale/i.test(v.name)
    return (isIndian(v) ? 6 : /^en[-_]GB/i.test(v.lang) ? 4 : /^en/i.test(v.lang) ? 2 : -10) + (male ? 1 : 0)
  }
  return local.find((v) => v.name === wanted) ?? local.filter((v) => rank(v) > 0).sort((a, b) => rank(b) - rank(a))[0] ?? null
}

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined)
export function refreshVoices() {
  useVoice.setState({ voices: synth()?.getVoices().filter((v) => v.localService) ?? [] })
}
/** The list arrives a moment after start-up. */
export function loadVoices() {
  refreshVoices()
  synth()?.addEventListener('voiceschanged', refreshVoices)
}

let current: { kind: Kind; end: () => void } | null = null
let pending: string | null = null
let turn = 0

export function hush() {
  turn++
  pending = null
  current = null
  synth()?.cancel()
  useVoice.setState({ line: null })
}

function start(text: string, kind: Kind) {
  const mine = ++turn
  const { settings } = useApp.getState()
  const s = synth()
  const voice = chooseVoice(useVoice.getState().voices, settings.voiceName)
  let timer: ReturnType<typeof setTimeout> | undefined
  const end = () => {
    clearTimeout(timer)
    if (mine !== turn) return
    current = null
    const next = pending
    pending = null
    if (next) start(next, 'result')
    else useVoice.setState({ line: null })
  }
  current = { kind, end }
  useVoice.setState({ line: text })
  // Without a voice the caption still appears. With one, this only guards against an engine that never reports the end.
  timer = setTimeout(end, 2000 + text.length * (s && voice ? 200 : 55))
  if (!s || !voice) return
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = settings.voiceRate
  u.pitch = isIndian(voice) ? 1 : 0.9
  u.onend = end
  u.onerror = end
  s.speak(u)
}

/** A screen line interrupts everything. A result waits for the screen line and replaces an older result. */
export function say(text: string, kind: Kind = 'result') {
  if (!useApp.getState().settings.voice) return
  if (kind === 'result' && current?.kind === 'screen') pending = text
  else { pending = null; start(text, kind) }
}

/** Speaks a result once it is known and again whenever it changes. */
export function useAnnounce(text: string | null, quiet = false) {
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (!text || last.current === text) return
    last.current = text
    useVoice.setState({ summary: text })
    if (!quiet) say(text)
  }, [text, quiet])
}

/** Notices name files. The path is left to the screen. */
export const spokenNotice = (text: string) => text.replace(/\s(?:saved to|exported to|to|as) (?:\/|[A-Z]:\\|\\\\).*$/i, (m) => (/saved/i.test(m) ? ' saved.' : '.'))

export const greeting = (hour: number) => (hour >= 4 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening')

export const welcome = (name: string) => (name ? `Welcome ${name}` : 'Welcome')

let audio: AudioContext | undefined
let awake: Promise<unknown> | undefined
/** Creating the first AudioContext freezes the page for a second or more while the system opens its sound device. Listing the devices starts the same service without blocking. It does not open the microphone. */
export const wakeSound = () => (awake ??= Promise.resolve(navigator.mediaDevices?.enumerateDevices()).catch(() => {}))
/** Short synthesised interface sounds; no audio files. */
export async function chime(kind: 'tick' | 'start') {
  if (!useApp.getState().settings.sounds) return
  const asked = performance.now()
  await wakeSound()
  if (kind === 'tick' && performance.now() - asked > 300) return // Too late to belong to the click.
  try {
    audio ??= new AudioContext()
    const at = audio.currentTime
    for (const [i, hz] of (kind === 'tick' ? [1320] : [392, 587, 880]).entries()) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      const t = at + i * 0.09
      const len = kind === 'tick' ? 0.05 : 0.35
      osc.frequency.value = hz
      gain.gain.setValueAtTime(kind === 'tick' ? 0.025 : 0.05, t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
      osc.connect(gain).connect(audio.destination)
      osc.start(t)
      osc.stop(t + len)
    }
  } catch { /* A computer without a sound device stays silent. */ }
}
