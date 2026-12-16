# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Study games for the student's Grade 9 Science course (Ontario SNC1W). It is a static site served by GitHub Pages from `main`. There is no build step, package manager, linter or test suite. Each game is one self-contained `index.html`: its CSS, JS and question data are all inline. The only external resources are Google Fonts and the progress-sheet endpoint.

| Path | Game | Style |
| --- | --- | --- |
| `index.html` | Home page: periodic-table element tiles (one per unit, colour = subject) plus a "For parents · Progress sheet" link | Periodic table, light/dark |
| `chemistry/` | Chemistry Swipe, Unit 1. Same engine as Biology (`DECKS`, missed pile, 20-question boss); the Aa sheet shows each deck's key ideas. Replaced the old obstacle-course "Chemistry Obby" at the parent's request: no game mechanics (lava, hearts, coins, stars, locked stages) | Periodic table, light/dark (orange) |
| `electricity/` | Electricity Swipe, Unit 3. Vertical swipe feed, day-by-day `PLAN` | Periodic table, light/dark (gold) |
| `space/` | Earth & Space Swipe, Unit 4 (per the teacher's notes): lessons 4.1–4.4, two decks each, same engine as Chemistry. Tracked as app `space`; saves `spaceSwipe.v1`. Unit test Mon Dec 7 | Periodic table, light/dark (purple) |
| `biology/` | Biology Swipe, Unit 4 (Sustainable Ecosystems). `DECKS` per lesson, `WORDS` glossary | Periodic table, light/dark (green) |

**Exam plan** (home page `PLAN` script): day-by-day decks for the exams: Geography Mon Dec 14, English Tue Dec 15, **Science Thu Dec 17 at 9:15** (from the school's official schedule). Mon/Tue are light Science days, Wed Dec 16 is the full review, Thu morning is the missed piles. A day entry with a 5th element `1` ("fresh") only counts finishes made on or after that day, for repeat reviews. Links use deep links (`biology/#id`, `electricity/#id` incl. `#missed`, `chemistry/#deckid`). A day ticks off when each deck was finished on that device after Nov 29, read from the finish times the games save: `chemSwipe.v1 decks[id].fin`, `spaceSwipe.v1 decks[id].fin` (boss: `boss.last`), `electricitySwipe.v1 decks[k].fin`, `biologySwipe.v2 decks[id].fin` (boss: `boss.last`).

**Watch pages** (`diagrams/sci-<unit>/index.html`): standalone animated explainers (SVG + CSS/SMIL) with 6 quick checks, built for the student's IEP (learns better with visuals). Not linked from the games; Today's Science list links them as app `ssee`. Once every check is answered they save `diagrams.v1["sci-<unit>/"]` (time) and `["sci-<unit>/score"]` ("N of M"). They also report to the Science progress sheet with the games' endpoint, device id and queue, as app `watch`: `open` and `finish` (item `sci-<unit>`, value `Nof6`) and `answer` (item `sci-<unit>-1`…`-6`, value `first`). Nothing is saved or sent on a parent's device or while any game's parent mode is on. Each sets `window.StudyManifest` (app `watch`), and the combined parents page probes them. The questions stay locked until every picture card has been at least 60% on screen for 15 s with the page in front, and every button on it tapped (progress per card, kept in sessionStorage `watchSeen.<page>.<Toronto date>`, so the home-screen app asks again the next day; a parent's device skips the lock). Unlocking sends `unlock` with the seconds since opening, e.g. `143s`. The pages are built from a shared template, so keep the four copies' script identical. The `sci-` prefix keeps the keys apart from Geography's and English's pages, which share that storage.

**Pictures on lesson cards:** Biology and Chemistry explanation cards can carry `viz:'<name>'`, and Electricity learn cards use `VIZ[<lesson id>+"A"]` (first recap card) or `+"B"` (second). The `VIZ` object of animated SVG strings sits above `DECKS` / `CARDS`, drawn on a dark panel (`.viz`) so it reads the same in light and dark. Done so far: Electricity ohm and resistance, Biology nitrogen (n2, ncycle, eutro), Chemistry table and bonds (ptable, groups, ion, covalent). Adding a picture never adds or moves a card.

**Answer options:** the correct option is written first in the data and shuffled on screen. Keep wrong options as long and detailed as the right one: the right answer used to be the longest 55–70% of the time, which let a student guess well without knowing the material. Measure with a script (strictly longest should stay near 25%).

When a game's content changes, also update its tile on the home page (subtitle and the question count in the top-right "mass" slot).

**Theme:** every page uses CSS colour tokens with a dark set under `@media (prefers-color-scheme:dark)` and `:root[data-theme="dark"]`. The ☀/☾ button (`[data-themebtn]`, `toggleTheme()`) saves `scienceTheme` in localStorage, shared across the site. Each game keeps its subject colour from the home tiles: Chemistry orange, Electricity gold (`--accent` for text, `--fill` for solid fills, since gold text on white is hard to read), Biology green (`--lime`, kept as the variable name). The user asked for science themes, explicitly not Minecraft-style blocks.

**Privacy:** the repo is public. Keep the student's and teachers' names out of code, comments, commit messages and file names (say "the student", "the teacher"). Names already exist in older git history; rewriting that history is the parent's decision.

## Where content comes from

The parent keeps source material in Google Drive under the student's **Grade 9 Science › Unit N** folders (teacher PDFs, scans, review sheets). Sometimes they upload a finished `index.html` there. "Update the game with the latest" means pulling the newest uploaded file from that folder with the Google Drive connector and dropping it into the matching game folder. Keep the repo-only additions it may lack: the back link to `../`, and Parent mode and sync if missing.

## Progress tracking (shared across games)

All three games post events to the private Google Sheet **"Science progress"** (its full title includes the student's name) through one Apps Script web app (`SYNC_URL`, which is the same in every game). Its columns match the parent's English and Geography trackers: `received_at, at, device, app, kind, item, result, value, event_id`.

- **Events.** Each game has a `SYNC` object, and `SYNC.log(kind, item, result, value)` queues an event. `app` is `biology`, `chemistry`, `electricity` or `space`. The kinds are `open`, `start`, `answer` (result `right`/`wrong`, value `first`/`second`) and `finish` (value like `7of10`).
- **Recording outage Dec 1–6:** pasting the parent block replaced the sheet script's original doPost, so nothing was recorded. `sync/doPost.gs` is the replacement now in the script. `SYNC.resend()` (one time per device and app, flag `scienceSyncResend1.<app>`) sends decks finished on the device as normal `finish`/`answer` rows at their original times, with event ids starting `rs-`.
- **Backfill.** On first load after sync was added, `SYNC.backfill()` sends one-time `past_topic`, `past_deck`, `past_miss` and `past_sessions` rows built from existing on-device progress.
- **Shared localStorage.** The games share an origin, so these keys are shared: `scienceDevice` (per-browser device id), `scienceSyncQueue` (one queue for all games), `scienceSyncLast`, and `scienceSyncBackfill.<app>`. Each game's own progress lives under its own key: `chemSwipe.v1` (migrated once from the old `chemObby.v1`, which is left in place), `electricitySwipe.v1`, `biologySwipe.v2`.
- **Sending.** Events are sent with `fetch(..., {mode:'no-cors'})`, so a response can never confirm delivery. "Last sent" in the parents panel does not prove rows landed; only the sheet does.
- **The Apps Script source is not in this repo**, so it can't be read or changed here.

## Parent view from all devices

The parents panels and the home exam plan used to read only the browser they run in, so a parent's phone showed his work as undone. Now:

- **Script:** `sync/parent-doGet.gs` is pasted at the bottom of the Sheet's existing Apps Script (doPost is left alone). Its `doGet` returns a summary only (no raw rows or device ids), and only when `?key=` matches the Script property `PARENT_KEY` (12+ characters, never in this repo). The summary has `decks["app:id"] = {runs, best, lastScore, lastAt, lastDoneAt}` from `finish` rows (Chemistry's `fell` doesn't set `lastDoneAt`), `items["app:id"] = {r, w, last}` first-try counts, `days` (answers per day in Toronto time, last 14 days) and `lastActive`.
- **Client:** `parent.js` (loaded by every page as `parent.js?v=N`; bump N on changes) keeps the key under the shared localStorage name `parent.key`, which the Geography and English sites use too (same origin): one key unlocks every subject. The old `scienceParent.key` is moved over. On a device with a key, sync is completely off: `SYNC.log`, `backfill` and `flush` return early and the queue is cleared. `SciParent.mount(el, window.StudyManifest)` draws the "All devices" section ("best X% · a/b answered · date", or "nothing answered yet" in orange); the device-only view is folded under "This device only". The home plan ticks from local finishes OR the sheet's `lastDoneAt`.
- **Shared contract:** the summary shape matches Geography's (`decks` also carry `opened` and Science's extra `lastDoneAt`). Each game page sets `window.StudyManifest = {subject:"Science", app, title, decks:[{id, name, checks, qids, quiz?}], items:{questionId: text}}`, built at runtime from its own data. `qids` exists because Science question ids aren't prefixed with the deck id. The combined parents page is https://jnapoleone.github.io/geography-games/parents/ (maintained in geography-games), which loads `/science-games/biology/`, `/chemistry/`, `/electricity/` and `/space/` in hidden frames (a new game page must be added to Science's `apps` list there) to read their manifests.
- Don't show "opened" or start counts: `start` is logged whenever a game opens on its default deck.
- When reading the Sheet for the parent, say which device did what; don't assume a device is his.

