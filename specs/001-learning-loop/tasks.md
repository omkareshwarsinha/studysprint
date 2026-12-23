# Tasks: Learning Loop and Navigation 2.0

**Input**: Design documents from `specs/001-learning-loop/`

## Phase 1: Setup

- [ ] T001 Copy the exact user icon to `assets/icons/icon-source-1254.png` and regenerate PNG variants (`tools/make_brand_icons.py`)
- [ ] T002 Add Spec Kit artifacts under `specs/001-learning-loop/`
- [ ] T003 Update `sw.js`, `manifest.json`, and `index.html` for the new icon assets

## Phase 2: Foundational

- [ ] T004 Bump schema to v2 with `topics`, `reviews`, `goals.examDate`; migrate v1 in `js/core/storage.js`
- [ ] T005 Accept and migrate v1 backups in `validateBackup` while validating v2 strictly
- [ ] T006 Add `js/modules/review-scheduler.js` (ratings, intervals, exam cap, due, risk, queue)
- [ ] T007 Add `js/modules/topic-manager.js` (CRUD, find-or-create, record review, delete cascade)
- [ ] T008 Add scheduler and topic-manager unit tests

## Phase 3: US1 - Recall and schedule (P1)

- [ ] T009 Add optional recall rating to the session form
- [ ] T010 Require topic text when a recall rating is chosen; surface a field error
- [ ] T011 On save, find-or-create the topic and record the review with the session confidence
- [ ] T012 Test session → topic → review integration

## Phase 4: US2 - Today queue (P1)

- [ ] T013 Add a Today hero to the dashboard with due count, estimate, next topic, and actions
- [ ] T014 Build `js/ui/review.js` with reveal, predicted confidence, ratings, empty state
- [ ] T015 Wire the `review` route and post-review re-render
- [ ] T016 Test due filtering, risk ordering, and empty state

## Phase 5: US3 - Topics and calibration (P2)

- [ ] T017 Build `js/ui/topics.js` with add/edit/delete and due badges
- [ ] T018 Persist predicted confidence alongside each review
- [ ] T019 Add review count and calibration gap to Analytics
- [ ] T020 Test topic CRUD, duplicate matching, delete cascade, calibration

## Phase 6: US4 - Navigation (P2)

- [ ] T021 Restructure `ROUTES` and `MOBILE_ROUTES` to five primary destinations + More
- [ ] T022 Build `js/ui/more.js` hub and wire all secondary routes
- [ ] T023 Update sidebar to exclude More and keep all destinations
- [ ] T024 Update responsive CSS for five-item bottom nav and new screens
- [ ] T025 Update DOM/regression tests for the new navigation

## Phase 7: US5 - Exam plan (P3)

- [ ] T026 Add exam-date persistence to GoalManager
- [ ] T027 Build `js/ui/plan.js` with days left, counts, explained daily recommendation
- [ ] T028 Test valid, empty, and past exam dates

## Phase 8: Polish and release

- [ ] T029 Run the complete web test suite and fix regressions
- [ ] T030 Rebuild the Android APK with the new icon, splash, loading and error screens
- [ ] T031 Verify the APK signature, manifest, alignment, bundled assets, and DEX
- [ ] T032 Commit, push, deploy GitHub Pages, and verify the live URL
- [ ] T033 Update README with the new learning loop, schema and test results
