import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completedSessions,
  confidenceBySubject,
  dailyTotals,
  sessionsInLastSevenDays,
  subjectTotals,
  totalMinutesLastSevenDays,
  weakestSubject,
  weeklyProgress,
  weeklyTotals,
} from '../js/modules/analytics.js';
import { makeSession } from './helpers.js';

const TODAY = '2026-12-09';

test('empty database is safe for every analytics output', () => {
  assert.equal(totalMinutesLastSevenDays([], TODAY), 0);
  assert.deepEqual(subjectTotals([], TODAY), []);
  assert.deepEqual(sessionsInLastSevenDays([], TODAY), []);
  assert.equal(weakestSubject([], TODAY), null);
  assert.deepEqual(confidenceBySubject([], TODAY), []);
  assert.deepEqual(dailyTotals([], TODAY), dailyTotals([], TODAY));
  const progress = weeklyProgress([], 600, TODAY);
  assert.equal(progress.percentage, 0);
  assert.equal(progress.completedMinutes, 0);
  assert.equal(progress.remainingMinutes, 600);
  assert.equal(progress.metTarget, false);
});

test('rolling seven days includes today + six days before, inclusive; excludes old, future, and invalid records', () => {
  const sessions = [
    makeSession('2026-12-03', 'Science', 30), // first included day
    makeSession('2026-12-02', 'Science', 999), // outside
    makeSession('2026-12-09', 'Science', 45), // today
    makeSession('2026-12-10', 'Science', 999), // future
    makeSession('2026-12-08', 'Science', 15),
    { ...makeSession('2026-12-07', 'Science', 999), confidence: 99 }, // invalid record
    { ...makeSession('2026-02-30', 'Science', 999), date: '2026-02-30' },
  ];
  assert.equal(totalMinutesLastSevenDays(sessions, TODAY), 90);
  assert.equal(sessionsInLastSevenDays(sessions, TODAY).length, 3);
  assert.equal(completedSessions(sessions, TODAY).some((session) => session.date === '2026-12-10'), false);
});

test('multiple sessions on same date/subject are summed once; no double counting; subject matching is safe', () => {
  const sessions = [
    makeSession('2026-12-09', 'Science', 45),
    makeSession('2026-12-09', 'science', 30, 4),
    makeSession('2026-12-09', 'Science', 25, 2, { topic: 'Another topic' }),
    makeSession('2026-12-08', 'Science', 60),
    makeSession('2026-12-09', 'Maths', 60),
  ];
  assert.equal(totalMinutesLastSevenDays(sessions, TODAY), 220);
  const science = subjectTotals(sessions, TODAY).find((row) => row.key === 'science');
  assert.equal(science.minutes, 160); // 45+30+25+60; science/science casing grouped
  assert.equal(science.sessionCount, 4);
  assert.equal(subjectTotals(sessions, TODAY).length, 2);
});

test('subject totals are accurate and sorted; all-time scope still excludes future; last-seven scope filters window', () => {
  const sessions = [
    makeSession('2025-01-01', 'Science', 120),
    makeSession('2026-12-01', 'Science', 30),
    makeSession('2026-12-09', 'Maths', 45),
    makeSession('2026-12-09', 'Science', 15),
    makeSession('2026-12-10', 'Science', 999),
  ];
  const week = subjectTotals(sessions, TODAY, { scope: 'lastSevenDays' });
  assert.equal(week.find((row) => row.key === 'science').minutes, 15); // Science Dec1 is outside; Science Dec9 is inside; Maths separate
  const all = subjectTotals(sessions, TODAY, { scope: 'all' });
  assert.equal(all.find((row) => row.key === 'science').minutes, 165);
  assert.equal(all.find((row) => row.key === 'science').sessionCount, 3);
  assert.equal(all[0].minutes, 165);
});

test('daily totals handle several sessions per day and month/year boundaries', () => {
  const sessions = [makeSession('2025-12-31', 'Science', 30), makeSession('2026-01-01', 'Science', 45), makeSession('2026-01-01', 'Maths', 15)];
  const days = dailyTotals(sessions, '2026-01-01', 7);
  assert.equal(days.length, 7);
  assert.equal(days[0].date, '2025-12-26');
  assert.equal(days.at(-1).date, '2026-01-01');
  assert.equal(days.find((day) => day.date === '2025-12-31').minutes, 30);
  assert.equal(days.at(-1).minutes, 60);
  assert.equal(days.at(-1).sessionCount, 2);
});

test('weekly totals are rolling periods and never count future sessions', () => {
  const sessions = [makeSession('2026-12-09', 'Science', 60), makeSession('2026-12-02', 'Science', 30), makeSession('2026-12-10', 'Science', 999)];
  const weeks = weeklyTotals(sessions, TODAY, 2);
  assert.equal(weeks.length, 2);
  assert.equal(weeks[1].minutes, 60);
  assert.equal(weeks[1].start, '2026-12-03');
  assert.equal(weeks[1].end, '2026-12-09');
  assert.equal(weeks[0].minutes, 30);
});