## Parent mode (all three games)

A `PM` object lets a parent browse and test without recording anything. The switch is in each game's parents area, under "Progress (for parents)".

- **Turning it on** writes `<game>.parentUntil` with a 30-minute idle expiry, refreshed on user input.
- **While it's on**, `save()` and `SYNC.log()`/`backfill()` return early, and a yellow `#pmbadge` pill shows on screen. - **Answering doesn't end it.** This is deliberate, and it differs from the English/Geography games, where answering switches Parent mode off.
- **Turning it off** reloads the page in Electricity. Biology and Chemistry reload `S` from storage instead. Either way his real progress is restored.

Any new game should include both `PM` and `SYNC`. Guard every persistence write with `PM.on()`.

## Running and checking changes

Serve the repo root over HTTP, because the games use relative links like `../`:

```bash
python3 -m http.server 8765
```

Playwright and Chromium are preinstalled for headless checks. This sandbox blocks `script.google.com`, so test sync by intercepting the request and reading the batch:

```js
await page.route('**/script.google.com/**', r => { events.push(...JSON.parse(r.request().postData()).events); r.fulfill({status: 200}); });
```

To test backfill, seed the game's localStorage key before the first load with `addInitScript`. Otherwise the one-time backfill flag is set on an empty load.

## Related repos

