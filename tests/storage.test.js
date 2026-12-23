import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMA_VERSION } from '../js/config.js';
import { StorageManager, createDefaultState, normalizeState, validateBackup } from '../js/core/storage.js';
import { memoryBackend, makeSession } from './helpers.js';

function setup(raw) {
  const backend = memoryBackend(raw ? { test: raw } : {});
  const storage = new StorageManager({ backend, key: 'test' });
  return { backend, storage };
}

function persistedSession(overrides = {}) {
  return { ...makeSession('2026-12-09', 'Science', 45, 3, { id: 'session_001', createdAt: 0, updatedAt: 0 }), ...overrides };
}

test('versioned schema defaults; save/load round trip; no calculated totals; cloned output', () => {
  const { storage } = setup();
  assert.deepEqual(createDefaultState(), { schemaVersion: 2, sessions: [], topics: [], reviews: [], goals: { weeklyTargetMinutes: 600, examDate: null }, preferences: { theme: 'dark' } });
  const state = { schemaVersion: 1, sessions: [persistedSession()], goals: { weeklyTargetMinutes: 900 }, preferences: { theme: 'light' } };
  const saved = storage.save(state);
  assert.equal(saved.ok, true);
  assert.equal(saved.state.schemaVersion, SCHEMA_VERSION);
  const loaded = storage.load();
  assert.equal(loaded.sessions[0].id, 'session_001');
  assert.equal(loaded.goals.weeklyTargetMinutes, 900);
  assert.equal(loaded.preferences.theme, 'light');
  loaded.sessions[0].subject = 'Mutation';
  assert.equal(storage.load().sessions[0].subject, 'Science');
});

test('malformed JSON returns safe defaults and does not crash; subsequent valid saves recover', () => {
  const { backend, storage } = setup();
  backend.setItem('test', '{{{ nope');
  assert.deepEqual(storage.load(), createDefaultState());
  assert.equal(storage.save({ schemaVersion: 1, sessions: [], goals: { weeklyTargetMinutes: 600 }, preferences: { theme: 'dark' } }).ok, true);
  assert.deepEqual(storage.load(), createDefaultState());
});

test('malformed persisted structure and invalid sessions are safely discarded; valid sessions salvaged', () => {
  const valid = persistedSession({ id: 'valid_1' });
  const invalidSamples = [
    null, false, 4, 'x', [], {},
    { ...persistedSession({ id: 'bad_date' }), date: '2026-02-30' },
    { ...persistedSession({ id: 'bad_subject' }), subject: ' ' },
    { ...persistedSession({ id: 'negative' }), minutes: -1 },
    { ...persistedSession({ id: 'zero' }), minutes: 0 },
    { ...persistedSession({ id: 'confidence_low' }), confidence: 0 },
    { ...persistedSession({ id: 'confidence_high' }), confidence: 6 },
    { ...persistedSession({ id: 'confidence_fraction' }), confidence: 3.5 },
    { ...persistedSession({ id: 'minutes_nan' }), minutes: Number.NaN },
  ];
  const raw = JSON.stringify({ schemaVersion: 1, sessions: [...invalidSamples, valid], goals: { weeklyTargetMinutes: 'bad' }, preferences: { theme: 'neon' } });
  const { storage } = setup(raw);
  const loaded = storage.load();
  assert.equal(loaded.sessions.length, 1);
  assert.equal(loaded.sessions[0].id, 'valid_1');
  assert.equal(loaded.goals.weeklyTargetMinutes, 600);
  assert.equal(loaded.preferences.theme, 'dark');
});

test('malformed storage shapes, unknown fields, duplicate IDs, invalid timestamps, and __proto__ keys are handled safely', () => {
  for (const rawValue of [null, [], 'x', 3, true, { sessions: 'x' }, { sessions: [], goals: [] }, { sessions: [], preferences: 'x' }]) {
    assert.doesNotThrow(() => normalizeState(rawValue));
  }
  const first = persistedSession({ id: 'duplicate', extra: '<img onerror=alert(1)>' });
  const second = persistedSession({ id: 'duplicate', subject: 'Maths' });
  const normalized = normalizeState({ schemaVersion: 1, sessions: [first, second], goals: { weeklyTargetMinutes: 600 }, preferences: { theme: 'dark' }, __proto__: { polluted: true } });
  assert.equal(normalized.sessions.length, 2);
  assert.notEqual(normalized.sessions[0].id, normalized.sessions[1].id);
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal('extra' in normalized.sessions[0], false);
});

test('storage read/write failures are reported safely; unavailable backend does not crash reads', () => {
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('denied'); } };
  const storage = new StorageManager({ backend: throwing, key: 'x' });
  assert.deepEqual(storage.load(), createDefaultState());
  const result = storage.save(createDefaultState());
  assert.equal(result.ok, false);
  assert.match(result.error, /quota/);
  assert.equal(storage.clear().ok, false);
  const unavailable = new StorageManager({ backend: null, key: 'x' });
  assert.deepEqual(unavailable.load(), createDefaultState());
});

