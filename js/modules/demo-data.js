import { addDaysISO, todayISO } from '../core/date-utils.js';
import { createUniqueId } from '../core/id.js';

/**
 * Fictional, relative-to-today study data for evaluation and video recording.
 * Dates stay inside the rolling seven-day window so charts and progress are
 * immediately meaningful. Science is intentionally four days old so the
 * date-based revision alert can be demonstrated; it is not a hardcoded alert.
 */
export const DEMO_SESSIONS = [
  { daysAgo: 0, subject: 'Mathematics', topic: 'Quadratic equations', minutes: 60, confidence: 4 },
  { daysAgo: 1, subject: 'English', topic: 'Essay structure', minutes: 30, confidence: 5 },
  { daysAgo: 2, subject: 'Physics', topic: 'Newton’s laws', minutes: 50, confidence: 3 },
  { daysAgo: 3, subject: 'Mathematics', topic: 'Practice set', minutes: 25, confidence: 2 },
  { daysAgo: 4, subject: 'Science', topic: 'Heredity', minutes: 45, confidence: 2 },
  { daysAgo: 5, subject: 'History', topic: 'Modern India', minutes: 40, confidence: 4 },
  { daysAgo: 6, subject: 'Science', topic: 'Cell structure', minutes: 30, confidence: 3 },
];

export function createDemoSessions({ anchorDate = todayISO(), idFactory = createUniqueId, now = Date.now } = {}) {
  const timestamp = now();
  return DEMO_SESSIONS.map((item, index) => ({
    id: idFactory(),
    date: addDaysISO(anchorDate, -item.daysAgo),
    subject: item.subject,
    topic: item.topic,
    minutes: item.minutes,
    confidence: item.confidence,
    createdAt: timestamp + index,
    updatedAt: timestamp + index,
  }));
}
