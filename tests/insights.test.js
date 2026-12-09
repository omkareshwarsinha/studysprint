import test from 'node:test';
import assert from 'node:assert/strict';
import { addDaysISO } from '../js/core/date-utils.js';
import { generateInsights, subjectInactivityAlert, subjectInactivityAlerts, weeklyTargetAlert } from '../js/modules/insights.js';
import { makeSession } from './helpers.js';

const TODAY = '2026-12-09';
const SCIENCE_MESSAGE = `You haven't studied Science for 3 days. Time to revise it!`;

test('Science inactivity alert uses actual saved dates at exactly three calendar days inactive', () => {
  const sessions = [makeSession(addDaysISO(TODAY, -3), 'Science', 45, 3)];
  const alert = subjectInactivityAlert(sessions, 'Science', TODAY, 3);
  assert.equal(alert.message, SCIENCE_MESSAGE);
  assert.equal(alert.daysSince, 3);
  assert.equal(alert.lastStudiedDate, addDaysISO(TODAY, -3));
});

test('Science inactivity alert changes/disappears with recent Science; case-insensitive subject matching', () => {
  const old = makeSession(addDaysISO(TODAY, -5), 'Science', 45);
  assert.ok(subjectInactivityAlert([old], 'Science', TODAY));
  assert.equal(subjectInactivityAlert([...[old], makeSession(TODAY, 'science', 30)], 'Science', TODAY), null);
  assert.equal(subjectInactivityAlert([...[old], makeSession(addDaysISO(TODAY, -1), 'SCIENCE', 30)], 'Science', TODAY), null);
  assert.equal(subjectInactivityAlert([...[old], makeSession(addDaysISO(TODAY, -2), 'Science', 30)], 'Science', TODAY), null);
});

test('Science inactivity uses latest actual session, month/year boundaries, future exclusion, and edit/delete recalculation', () => {
  const today = '2026-01-04';
  const recentAdded = makeSession('2026-01-02', 'Science', 45);
  const old = makeSession('2025-12-25', 'Science', 45);
  const oldAlert = subjectInactivityAlert([old], 'Science', today);
  assert.equal(oldAlert.daysSince, 10);
  assert.equal(subjectInactivityAlert([old, recentAdded], 'Science', today), null); // add recent
  const recentEdited = { ...recentAdded, date: today }; // edit recent session date
  assert.equal(subjectInactivityAlert([old, recentEdited], 'Science', today), null);
  assert.equal(subjectInactivityAlert([old], 'Science', today).daysSince, 10); // delete recent reveals older last date
  const withFuture = subjectInactivityAlert([old, makeSession('2026-01-05', 'Science', 45)], 'Science', today);
  assert.equal(withFuture.daysSince, 10); // future ignored; old remains latest completed session
  assert.equal(withFuture.lastStudiedDate, old.date);
});

test('inactivity checks every recorded subject but does not claim no-record subjects are inactive', () => {
  const sessions = [makeSession(addDaysISO(TODAY, -4), 'Maths', 45), makeSession(TODAY, 'Science', 45)];
  const alerts = subjectInactivityAlerts(sessions, TODAY);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].subject, 'Maths');
  assert.equal(alerts.find((alert) => alert.subject === 'Science'), undefined);
  assert.deepEqual(subjectInactivityAlerts([], TODAY), []);
  assert.equal(subjectInactivityAlert([makeSession('2026-12-10', 'Science', 45)], 'Science', TODAY), null); // future only; no completed last date
});

test('weekly target alert calculates actual shortfall in hours and updates when records change', () => {
  const target = 420; // 7 hours
  let sessions = [];
  let alert = weeklyTargetAlert(sessions, target, TODAY);
  assert.equal(alert.message, `You're 7 hours short of this week's target.`);
  assert.equal(alert.shortfallMinutes, 420);

  sessions = [makeSession(addDaysISO(TODAY, -3), 'Science', 180)]; // 3 hours
  alert = weeklyTargetAlert(sessions, target, TODAY);
  assert.equal(alert.message, `You're 4 hours short of this week's target.`);
  assert.equal(alert.shortfallMinutes, 240);

  sessions = [{ ...sessions[0], minutes: 420 }]; // edit
  alert = weeklyTargetAlert(sessions, target, TODAY);
  assert.equal(alert.id, 'weekly-target-reached');
  assert.equal(alert.shortfallMinutes, 0);
  assert.equal(alert.progress.percentage, 100);
  assert.equal(alert.progress.remainingMinutes, 0);

  sessions = []; // delete
  alert = weeklyTargetAlert(sessions, target, TODAY);
  assert.equal(alert.message, `You're 7 hours short of this week's target.`);
});

test('weekly target shortfall handles partial hours, over-target, future, invalid target, and rolling window', () => {
  assert.equal(weeklyTargetAlert([], 600, TODAY).message, `You're 10 hours short of this week's target.`);
  assert.equal(weeklyTargetAlert([makeSession(TODAY, 'Science', 30)], 60, TODAY).message, `You're 0.5 hours short of this week's target.`);
  assert.equal(weeklyTargetAlert([makeSession(TODAY, 'Science', 600)], 600, TODAY).id, 'weekly-target-reached');
  assert.equal(weeklyTargetAlert([makeSession(addDaysISO(TODAY, -7), 'Science', 600)], 600, TODAY).shortfallMinutes, 600); // day 8 outside
  assert.equal(weeklyTargetAlert([makeSession(addDaysISO(TODAY, -6), 'Science', 600)], 600, TODAY).id, 'weekly-target-reached'); // first day inside
  assert.equal(weeklyTargetAlert([makeSession(addDaysISO(TODAY, 1), 'Science', 600)], 600, TODAY).shortfallMinutes, 600); // future
  assert.equal(weeklyTargetAlert([makeSession(TODAY, 'Science', 600)], 0, TODAY).shortfallMinutes, 0); // no division by zero
});

test('generateInsights returns at least two dynamic alerts, contextual suggestions, and explicit rule-based provenance', () => {
  const noData = generateInsights([], 600, TODAY);
  assert.equal(noData.alerts.length, 1); // weekly target; inactivity isn't invented
  assert.equal(noData.alerts[0].id, 'weekly-target-shortfall');
  assert.ok(noData.suggestions.length);
  assert.match(noData.generatedFrom, /Rule-based/);

  const inactive = generateInsights([makeSession(addDaysISO(TODAY, -3), 'Science', 30, 1)], 600, TODAY);
  assert.ok(inactive.alerts.some((alert) => alert.message === SCIENCE_MESSAGE));
  assert.ok(inactive.alerts.some((alert) => alert.id === 'weekly-target-shortfall'));
  assert.ok(inactive.suggestions.some((suggestion) => suggestion.title.includes('Science')));
  assert.ok(inactive.weakestSubject);
});
