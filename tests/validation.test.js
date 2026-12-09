import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSessionInput, validateWeeklyTargetHours, validateWeeklyTargetMinutes } from '../js/core/validation.js';

const valid = { date: '2026-12-09', subject: 'Science', topic: 'Heredity', minutes: 45, confidence: 3 };

test('a valid complete study entry is accepted and normalized', () => {
  const result = validateSessionInput(valid);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, valid);
});

test('topic is optional; numeric form values are accepted; blank subjects are rejected', () => {
  assert.equal(validateSessionInput({ ...valid, topic: undefined }).ok, true);
  const numeric = validateSessionInput({ ...valid, minutes: '45', confidence: '4' });
  assert.equal(numeric.ok, true);
  assert.equal(numeric.value.minutes, 45);
  assert.equal(numeric.value.confidence, 4);
  for (const subject of ['', '   ', '\n\t', null, undefined]) assert.equal(validateSessionInput({ ...valid, subject }).ok, false, String(subject));
  assert.equal(validateSessionInput({ ...valid, subject: '  Science   Lab  ' }).value.subject, 'Science Lab');
});

test('required fields cannot be blank', () => {
  for (const field of ['date', 'subject', 'minutes', 'confidence']) {
    for (const value of ['', '   ', null, undefined]) {
      const result = validateSessionInput({ ...valid, [field]: value });
      assert.equal(result.ok, false, `${field}=${String(value)}`);
      assert.ok(result.errors[field]?.length, field);
    }
  }
});

test('impossible dates, malformed dates, and wrong date types are rejected', () => {
  for (const date of ['2026-02-29', '2025-02-29', '2026-02-30', '2026-04-31', '2026-13-01', '2026-00-01', '2026-12-00', '2026-12-32', '2026-1-01', '2026-01-1', '12/09/2026', '2026-12-09T00:00:00Z', 'hello', 123, {}]) {
    const result = validateSessionInput({ ...valid, date });
    assert.equal(result.ok, false, String(date));
    assert.ok(result.errors.date);
  }
  assert.equal(validateSessionInput({ ...valid, date: '2024-02-29' }).ok, true);
});

test('negative, zero, invalid, infinite, and non-positive minutes are rejected; positive minutes are accepted', () => {
  for (const minutes of [-1, -100, 0, '0', -0.5, '-4', 'abc', Number.NaN, Infinity, -Infinity, false, {}, []]) {
    const result = validateSessionInput({ ...valid, minutes });
    assert.equal(result.ok, false, `minutes=${String(minutes)}`);
    assert.ok(result.errors.minutes);
  }
  for (const minutes of [1, '1', 45, 45.5, 0.25, '120']) assert.equal(validateSessionInput({ ...valid, minutes }).ok, true, String(minutes));
});

test('confidence must be an integer from 1 through 5', () => {
  for (const confidence of [-1, 0, 6, 7, 1.5, 3.2, '1.5', 'abc', Number.NaN, Infinity, null, undefined, '', false]) assert.equal(validateSessionInput({ ...valid, confidence }).ok, false, String(confidence));
  for (let confidence = 1; confidence <= 5; confidence += 1) assert.equal(validateSessionInput({ ...valid, confidence }).ok, true, String(confidence));
  assert.equal(validateSessionInput({ ...valid, confidence: '5' }).ok, true);
});

test('weekly target must be positive and valid; hours convert safely to minutes', () => {
  for (const value of [0, -1, '', ' ', null, undefined, 'abc', Number.NaN, Infinity, -Infinity]) {
    assert.equal(validateWeeklyTargetMinutes(value).ok, false, `minutes ${String(value)}`);
    assert.equal(validateWeeklyTargetHours(value).ok, false, `hours ${String(value)}`);
  }
  assert.equal(validateWeeklyTargetHours(10).value, 600);
  assert.equal(validateWeeklyTargetHours(7.5).value, 450);
  assert.equal(validateWeeklyTargetHours(0.25).value, 15);
  assert.equal(validateWeeklyTargetMinutes(600).value, 600);
});
