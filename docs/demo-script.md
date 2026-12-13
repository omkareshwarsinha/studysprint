# StudySprint — truthful 2–3 minute explanation video script

**Target length:** 2 minutes 45 seconds  
**Language:** English  
**Face reveal:** optional  
**Music:** none; no copyrighted music  
**Images:** only screenshots of StudySprint + original generated graphics; no unlicensed images  
**Data:** fictional study entries only; no real personal information or secrets  
**Status:** script prepared; no rendered video, uploaded link, or completed sharing is claimed

**Recording tip:** in Settings, choose **Load demo data** (confirm) to populate fictional, relative-to-today sessions if you do not want to type them on camera. It replaces current sessions after confirmation; export first if needed.

## 0:00 — Introduce the project and problem

“Hi, I'm presenting StudySprint, a smart study planner. Students often know how long they studied but not where their time went, which subjects were neglected, which recorded subjects need revision, or whether they are on track for a weekly target. StudySprint turns ordinary study logs into clear, explainable feedback. The tagline is **Study smarter. Grow consistently.**”

## 0:20 — Explain intended users

“It's built for students preparing daily revision, school tests, exams, or competitions. There is no login or account. The app is a local-first, offline-capable mobile and desktop PWA. A student only needs a date, subject, positive number of minutes, a confidence rating from one to five, and an optional topic. Nothing is sent to a server, and no real personal information is required.”

## 0:50 — Demonstrate all six mandatory features

### F1 — Add an entry

“On **Add session**, choose a real date and subject, enter positive minutes, choose confidence, and optionally add a topic. Blank subjects, impossible dates, negative or zero minutes, invalid numbers, and confidence outside one to five are rejected with field-level guidance. Choose a common subject or enter a custom one. I'll add a fictional Science session, for example Heredity for 45 minutes with confidence three.”

### F2 — Saved history

“**History** shows every saved record newest first. The entry remains after refresh or reopening because it is stored locally. Multiple sessions on a day are retained. Empty and no-match states are useful.”

### F3 — Edit and delete

“Edit any field and save; id and creation time are preserved, update time changes, and invalid edits don't replace the original. Delete any record with confirmation. In either case, totals, charts, confidence, weakest subject, goal progress, remaining time, trends, inactivity, and alerts recalculate immediately.”

### F4 — Filter or search

“Filter by subject, inclusive start and end dates, or search subject, topic, date, minutes, and confidence. Filters can combine. **Clear filters** restores all records.”

### F5 — Goal and dashboard

“On **Goals**, set a positive number of weekly study hours. The dashboard shows total study time in the last seven days, subject-wise time in a native SVG chart, weakest recorded subject, progress percentage, and remaining time. This week means today plus the six days before it. Future-dated and out-of-window sessions don't count; no session is double counted. Percentage is completed minutes divided by target minutes times one hundred. Remaining never goes negative and is zero when target is reached.”

“Weakest subject uses actual per-subject recorded confidence: it selects the lowest recorded per-subject minimum. Lower average confidence and name only break ordering ties; separate averages are displayed. It does not invent unrecorded subjects. Ties and no-data states are shown; no records means no weakest subject.”

### F6 — Smart alerts

“At least two dynamic alerts use actual data. If Science has no session for three calendar days, the app can say **‘You haven't studied Science for 3 days. Time to revise it!’** The actual number of inactive days and subject are calculated; adding, editing, or deleting a recent session changes it. Other recorded inactive subjects are checked too.”

“Second, remaining weekly time is weekly target minus actual last-seven-days minutes. The app can say **‘You're 7 hours short of this week's target.’** The hours are calculated, not permanent. Adding study reduces shortfall; editing or deleting changes it; reaching target removes shortfall. Contextual suggestions are rule-based, not fake AI.”

## 2:00 — Explain architecture and one technical challenge

“StudySprint is a lightweight modular monolithic PWA. Presentation includes responsive hybrid-glass CSS, forms, navigation, charts, and screens. Application modules are StudyManager, GoalManager, FilterEngine, and UIController. Domain modules are ValidationEngine, AnalyticsEngine, InsightEngine, and local-calendar date utilities. StorageManager persists versioned schema version one in localStorage. No backend or third-party runtime library is used.”

“HTML, CSS, Vanilla JavaScript ES Modules, Native SVG, PWA manifest, and a versioned service worker cache app shell + assets. Dark mobile-first hybrid glass uses translucent panels, restrained red/purple accents, solid fallbacks, responsive bottom/side navigation, accessible controls, and reduced-motion support. GitHub Pages uses relative paths for a repository subpath.”

“The technical challenge was accuracy without storing duplicated totals. I made analytics pure functions over source records. The rolling window includes today + six previous local dates, excludes future + out-of-window + duplicate-invalid records, groups multiple sessions correctly, and recalculates after mutation. Separate calendar-day arithmetic avoids UTC shifts, month/year mistakes, leap-day mistakes, and DST assumptions. Unit tests check rolling dates, edit/delete, inactivity, tie handling, malformed storage, future records, progress, and weakest-subject correctness. Safe rendering uses DOM text, not injected HTML; backups are validated, never executed.”

## 2:40 — Explain future improvements

“Future work: verified real-browser Android/desktop screenshots and offline PWA testing; topic-level revision checks; optional spaced repetition; calendar-week alternatives; exam countdown; focus timer; study streak; recap; syllabus weights; more backup portability; conflict-safe sync only if an explicitly privacy-preserving backend is added. Because all six mandatory features and correctness come first, optional ideas would not replace tested core behavior. Actual limitations in the README remain honest; no test, screenshot, deployment, or performance result is claimed beyond what was verified.”

## Rendering checklist before sharing

- Record actual working app, not generated previews; use fictional data.
- Keep watched length **under three minutes**; rehearse to about 2:45.
- Test all six features in order; check captions spelling and timing.
- Show mobile + desktop where space permits; show console-free operation only if actually checked.
- Confirm no real personal data, credentials, copyrighted music, or unlicensed images.
- Export video without hidden metadata containing private information.
- Publish unlisted YouTube or Google Drive link accessible to anyone with link; verify public access in a private window.
- Replace the README “no rendered/shared video” status only after upload + access check; invent no link.