test('safe JSON export/import round trip; import rejects malformed JSON, invalid records, duplicate IDs, wrong schema', () => {
  const { storage } = setup();
  const original = storage.load();
  original.sessions.push(persistedSession({ id: 'export_me', subject: '<script>alert(1)</script>' }));
  original.goals.weeklyTargetMinutes = 1200;
  original.preferences.theme = 'light';
  storage.save(original);
  const backup = storage.exportJSON();
  storage.clear();
  assert.equal(storage.importJSON(backup).ok, true);
  const restored = storage.load();
  assert.equal(restored.sessions[0].subject, '<script>alert(1)</script>'); // inert text, not executed
  assert.equal(restored.goals.weeklyTargetMinutes, 1200);

  const invalidBackups = [
    '', 'not json', 'null', '[]', '{}', JSON.stringify({ ...restored, schemaVersion: 3 }),
    JSON.stringify({ ...restored, sessions: [{ ...restored.sessions[0], minutes: -1 }] }),
    JSON.stringify({ ...restored, sessions: [{ ...restored.sessions[0], date: '2026-02-30' }] }),
    JSON.stringify({ ...restored, sessions: [restored.sessions[0], restored.sessions[0]] }),
    JSON.stringify({ ...restored, sessions: [{ ...restored.sessions[0], id: '' }] }),
    JSON.stringify({ ...restored, goals: { weeklyTargetMinutes: 0 } }),
    JSON.stringify({ ...restored, preferences: { theme: 'javascript' } }),
  ];
  for (const invalid of invalidBackups) assert.equal(storage.importJSON(invalid).ok, false, invalid.slice(0, 100));
});

test('schema v1 state and backup migrate to v2 without losing sessions, goals or preferences', () => {
  const v1 = {
    schemaVersion: 1,
    sessions: [persistedSession()],
    goals: { weeklyTargetMinutes: 900 },
    preferences: { theme: 'light' },
  };
  const { storage } = setup(JSON.stringify(v1));
  const loaded = storage.load();
  assert.equal(loaded.schemaVersion, 2);
  assert.equal(loaded.sessions.length, 1);
  assert.equal(loaded.sessions[0].id, 'session_001');
  assert.equal(loaded.goals.weeklyTargetMinutes, 900);
  assert.equal(loaded.goals.examDate, null);
  assert.deepEqual(loaded.topics, []);
  assert.deepEqual(loaded.reviews, []);
  assert.equal(loaded.preferences.theme, 'light');

  const checked = validateBackup(JSON.stringify(v1));
  assert.equal(checked.ok, true);
  assert.equal(checked.state.schemaVersion, 2);
  assert.equal(checked.state.sessions.length, 1);
});

test('v2 topics and reviews survive a validated backup round trip', () => {
  const topic = {
    id: 'topic_1', subject: 'Science', title: 'Heredity', note: 'Genes',
    createdAt: 1, updatedAt: 2, nextReviewAt: '2026-12-19', intervalDays: 3,
    ease: 2.3, stage: 1, lapses: 0, lastReviewedAt: '2026-12-16', lastRating: 'good', reviewCount: 1,
  };
  const review = { id: 'review_1', topicId: 'topic_1', date: '2026-12-16', rating: 'good', predictedConfidence: 4, createdAt: 3 };
  const backup = {
    schemaVersion: 2,
    sessions: [persistedSession()],
    topics: [topic],
    reviews: [review],
    goals: { weeklyTargetMinutes: 600, examDate: '2026-12-31' },
    preferences: { theme: 'dark' },
  };
  const checked = validateBackup(JSON.stringify(backup));
  assert.equal(checked.ok, true);
  assert.equal(checked.state.topics.length, 1);
  assert.equal(checked.state.reviews.length, 1);
  assert.equal(checked.state.goals.examDate, '2026-12-31');
  assert.equal(validateBackup(JSON.stringify({ ...backup, reviews: [{ ...review, topicId: 'missing' }] })).ok, false);
});

test('validateBackup checks required structure without evaluating strings; confidence/date/minutes boundaries checked', () => {
  const session = persistedSession();
  const valid = { schemaVersion: 1, sessions: [session], goals: { weeklyTargetMinutes: 600 }, preferences: { theme: 'dark' } };
  assert.equal(validateBackup(JSON.stringify(valid)).ok, true);
  assert.equal(validateBackup(JSON.stringify({ ...valid, sessions: [{ ...session, subject: '' }] })).ok, false);
  assert.equal(validateBackup(JSON.stringify({ ...valid, sessions: [{ ...session, confidence: 5 }] })).ok, true);
  assert.equal(validateBackup(JSON.stringify({ ...valid, sessions: [{ ...session, confidence: 6 }] })).ok, false);
});
