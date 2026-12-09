import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  diffDaysISO,
  formatMinutes,
  isDateInLastSevenDays,
  isValidISODate,
  lastSevenDayKeys,
  parseISODate,
  sevenDayWindow,
  toISODate,
  todayISO,
} from '../js/core/date-utils.js';

test('strict real calendar dates are accepted; impossible dates are rejected', () => {
  for (const value of ['2024-02-29', '2026-12-09', '2026-01-01', '2026-12-31', '2024-12-31', '2025-02-28']) assert.equal(isValidISODate(value), true, value);
  for (const value of ['', '2026-1-01', '2026-01-1', '2026-01-01T00:00:00Z', '2026-02-29', '2026-02-30', '2026-13-01', '2026-00-01', '2026-01-32', '2026-01-00', 'not-a-date', null, undefined, 123]) assert.equal(isValidISODate(value), false, String(value));
});

test('local conversion never slices a UTC ISO timestamp', () => {
  const local = new Date(2026, 11, 9, 0, 15, 0); // Local midnight-ish, not UTC midnight.
  assert.equal(toISODate(local), '2026-12-09');
  assert.equal(todayISO(local), '2026-12-09');
  const parsed = parseISODate('2026-12-09');
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 11);
  assert.equal(parsed.getDate(), 9);
  assert.equal(parsed.getHours(), 0);
});

test('calendar addition/difference crosses month, year, leap, and DST boundaries', () => {
  assert.equal(addDaysISO('2026-01-01', -6), '2025-12-26');
  assert.equal(addDaysISO('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysISO('2024-02-28', 1), '2024-02-29');
  assert.equal(addDaysISO('2024-03-01', -1), '2024-02-29');
  assert.equal(addDaysISO('2026-03-01', -1), '2026-02-28');
  assert.equal(diffDaysISO('2025-12-26', '2026-01-01'), 6);
  assert.equal(diffDaysISO('2024-02-28', '2024-03-01'), 2);
  assert.equal(diffDaysISO('2026-12-09', '2026-12-06'), -3);
});

test('last seven days always means today plus six preceding local dates', () => {
  assert.deepEqual(lastSevenDayKeys('2026-01-01'), ['2025-12-26', '2025-12-27', '2025-12-28', '2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01']);
  assert.deepEqual(sevenDayWindow('2024-03-01'), { start: '2024-02-24', end: '2024-03-01' });
  assert.equal(isDateInLastSevenDays('2026-12-03', '2026-12-09'), true);
  assert.equal(isDateInLastSevenDays('2026-12-02', '2026-12-09'), false);
  assert.equal(isDateInLastSevenDays('2026-12-09', '2026-12-09'), true);
  assert.equal(isDateInLastSevenDays('2026-12-10', '2026-12-09'), false);
});

test('minute formatting handles zero, hours, and remainders', () => {
  assert.equal(formatMinutes(0), '0m');
  assert.equal(formatMinutes(45), '45m');
  assert.equal(formatMinutes(60), '1h');
  assert.equal(formatMinutes(270), '4h 30m');
});
