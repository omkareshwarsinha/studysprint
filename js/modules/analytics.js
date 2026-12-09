import { CONFIDENCE_MAX, CONFIDENCE_MIN, LAST_SEVEN_DAYS } from '../config.js';
import {
  addDaysISO,
  formatDisplayDate,
  isDateInLastSevenDays,
  isValidISODate,
  lastSevenDayKeys,
  todayISO,
} from '../core/date-utils.js';
import { cleanText, validateSessionInput } from '../core/validation.js';

export function subjectKey(subject) {
  return cleanText(subject).toLocaleLowerCase();
}

export function normalizeAnalyticsSession(record) {
  if (!record || typeof record !== 'object') return null;
  const validation = validateSessionInput(record);
  if (!validation.ok) return null;
  return { ...record, ...validation.value };
}

export function completedSessions(sessions = [], anchorDate = todayISO()) {
  if (!Array.isArray(sessions) || !isValidISODate(anchorDate)) return [];
  return sessions
    .map(normalizeAnalyticsSession)
    .filter(Boolean)
    .filter((session) => session.date <= anchorDate); // Future-dated sessions are not completed study time.
}

export function sessionsInLastSevenDays(sessions = [], anchorDate = todayISO()) {
  if (!Array.isArray(sessions) || !isValidISODate(anchorDate)) return [];
  return completedSessions(sessions, anchorDate).filter((session) => isDateInLastSevenDays(session.date, anchorDate));
}

export function totalMinutesLastSevenDays(sessions = [], anchorDate = todayISO()) {
  return sessionsInLastSevenDays(sessions, anchorDate).reduce((sum, session) => sum + Number(session.minutes), 0);
}

export function totalMinutesAllCompleted(sessions = [], anchorDate = todayISO()) {
  return completedSessions(sessions, anchorDate).reduce((sum, session) => sum + Number(session.minutes), 0);
}

export function subjectTotals(sessions = [], anchorDate = todayISO(), { scope = 'lastSevenDays' } = {}) {
  const source = scope === 'all' ? completedSessions(sessions, anchorDate) : sessionsInLastSevenDays(sessions, anchorDate);
  const grouped = new Map();

  for (const session of source) {
    const key = subjectKey(session.subject);
    if (!key) continue;
    if (!grouped.has(key)) {
      grouped.set(key, { key, subject: cleanText(session.subject), minutes: 0, sessionCount: 0 });
    }
    const entry = grouped.get(key);
    entry.minutes += Number(session.minutes);
    entry.sessionCount += 1;
  }

  return [...grouped.values()]
    .map((entry) => ({ ...entry, hours: entry.minutes / 60 }))
    .sort((a, b) => b.minutes - a.minutes || a.subject.localeCompare(b.subject));
}

export const subjectWiseMinutes = subjectTotals;

export function dailyTotals(sessions = [], anchorDate = todayISO(), days = LAST_SEVEN_DAYS) {
  const keys = lastSevenDayKeys(anchorDate).slice(0, days); // Keep chronological output; lastSevenDayKeys starts six days back.
  if (days !== LAST_SEVEN_DAYS) {
    keys.length = 0;
    if (isValidISODate(anchorDate)) {
      const start = addDaysISO(anchorDate, -(Math.max(1, days) - 1));
      let cursor = start;
      for (let index = 0; index < days; index += 1) {
        keys.push(cursor);
        cursor = addDaysISO(cursor, 1);
      }
    }
  }

  const source = completedSessions(sessions, anchorDate);
  return keys.map((date) => {
    const matching = source.filter((session) => session.date === date);
    return {
      date,
      label: formatDisplayDate(date),
      shortLabel: date.slice(5),
      minutes: matching.reduce((sum, session) => sum + Number(session.minutes), 0),
      sessionCount: matching.length,
    };
  });
}

/** Rolling seven-day totals for the past N periods; periods are clearly labelled. */
export function weeklyTotals(sessions = [], anchorDate = todayISO(), weeks = 8) {
  if (!isValidISODate(anchorDate)) return [];
  const count = Math.max(1, Math.floor(Number(weeks) || 1));
  const source = completedSessions(sessions, anchorDate);
  const output = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const end = addDaysISO(anchorDate, -offset * 7);
    const start = addDaysISO(end, -6);
    const matching = source.filter((session) => session.date >= start && session.date <= end);
    output.push({
      start,
      end,
      label: `${formatDisplayDate(start)} – ${formatDisplayDate(end)}`,
      minutes: matching.reduce((sum, session) => sum + Number(session.minutes), 0),
      sessionCount: matching.length,
    });
  }
  return output;
}

