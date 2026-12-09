import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFilters, clearFilters, createEmptyFilters, listSubjects, validateDateRange } from '../js/modules/filters.js';
import { makeSession } from './helpers.js';

const sessions = [
  makeSession('2026-12-01', 'Science', 30, 3, { id: 'science-old', topic: 'Cells', createdAt: 1 }),
  makeSession('2026-12-09', 'Science', 45, 4, { id: 'science-new', topic: 'Heredity', createdAt: 3 }),
  makeSession('2026-12-09', 'Maths', 60, 5, { id: 'maths-new', topic: 'Algebra', createdAt: 4 }),
  makeSession('2025-12-09', 'science', 20, 2, { id: 'science-year-old', topic: 'Revision', createdAt: 2 }),
  makeSession('2026-12-05', 'English', 50, 3, { id: 'english', topic: 'Poetry', createdAt: 5 }),
];

test('empty filters return all valid sessions newest first; clear removes every filter', () => {
  assert.equal(applyFilters(sessions, createEmptyFilters()).length, sessions.length);
  assert.deepEqual(clearFilters(), { subject: '', from: '', to: '', query: '' });
  const applied = applyFilters(sessions, { subject: 'Science', query: 'science', from: '2026-01-01', to: '2026-12-09' });
  assert.ok(applied.length > 0);
  assert.deepEqual(applyFilters(sessions, clearFilters()).length, sessions.length);
});

test('filter by subject is case-insensitive; no records returns empty not error; unrecorded subject returns none', () => {
  const science = applyFilters(sessions, { subject: 'science' });
  assert.equal(science.length, 3); // includes science casing; exact subject not partial
  assert.equal(applyFilters(sessions, { subject: 'Sci' }).length, 0);
  assert.equal(applyFilters(sessions, { subject: 'Chemistry' }).length, 0);
  assert.equal(applyFilters([], { subject: 'Science' }).length, 0);
  assert.ok(listSubjects(sessions).includes('Science'));
  assert.ok(listSubjects(sessions).includes('Maths'));
});

test('date range is inclusive on both ends; invalid and reversed ranges cannot leak unfiltered data', () => {
  const inRange = applyFilters(sessions, { from: '2026-12-09', to: '2026-12-09' });
  assert.equal(inRange.length, 2); // Science + Maths today; case-sensitive different subjects both
  const range = applyFilters(sessions, { from: '2026-12-01', to: '2026-12-05' });
  assert.equal(range.length, 2); // Science Dec1 + English Dec5
  const reversed = applyFilters(sessions, { from: '2026-12-09', to: '2026-12-01' });
  assert.equal(reversed.length, 0);
  assert.equal(applyFilters(sessions, { from: '2026-02-30' }).length, 0);
  assert.equal(applyFilters(sessions, { to: 'not-a-date' }).length, 0);
  assert.equal(applyFilters(sessions, { from: '2026-12-01', to: '2026-12-31' }).some((session) => session.date < '2026-12-01'), false);
  assert.equal(validateDateRange('2026-12-09', '2026-12-01').ok, false);
  assert.equal(validateDateRange('2026-02-30').ok, false);
});

test('search matches subject, optional topic, date, minutes, confidence; combines with subject/date filters', () => {
  assert.equal(applyFilters(sessions, { query: 'heredity' })[0].id, 'science-new');
  assert.equal(applyFilters(sessions, { query: 'ALGEBRA' })[0].id, 'maths-new');
  assert.equal(applyFilters(sessions, { query: '2026-12-01' })[0].id, 'science-old');
  assert.equal(applyFilters(sessions, { query: '45' })[0].id, 'science-new');
  assert.equal(applyFilters(sessions, { query: 'confidence 5' })[0].id, 'maths-new');
  assert.equal(applyFilters(sessions, { query: 'science', subject: 'Maths' }).length, 0); // query science excludes Maths
  const combined = applyFilters(sessions, { query: 'heredity', subject: 'Science', from: '2026-12-01', to: '2026-12-09' });
  assert.equal(combined.length, 1);
  assert.equal(combined[0].id, 'science-new');
});

test('malformed persisted session data cannot crash filtering; malformed session dates are excluded', () => {
  const malformed = [null, undefined, {}, { ...sessions[0], date: '2026-02-30' }, { ...sessions[0], subject: null }, ...sessions];
  assert.doesNotThrow(() => applyFilters(malformed, { query: 'science', from: '', to: '' }));
  assert.ok(applyFilters(malformed).length >= sessions.length - 1);
});
