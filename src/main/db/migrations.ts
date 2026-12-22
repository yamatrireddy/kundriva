/**
 * Ordered, append-only migrations. Never edit one that has shipped: its checksum is
 * recorded in each database and verified on start.
 */
export interface Migration {
  version: number
  name: string
  sql: string
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
CREATE TABLE birth_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  relation TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('male','female','other')),
  birth_date TEXT NOT NULL,
  birth_time TEXT NOT NULL,
  place_name TEXT NOT NULL,
  latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  timezone TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX idx_profiles_name ON birth_profiles (name COLLATE NOCASE);

-- One row per profile and calculation configuration. Houses, signs, nakshatras,
-- divisional charts and yogas are derived from these values and are not stored.
CREATE TABLE kundali_records (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
  input_hash TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  ayanamsa TEXT NOT NULL,
  node_type TEXT NOT NULL,
  utc_ms INTEGER NOT NULL,
  ascendant REAL NOT NULL,
  midheaven REAL NOT NULL,
  ayanamsa_value REAL NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (profile_id, input_hash)
) STRICT;

CREATE TABLE planetary_positions (
  kundali_id TEXT NOT NULL REFERENCES kundali_records(id) ON DELETE CASCADE,
  graha TEXT NOT NULL,
  longitude REAL NOT NULL,
  latitude REAL NOT NULL,
  speed REAL NOT NULL,
  PRIMARY KEY (kundali_id, graha)
) STRICT, WITHOUT ROWID;

-- Mahadashas only. Lower levels are exact subdivisions of these.
CREATE TABLE dasha_records (
  kundali_id TEXT NOT NULL REFERENCES kundali_records(id) ON DELETE CASCADE,
  year_days REAL NOT NULL,
  sequence INTEGER NOT NULL,
  lord TEXT NOT NULL,
  start_ms REAL NOT NULL,
  end_ms REAL NOT NULL,
  PRIMARY KEY (kundali_id, year_days, sequence)
) STRICT, WITHOUT ROWID;

CREATE TABLE varshphal_records (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
  system TEXT NOT NULL CHECK (system IN ('tajika','lalkitab')),
  year INTEGER NOT NULL,
  input_hash TEXT NOT NULL,
  result_json TEXT NOT NULL CHECK (json_valid(result_json)),
  created_at INTEGER NOT NULL,
  UNIQUE (profile_id, system, year, input_hash)
) STRICT;

CREATE TABLE matching_results (
  id TEXT PRIMARY KEY,
  groom_id TEXT NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
  bride_id TEXT NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
  input_hash TEXT NOT NULL,
  total REAL NOT NULL CHECK (total BETWEEN 0 AND 36),
  result_json TEXT NOT NULL CHECK (json_valid(result_json)),
  created_at INTEGER NOT NULL,
  UNIQUE (groom_id, bride_id, input_hash),
  CHECK (groom_id <> bride_id)
) STRICT;
CREATE INDEX idx_matching_bride ON matching_results (bride_id);
CREATE INDEX idx_matching_created ON matching_results (created_at DESC);

CREATE TABLE panchang_results (
  input_hash TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  result_json TEXT NOT NULL CHECK (json_valid(result_json)),
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX idx_panchang_created ON panchang_results (created_at);

CREATE TABLE astrology_rule_sets (
  id TEXT PRIMARY KEY,
  system TEXT NOT NULL CHECK (system IN ('lalkitab')),
  name TEXT NOT NULL,
  edition TEXT NOT NULL,
  version TEXT NOT NULL,
  source TEXT NOT NULL,
  rules_json TEXT NOT NULL CHECK (json_valid(rules_json)),
  builtin INTEGER NOT NULL CHECK (builtin IN (0,1)),
  installed_at INTEGER NOT NULL
) STRICT;

CREATE TABLE lal_kitab_placements (
  rule_set_id TEXT NOT NULL REFERENCES astrology_rule_sets(id) ON DELETE CASCADE,
  graha TEXT NOT NULL,
  house INTEGER NOT NULL CHECK (house BETWEEN 1 AND 12),
  effect TEXT NOT NULL,
  PRIMARY KEY (rule_set_id, graha, house)
) STRICT, WITHOUT ROWID;

CREATE TABLE lal_kitab_remedies (
  rule_set_id TEXT NOT NULL,
  graha TEXT NOT NULL,
  house INTEGER NOT NULL,
  position INTEGER NOT NULL,
  remedy TEXT NOT NULL,
  PRIMARY KEY (rule_set_id, graha, house, position),
  FOREIGN KEY (rule_set_id, graha, house) REFERENCES lal_kitab_placements(rule_set_id, graha, house) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  profile_id TEXT REFERENCES birth_profiles(id) ON DELETE CASCADE,
  match_id TEXT REFERENCES matching_results(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  pdf BLOB NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX idx_reports_created ON reports (created_at DESC);
CREATE INDEX idx_reports_profile ON reports (profile_id);
CREATE INDEX idx_reports_match ON reports (match_id);

CREATE TABLE calculation_history (
  id INTEGER PRIMARY KEY,
  profile_id TEXT REFERENCES birth_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  duration_ms REAL NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX idx_history_created ON calculation_history (created_at DESC);
CREATE INDEX idx_history_profile ON calculation_history (profile_id);

CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL CHECK (json_valid(value_json))
) STRICT, WITHOUT ROWID;
`,
  },
]
