import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageManager } from '../js/core/storage.js';
import { GoalManager } from '../js/modules/goal-manager.js';
import { makeSession, memoryBackend } from './helpers.js';

function setup() {
  const storage = new StorageManager({ backend: memoryBackend(), key: 'goals-test' });
  let changes = 0;
  const goals = new GoalManager(storage, { onChange: () => { changes += 1; } });
  return { storage, goals, getChanges: () => changes };
}

test('weekly target defaults to 600 minutes (10 hours); set weekly study-hours target in minutes', () => {
  const { goals } = setup();
  assert.equal(goals.getWeeklyTargetMinutes(), 600);
  assert.equal(goals.getWeeklyTargetHours(), 10);
  const result = goals.setWeeklyTargetHours(10);
  assert.equal(result.ok, true);
  assert.equal(result.weeklyTargetMinutes, 600);
  assert.equal(goals.getWeeklyTargetMinutes(), 600);
});

test('set fractional weekly hours; preserve sessions, theme, schema; recalc progress after target change', () => {
  const { storage, goals } = setup();
  const current = storage.load();
  storage.save({ ...current, sessions: [makeSession('2026-12-09', 'Science', 300, 4)], preferences: { theme: 'light' } });
  assert.equal(goals.setWeeklyTargetHours(7.5).ok, true);
  assert.equal(goals.getWeeklyTargetMinutes(), 450);
  const reloaded = storage.load();
  assert.equal(reloaded.sessions.length, 1);
  assert.equal(reloaded.preferences.theme, 'light');
  const progress = goals.getProgress(reloaded.sessions, '2026-12-09');
  assert.equal(progress.targetMinutes, 450);
  assert.equal(progress.completedMinutes, 300);
  assert.equal(progress.remainingMinutes, 150);
  assert.equal(progress.percentage, 300 / 450 * 100);
});

test('reject blank, negative, zero, invalid, infinite, and non-number weekly targets; previous value unchanged', () => {
  const { goals } = setup();
  goals.setWeeklyTargetHours(12);
  for (const value of [0, -1, -10, '', ' ', null, undefined, 'abc', Number.NaN, Infinity, -Infinity, false, {}, []]) {
    const result = goals.setWeeklyTargetHours(value);
    assert.equal(result.ok, false, String(value));
    assert.equal(goals.getWeeklyTargetMinutes(), 720);
  }
});

test('goal changes trigger recalculation notification; target cannot cause division by zero', () => {
  const { goals, getChanges } = setup();
  assert.equal(goals.setWeeklyTargetMinutes(600).ok, true);
  assert.equal(getChanges(), 1);
  assert.equal(goals.setWeeklyTargetMinutes(0).ok, false);
  assert.equal(getChanges(), 1);
  const progress = goals.getProgress([], '2026-12-09');
  assert.equal(progress.percentage, 0);
});
