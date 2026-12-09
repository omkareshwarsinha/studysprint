import { isValidISODate } from '../core/date-utils.js';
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
  // Invalid or reversed ranges return no results rather than leaking unfiltered data.
  if (!validateDateRange(from, to).ok) return [];

  const subjectFilter = subjectKey(subject);
  const queryText = query.toLocaleLowerCase();

  const filtered = sessions.filter((session) => {
    if (!session || typeof session !== 'object') return false;
    if (subjectFilter && subjectKey(session.subject) !== subjectFilter) return false;

    const sessionDate = typeof session.date === 'string' ? session.date.trim() : '';
    if (from || to) {
      if (!isValidISODate(sessionDate)) return false;
      if (from && sessionDate < from) return false;
      if (to && sessionDate > to) return false;
    }
    if (queryText) {
      const haystack = [
        session.subject,
        session.topic,
        session.date,
        session.minutes,
        session.confidence,
        `${session.minutes} minutes`,
        `confidence ${session.confidence}`,
      ]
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
