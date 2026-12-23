# Feature Specification: Learning Loop and Navigation 2.0

**Feature Branch**: `001-learning-loop`

**Created**: 2026-12-17

**Status**: Approved for implementation

**Input**: "Apply the evidence-based learning-loop improvements, fix navigation and overall UI/UX, and keep all six IAIB mandatory features."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recall and schedule a review (Priority: P1)

A student logs a study session with a topic and a quick self-test rating. StudySprint records the recall attempt and schedules the topic's next review.

**Why this priority**: Retrieval practice and spacing are the two highest-utility learning techniques in the evidence base. Without this, the product only measures time.

**Independent Test**: Add a topic-linked session with recall rating "Hard"; confirm a review record exists, the topic's next review moves forward, and the Today queue no longer shows it as due.

**Acceptance Scenarios**:

1. **Given** a topic exists and is due, **When** the student rates recall "Good", **Then** a review is saved and the next review date is scheduled from the interval.
2. **Given** a recall rating is chosen but no topic text is entered, **When** the student submits, **Then** the form rejects it with a topic error and saves nothing.
3. **Given** an existing topic with the same subject and title (case-insensitive), **When** a session uses that topic, **Then** the existing topic is reused, not duplicated.

---

### User Story 2 - See what to revise today (Priority: P1)

A student opens the app and immediately sees how many topics are due, the estimated time, and the highest-risk topic.

**Why this priority**: The core student question is "what should I do now?". A due queue turns tracking into action.

**Independent Test**: Seed three due topics with different overdue/lapse values; open Today; verify the count, estimated minutes, and risk ordering.

**Acceptance Scenarios**:

1. **Given** no topics are due, **When** the student opens Today, **Then** an encouraging empty state is shown with an Add Topic action.
2. **Given** topics are due, **When** the student opens Today, **Then** the queue is sorted by risk and the student can start a review.
3. **Given** a review is completed, **When** the student returns to Today, **Then** the reviewed topic is removed from the due queue.

---

### User Story 3 - Review with calibration (Priority: P2)

A student reviews a due topic, optionally predicts confidence before revealing notes, rates actual recall, and sees whether their confidence was calibrated.

**Why this priority**: Confidence is a known unreliable signal. Comparing predicted confidence with actual recall directly addresses the illusion of knowing.

**Independent Test**: Predict 5/5, rate "Again"; verify the review stores both values and Analytics reports a positive overconfidence gap.

**Acceptance Scenarios**:

1. **Given** a due topic, **When** the student reveals the note and rates "Again", **Then** the topic interval resets and it is due tomorrow.
2. **Given** a predicted confidence and a rating, **When** saved, **Then** both values are persisted.
3. **Given** no confidence is predicted, **When** the student rates recall, **Then** the review still saves with a null prediction.

---

### User Story 4 - Navigate without a maze (Priority: P2)

A mobile student can reach every screen from five bottom destinations or the More hub in at most two taps; desktop users get a grouped sidebar.

**Why this priority**: The current seven-item mobile bar and hidden settings are hard to use on small screens.

**Independent Test**: From Today on a 390px viewport, reach Review, Log, Progress, More, and then Settings/About/Topics/Plan/History/Goals/Insights.

**Acceptance Scenarios**:

1. **Given** mobile width, **When** the app loads, **Then** exactly five primary destinations are shown.
2. **Given** the More hub, **When** the student taps Settings, **Then** the Settings screen renders.
3. **Given** desktop width, **When** the app loads, **Then** the sidebar lists all destinations and excludes the redundant More hub.
4. **Given** any route change, **When** the new screen renders, **Then** focus moves to its heading.

---

### User Story 5 - Plan against an exam date (Priority: P3)

A student sets an exam date and sees how many days remain, how much review backlog exists, and a transparent daily recommendation.

**Why this priority**: Students systematically underestimate task time. A plan grounded in their own backlog is more useful than a prompt for "hours per week".

**Independent Test**: Set an exam 10 days away with 20 due topics; verify days remaining and the daily review recommendation are shown and explained.

**Acceptance Scenarios**:

