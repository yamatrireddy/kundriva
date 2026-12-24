/** Explicit IPC allowlist. The preload script exposes these and nothing else. */
export const CHANNELS = [
  'app:info', 'app:integrity',
  'window:state', 'window:control',
  'profiles:list', 'profiles:get', 'profiles:create', 'profiles:update', 'profiles:delete',
  'kundali:get', 'lalkitab:get', 'lalkitab:varshphal', 'varshphal:tajika',
  'matching:run', 'matching:list', 'matching:delete',
  'panchang:day', 'panchang:month',
  'sky:now', 'rashifal:day',
  'places:countries', 'places:search', 'places:current',
  'reports:generate', 'reports:list', 'reports:save', 'reports:delete',
  'rulesets:list', 'rulesets:activate', 'rulesets:import', 'rulesets:exportTemplate', 'rulesets:delete',
  'settings:get', 'settings:update',
  'history:list', 'history:clear',
  'backup:create', 'backup:restore', 'backup:auto', 'backup:listAuto',
  'ai:status', 'ai:choose', 'ai:understand', 'ai:explain', 'ai:cancel',
  'data:exportAll', 'data:exportProfile', 'data:import', 'data:deleteAll',
] as const
export type Channel = (typeof CHANNELS)[number]
