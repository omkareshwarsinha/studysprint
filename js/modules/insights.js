import { INACTIVITY_DAYS } from '../config.js';
import { diffDaysISO, formatHoursAmount, formatMinutes, isValidISODate, todayISO } from '../core/date-utils.js';
import {
  completedSessions,
  recordedSubjects,
  subjectKey,
  subjectTotals,
  weakestSubject,
  weeklyProgress,
} from './analytics.js';

function cleanSubjectName(subject) {
  return typeof subject === 'string' ? subject.trim().replace(/\s+/g, ' ') : '';
}

export function lastStudiedDate(sessions = [], subject = 'Science', anchorDate = todayISO()) {
  const key = subjectKey(subject);
  if (!key || !isValidISODate(anchorDate)) return null;
  const matching = completedSessions(sessions, anchorDate)
    .filter((session) => subjectKey(session.subject) === key)
    .map((session) => session.date)
    .sort((a, b) => a.localeCompare(b));
  return matching.length ? matching[matching.length - 1] : null;
}

export function daysSinceSubject(sessions = [], subject = 'Science', anchorDate = todayISO()) {
  const lastDate = lastStudiedDate(sessions, subject, anchorDate);
  if (!lastDate) return null;
  return diffDaysISO(lastDate, anchorDate);
}

export function subjectInactivityAlert(sessions = [], subject = 'Science', anchorDate = todayISO(), inactiveDays = INACTIVITY_DAYS) {
  const subjectName = cleanSubjectName(subject) || 'Science';
  const threshold = Math.max(1, Math.floor(Number(inactiveDays) || INACTIVITY_DAYS));
  const lastDate = lastStudiedDate(sessions, subjectName, anchorDate);
  if (!lastDate) return null;
  const daysSince = diffDaysISO(lastDate, anchorDate);
  if (daysSince === null || daysSince < threshold) return null;
  return {
    id: `inactivity-${subjectKey(subjectName)}`,
    type: 'warning',
    title: `${subjectName} needs revision`,
    message: `You haven't studied ${subjectName} for ${daysSince} days. Time to revise it!`,
    subject: subjectName,
    daysSince,
    lastStudiedDate: lastDate,
    threshold,
    rule: `No ${subjectName} session in the last ${threshold} calendar days; actual saved dates are used.`,
  };
}