export function confidenceBySubject(sessions = [], anchorDate = todayISO()) {
  const grouped = new Map();
  for (const session of completedSessions(sessions, anchorDate)) {
    const key = subjectKey(session.subject);
    if (!key) continue;
    if (!grouped.has(key)) {
      grouped.set(key, { key, subject: cleanText(session.subject), sessionCount: 0, totalConfidence: 0, minConfidence: CONFIDENCE_MAX, maxConfidence: CONFIDENCE_MIN, confidenceCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, minutes: 0 });
    }
    const entry = grouped.get(key);
    const confidence = Number(session.confidence);
    entry.sessionCount += 1;
    entry.totalConfidence += confidence;
    entry.minConfidence = Math.min(entry.minConfidence, confidence);
    entry.maxConfidence = Math.max(entry.maxConfidence, confidence);
    entry.confidenceCounts[confidence] += 1;
    entry.minutes += Number(session.minutes);
  }

  return [...grouped.values()]
    .map((entry) => ({
      ...entry,
      averageConfidence: entry.totalConfidence / entry.sessionCount,
      averageConfidenceRounded: Math.round((entry.totalConfidence / entry.sessionCount) * 100) / 100,
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

/**
 * Weakest subject follows the official basis: lowest recorded confidence.
 * The selected subject has the lowest per-subject minimum confidence. Ties are
 * reported; lower average confidence then name provides deterministic ordering.
 * No session means null; no empty/unrecorded subject is invented.
 */
export function weakestSubject(sessions = [], anchorDate = todayISO()) {
  const subjects = confidenceBySubject(sessions, anchorDate);
  if (subjects.length === 0) return null;

  const ordered = [...subjects].sort((a, b) =>
    a.minConfidence - b.minConfidence
    || a.averageConfidence - b.averageConfidence
    || a.subject.localeCompare(b.subject));
  const selected = ordered[0];
  const tiedSubjects = subjects
    .filter((subject) => subject.minConfidence === selected.minConfidence)
    .map((subject) => subject.subject)
    .sort((a, b) => a.localeCompare(b));
  const fullyTiedSubjects = subjects
    .filter((subject) =>
      subject.minConfidence === selected.minConfidence
      && subject.averageConfidence === selected.averageConfidence)
    .map((subject) => subject.subject)
    .sort((a, b) => a.localeCompare(b));

  return {
    ...selected,
    basis: 'Lowest recorded confidence for a recorded subject; per-subject minimum, then average, then name resolves ordering.',
    value: selected.minConfidence,
    confidenceBasis: `${selected.subject} has recorded confidence as low as ${selected.minConfidence}/5; average ${selected.averageConfidenceRounded}/5 across ${selected.sessionCount} session${selected.sessionCount === 1 ? '' : 's'}; recorded range ${selected.minConfidence}–${selected.maxConfidence}/5.`,
    tiedSubjects,
    fullyTiedSubjects,
    isTied: tiedSubjects.length > 1,
    scope: 'All recorded, non-future sessions',
    recordedSubjects: subjects.map((subject) => subject.subject).sort((a, b) => a.localeCompare(b)),
    subjectsWithoutRecords: 'No unrecorded subjects are ranked.',
  };
}

export function confidenceDistribution(sessions = [], anchorDate = todayISO()) {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const session of completedSessions(sessions, anchorDate)) counts[session.confidence] += 1;
  return Object.keys(counts).map((rating) => ({ rating: Number(rating), label: `Confidence ${rating}`, minutes: undefined, value: counts[rating], count: counts[rating] }));
}

export function activityByWeekday(sessions = [], anchorDate = todayISO()) {
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const totals = weekdays.map((day) => ({ day, weekday: day, minutes: 0, sessionCount: 0 }));
  for (const session of completedSessions(sessions, anchorDate)) {
    const [year, month, date] = session.date.split('-').map(Number);
    const probe = new Date(0);
    probe.setFullYear(year, month - 1, date);
    probe.setHours(0, 0, 0, 0);
    const dayIndex = probe.getDay(); // Local weekday for local calendar components.
    totals[dayIndex].minutes += Number(session.minutes);
    totals[dayIndex].sessionCount += 1;
  }
  return totals;
}

export function weeklyProgress(sessions = [], weeklyTargetMinutes = 0, anchorDate = todayISO()) {
  const completedMinutes = totalMinutesLastSevenDays(sessions, anchorDate);
  const target = Number(weeklyTargetMinutes);
  const safeTarget = Number.isFinite(target) && target > 0 ? target : 0;
  const remainingMinutes = safeTarget > 0 ? Math.max(0, safeTarget - completedMinutes) : 0;
  const shortfallMinutes = remainingMinutes;
  const percentage = safeTarget > 0 ? (completedMinutes / safeTarget) * 100 : 0;
  const barPercentage = Math.max(0, Math.min(100, percentage));
  const metTarget = safeTarget > 0 && completedMinutes >= safeTarget;

  return {
    completedMinutes,
    completedHours: completedMinutes / 60,
    targetMinutes: safeTarget,
    targetHours: safeTarget / 60,
    percentage,
    percentageDisplay: Math.round(percentage * 10) / 10,
    barPercentage,
    remainingMinutes,
    remainingHours: remainingMinutes / 60,
    shortfallMinutes,
    metTarget,
    hasValidTarget: safeTarget > 0,
    windowStart: addDaysISO(anchorDate, -6),
    windowEnd: anchorDate,
  };
}

export function recordedSubjects(sessions = []) {
  const map = new Map();
  if (!Array.isArray(sessions)) return [];
  for (const session of sessions) {
    if (!session || typeof session.subject !== 'string' || !session.subject.trim()) continue;
    const subject = cleanText(session.subject);
    const key = subjectKey(subject);
    if (!map.has(key)) map.set(key, subject);
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

export const AnalyticsEngine = {
  completedSessions,
  sessionsInLastSevenDays,
  totalMinutesLastSevenDays,
  totalMinutesAllCompleted,
  subjectTotals,
  subjectWiseMinutes,
  dailyTotals,
  weeklyTotals,
  confidenceBySubject,
  weakestSubject,
  confidenceDistribution,
  activityByWeekday,
  weeklyProgress,
  recordedSubjects,
  subjectKey,
};
