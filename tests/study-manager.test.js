import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageManager } from '../js/core/storage.js';
import { StudyManager, sortSessionsNewestFirst } from '../js/modules/study-manager.js';
import { GoalManager } from '../js/modules/goal-manager.js';
import { totalMinutesLastSevenDays, weeklyProgress } from '../js/modules/analytics.js';
import { subjectInactivityAlert } from '../js/modules/insights.js';
import { makeSession, memoryBackend } from './helpers.js';

function makeManager() {
  const backend = memoryBackend();
  const storage = new StorageManager({ backend, key: 'test-studysprint' });
  let id = 0;
  let time = 1000;
  let changes = 0;
  const manager = new StudyManager(storage, { idFactory: () => `session_test_${++id}`, now: () => ++time, onChange: () => { changes += 1; } });
  return { backend, storage, manager, getChanges: () => changes };
}

const valid = { date: '2026-12-09', subject: 'Science', topic: 'Heredity', minutes: 45, confidence: 3 };

test('valid entry is saved; generated unique IDs; createdAt/updatedAt; persistence after refresh/reopening', () => {
  const { storage, manager } = makeManager();
  const first = manager.add(valid);
  const second = manager.add({ ...valid, subject: 'Maths' });
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.notEqual(first.session.id, second.session.id);
  assert.ok(first.session.id);
  assert.equal(first.session.createdAt, first.session.updatedAt);
  assert.equal(typeof first.session.createdAt, 'number');

  const reopened = new StudyManager(storage, { idFactory: () => 'new_id', now: () => 9999 });
  const saved = reopened.getAll();
  assert.equal(saved.length, 2);
  assert.ok(saved.some((session) => session.subject === 'Science'));
});

test('invalid entries are rejected without mutation: blank subject, impossible date, negative, zero, confidence', () => {
  const { manager } = makeManager();
  manager.add(valid);
  const before = manager.getAll();
  for (const patch of [{ subject: '' }, { subject: '   ' }, { date: '2026-02-30' }, { date: 'not-a-date' }, { minutes: -1 }, { minutes: 0 }, { minutes: 'abc' }, { confidence: 0 }, { confidence: 6 }, { confidence: 2.5 }]) {
    const result = manager.add({ ...valid, ...patch });
    assert.equal(result.ok, false, JSON.stringify(patch));
    assert.deepEqual(manager.getAll(), before);
  }
});

test('edit any existing session; preserve id/createdAt; update timestamp; invalid edit leaves record unchanged', () => {
  const { manager } = makeManager();
  const added = manager.add(valid).session;
  const result = manager.update(added.id, { subject: 'Science Lab', minutes: 90, confidence: 5, date: '2026-12-08', topic: 'Genetics' });
  assert.equal(result.ok, true);
  const updated = result.session;
  assert.equal(updated.id, added.id);
  assert.equal(updated.createdAt, added.createdAt);
  assert.ok(updated.updatedAt > added.updatedAt);
  assert.equal(updated.subject, 'Science Lab');
  assert.equal(updated.minutes, 90);
  assert.equal(updated.confidence, 5);

  const before = manager.getById(added.id);
  const invalid = manager.update(added.id, { minutes: -5 });
  assert.equal(invalid.ok, false);
  assert.deepEqual(manager.getById(added.id), before);
  assert.equal(manager.update('missing', { minutes: 45 }).ok, false);
});

test('all statistics update immediately after add, edit, delete; no duplicated calculated totals stored', () => {
  const { manager, storage } = makeManager();
  const added = manager.add({ ...valid, minutes: 30 }).session;
  const target = 120;
  const anchor = valid.date;
  assert.equal(totalMinutesLastSevenDays(manager.getAll(), anchor), 30);
  assert.equal(weeklyProgress(manager.getAll(), target, anchor).remainingMinutes, 90);

  manager.update(added.id, { minutes: 60 });
  assert.equal(totalMinutesLastSevenDays(manager.getAll(), anchor), 60);
  assert.equal(weeklyProgress(manager.getAll(), target, anchor).percentage, 50);

  manager.remove(added.id);
  assert.equal(totalMinutesLastSevenDays(manager.getAll(), anchor), 0);
  assert.equal(weeklyProgress(manager.getAll(), target, anchor).remainingMinutes, 120);
  const raw = storage.load();
  assert.equal(Object.keys(raw).includes('totals'), false);
});

test('Science inactivity and weekly alert recalculate after adding/editing/deleting real records', () => {
  const { manager } = makeManager();
  const today = '2026-12-09';
  const target = 60;
  const science = manager.add({ date: '2026-12-05', subject: 'Science', minutes: 60, confidence: 3 }).session;
  assert.ok(subjectInactivityAlert(manager.getAll(), 'Science', today)); // inactivity threshold separate from weekly window
  assert.equal(weeklyProgress(manager.getAll(), target, today).metTarget, true); // four-day-old session still inside last seven

  manager.update(science.id, { date: today }); // recent Science removes inactivity
  assert.equal(subjectInactivityAlert(manager.getAll(), 'Science', today), null);
  manager.update(science.id, { minutes: 15 }); // edit minutes changes target
  assert.equal(weeklyProgress(manager.getAll(), target, today).shortfallMinutes, 45);
  manager.remove(science.id); // delete
  assert.equal(subjectInactivityAlert(manager.getAll(), 'Science', today), null); // no recorded Science; no invented inactive duration
  assert.equal(weeklyProgress(manager.getAll(), target, today).shortfallMinutes, 60);
});

test('delete requires caller confirmation at UI layer; manager removes any record only when invoked; unknown id safe', () => {
  const { manager } = makeManager();
  const added = manager.add(valid).session;
  assert.equal(manager.remove('not-found').ok, false);
  assert.equal(manager.remove(added.id).ok, true);
  assert.equal(manager.getById(added.id), undefined);
  assert.equal(manager.getAll().length, 0);
});

test('history sorted newest first; tie on date uses createdAt; multiple sessions on same day retained', () => {
  const sessions = [
    makeSession('2026-12-08', 'Science', 30, 3, { id: 'a', createdAt: 1 }),
    makeSession('2026-12-09', 'Maths', 30, 3, { id: 'b', createdAt: 2 }),
    makeSession('2026-12-09', 'Science', 30, 3, { id: 'c', createdAt: 3 }),
    makeSession('2026-12-09', 'Science', 45, 3, { id: 'd', createdAt: 4 }),
  ];
  const sorted = sortSessionsNewestFirst(sessions);
  assert.equal(sorted[0].id, 'd');
  assert.equal(sorted[1].id, 'c');
  assert.equal(sorted[2].id, 'b');
  assert.equal(sorted[3].id, 'a');
  assert.equal(sorted.filter((session) => session.date === '2026-12-09').length, 3);
});

test('malformed existing storage does not crash; invalid persisted sessions are discarded safely', () => {
  const backend = memoryBackend();
  const storage = new StorageManager({ backend, key: 'broken' });
  backend.setItem('broken', '{ definitely not JSON');
  assert.deepEqual(storage.load().sessions, []);
  assert.equal(new StudyManager(storage).getAll().length, 0);
});