export function subjectInactivityAlerts(sessions = [], anchorDate = todayISO(), { inactiveDays = INACTIVITY_DAYS } = {}) {
  if (!isValidISODate(anchorDate)) return [];
  const threshold = Math.max(1, Math.floor(Number(inactiveDays) || INACTIVITY_DAYS));
  const grouped = new Map();

  for (const session of completedSessions(sessions, anchorDate)) {
    const key = subjectKey(session.subject);
    if (!key) continue;
    if (!grouped.has(key)) grouped.set(key, { subject: cleanSubjectName(session.subject), lastDate: session.date });
    const current = grouped.get(key);
    if (session.date > current.lastDate) current.lastDate = session.date;
  }

  return [...grouped.values()]
    .map(({ subject, lastDate }) => {
      const daysSince = diffDaysISO(lastDate, anchorDate);
      if (daysSince === null || daysSince < threshold) return null;
      return {
        id: `inactivity-${subjectKey(subject)}`,
        type: 'warning',
        title: `${subject} needs revision`,
        message: `You haven't studied ${subject} for ${daysSince} days. Time to revise it!`,
        subject,
        daysSince,
        lastStudiedDate: lastDate,
        threshold,
        rule: `No ${subject} session in the last ${threshold} calendar days; actual saved dates are used.`,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const scienceOrder = Number(b.subject.toLowerCase() === 'science') - Number(a.subject.toLowerCase() === 'science');
      return scienceOrder || b.daysSince - a.daysSince || a.subject.localeCompare(b.subject);
    });
}

export function weeklyTargetAlert(sessions = [], weeklyTargetMinutes = 0, anchorDate = todayISO()) {
  const progress = weeklyProgress(sessions, weeklyTargetMinutes, anchorDate);
  if (!progress.hasValidTarget) {
    return {
      id: 'weekly-target-invalid',
      type: 'info',
      title: 'Weekly target needs a valid number',
      message: 'Set a positive weekly target to calculate progress and remaining time.',
      shortfallMinutes: 0,
      remainingMinutes: 0,
      percentage: 0,
      progress,
      rule: 'Division and shortfall are prevented until weeklyTargetMinutes is greater than zero.',
    };
  }
  if (progress.metTarget) {
    return {
      id: 'weekly-target-reached',
      type: 'success',
      title: 'Weekly target reached',
      message: `You've completed ${formatMinutes(progress.completedMinutes)} of your ${formatMinutes(progress.targetMinutes)} target this week.`,
      shortfallMinutes: 0,
      remainingMinutes: 0,
      percentage: progress.percentage,
      progress,
      rule: 'Completed minutes in the rolling last seven days are compared with weeklyTargetMinutes.',
    };
  }

  const shortfallMinutes = progress.shortfallMinutes;
  const hours = formatHoursAmount(shortfallMinutes);
  const unit = hours === '1' ? 'hour' : 'hours';
  return {
    id: 'weekly-target-shortfall',
    type: 'warning',
    title: 'Weekly target needs attention',
    message: `You're ${hours} ${unit} short of this week's target.`,
    shortfallMinutes,
    remainingMinutes: shortfallMinutes,
    percentage: progress.percentage,
    progress,
    rule: 'Remaining = max(weeklyTargetMinutes − completed minutes in last seven days, 0); message expresses remaining hours.',
  };
}

export function generateInsights(sessions = [], weeklyTargetMinutes = 0, anchorDate = todayISO()) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const inactivity = subjectInactivityAlerts(safeSessions, anchorDate);
  const target = weeklyTargetAlert(safeSessions, weeklyTargetMinutes, anchorDate);
  const progress = target.progress || weeklyProgress(safeSessions, weeklyTargetMinutes, anchorDate);
  const weakest = weakestSubject(safeSessions, anchorDate);
  const totals = subjectTotals(safeSessions, anchorDate, { scope: 'lastSevenDays' });
  const alerts = [...inactivity, target];
  const suggestions = [];

  if (safeSessions.length === 0) {
    suggestions.push({
      id: 'start-first-session',
      type: 'info',
      title: 'Add your first real study session',
      message: 'Choose a subject, log minutes, and rate confidence. Insights appear only when your saved records support them.',
    });
  } else {
    if (weakest) {
      suggestions.push({
        id: `revise-weakest-${subjectKey(weakest.subject)}`,
        type: 'suggestion',
        title: `Revise ${weakest.subject}`,
        message: `${weakest.confidenceBasis} Start with the topic where your own confidence was lowest; no unrecorded subject is assumed.`,
        subject: weakest.subject,
      });
    }

    if (!progress.metTarget && progress.shortfallMinutes > 0) {
      const dailyMinutes = Math.ceil(progress.shortfallMinutes / 7);
      suggestions.push({
        id: 'close-weekly-gap',
        type: 'suggestion',
        title: `${formatMinutes(progress.shortfallMinutes)} remaining`,
        message: `To close the gap within seven days, schedule about ${formatMinutes(dailyMinutes)} per day. Remaining time never goes below zero.`,
        shortfallMinutes: progress.shortfallMinutes,
      });
    }

    if (totals.length) {
      const recentlyNeglected = recordedSubjects(safeSessions)
        .filter((subject) => !totals.some((total) => subjectKey(total.subject) === subjectKey(subject)))
        .slice(0, 3);
      for (const subject of recentlyNeglected) {
        suggestions.push({
          id: `no-recent-${subjectKey(subject)}`,
          type: 'info',
          title: `No ${subject} in the last seven days`,
          message: `${subject} has saved history but no completed session in this rolling seven-day window. Review it if it is still on your syllabus.`,
          subject,
        });
      }
    }
  }

  return { alerts, suggestions, progress, weakestSubject: weakest, inactivity, generatedFrom: 'Rule-based calculations on saved records; no external AI or invented data.' };
}

export const InsightEngine = {
  lastStudiedDate,
  daysSinceSubject,
  subjectInactivity: subjectInactivityAlerts,
  subjectInactivityAlerts,
  subjectInactivityAlert,
  weeklyTargetAlert,
  weeklyGoalAlert: weeklyTargetAlert,
  generateInsights,
};