1. **Given** an exam date, **When** the student opens Plan, **Then** days remaining and backlog are shown.
2. **Given** a past exam date, **When** saved, **Then** it is accepted but clearly marked as past.
3. **Given** no exam date, **When** the student opens Plan, **Then** the input is shown with an explanation, not a fake countdown.

---

### Edge Cases

- A topic has never been reviewed: it is due immediately after creation.
- Exam date is today: intervals are capped to today, not negative.
- Storage is v1: sessions, goals, and preferences migrate without loss; topics/reviews start empty.
- Imported v1 backup: accepted and migrated; imported v2 backup: validated fully.
- Topic title differs only by case/whitespace: treated as the same topic within a subject.
- Duplicate subject casing: grouped consistently for topic matching.
- No `localStorage`: the existing session-only fallback and banner still apply.
- A review rating is invalid: rejected before mutation.
- Deleting a topic: its reviews are removed; existing sessions keep their text history.
- A topic is deleted while the review queue is open: the queue re-renders without it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Persist schema v2 with `topics` and `reviews`; migrate v1 state and backups without losing sessions, goals, or preferences.
- **FR-002**: Allow creating, editing, and deleting a topic with subject, title, optional note, and timestamps.
- **FR-003**: Record a recall rating (`again`, `hard`, `good`, `easy`) against a topic, with an optional predicted confidence (1–5).
- **FR-004**: Schedule the next review deterministically from the rating, previous interval, ease, stage, and lapses; cap at the exam date when set.
- **FR-005**: Show a due queue on Today ordered by an explainable risk score (overdue, lapses, last rating, days since review).
- **FR-006**: Show a Review screen with reveal, confidence prediction, rating actions, and an empty state.
- **FR-007**: Show and manage a topic deck grouped by subject with due/overdue indicators.
- **FR-008**: Show an exam-date plan with days remaining, total/due/never-reviewed counts, and an explained daily recommendation.
- **FR-009**: Keep all F1–F6 IAIB features and routes working; do not remove time tracking, weekly hours goal, subject chart, weakest-confidence subject, alerts, history, edit/delete, or filters.
- **FR-010**: Replace the seven-item mobile bar with five primary destinations and a More hub that reaches every other screen.
- **FR-011**: Keep desktop navigation complete via the sidebar, excluding the More hub.
- **FR-012**: Preserve focus, labels, reduced-motion support, and touch targets of at least 44px.
- **FR-013**: A session may include an optional recall rating; when it does, the topic text is required and the matching topic is created or reused.
- **FR-014**: Analytics must show the count of reviews and a calibration gap when predicted confidence exists.
- **FR-015**: All derived values (due counts, risk, intervals, calibration) are computed from source records, never stored as duplicates.

### Key Entities

- **Topic**: `id`, `subject`, `title`, `note`, `createdAt`, `updatedAt`, `nextReviewAt`, `intervalDays`, `ease`, `stage`, `lapses`, `lastReviewedAt`, `lastRating`, `reviewCount`.
- **Review**: `id`, `topicId`, `date`, `rating`, `predictedConfidence`, `createdAt`.
- **Session**: the existing record plus optional `recallRating` used only at creation to produce a review.
- **Goals**: existing `weeklyTargetMinutes` plus optional `examDate`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of valid v1 fixtures migrate to v2 with identical session minutes and weekly target.
- **SC-002**: The due queue contains only `nextReviewAt <= today` topics, sorted by descending risk.
- **SC-003**: Completing a review removes it from Today and advances its next date by the scheduled interval.
- **SC-004**: Every existing and new route is reachable on mobile in at most two taps from a primary destination.
- **SC-005**: All automated tests pass, including new scheduler, migration, risk-ordering, and navigation tests.
- **SC-006**: The APK bundles the same web source and the exact user-supplied icon.

## Assumptions

- The seven-day hours goal remains mandatory; process goals are additive, not replacements.
- The app remains local-first with no backend or account.
- Review scheduling is rule-based and explainable; no machine-learning model is required.
- The user-supplied icon is the authoritative brand image.
