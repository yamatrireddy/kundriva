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

You can fill the form from the keyboard: **Enter** moves to the next field and **Ctrl+Enter** saves. In Private notes, Enter starts a new line.

Type dates as year-month-day, such as 1990-05-17, or open the calendar with its button or the **Down** key. Click the calendar's title to jump by month or year. Day-first and month-first dates are not accepted, because one can be mistaken for the other. Times can be typed as 18:45 or 6:45 pm, or picked from the clock.

## Start-up screen and voice

While the app loads, the grahas light up one after another and the assistant welcomes you by name. The app then opens by itself. Under Settings, Assistant, you can change **Your name** or skip this screen.

The assistant greets you, reads a short briefing for today, names each screen and reads out results, with a caption at the bottom. **It says names and chart details aloud**, so mute it in the app bar when others can hear. Results are explained in everyday words, with the traditional name after them. The same text is shown under **In simple words** on the result screens. The core at the bottom stops the voice or repeats the summary of the open screen.

Speech uses only voices installed on your computer and works offline. Voices that run on a server are never used. An Indian English voice, such as Microsoft Ravi or Heera, is chosen when one is installed, otherwise the nearest English one. To add one on Windows, open Windows Settings, *Time & language*, *Speech*, and under *Manage voices* add English (India); this download comes from Microsoft and needs internet once. Then restart Kundriva. Choose the voice and its speed under Settings, Assistant. On Linux, speech needs `speech-dispatcher`; without it you see captions only.

## Voice commands

Press the glowing core at the bottom, or **Ctrl+J**, and say what you want within eight seconds. You can use full, polite sentences, such as "Could you please show me today's Panchang". The microphone then turns off again.

| Say | What happens |
| --- | --- |
| "Open Panchang", "Show Dasha", "Lal Kitab", "Settings" | Opens a screen |
| "What is today's tithi?", "When is Rahu Kaal tomorrow?", "When is sunset?", "Is it a good time now?" | Answers for your default place, today or tomorrow |
| "What is my Moon sign?", "What is the birth star of Asha?", "Which Dasha is running now?", "Please explain my chart" | Answers for the person you name, or the selected one |
| "What is my horoscope today?", "What is the horoscope for Leo tomorrow?", "Aries horoscope" | Reads the rashifal for your Moon sign, a person or a sign |
| "New Kundali" | Opens an empty birth form |
| "Open Asha" | Shows a saved person, on the current screen when it shows people |
| "Today's briefing", "Repeat that", "Stop", "Mute" | Controls the voice |
| "Dark mode", "Light mode", "Scroll down", "Scroll up", "Hide the menu" | Changes the display |
| "Help" | Lists the commands |

For hands-free use, choose **Always** under Settings, Assistant, Voice commands. Then begin with "Jarvis" or "Computer", as in "Jarvis, open Panchang". This keeps the microphone on while Kundriva is open and uses several hundred megabytes of memory. **Off** blocks the microphone completely.

Speech is understood on your computer. Sound is never saved or sent. Commands cannot save, export or delete anything. Kundriva understands many ways of asking about the topics above, but it is not a general assistant and does not answer other questions. The model knows English words only, so Sanskrit words and many names are matched by sound, and some names are not recognised. If the microphone is blocked on Windows, allow desktop apps under Settings, *Privacy & security*, *Microphone*.

## Ask Kundriva (trial)

You can type questions in English, such as "Is tomorrow good for starting work?" or "Are Asha and Ravi a good match?". An AI model on your computer reads the question and puts the answer into words. The results themselves always come from Kundriva's own calculations and are shown above the answer. **The model can word something wrongly, so go by the calculated facts.**

It is off at first. To use it:

1. With your browser, download `gemma-4-E2B-it-Q4_K_M.gguf` (3.1 GB) from `huggingface.co/unsloth/gemma-4-E2B-it-GGUF`. Keep it in a folder where it can stay.
2. Under Settings, Ask Kundriva, choose **Choose model file** and pick it. Kundriva checks that it is exactly the tested file, which can take some seconds. Other models are not accepted.
3. Set **Typed questions** to On. A button with a question mark appears in the app bar.

It answers about good times, tithi, nakshatra, Sun and Moon times, the rashifal, Dasha, birth charts and Kundali matching, for today and tomorrow and for your default place. Use a person's name as it is saved, or "my" for the selected person. It does not predict death, illness, court cases, lotteries or investments.

The model needs about 3 GB of free memory while in use, and it is closed after five minutes without a question. Questions and answers are not saved and never leave your computer. They disappear when you leave the screen. With speech on, answers are read aloud.

## Window, menu and app bar

Kundriva opens filling the screen and draws its own title bar. Drag it to move the window, double-click it to maximize, and use the three buttons on the right to minimize, maximize and close.

