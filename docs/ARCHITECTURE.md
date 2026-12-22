# Architecture

```
React renderer (sandboxed)  ->  preload: 39 fixed functions  ->  ipc.ts: sender check + Zod
                                                                       |
                                         handlers.ts  ->  repository.ts  ->  SQLite
                                              |
                                         worker thread  ->  packages/engine
```

There is no server. `packages/engine` imports only `astronomy-engine` and `zod`, which a test enforces, so it can be reused in React Native.

## Security

- `contextIsolation`, `sandbox` and no `nodeIntegration`. The renderer never sees SQLite, file paths it could open, or `ipcRenderer`.
- Every IPC call must come from the main frame of the app window and pass a strict schema. Unexpected errors are logged locally and shown as a generic message.
- The interface is served from `app://kundriva` with a Content Security Policy. The session cancels every request to a network address and denies all permissions, navigation, pop-ups and downloads.
- PDFs are printed in a hidden window with JavaScript disabled and a throwaway in-memory session. All text in reports is escaped.
- Packaged builds load only from the integrity-checked archive and ignore Node.js environment options.
- Files chosen for restore must match the expected schema exactly, so a crafted database cannot add triggers or views.

## Database

`src/main/db/migrations.ts` holds ordered, append-only migrations. Each runs in a transaction and its checksum is recorded; never edit one that has shipped. SQLite runs with foreign keys, WAL, full sync and `secure_delete`.

Only irreducible results are stored: positions, angles and Mahadashas. Signs, houses, nakshatras, divisional charts and sub-periods are derived. Stored results are keyed by a hash of the inputs, options and `ENGINE_VERSION`. **Raise `ENGINE_VERSION` whenever a change alters results.**

## Calculation methods

| Area | Method |
| --- | --- |
| Planets | `astronomy-engine` (MIT), apparent geocentric positions, bundled |
| Panchang alternative | Internal Meeus series for the Sun and Moon, about 0.01 degree |
| Ayanamsa | Published epoch values with IAU 2006 precession |
| Houses | Whole sign; Sripati midpoints for reference |
| Divisional charts | Parashari rules, D1 to D60 |
| Dasha | Vimshottari, 365.25-day or 360-day year |
| Matching | Ashtakoota. Exceptions are listed but never change the score |
| Varshphal | Vedic: sidereal solar return for the birthplace, Muntha, Mudda Dasha. Lal Kitab: 120-year house table |

Swiss Ephemeris was not used: it requires either the AGPL or a paid licence, which would constrain distribution. A provider for it can be added behind `EphemerisProvider`.

Vedic and Lal Kitab modules never import each other, which a test enforces.

### What has been validated

- Positions against worked examples in Meeus and known J2000 values, and the two providers against each other over 1900-2099.
- Panchang against published New Delhi tithi times, festival dates and intercalary months (`packages/engine/src/panchang/validation.json`).
- The published chart of independent India (15 August 1947), its Dasha dates, and Saturn's sign entry of January 2023.

### What needs expert review

- The built-in Lal Kitab effects, remedies and debts are an original condensed paraphrase and have not been checked against a printed edition.
- The Lal Kitab annual table was entered from memory of the published table. Tests prove it is internally consistent (each 12-year block is a Latin square), not that every cell matches a given edition.
- Gana, Vashya and Yoni points follow one common convention. Regional tables differ slightly.

## Place search

`resources/places.tsv.br` is a 2.9 MB list built from GeoNames (CC BY 4.0, credited in Settings). The worker thread reads it on the first search and frees it after a minute without work. See `resources/README.md` to refresh it.

## Mobile

Nothing mobile-specific is included. A React Native app could reuse `packages/engine` and `src/shared/contracts.ts` and supply its own storage. Any future sync should be optional and off by default.