`jnapoleone/english-games` and `jnapoleone/geography-games` are public sibling sites built the same way. English keeps its sync in a shared `sync.js`, and its Apps Script source is in `sync/Code.gs`. They are useful references for how the parent expects tracking and Parent mode to look.

## Workflow

The live site deploys from `main`. The parent has given standing permission: after a change is committed and pushed to the working branch, fast-forward merge it into `main` and push, without asking first. Then tell them it's live.

## Today's Science (exam week)

`today/index.html` is the exam-week checklist for this subject only. The same file lives in geography-games/today/ and the other subject repo, differing only in `SUBJECT`; keep the copies identical otherwise. See geography-games' CLAUDE.md. The day-by-day exam plan on this site is hidden in favour of it.

## Teacher's sample exam (`diagrams/sci-sample/`)

The teacher's "SNC1W Sample Exam Questions": the multiple-choice questions as written, then the written ones turned into checks (drawing questions show a model drawing after he draws his own on paper). One unit per hash: `#chem`, `#bio`, `#elec`, `#space`. Answers persist in localStorage `sciSample.v1`; finishing a unit saves `diagrams.v1["sci-sample/#<unit>"]` and its score, so Today's steps use deck `sci-sample/#<unit>`. Sheet app `sample`, items `sci-sample-<unit>-<n>` (positional: append only). Nothing saved or sent on a parent's device.