The menu stands on two arcs at the left and right of the page, one button for each screen. The assistant's core is between them at the bottom. The open screen's button is lit. **Hide labels** in the app bar leaves only the icons and more room for the page; a name then appears when you point at its icon. Pages scroll with the wheel, touchpad or the Page Up, Page Down and arrow keys, without a visible scrollbar, and fade out behind the core. The line at the bottom shows the ayanamsa and default place that calculations use. Click the place there to use your current location.

The app bar at the top is always available. It has no background of its own, and its controls float over the scene. Search people and screens with **Ctrl+K**, start a **New Kundali**, or switch between light and dark. The **system menu** at its right end holds profiles, reports, settings, the theme and the exit. The app opens in the dark, deep-space display. Behind it, the nine grahas circle a wheel of the twelve rashis and twenty-seven nakshatras. This is decoration: for real positions, see the dial on the Dashboard. If your computer is set to reduce motion, the background and all animations stand still.

## Screens

| Screen | What it does |
| --- | --- |
| Dashboard | Live planetary dial for your default place, today's Panchang and recent profiles |
| Vedic Astrology | Birth chart, planets, bhavas, 16 divisional charts, yogas, doshas, Sade Sati |
| Lal Kitab | House-based chart, planet conditions, remedies, planetary debts |
| Dasha | Vimshottari periods to four levels |
| Varshphal | Annual charts, Vedic (Tajika) and Lal Kitab shown separately |
| Kundali Matching | Choose saved profiles or enter new birth details for either person. Three methods, with Mangal Dosha, papa points and dasa sandhi, or match by name alone. See below |
| Panchang | Day and month views for any place, in the Hindu, Telugu or Indian national calendar, with festivals |
| Rashifal | The day for each of the twelve rashis, with work, money, love and health |
| Saved Profiles | Search, edit and delete people |
| Reports | PDF reports you created |
| Settings | Calculation options, rules, backup, export and deletion |

**Rashifal** opens with the Moon sign of the selected person; click any other rashi to read it. Each one has a detailed figure that you can see as a **3D model** or a **Picture**. The reading is calculated on your computer from where the grahas stand at sunrise in your default place, counted from the Moon sign (gochar). The Moon sets the text for the day, and two other grahas raise or lower each area. The table at the end shows every graha that was counted. The colour and number belong to the graha that supports the sign that day. The readings use the common gochar houses without vedha, are the same for everyone with that Moon sign, and are written for Kundriva, so they differ from those on websites.

Rashis are shown with their figures. The Vedic Astrology screen begins with the rising sign, Sun sign and Moon sign.

Above every chart you can switch between **2D chart** and **3D model**. In the model the houses are glass tiles and each graha floats over its house. Several in one house stand at different heights only so that you can see them all; the height has no meaning. Drag to turn it, click a house to read it, and use the buttons to zoom, stop the turning or enlarge it. The golden house is the first. Your choice is remembered.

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

## Current location

On Windows, Kundriva asks Windows for your position when it opens and uses the nearest town in its list as the default place. Only the town is kept. Kundriva itself opens no connection, but Windows may use Microsoft's online service to find you. If you had already saved a place, that place stays until you click the place in the bottom line. Choosing a place in Settings, or turning off following the location there, stops it. If nothing is found, allow location for desktop apps in Windows under Settings, *Privacy & security*, *Location*. On Linux, choose the place yourself.

## Languages and calendars

Choose **English, हिन्दी or తెలుగు** at the top of Vedic Astrology or Panchang. The Kundali details, their analysis, the PDF and the Panchang change to it. Hindi uses months that end at the full moon (purnimanta), as in northern panchangs, and Telugu uses months that end at the new moon (amanta), with the name of the Telugu year. English follows your Panchang settings. The other screens and the voice stay in English.

The month view offers the **Hindu**, **Telugu** and **Indian national (Saka)** calendars. Festivals follow the common rules for the place shown. Temples and families can keep a different day.

## Matching

**By birth details** gives three star matches to choose from:

- **Gun Milan**, out of 36, as used in the north.
- **Telugu, Tamil, Kannada**, ten poruthams with a rating in percent.
- **Kerala**, the same ten by Kerala rules.

Below them, Mangal (Kuja) Dosha is compared from Lagna, Moon and Venus, papa points are added up, and the end dates of the dashas running now are compared (dasa sandhi). A Rajju or Vedha dosha is shown as a warning, because tradition counts it whatever the rating.

The southern methods and these checks follow Astro-Vision LifeSign and SoulMate as far as that company has published its rules and sample reports. Kundriva is not connected with Astro-Vision, and other couples can come out differently there.

**By name** uses the first syllable of each name, in English, Hindi or Telugu letters. English letters can stand for more than one sound, so check the syllable that is shown. Matches by name are not saved and have no PDF.
