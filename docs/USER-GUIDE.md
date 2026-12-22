# User guide

## Install

**Windows.** Run `Kundriva-Setup-<version>-x64.exe` and follow the steps. No administrator rights are needed. The installer is not code-signed, so Windows SmartScreen may warn you: choose *More info*, then *Run anyway*, only if you got the file from a source you trust.

**Linux.** Either install the package with `sudo apt install ./Kundriva-<version>-amd64.deb`, or make the AppImage executable with `chmod +x Kundriva-<version>-x86_64.AppImage` and open it.

After installation no internet connection is needed.

## First Kundali

1. Open **Generate Kundali** and enter the name, date and local clock time of birth.
2. Choose the country, start typing the birthplace and pick it from the list. This fills the latitude, longitude and time zone. The list holds about 172,000 cities, towns and villages, works offline, and understands many former names and local scripts, such as Poona or पुणे. If the place is not listed, keep the name you typed and enter its coordinates and time zone yourself. Typing a new name clears the old coordinates; press Esc to bring the previous place back.
3. Choose **Save and generate**.

A minute matters: the ascendant moves about one degree every four minutes. The app warns you when a clock change made the time ambiguous or impossible.

## App bar

The bar at the top is always available. Search people and screens with **Ctrl+K**, start a **New Kundali**, switch between light and dark, or collapse the menu to icons.

## Screens

| Screen | What it does |
| --- | --- |
| Dashboard | Today's Panchang and recent profiles |
| Vedic Astrology | Birth chart, planets, bhavas, 16 divisional charts, yogas, doshas, Sade Sati |
| Lal Kitab | House-based chart, planet conditions, remedies, planetary debts |
| Dasha | Vimshottari periods to four levels |
| Varshphal | Annual charts, Vedic (Tajika) and Lal Kitab shown separately |
| Kundali Matching | Choose saved profiles or enter new birth details for either person. Ashtakoota score out of 36, with Mangal Dosha reported separately |
| Panchang | Day and month views for any place |
| Saved Profiles | Search, edit and delete people |
| Reports | PDF reports you created |
| Settings | Calculation options, rules, backup, export and deletion |

Editing birth details discards the stored calculations for that person. PDF reports you already made are kept as issued.

## Calculation options

- **Ayanamsa:** Lahiri (default), Raman, Krishnamurti, Yukteshwar, Fagan-Bradley.
- **Regional convention:** sets how lunar months end and when the Vikram year begins.
- **Lal Kitab rules:** the built-in set is a condensed paraphrase, not a transcription of the 1939-1952 books. Teachers differ. Use *Export*, change the file (including its `id`), then *Import edition* to use your own version.

Panchang needs a sunrise, so it is unavailable for places and dates with midnight sun or polar night.

## Your data

Everything is in one file, `kundriva.db`:

- Windows: `%APPDATA%\Kundriva`
- Linux: `~/.config/Kundriva`

The database is **not encrypted**. Anyone who can sign in to your computer account can read it, so use a password and disk encryption (BitLocker or LUKS) on shared or portable computers.

**Settings > Delete all data** removes the database and automatic backups. Uninstalling the app does not remove your data. Files you exported or saved elsewhere are never touched.

Astrology is a traditional belief system. Do not use it in place of medical, legal or financial advice.