test('weakest subject uses actual lowest recorded per-subject confidence with transparent tie and no-data handling', () => {
  const sessions = [
    makeSession('2026-12-01', 'Science', 60, 5),
    makeSession('2026-12-02', 'Science', 30, 1), // lowest recorded Science confidence
    makeSession('2026-12-02', 'Science', 30, 5),
    makeSession('2026-12-03', 'Maths', 45, 2),
    makeSession('2026-12-04', 'Maths', 45, 4),
    makeSession('2026-12-05', 'English', 45, 3),
  ];
  const result = weakestSubject(sessions, TODAY);
  assert.equal(result.subject, 'Science'); // minimum 1 beats averages/minima of other subjects
  assert.equal(result.minConfidence, 1);
  assert.equal(result.maxConfidence, 5);
  assert.equal(result.sessionCount, 3);
  assert.equal(result.averageConfidence, 11 / 3);
  assert.match(result.confidenceBasis, /Science has recorded confidence as low as 1\/5/);
  assert.match(result.confidenceBasis, /average 3\.67\/5 across 3 sessions/);
  assert.equal(result.isTied, false);
});

test('weakest subject tie on lowest confidence is reported; final ordering is deterministic', () => {
  const sessions = [makeSession('2026-12-01', 'Science', 45, 1), makeSession('2026-12-01', 'Maths', 45, 1), makeSession('2026-12-02', 'English', 45, 4)];
  const result = weakestSubject(sessions, TODAY);
  assert.equal(result.subject, 'Maths'); // alphabetical after equal min + equal average
  assert.equal(result.isTied, true);
  assert.deepEqual(result.tiedSubjects, ['Maths', 'Science']);
  assert.deepEqual(result.fullyTiedSubjects, ['Maths', 'Science']);
  assert.deepEqual(result.recordedSubjects, ['English', 'Maths', 'Science']);
  assert.ok(result.subjectsWithoutRecords);
});

test('weakest subject includes history outside seven days, excludes future, and never invents no-record subjects', () => {
  const old = weakestSubject([makeSession('2020-01-01', 'Science', 45, 1), makeSession(TODAY, 'Maths', 45, 5)], TODAY);
  assert.equal(old.subject, 'Science');
  assert.equal(weakestSubject([makeSession('2026-12-10', 'Science', 45, 1)], TODAY), null);
  assert.equal(weakestSubject([makeSession(TODAY, 'Science', 45, 5), makeSession(TODAY, 'Maths', 45, 5)], TODAY).subject, 'Maths'); // both tied; name ordering
});

test('confidence analysis separates minimum from average and exposes recorded ranges', () => {
  const result = confidenceBySubject([makeSession(TODAY, 'Science', 30, 1), makeSession(TODAY, 'Science', 30, 5), makeSession(TODAY, 'Science', 30, 3)], TODAY)[0];
  assert.equal(result.minConfidence, 1);
  assert.equal(result.maxConfidence, 5);
  assert.equal(result.averageConfidence, 3);
  assert.deepEqual(result.confidenceCounts, { 1: 1, 2: 0, 3: 1, 4: 0, 5: 1 });
});

test('weekly progress formula, rounding display, cap only visual bar, remaining zero, no negative, no division by zero', () => {
  const sessions = [makeSession('2026-12-09', 'Science', 180), makeSession('2026-12-08', 'Science', 90)];
  const half = weeklyProgress(sessions, 540, TODAY);
  assert.equal(half.completedMinutes, 270);
  assert.equal(half.percentage, 50);
  assert.equal(half.remainingMinutes, 270);
  assert.equal(half.barPercentage, 50);
  assert.equal(half.metTarget, false);

  const reached = weeklyProgress([makeSession(TODAY, 'Science', 600)], 600, TODAY);
  assert.equal(reached.percentage, 100);
  assert.equal(reached.remainingMinutes, 0);
  assert.equal(reached.metTarget, true);

  const exceeded = weeklyProgress([makeSession(TODAY, 'Science', 900)], 600, TODAY);
  assert.equal(exceeded.percentage, 150);
  assert.equal(exceeded.barPercentage, 100); // visual cap only
  assert.equal(exceeded.remainingMinutes, 0); // actual remaining never negative
  assert.equal(exceeded.metTarget, true);

  const future = weeklyProgress([makeSession('2026-12-10', 'Science', 600)], 600, TODAY);
  assert.equal(future.completedMinutes, 0);
  assert.equal(future.percentage, 0);
  assert.equal(future.remainingMinutes, 600);

  for (const target of [0, -1, Number.NaN, Infinity, null, undefined]) {
    const safe = weeklyProgress([makeSession(TODAY, 'Science', 600)], target, TODAY);
    assert.equal(safe.percentage, 0);
    assert.equal(safe.remainingMinutes, 0);
    assert.equal(Number.isFinite(safe.percentage), true);
  }
});
