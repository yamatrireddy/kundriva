import { create } from 'zustand'
import { DEFAULT_SETTINGS, type Place, type Profile, type Settings } from '@shared/contracts'
import { call } from './api'

export type Route = 'dashboard' | 'generate' | 'matching' | 'lalkitab' | 'vedic' | 'panchang' | 'rashifal' | 'dasha' | 'varshphal' | 'profiles' | 'reports' | 'settings' | 'ask'
export const SCREEN_NAMES: Record<Route, string> = {
  dashboard: 'Dashboard', generate: 'Generate Kundali', matching: 'Kundali Matching', lalkitab: 'Lal Kitab', vedic: 'Vedic Astrology', panchang: 'Panchang',
  rashifal: 'Rashifal', dasha: 'Dasha', varshphal: 'Varshphal', profiles: 'Saved Profiles', reports: 'Reports', settings: 'Settings', ask: 'Ask Kundriva',
}
/** The main menu, in order from left to right. It has twelve places, so Ask Kundriva opens from the bar at the top. */
export const SCREEN_MENU: Route[] = ['dashboard', 'generate', 'vedic', 'lalkitab', 'matching', 'panchang', 'rashifal', 'dasha', 'varshphal', 'profiles', 'reports', 'settings']
interface Toast { id: number; text: string; tone: 'info' | 'error' }
interface State {
  route: Route
  profiles: Profile[]
  profileId: string | null
  editing: Profile | null
  settings: Settings
  ready: boolean
  locating: boolean
  toasts: Toast[]
  go: (route: Route, profileId?: string) => void
  edit: (p: Profile) => void
  select: (id: string) => void
  load: () => Promise<void>
  refreshProfiles: () => Promise<void>
  saveSettings: (patch: Partial<Settings>) => Promise<void>
  /** Makes the current location the default place. `quiet` is for the start of the app, where a failure keeps the saved place. */
  locate: (quiet?: boolean) => Promise<Place | null>
  notify: (text: string, tone?: Toast['tone']) => void
  dismiss: (id: number) => void
  /** Run an action and show any failure to the user. */
  attempt: <T>(fn: () => Promise<T>) => Promise<T | undefined>
}

let toastId = 0
export const useApp = create<State>((set, get) => ({
  route: 'dashboard', profiles: [], profileId: null, editing: null, settings: DEFAULT_SETTINGS, ready: false, locating: false, toasts: [],
  go: (route, profileId) => set((s) => ({ route, editing: null, profileId: profileId ?? s.profileId })),
  edit: (p) => set({ route: 'generate', editing: p }),
  select: (profileId) => set({ profileId }),
  load: async () => {
    const [settings] = await Promise.all([call('settings:get'), get().refreshProfiles()])
    set({ settings, ready: true })
  },
  refreshProfiles: async () => {
    const profiles = await call('profiles:list', {})
    set((s) => ({ profiles, profileId: profiles.some((p) => p.id === s.profileId) ? s.profileId : (profiles[0]?.id ?? null) }))
  },
  saveSettings: async (patch) => {
    await get().attempt(async () => set({ settings: await call('settings:update', patch) }))
  },
  locate: async (quiet = false) => {
    if (get().locating) return null
    set({ locating: true })
    try {
      const place = await call('places:current')
      // A place chosen by hand in the meantime is kept.
      if (quiet && !get().settings.followLocation) return null
      const before = get().settings
      if (before.followLocation && JSON.stringify(before.place) === JSON.stringify(place)) { if (!quiet) get().notify(`Your place is ${place.placeName}.`); return place }
      set({ settings: await call('settings:update', { place, followLocation: true }) })
      get().notify(`Your place is now ${place.placeName}.`)
      return place
    } catch (e) {
      if (!quiet) get().notify(e instanceof Error ? e.message : String(e), 'error')
      return null
    } finally {
      set({ locating: false })
    }
  },
  notify: (text, tone = 'info') => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }))
    if (tone === 'info') setTimeout(() => get().dismiss(id), 6000)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  attempt: async (fn) => {
    try {
      return await fn()
    } catch (e) {
      get().notify(e instanceof Error ? e.message : String(e), 'error')
      return undefined
    }
  },
}))
