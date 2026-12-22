import type { AyanamsaId } from './astro/ayanamsa'
import type { NodeType } from './astro/ephemeris'
import type { SunriseDefinition } from './astro/riseSet'
import { PROVIDERS, type ProviderId } from './astro/sidereal'

/** Bump whenever a change alters results, so cached calculations are discarded. */
export const ENGINE_VERSION = '1.0.0'

export interface CalcConfig {
  ayanamsa: AyanamsaId
  nodeType: NodeType
}

export type MonthSystem = 'amanta' | 'purnimanta'
export type YearStart = 'chaitra' | 'kartika'

export interface PanchangConfig {
  ayanamsa: AyanamsaId
  provider: ProviderId
  monthSystem: MonthSystem
  /** When the Vikram Samvat year begins. */
  yearStart: YearStart
  sunrise: SunriseDefinition
}

export const REGIONAL_PRESETS: Record<string, { label: string; monthSystem: MonthSystem; yearStart: YearStart }> = {
  north: { label: 'North India (Purnimanta, Chaitra)', monthSystem: 'purnimanta', yearStart: 'chaitra' },
  south: { label: 'Maharashtra, Karnataka, Andhra, Telangana (Amanta, Chaitra)', monthSystem: 'amanta', yearStart: 'chaitra' },
  gujarat: { label: 'Gujarat (Amanta, Kartika)', monthSystem: 'amanta', yearStart: 'kartika' },
}

export const DEFAULT_CALC: CalcConfig = { ayanamsa: 'lahiri', nodeType: 'mean' }
export const DEFAULT_PANCHANG: PanchangConfig = {
  ayanamsa: 'lahiri', provider: 'astronomy-engine', monthSystem: 'purnimanta', yearStart: 'chaitra', sunrise: 'upperLimb',
}

/** Kundali work always uses the full-planet provider. */
export const chartProvider = PROVIDERS['astronomy-engine']
