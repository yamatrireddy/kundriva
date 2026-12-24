# Architecture

```
React renderer (sandboxed)  ->  preload: 49 fixed functions  ->  ipc.ts: sender check + Zod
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

## Ask Kundriva

An optional trial, off by default. The model never calculates and decides as little as possible:

1. `lib/ask.ts` gives a fixed reply to questions about death, illness, money and the like, without the model.
2. The model picks one of eleven topics. A grammar allows nothing else.
3. `lib/ask.ts` reads names, days, signs and times with plain code. In tests the model missed names and took "next Monday" for tomorrow, so it is not asked for them. An unknown name or another date gets a question back, never a guess.
4. The facts come from the same calculations as the screens. Conclusions, such as the weak points of a match or whether a time is inside Rahu Kaal, are part of the facts.
5. The model words the facts. `isFaithful` hides the wording if it holds a number, sign, planet or star that the facts do not. It cannot notice a wrong meaning, so the facts are always shown.

`src/main/ai/host.ts` runs `node-llama-cpp` (MIT) on the processor in an Electron utility process, so a fault cannot close the app. Building and downloading are turned off in it, but the operating system does not stop that process from using the network. `process.ts` starts it with the first question and closes it after five idle minutes, a two-minute time limit or when the feature is turned off.

`assistant.ts` accepts only the file described in `src/shared/ai.ts`, by size and SHA-256, and refuses it when its size or date changes later. The renderer never learns the path, which is kept outside the settings and exports, though a backup contains it. Questions are not stored or logged.

To run the test with the real model, set `KUNDRIVA_AI_MODEL` to the file and run `npx playwright test ask`. `scripts/smoke-packaged.mjs` uses the same variable. Hindi and Telugu are not offered yet: a native speaker has to review the answers first.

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
| Matching | Ashtakoota, and ten poruthams by the Kerala and the Telugu, Tamil and Kannada methods. Exceptions are listed but never change the score |
| Matching by name | Avakahada syllables give the nakshatra and pada, then the same star matching |
| Calendars | Amanta or purnimanta lunar months, 60-year cycle, Saka national calendar, festivals by tithi at the time of day each needs |
| Varshphal | Vedic: sidereal solar return for the birthplace, Muntha, Mudda Dasha. Lal Kitab: 120-year house table |

Swiss Ephemeris was not used: it requires either the AGPL or a paid licence, which would constrain distribution. A provider for it can be added behind `EphemerisProvider`.

Vedic and Lal Kitab modules never import each other, which a test enforces.

### What has been validated

- Positions against worked examples in Meeus and known J2000 values, and the two providers against each other over 1900-2099.
- Panchang against published New Delhi tithi times, festival dates and intercalary months (`packages/engine/src/panchang/validation.json`).
- The published chart of independent India (15 August 1947), its Dasha dates, and Saturn's sign entry of January 2023.

- Astro-Vision's published sample reports (`tests/unit/lifesign.test.ts`): a LifeSign 12.5 horoscope (ayanamsa and Lagna within 10 seconds of arc, planets within 2 minutes, sunrise to the minute) and two SoulMate couples (every porutham, ratings of 50, 55 and 60%, 25 of 36, Mars houses, papa points, dasha ends).

### How matching follows LifeSign

Star lists, counts, signs and the one-year dasa sandhi gap come from Astro-Vision's blog where it states them. The rest is inferred from the samples or taken from common tradition:

- The rating is Good 1, Satisfactory 0.5, out of ten. This gives all three printed ratings, but Astro-Vision does not state it.
- Lord friendships for Kerala are those of Brihat Jataka 2.15. For Tamil they are the natural ones.
- Stree Deergha in Kerala: above 15 is stated. That 16 to 18 is only Satisfactory rests on one sample.
- Papa points use equal weights (1-1-1), as in the samples. Totals one apart count as equal, also when the bride's is higher, as in a sample. The blog states a stricter rule.
- Gun Milan keeps our Vashya table. `bySigns` holds the score with Vashya by pairs of signs, which one sample shows.
- The words for a rating (below 50, 50 to 69, 70 and above) are ours.
- A LifeSign 14 sample in Tamil prints an ayanamsa 9 minutes lower for 2010 than ours. LifeSign 12.5 and SoulMate agree with ours, so it was not followed.

### What needs expert review

- The Hindi and Telugu wording has not been read by a native astrologer.

- The built-in Lal Kitab effects, remedies and debts are an original condensed paraphrase and have not been checked against a printed edition.
- The Lal Kitab annual table was entered from memory of the published table. Tests prove it is internally consistent (each 12-year block is a Latin square), not that every cell matches a given edition.
- Gana, Vashya and Yoni points follow one common convention. Regional tables differ slightly.

## Current location

`services/location.ts` runs one fixed PowerShell script that asks the Windows location service, and `nearestPlace` turns the position into a town within 100 km. Only the town is stored. `KUNDRIVA_LOCATION` set to `latitude,longitude` replaces the service, and any other value switches it off, as the end-to-end tests do.

## Place search

`resources/places.tsv.br` is a 2.9 MB list built from GeoNames (CC BY 4.0, credited in Settings). The worker thread reads it on the first search and frees it after a minute without work. See `resources/README.md` to refresh it.

## Mobile

Nothing mobile-specific is included. A React Native app could reuse `packages/engine` and `src/shared/contracts.ts` and supply its own storage. Any future sync should be optional and off by default.
