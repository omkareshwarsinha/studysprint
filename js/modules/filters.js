import { isValidISODate } from '../core/date-utils.js';
import { cleanText } from '../core/validation.js';
import { recordedSubjects, subjectKey } from './analytics.js';
import { sortSessionsNewestFirst } from './study-manager.js';

export function createEmptyFilters() {
  return { subject: '', from: '', to: '', query: '' };
}

export function normalizeFilters(filters = {}) {
  return {
    subject: typeof filters.subject === 'string' ? filters.subject.trim() : '',
    from: typeof filters.from === 'string' ? filters.from.trim() : '',
    to: typeof filters.to === 'string' ? filters.to.trim() : '',
    query: typeof filters.query === 'string' ? filters.query.trim() : '',
  };
}

export function validateDateRange(from = '', to = '') {
  const errors = {};
  if (from && !isValidISODate(from)) errors.from = ['Enter a real start date.'];
  if (to && !isValidISODate(to)) errors.to = ['Enter a real end date.'];
  if (!errors.from && !errors.to && from && to && from > to) errors.to = ['End date cannot be before start date.'];
  return { ok: Object.keys(errors).length === 0, errors };
}

export function applyFilters(sessions = [], filters = {}) {
  if (!Array.isArray(sessions)) return [];
  const { subject, from, to, query } = normalizeFilters(filters);
  const subjectFilter = subjectKey(subject);
  const queryText = query.toLocaleLowerCase();
  const range = validateDateRange(from, to);
  // Invalid partial dates are not silently treated as a wider range.
  const validFrom = from && range.ok ? from : from && !isValidISODate(from) ? '__invalid__' : from;
  const validTo = to && range.ok ? to : to && !isValidISODate(to) ? '__invalid__' : to;
  const effectiveFrom = from && isValidISODate(from) ? from : from ? '__invalid__' : '';
  const effectiveTo = to && isValidISODate(to) ? to : to ? '__invalid__' : '';
  const reversedRange = Boolean(from && to && isValidISODate(from) && isValidISODate(to) && from > to);
  const start = reversedRange ? '__invalid__' : effectiveFrom || validFrom;
  const end = reversedRange ? '__invalid__' : effectiveTo || validTo;

  const filtered = sessions.filter((session) => {
    if (!session || typeof session !== 'object') return false;
    if (subjectFilter && subjectKey(session.subject) !== subjectFilter) return false;
    const sessionDate = typeof session.date === 'string' ? session.date : '';
    if (start && (!isValidISODate(sessionDate) || sessionDate < start)) return false;
    if (end && (!isValidISODate(sessionDate) || sessionDate > end)) return false;
    if (queryText) {
      const haystack = [session.subject, session.topic, session.date, session.minutes, session.confidence, `${session.minutes} minutes`, `confidence ${session.confidence}`]
        .filter((value) => value !== null && value !== undefined)
        .map((value) => String(value).toLocaleLowerCase())
        .join(' ');
      if (!haystack.includes(queryText)) return false;
    }
    return true;
  });

  return sortSessionsNewestFirst(filtered);
}

export function filterSessions(sessions = [], filters = {}) {
  return applyFilters(sessions, filters);
}

export function listSubjects(sessions = []) {
  return recordedSubjects(sessions);
}

export function clearFilters() {
  return createEmptyFilters();
}

export function searchSessions(sessions = [], query = '') {
  return applyFilters(sessions, { query });
}

export const FilterEngine = {
  applyFilters,
  filterSessions,
  search: searchSessions,
  listSubjects,
  recordedSubjects,
  clearFilters,
  createEmptyFilters,
  validateDateRange,
  subjectKey,
};
