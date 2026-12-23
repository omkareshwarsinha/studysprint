<p align="center"><img src="assets/icons/icon-512.png" alt="StudySprint app icon" width="140"></p>

# StudySprint

**StudySprint — Smart Study Planner**  
**Study smarter. Grow consistently.**

StudySprint is a local-first, offline-capable, mobile-first Progressive Web App for students. It turns study logs into transparent analytics, identifies neglected or weaker recorded subjects, creates dynamic revision reminders, and tracks progress toward a weekly study-hours target. There is no backend, login, registration, cloud database, external AI service, advertising, tracking, or hidden data transmission.

## Live deployment

- **Public GitHub repository:** [omkareshwarsinha/studysprint](https://github.com/omkareshwarsinha/studysprint)
- **Live app:** [https://omkareshwarsinha.github.io/studysprint/](https://omkareshwarsinha.github.io/studysprint/)
- **Repository name:** `studysprint`; default branch `main`; GitHub Pages source **GitHub Actions**.

Verified deployment (commit `b2939ac`): GitHub Actions **115 automated tests passed**; Pages deployment succeeded; **live HTTPS page + every precached app-shell asset retrieved**; all required HTML, CSS, ES modules, manifest, service worker, and icons returned **HTTP 200 with non-empty content**; published `sw.js` and the exact user-supplied `icon-512.png` bytes matched local; no login. Page/asset checks used plain unauthenticated HTTPS `curl`; a separate `gh repo view` checked public repository metadata.

Actual Chromium rendering, physical Android/desktop testing, real screenshots, offline reload, PWA install, screen-reader testing, and video sharing remain separately listed as not performed, not implied.

## Screenshots

The images below are original generated **layout previews**, not claims of real Chromium screenshots. See [`assets/screenshots/README.md`](assets/screenshots/README.md) and [`docs/screenshot-checklist.md`](docs/screenshot-checklist.md). Replace them with verified captures on Android and desktop when a browser renderer is available. No real personal information or copyrighted image is used.

![StudySprint dashboard layout preview](assets/screenshots/dashboard.png)
![StudySprint history layout preview](assets/screenshots/history.png)
![StudySprint analytics layout preview](assets/screenshots/analytics.png)
![StudySprint mobile layout preview](assets/screenshots/mobile.png)

## Problem and intended users

Students often cannot see where study time goes, which subjects receive less attention, which recorded subjects need revision, or whether a weekly target is realistic. StudySprint serves students preparing daily revision, school tests, exams, or competitions. A session needs only a date, subject, positive minutes, confidence rating, and optional topic. No real personal information is required; examples in tests are fictional.

## Mandatory features

### F1 — Add an entry

- Strictly validate required **date**, **subject**, **minutes**, and **confidence**.
- Reject blank subjects, blank fields, impossible calendar dates, malformed dates, negative numbers, zero, non-number values, and invalid confidence.
- Accept positive minutes and **confidence 1–5**.
- Optional topic.
- Common-subject selector plus labelled custom subject.
- **Confidence is an explicit choice**: no silent default is applied when adding a session.
- Field-level validation, correction guidance, safe text rendering, generated unique IDs, `createdAt`, and `updatedAt`.
- Future calendar dates can be saved in history but are not counted as completed study time; impossible dates cannot be saved.

### F2 — Saved history

- Display saved records **newest first**; tie-breakers are `createdAt`, `updatedAt`, then id, and multiple sessions per day are retained.
- Persist in browser `localStorage` after refresh, navigation, and browser reopening when browser storage is available.
- Session-only in-memory fallback if persistent browser storage cannot be obtained; it cannot survive page closure. An in-app banner states this limitation instead of implying persistence.
- Useful empty states for no records and no matches.
- Recover safely from malformed JSON, malformed persisted sessions, unknown fields, invalid timestamps, duplicate IDs, and invalid storage shapes.
- Safe export and strictly validated import of versioned JSON backups.

### F3 — Edit and delete

- Edit any saved field; preserve session id and `createdAt`; update `updatedAt`.
- Reject invalid edits without changing the saved record.
- Delete any record only after explicit confirmation.
- Recalculate **all** dependent totals, subject charts, confidence, weakest subject, weekly progress, remaining time, trends, inactivity, suggestions, and alerts immediately after add/edit/delete.
- No duplicated calculated totals are stored as source truth.

### F4 — Filter or search

- Case-insensitive subject filter.
- Inclusive start/end date range.
- Search subject, optional topic, date, minutes, confidence, and confidence phrase.
- Combine subject + dates + search.
- **Clear filters.**
- Invalid dates, invalid ranges, reversed ranges, and no matches produce safe output rather than leaking unfiltered records.

### F5 — Goal and dashboard

- Set a positive **weekly study-hours target**; stored as `goals.weeklyTargetMinutes`.
- **Total hours studied in the last 7 days.**
- Subject-wise study time chart (native SVG); subject distribution, trends, confidence, and activity analysis.
- **Weakest subject based on lowest recorded confidence.**
- Weekly progress toward target and clearly displayed remaining time.
- Remaining time is `max(target − completed, 0)`; it never goes negative.
- `percentage = completed minutes ÷ weekly target minutes × 100`.
- Progress display separate from a visual bar capped at 100%; actual percentage can exceed 100% when completed exceeds target.
- Zero/unset invalid targets cannot cause division by zero; the UI rejects them.
- Remaining displayed as zero when target is achieved.
- Subjects with no records are not ranked or invented.
- Quick-add, recent sessions, dashboard, analytics, goals, insights, settings, data management, about/credits.

### F6 — Smart alerts

All alerts are deterministic rule-based calculations from actual saved records. Nothing is hardcoded as a permanent sample. Alerts update after adding, editing, or deleting. At least two dynamic alerts are included.

#### A. Subject inactivity

For every recorded, non-future subject, find its most recent saved calendar date. If no session occurred in **3 calendar days**, emit:

> You haven't studied Science for 3 days. Time to revise it!

For another inactive subject, `Science` in the message is replaced by that subject. For `N` calendar days inactive, the message reports actual `N`. Science is not preferentially fabricated when it has no records. `science`, `Science`, and `SCIENCE` are treated as the same subject. Adding/editing a recent session removes the alert; editing/deleting recent history can reveal an older last date or no recorded date; future-dated sessions do not satisfy inactivity. The alert disappears when a recent session is added.

#### B. Weekly target shortfall

Compare actual completed minutes in the rolling last seven days with `weeklyTargetMinutes`. If short:

> You're 7 hours short of this week's target.

The number is `(weeklyTargetMinutes − actualMinutesInLastSevenDays) ÷ 60`, rendered accurately (including half hours); it is not hardcoded. Remaining and shortfall are zero when the target is reached or exceeded. A success state is shown when target is reached. Exclude future-dated and out-of-window sessions; avoid double counting.

## Learning loop (schema v2)

StudySprint is not only a time logger. Topics, reviews, and an exam date turn it into a simple plan → recall → rate → reschedule loop:

- **Topics** — a topic deck grouped by subject. Each topic has a note/question, schedule state (interval, ease, stage, lapses), and last recall rating.
- **Recall ratings** — after studying you can add an optional recall check (`Again / Hard / Good / Easy`) with the topic; it reuses or creates the topic and records the review.
- **Review** — due topics appear on Today first. You predict confidence, reveal the note, then rate actual recall. Results drive the next date.
- **Scheduling** — deterministic and explainable: Again → 1 day, Hard → +20%, Good → × ease, Easy → × ease × 1.3, capped at the exam date. No machine learning, no fake AI.
- **Risk-based “at-risk topic”** — overdue days, lapses, last rating, and days since review are shown as reasons. This does not replace the mandatory weakest-subject-by-confidence view.
- **Exam plan** — days remaining, due/overdue/never-reviewed counts, and a transparent daily recommendation: `ceil(due ÷ min(7 days, days until exam))`.

Schema v2 keeps the old `studysprint.data.v1` storage key for compatibility and migrates v1 state and backups without losing sessions, goals, or preferences.

### Contextual suggestions

Rule-based suggestions point to the weakest recorded subject, inactive subjects, remaining weekly minutes, suggested daily pacing, recorded subjects absent from this week, or adding a first session. Suggestions only use actual records. The app clearly discloses that it is **not a live AI model**.

## Date and analytics correctness

### This week

“This week” / “last seven days” means **today + the six calendar days before it**, inclusive. It is a rolling seven-day window, not a Sunday/Monday calendar week. Session `date` values are local `YYYY-MM-DD` calendar dates.

### Included and excluded

- Include valid saved sessions on any of those seven dates; include all sessions on each included date.
- Include today's entries.
- Exclude day eight and older; exclude future-dated sessions from completed study time, subject totals, confidence totals, progress, trends, and inactivity calculations.
- Exclude invalid/malformed records safely; exclude nothing valid merely because another session shares a date/subject.
- History itself can display future saved sessions; analytics excludes them.
- Sum actual minutes; never use stored aggregate totals.
- Recalculate from source records after every mutation.
- No double counting.

### Date correctness

- Use local calendar components, **not UTC slicing**.
- Strict real dates: `YYYY-MM-DD`; reject February 30, April 31, invalid leap days, invalid months/days, malformed dates.
- Handle local month/year boundaries, leap days, DST, multiple sessions per day, January 1, December 31.
- Calendar addition uses calendar arithmetic, not elapsed-millisecond assumptions.
- Date filtering uses inclusive local dates.
- Deterministic ordering.

### Weakest subject

The selected weakest subject has the **lowest recorded per-subject confidence minimum** (`minConfidence`). It uses actual confidence ratings for recorded, non-future subjects, not invented averages. Selection ordering after the lowest confidence uses lower **average confidence**, then subject name for deterministic output. The app displays:

- selected subject;
- lowest recorded rating;
- separate average rating;
- recorded minimum–maximum range;
- session count;
- whether subjects share the lowest recorded confidence (`tiedSubjects`);
- full ties where average also matches (`fullyTiedSubjects`);
- scope and confidence basis;
- no-record state;
- which recorded subjects were ranked; no unrecorded subjects.

The per-subject confidence table also lists average, minimum, maximum, session count, and rating distribution. Official wording is “weakest subject, based on lowest recorded confidence”; no separate confidence metric is silently substituted. Empty database returns no weakest subject.

## Analytics screens

1. **Dashboard** — greeting/header, last-seven-days total, weekly target, progress, remaining, subject chart, weakest subject, dynamic alerts, recent sessions, quick add.
2. **Add session** — complete form + validation.
3. **Study history** — newest first, search/filter/edit/delete/clear.
4. **Analytics** — subject distribution, rolling seven-day subject totals, daily trends, eight rolling seven-day periods, confidence distribution, per-subject confidence, weekday activity patterns.
5. **Goals** — weekly target, completed, remaining, progress, form.
6. **Smart insights** — inactivity, Science check, weekly target, weakest subject, contextual suggestions.
7. **Settings / data** — dark/light preference, export, keyboard-accessible validated import with confirmation, fictional demo-data loader with confirmation, clear with confirmation, schema info.
8. **About / credits** — problem, users, privacy, architecture, technology, AI disclosure.

## Technical architecture

**Lightweight modular monolithic PWA.**

```text
PRESENTATION
  Responsive hybrid-glass UI · forms · navigation · native SVG charts
  render dashboard/history/analytics/goals/insights/settings

APPLICATION
  StudyManager     add · edit · delete · unique IDs · newest-first · persistence
  GoalManager      weeklyTargetMinutes · target conversion · progress
  FilterEngine    subject · inclusive dates · search · clear
  UIController    routes · rendering · event handling · confirmation · import/export

DOMAIN
  ValidationEngine session + weekly target + safe backup validation
  AnalyticsEngine totals · subjects · confidence · progress · trends · weakest
  InsightEngine   inactivity · weekly target · contextual suggestions
  date-utils      local calendar · rolling windows · boundaries
  schema          normalize + version + malformed-data handling

DATA
  StorageManager  localStorage · safe reads/writes · versioned JSON · malformed recovery
  key             studysprint.data.v1
  schemaVersion   1
  memory fallback session-only when persistent storage is unavailable
```

### Source layout

```text
studysprint/
├── index.html
├── manifest.json
├── sw.js
├── README.md
├── package.json
├── package-lock.json
├── LICENSE
├── .nojekyll
├── .github/workflows/deploy.yml
├── css/
│   ├── main.css
│   ├── components.css
│   └── responsive.css
├── js/
│   ├── app.js
│   ├── config.js
│   ├── core/
│   │   ├── date-utils.js
│   │   ├── id.js
│   │   ├── storage.js
│   │   └── validation.js
│   ├── modules/
│   │   ├── study-manager.js
│   │   ├── goal-manager.js
│   │   ├── analytics.js
│   │   ├── insights.js
│   │   └── filters.js
│   └── ui/
│       ├── dashboard.js
│       ├── history.js
│       ├── forms.js
│       ├── navigation.js
│       ├── components.js
│       └── settings.js
├── assets/
│   ├── icons/
│   └── screenshots/
├── docs/
│   ├── demo-script.md
│   └── screenshot-checklist.md
└── tests/
```

### Data schema

```js
{
  schemaVersion: 2,                       // v1 backups still import and migrate
  sessions: [
    {
      id: 'session_unique_id',
      date: '2026-12-09',
      subject: 'Science',
      topic: 'Heredity',
      minutes: 45,                        // positive
      confidence: 3,                      // integer 1..5
      createdAt: 0,
      updatedAt: 0
    }
  ],
  topics: [
    {
      id: 'topic_unique_id',
      subject: 'Science',
      title: 'Heredity',
      note: 'Key idea or question to recall',
      nextReviewAt: '2026-12-19',
      intervalDays: 3,
      ease: 2.3,
      stage: 1,
      lapses: 0,
      lastReviewedAt: '2026-12-16',
      lastRating: 'good',                 // again | hard | good | easy
      reviewCount: 1,
      createdAt: 0,
      updatedAt: 0
    }
  ],
  reviews: [
    {
      id: 'review_unique_id',
      topicId: 'topic_unique_id',
      date: '2026-12-16',
      rating: 'good',
      predictedConfidence: 4,             // optional, 1..5 or null
      createdAt: 0
    }
  ],
  goals: { weeklyTargetMinutes: 600, examDate: '2026-12-31' },
  preferences: { theme: 'dark' }
}
```

No calculated totals, personal profile, credentials, API key, server token, or external identity are stored.

### Persistence and import/export

- `localStorage` key: `studysprint.data.v1`.
- On malformed persisted JSON, recover safe defaults; salvage valid session records where safe; drop invalid session records; preserve application usability.
- Required storage fields are checked; numeric-string form inputs are normalized only after validation; persisted session fields are revalidated.
- Export format is readable JSON, not executable code.
- Import rejects invalid JSON, wrong `schemaVersion`, missing/invalid fields, impossible dates, blank subjects, non-positive minutes, invalid confidence, duplicate ids, invalid goal/preferences; it does not `eval`, run imported code, load external content, or inject HTML.
- Import replaces current local data only after explicit confirmation. Clear requires confirmation. No hidden backup is sent anywhere.

## Design system — premium hybrid glass

**65% Glassmorphism · 25% Liquid Glass-inspired accents · 10% subtle Claymorphism.**

- Background `#090E18`; secondary `#111827`.
- Glass `rgba(255,255,255,0.07)`; translucent panels; subtle borders; restrained gradients; soft shadows; slight inset clarity and depth on selected icons/buttons.
- Primary accent `#EF3340`; secondary accent `#8B5CF6`.
- Text `#F8FAFC`; muted `#94A3B8`.
- Professional system typography; no unlicensed/fetched font.
- Smooth, restrained micro-interactions; reduced-motion support.
- Controlled `backdrop-filter`; **solid opaque surface fallbacks**; no blur-on-everything; no performance-heavy canvas.
- Light accessible optional theme while retaining readable contrast.
- Elegant native SVG bars/progress; responsive chart sizing; useful empty states; professional inline SVG iconography; no external icon pack.
- Calm education-SaaS tone; no overused gradients, animation, giant headings, or visual effects that hurt readability.

### Responsive

- **Mobile:** compact fixed bottom navigation (six primary screens + **More**); **More → Settings/Data Management → About & credits**, plus Settings → About; touch targets at least 44px; readable 16px inputs; no page horizontal overflow; responsive charts; history table + card fallback; easy forms; safe-area padding; full features, not shrunk desktop.
- **Small phones**, tablet, laptop, desktop; desktop sidebar + wider grids/tables.
- Dashboard/chart/card reflow; responsive tables; mobile/desktop screenshot checklist.
- Screen readers: semantic landmarks, labels (including custom subject), `aria-live`, `aria-invalid`, `aria-describedby`, `aria-current`, progressbar attributes, chart titles/data-summary labels, table `scope`, keyboard focus; skip link; status messages without duplicate per-field + summary alerts; the history result count is announced instead of the rebuilt table.
- Keyboard-accessible **Import JSON** button controls the hidden file input.
- Route changes move focus to the new view heading; same-route re-rendering preserves in-progress field values + focus + selection + custom-subject visibility.
- Rendering failures show safe recovery + backup/export + reload actions.
- Confirmation for delete/clear/import; no injected user HTML.

## PWA and offline

- `manifest.json`: StudySprint name/short name, repository-subpath-safe `start_url`, `scope`, `id`, standalone display, theme/background `#090E18`, PNG + SVG icons, shortcuts, education/productivity category.
- Original SVG source + generated 192/512 PNG, maskable 512 PNG, 32px favicon, and apple-touch icon; no external assets.
- `sw.js`: versioned `studysprint-shell-v5`, precache complete app shell, CSS, ES modules, manifest, icons; activate old-cache cleanup; `clients.claim`; `skipWaiting`.
- GET same-origin **network-first** requests revalidate cached shell/assets online; cached responses are fallback when network fails; navigation falls back to `index.html`; no external requests are cached.
- Registration `./sw.js`, scope `./`; all HTML/CSS/JS/manifest/icon paths and ES-module imports are relative for GitHub Pages repository subpath.
- **Offline scope:** app shell/assets + records saved in browser. Offline reload after assets have cached; user records are not sent to a server. Service-worker registration failure never blocks local-storage app use.
- Service-worker cache updates use a versioned shell cache + network revalidation; retain version bumps for release control; localStorage data schema version remains independent. Cache write failures don’t break valid responses.

## Local development

Requires a modern browser and Node.js 22+ for tests. No runtime npm package is needed by the browser app.

```bash
git clone https://github.com/omkareshwarsinha/studysprint.git
cd studysprint
npm install          # development tests only
npm test

# Serve static files; service workers generally require localhost/HTTPS.
python3 -m http.server 8000
# Open http://localhost:8000
```

On Android/Termux, `pkg install` is only needed for development tools, not for the deployed static app. On a phone, serve from a development machine or test the verified HTTPS live deployment; `localhost` on a phone is not your laptop's server.

## GitHub Pages deployment

`.github/workflows/deploy.yml` runs `npm ci`, `npm test`, then deploys repository root on pushes to `main`, using `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`. Permissions `pages: write`, `id-token: write`, `contents: read`; concurrency is enabled; `workflow_dispatch` supports redeploy. `.nojekyll` avoids Jekyll processing.

1. Create/publicly publish repository `studysprint`; keep `main`.
2. Push all source; no secrets or personal data.
3. **Settings → Pages → Build and deployment → Source → GitHub Actions** if required. Do not enable a conflicting legacy Jekyll source.
4. Run **Actions → Deploy StudySprint to GitHub Pages → Run workflow**, or push `main`.
5. Expected URL *pattern*; verified actual URL for this repository: `https://omkareshwarsinha.github.io/studysprint/`.
6. Open public URL in incognito on Android + desktop; verify assets under `/studysprint/`, relative modules, service-worker scope, refresh/navigation, add/edit/delete/filter/goal/alerts, persistence, and offline reload.
7. Confirm no login; no external requests; no real personal info; no credentials; no console errors.
8. Publish the actual verified URL and truthful screenshots only after verification.

GitHub authorization, GitHub Pages enablement, public-repository creation, push, live reachability, Android/desktop testing, offline testing, video sharing, and submission are separate checks; none is assumed by source correctness.

## Testing performed in this build environment

Actual automated tests run locally with Node's built-in test runner + JSDOM (development-only). The current suite contains **115 tests**; re-run `npm test` for the exact result. Coverage includes:

1. valid add + normalization; optional topic; generated unique ids; createdAt/updatedAt.
2. reject blank subject; blank required fields; impossible/malformed dates; negative; zero; invalid; non-finite; confidence outside 1–5; confidence non-integer; invalid persisted data.
3. saved history; newest first; multiple sessions per day; insertion/date ordering; empty; persistence save/load; reopen-style reload; refresh-safe serialization.
4. edit all fields; preserve id/createdAt; update timestamp; reject invalid edit unchanged; recalculate; delete; confirmation at UI; no-op unknown id.
5. filters; subject; inclusive dates; search; combined; clear; no match; invalid/reversed dates; malformed data.
6. last-seven-days; today; first/last day; day eight; old; future; month/year; leap; DST-calendar; multiple; no double count; invalid.
7. subject totals; confidence; per-subject min/max/average/count; distribution; daily + rolling weekly trends; activity; all-time + weekly scope.
8. weakest subject; actual records; lowest recorded confidence; average separate; ties; no records; future; no invented subjects.
9. weekly progress; target; remaining; no negative; no division by zero; remaining zero; percentage; completed; future; out-of-window; target changes; edit/delete.
10. Science inactivity at 3 calendar days; actual dates; recent Science; add/edit/delete; case; month/year; future; no no-record invention.
11. weekly target shortfall exactly formula; 7-hour example; partial; reached; changed; no hardcoding.
12. generated insights; two dynamic alerts; contextual suggestions; no-data; provenance.
13. goal default 600; hours→minutes; fractional; invalid; preserve data; recalc.
14. malformed JSON; malformed storage; safe failure; safe export/import; strict backup; injection-safe rendering; XSS-like subject/topic.
15. PWA manifest/cache list/local asset checks; service-worker syntax; service-worker relative scope/path checks.
16. DOM full F1–F6 flow; all routes; no critical console errors in JSDOM; mobile/desktop **responsive CSS** presence, not real layout.
17. explicit confidence choice (no silent default); custom-subject label/error/focus; keyboard-accessible import control.
18. chart text alternatives; concise history result announcement; route-change heading focus; same-route field/focus preservation; render error recovery.
19. service-worker network revalidation, offline cache fallback, safe non-GET/external handling, old-cache cleanup.
20. strict persisted schema/type/timestamp/goal validation; numeric overflow rejection; future-only Science rendering; singular alert grammar.
21. fictional demo data (relative valid dates, seven-day window, real inactivity + target alerts) and confirmed demo loading in Settings.
22. subject-filter reset after its last record is deleted; single empty state on empty Analytics; explicit confidence selection; route focus; chart text alternatives.
23. Android WebView bridge: native JSON backup export without the browser blob path.

### Real-browser checks not performed here

The in-app browser was disconnected; no system Chromium/Firefox was installed; Playwright cannot run on unsupported Android; therefore **actual Chromium layout screenshots, physical Android testing, desktop visual verification, Lighthouse, real service-worker offline reload, PWA installation, and real screen-reader testing were not performed**. JSDOM is not a layout engine. A complete checklist is in [`docs/screenshot-checklist.md`](docs/screenshot-checklist.md). No performance benchmark is claimed. Screenshots included are generated layout previews, not real app captures. A real browser session should run every checklist item before submission.

## Known limitations

- Browser persistence depends on user keeping site data; no cloud backup unless explicitly exported.
- Session-only memory fallback cannot survive reload if browser blocks `localStorage`.
- Multiple tabs synchronize through `storage` events; no conflict-resolution server.
- Future-dated sessions remain in history but are excluded from completed analytics until their calendar date.
- Confidence measures student self-reported confidence, not objective mastery. Weakest subject means lowest recorded confidence, not proof of poor performance.
- Inactivity uses saved session dates, not topic-level coverage or actual learning quality.
- Weekly progress is rolling seven days, not a school's official calendar week.
- Analytics can only reflect saved accuracy; no syllabus, exam weighting, spaced-repetition model, or external grades.
- No live AI; suggestions are transparent deterministic heuristics.
- The service worker uses network-first revalidation with a versioned cache fallback. Offline reuse only works after assets have been cached, and real-browser update/offline behavior still needs manual verification.
- Public repository + live HTTPS reachability + published asset reachability are verified; actual Chromium rendering, real screenshots, rendered/shared explanation video, Android/desktop verification, offline verification, PWA installation, and screen-reader verification remain pending unless explicitly marked complete above.
- Explanation-video **script** is included; no video file or YouTube/Drive link is claimed.
- Loading fictional demo data replaces current study sessions after confirmation; weekly target and theme stay unchanged. Export first if the existing sessions matter.

## Explanation video

A truthful **2–3 minute** script covering introduction, users, all six features, architecture, one technical challenge, and future improvements is in [`docs/demo-script.md`](docs/demo-script.md). English; face optional; no copyrighted music or unlicensed images. Requirements for actual rendering/sharing are documented; no video has been rendered, uploaded, or shared in this environment.

## AI tools, app builders, libraries, and third-party resources

**AI assistance:** This project was implemented with AI coding-agent assistance. Requirements were analyzed, code generated, tested, corrected, reviewed, and documented; generated output was not represented as unaided work. The AI tools used in this build include an **OpenCode AI coding agent**; an Android coding-app interface may host it; no AI tool is called by the application at runtime. No model or maker name is needed to use the app. No generated claim of deployment, screenshot, video, test, or performance was accepted without checking what was actually performed.

**App builders:** No separate no-code app builder, frontend framework, website builder, or backend builder. Product specification supplied by the user; an attached original problem-statement document was read only and not modified.

**Runtime:** Vanilla JavaScript ES Modules, HTML5, CSS3, browser `localStorage`, browser Service Worker + Cache Storage, Native SVG. **No third-party runtime library.**

**Development/testing:** Node.js built-in `node:test`; **JSDOM** (development dependency); Node/npm; Git; GitHub CLI + GitHub Actions/Pages for deployment when authorized. `rsvg-convert`/Python Pillow were used only to create original icons/layout-preview images; they are not application dependencies. FFmpeg/Playwright availability checks do not imply use. No Chart.js, React, Vue, Svelte, Next.js, Tailwind, Bootstrap, Supabase, Firebase, external font, icon pack, image, music, template, API, SDK, analytics package, or cloud service.

**License:** Original project code/assets under MIT License. No unlicensed third-party assets. AI disclosure does not claim ownership rights in third-party model output beyond what the user is permitted to license; no external asset provenance is invented.

## Security and privacy

No credentials, API secrets, tokens, private keys, real student data, real personal information, hidden telemetry, remote APIs, remote fonts/images, `eval`, `innerHTML`, dynamic code execution, or server-side secrets. User-generated content uses `textContent`/DOM properties; search does not render raw HTML. All rendered page text/labels are safe. Exported data can contain what a user entered, so users should inspect backups before sharing them; fictional data only in screenshots/tests/docs.
