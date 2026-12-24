# Architecture

```
React renderer (sandboxed)  ->  preload: 42 fixed functions  ->  ipc.ts: sender check + Zod
                                                                       |
                                         handlers.ts  ->  repository.ts  ->  SQLite
                                              |
                                         worker thread  ->  packages/engine
```

There is no server. `packages/engine` imports only `astronomy-engine` and `zod`, which a test enforces, so it can be reused in React Native.

## Security

- `contextIsolation`, `sandbox` and no `nodeIntegration`. The renderer never sees SQLite, file paths it could open, or `ipcRenderer`.
- The window has no system frame or menu. The page draws the title bar, and its buttons use two fixed IPC operations: `window:state` and `window:control` (minimize, maximize or restore, close).
- Every IPC call must come from the main frame of the app window and pass a strict schema. Unexpected errors are logged locally and shown as a generic message.
- The interface is served from `app://kundriva` with a Content Security Policy. The session cancels every request to a network address and denies all permissions, navigation, pop-ups and downloads.
- PDFs are printed in a hidden window with JavaScript disabled and a throwaway in-memory session. All text in reports is escaped.
- Packaged builds load only from the integrity-checked archive and ignore Node.js environment options.
- Files chosen for restore must match the expected schema exactly, so a crafted database cannot add triggers or views.
- Speech uses the browser speech API with `localService` voices only (`lib/voice.ts`), because spoken lines contain names and chart details.

- The microphone is refused unless voice commands are on, and only the app's own main frame can ask. The camera is always refused.
- The speech engine is a worker with its own policy: it may compile its bundled WebAssembly but cannot run text as code or reach the network. `scripts/build-speech.mjs` removes the package's dynamic code and its browser-storage copy of the model.

## Charts

`chartGeometry.ts` holds the layout for the flat chart, the PDF reports and the 3D model. `lib/chart3d.ts` draws the model, and `lib/rashi3d.ts` the model of a single rashi, on the stage in `lib/stage3d.ts`, with Three.js (MIT, see `src/renderer/public/three-LICENSE.txt`), which is bundled and loaded only when the model is first shown. If WebGL is missing, the flat chart returns with a notice. `lib/rashiArt.ts` holds the twelve rashi drawings as cut shapes with mandala lace. The icons, the chart tiles and the picture view come from these shapes. The 3D figures are sculpted separately: `lib/rashiSculpture.ts` describes each rashi as soft solids, `lib/sculpt.ts` melts and carves them into one skin, with finer cells at faces and hands, the run of the hair and the depth of each crevice, and `lib/castWorker.ts` does this in a worker so that the screen stays responsive. A finished figure is kept until the app closes. `lib/rashi3d.ts` gives the skin its metal, hair grain, scales, engraving and light. `RashiSprite` places the drawings in the page once, and every icon refers to them.

## Rashifal

`packages/engine/src/rashifal` counts the grahas at sunrise from each of the twelve signs (gochar). The Moon's house selects the text and moves every area up or down by one; two further grahas per area add or take one. Areas run from 1 to 5, and the overall score is their mean. The channel `rashifal:day` returns all twelve signs and keeps them in memory only.

## Voice commands

`lib/listen.ts` runs the microphone and the engine, and `lib/commands.ts` holds the phrases. The engine gets a closed phrase list, so other talk comes back as unknown. Vosk's small models know no Sanskrit, so each term lists English sound-alikes, found by decoding synthesised speech. Names are matched the same way at run time. `interpret` takes polite words and `today`, `tomorrow` or `of <name>` off a sentence until a known phrase is left. `lib/answers.ts` answers questions from the same calculations as the screens, and `lib/plain.ts` words them. The model is loaded on first use and released after a minute without listening.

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
