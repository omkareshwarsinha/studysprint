# Implementation Plan: Learning Loop and Navigation 2.0

**Branch**: `001-learning-loop` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

Turn StudySprint from a time logger into a retrieval-and-spacing loop while preserving every mandatory IAIB feature. Add schema v2 (`topics`, `reviews`, optional exam date), a deterministic review scheduler, risk-ranked Today queue, Review/Topics/Plan/More screens, and a five-item mobile navigation. Ship the same web source inside the signed Android WebView APK with the exact user-supplied icon, animated splash, loading bar, and error/retry screen.

## Technical Context

**Language/Version**: Vanilla JavaScript ES modules (Node 22+ for tests), Java 11 source for the Android shell

**Primary Dependencies**: None at runtime in the web app; Android framework + bundled web assets; JSDOM dev-only for tests

**Storage**: Browser `localStorage` (`studysprint.data.v1` key retained for compatibility), schemaVersion 2 with v1 migration; Android WebView localStorage for the APK

**Testing**: `node --test` + JSDOM; APK verified with `aapt2`, `apksigner`, and ZIP alignment checks

**Target Platform**: Mobile-first browser/PWA, Android 7+ APK, desktop browser

**Project Type**: Static web application + Android WebView wrapper

**Performance Goals**: No layout overflow at 320px; initial render under 200ms on a mid-range phone; local file serving only

**Constraints**: Offline-capable, no backend/login, no external API, no secrets, all six mandatory features remain

**Scale/Scope**: Single student per browser profile; up to thousands of sessions/reviews; 5 primary mobile destinations

## Constitution Check

- Local-first and privacy-preserving: PASS (no network calls added).
- Vanilla JS, no framework rewrite: PASS.
- Mandatory F1–F6 preserved: PASS by design; regression tests required.
- Safe rendering (`textContent`, no user HTML): PASS.
- Explainable intelligence, not fake AI: PASS (rule-based scheduler and risk score).
- Accessible, responsive UI: PASS with focus/labels/tap-target checks.
- Reproducible build and honest limits: PASS (manual ARM build documented).

## Project Structure

### Documentation

```text
specs/001-learning-loop/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code

```text
js/
├── app.js
├── config.js
├── core/
│   ├── storage.js          # schema v2 + migration
│   ├── validation.js
│   └── date-utils.js
├── modules/
│   ├── study-manager.js
│   ├── topic-manager.js    # NEW
│   ├── review-scheduler.js # NEW
│   ├── analytics.js
│   ├── insights.js
│   └── filters.js
└── ui/
    ├── dashboard.js        # Today hero + existing F5 dashboard
    ├── review.js           # NEW
    ├── topics.js           # NEW
    ├── plan.js             # NEW
    ├── more.js             # NEW
    ├── forms.js
    ├── history.js
    ├── navigation.js
    ├── settings.js
    └── components.js

tests/
├── review-scheduler.test.js  # NEW
├── topic-manager.test.js     # NEW
├── storage.test.js           # v1→v2 migration
├── dom.test.js               # new routes/nav
└── regressions.test.js       # bridge + preserved behaviors

../studysprint-android/       # APK wrapper and build
```

**Structure Decision**: Extend the existing modular monolith. The scheduler is pure domain logic; TopicManager owns persistence; UI screens stay separate. The Android shell remains outside the web project and bundles a copy of it.

## Complexity Tracking

| Addition | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Topic + Review entities | Time-only logs cannot drive spacing or retrieval | Reusing session text as a deck loses scheduling state and review history |
| Risk score | Confidence is a miscalibrated signal | Sorting by overdue alone ignores lapses and prior recall |
| More hub | Mobile cannot show 12 destinations | Hiding settings in a footer is undiscoverable |
| Android shell | The user asked for an installable APK | A PWA-only answer does not satisfy the APK request |
