# Writers Room

A screenwriting app for phone and PC: write movies and TV episodes in proper screenplay format, plan them beat by beat, and get coached as you go. Works offline.

## Get it on your PC (Windows)
1. Open the **Releases** page and find the newest **Writers Room for Windows** build.
2. Download **WritersRoom.exe** and double-click it. If Windows warns about an unknown publisher, choose More info › Run anyway.
3. To keep it in sync with your phone: menu (top right) › Sync phone and computer, and paste the same GitHub token you use on the phone.

Sync works like Parts Counter's: a private GitHub gist, checked when the app opens, every minute, when you come back to it, a few seconds after you stop typing, and when you close it. Scripts, shows and pictures all sync; each script merges on its own, newest edit wins.

## Get it on your phone
1. Open the **Releases** page of this repo (on the right side of the repo page, or `/releases`).
2. Tap **WritersRoom.apk** in the newest build to download it.
3. Open the file and allow installing from your browser if Android asks.

Every push builds a new APK automatically. Updates install over the old version and keep your scripts.

## What it does
**Script editor** in industry format (Courier, real margins, page count):
- Scene Heading, Action, Character, Parenthetical, Dialogue, Transition, Shot, Act / Section labels and Notes (never printed).
- **Enter** makes the next logical element, **Tab** changes it, just like Final Draft. Typing `int.` makes a scene heading; `(` under a name makes a parenthetical.
- A bar above the phone keyboard switches elements and suggests characters, locations, times of day, transitions and act labels. In a back-and-forth it suggests whoever spoke before.
- Live page count against the target for your format, page breaks, scene numbers, find and replace, paste a whole script and it formats itself.

**Formats**: Feature Film, Short Film, Animated Comedy half hour (Family Guy, Simpsons, Bob's Burgers style), Single-Camera Comedy, Multi-Camera Sitcom (double-spaced dialogue), One-Hour Drama. Each has its own page range, act template and checkup rules.

**Outline**: beat boards for Save the Cat, Three-Act, Hero's Journey, Story Circle, Animated Comedy Episode, Half-Hour Sitcom and One-Hour Drama. Every beat explains itself, asks a question to get you unstuck, shows the page it should land on, and has a box for each story (A, B, C). A timeline shows where beats should land against your written scenes.

**Scenes**: your script as index cards with summaries, colours, beat links, characters in each scene, length in eighths of a page, search, and moving whole scenes up and down.

**Cast**: every speaking character found automatically, with lines, words, scenes and first appearance, plus a profile: role, age, introduction, want, need, flaw, arc, voice, catchphrases, relationships, secret.

**Bible**: title page, logline, genre and tone, comparisons, theme, series premise, A/B/C stories, running gags, recurring locations, premise, synopsis, stakes, world rules, research and an ideas parking lot.

**Coach**:
- *Script checkup* with a score: length vs format, scene heading format, long scenes, dense action, monologues, parenthetical overuse, camera directions, "begins to", too many CUT TOs, characters who speak before they're introduced, look-alike names, one-line named characters, protagonist presence, act balance and missing cold opens in TV, beats landing too early or late, missing logline.
- *Stats*: pages, scenes, words, INT/EXT, night scenes, locations, who talks most, scene-length chart.
- *Guides*: loglines, format, structure, scenes, dialogue, characters, adult animated comedy, A/B/C stories, the comedy toolkit, a rewriting checklist.

**Season planner**: plan a whole TV season. Episodes with loglines, A/B/C stories and status, each character's arc episode by episode, running gags ticked across episodes, a show bible and main cast. "Write this episode" makes a script with everything carried over.

**Table read**: the script read aloud with a different voice and pitch for every character (the phone's own voices in the app), a narrator for action, speed control, and a clock to time the episode.

**Sync**: keep phone and computer the same through a private GitHub gist (menu › Sync phone and computer).

**Revisions and production**: revision colours (Blue, Pink, Yellow...) with a * by every changed line, locked scene numbers (12A, 12B), scene breakdowns (props, wardrobe, VFX... or backgrounds and FX for animation), a drag-and-drop stripboard with day breaks and auto-scheduling, cast and location reports, call sheets, character sides and lines by character.

**Also**: dual dialogue, drag-and-drop scene cards, a relationship map, daily word goals with streaks, writing sprints.

**Writing tools (build 5)**: compare any two saved versions word by word; a corkboard timeline with A/B/C story lanes and an emotional-ride chart; scene goals (goal, obstacle, what changes, mood); a joke tracker (tag jokes, callbacks, cutaways; laughs per page; dry stretches); setups and payoffs with warnings; a voice check with a Guess Who game.

**Planning (build 5)**: character templates (sitcom and movie types), an episode idea generator using your own cast and places, a location library with reference pictures, mood boards with colour palettes, and script templates (beat skeleton, the lie that grows, bottle episode, holiday special, heist, horror).

**Polish (build 5)**: notes from others through a review copy anyone can open and tap to comment, title page designs with a logo, PDF watermarks, a spell check that knows your character names and slang, dark paper, writing stats over time (30 days, busiest hours, pages per draft), and a home-screen widget with today's words and your streak.

**Design and ease of use (build 6)**: a More tab for everything beyond writing, a tidy sectioned menu, a Settings screen, search across scenes, lines, characters, notes and tools, a first-run tour, friendly empty screens, focus mode with typewriter scrolling, long-press a line for a quick menu, swipe a line to change its element, a smart keyboard bar, vibration on taps, four themes (Night, Paper, Studio, High contrast), smooth motion (or reduced), poster covers, a side panel on tablets and landscape, a Saved indicator, Undo instead of "are you sure?", daily automatic backups (7 days), a 30-day Trash, and app-wide text size.

**Files**: export a real industry-format PDF (with (MORE)/(CONT'D), scene numbers and revision stars), Final Draft .fdx, print-ready pages, Fountain (opens in Final Draft, Highland, WriterDuet, Fade In), plain text and an outline document. Import Fountain, plain text and Final Draft `.fdx`. Saved versions you can restore, and full backups.

## Files
- `src/` the app. `src/index.html` loads each script; `node build.js` combines them into `writers-room.html`.
- `writers-room.html` the single file the APK is built from. You can also open it in any browser.
- `.github/workflows/build.yml` builds `WritersRoom.apk` and `.github/workflows/build-exe.yml` builds `WritersRoom.exe`; both post under **Releases** on every push.
- `tests/check.js` runs before every build: `node tests/check.js`
