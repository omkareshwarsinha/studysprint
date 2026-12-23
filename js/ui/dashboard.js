import { addDaysISO, diffDaysISO, formatHours, formatMinutes, formatDisplayDate, todayISO } from '../core/date-utils.js';
import {
  completedSessions,
  confidenceBySubject,
  confidenceDistribution,
  dailyTotals,
  sessionsInLastSevenDays,
  subjectTotals,
  totalMinutesAllCompleted,
  weakestSubject,
  weeklyProgress,
  weeklyTotals,
  activityByWeekday,
} from '../modules/analytics.js';
import { generateInsights, lastStudiedDate } from '../modules/insights.js';
import { buildDueQueue, estimateReviewMinutes } from '../modules/review-scheduler.js';
import { sortSessionsNewestFirst } from '../modules/study-manager.js';
import { alertCard, confidenceBadge, emptyState, h, icon, progressBar, renderSvgBarChart, sectionHeader, statCard } from './components.js';
import { renderWeeklyGoalForm } from './forms.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function metric(value, label) {
  return h('div', { className: 'today-metric' }, [h('strong', { text: String(value) }), h('small', { text: label })]);
}

function chartCard(title, subtitle, chart, className = '') {
  return h('section', { className: `card chart-card ${className}`.trim() }, [
    sectionHeader(title, subtitle),
    h('div', { className: 'chart-wrap' }, [chart]),
  ]);
}

function renderRecentSession(session) {
  return h('article', { className: 'recent-session' }, [
    h('div', { className: 'recent-session-main' }, [h('strong', { text: session.subject }), h('small', { className: 'muted', text: session.topic || `${session.minutes} minutes studied` })]),
    h('div', { className: 'recent-session-meta' }, [h('time', { datetime: session.date, text: formatDisplayDate(session.date) }), confidenceBadge(session.confidence)]),
    h('span', { className: 'minutes-pill', text: formatMinutes(session.minutes) }),
  ]);
}

function renderWeakest(weakest) {
  if (!weakest) return emptyState({ title: 'No confidence data yet', message: 'Add a session with confidence 1–5. The weakest recorded subject will be calculated from actual entries; no empty subject is invented.', iconName: 'insights' });
  return h('div', { className: 'weakest-content' }, [
    h('div', { className: 'weakest-subject' }, [h('strong', { text: weakest.subject }), confidenceBadge(weakest.minConfidence)]),
    h('p', { text: weakest.confidenceBasis }),
    h('p', { className: 'muted', text: `Selection basis: lowest recorded per-subject confidence; tie order uses lower average confidence, then subject name. Scope: ${weakest.scope}.` }),
    weakest.isTied ? h('p', { className: 'tie-note', text: `Tie on lowest confidence: ${weakest.tiedSubjects.join(', ')}. ${weakest.subject} is first alphabetically after the confidence tie-breaks.` }) : h('p', { className: 'muted', text: 'No tie on the lowest recorded confidence.' }),
    h('p', { className: 'muted', text: 'Subjects with no records are not ranked; none are invented.' }),
  ]);
}

export function renderDashboard({ sessions = [], topics = [], weakestTopic = null, weeklyTargetMinutes = 600, onAdd = () => {}, onNavigate = () => {}, anchorDate = todayISO() } = {}) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const safeTopics = Array.isArray(topics) ? topics : [];
  const dueQueue = buildDueQueue(safeTopics, anchorDate);
  const dueCount = dueQueue.length;
  const nextDue = dueQueue[0] || null;
  // Calculate once and reuse: generateInsights already derives progress and the weakest subject.
  const insights = generateInsights(safeSessions, weeklyTargetMinutes, anchorDate);
  const progress = insights.progress;
  const weakest = insights.weakestSubject;
  const subjectsLastWeek = subjectTotals(safeSessions, anchorDate, { scope: 'lastSevenDays' });
  const recent = sortSessionsNewestFirst(safeSessions).slice(0, 5);
  const recentSevenCount = sessionsInLastSevenDays(safeSessions, anchorDate).length;

  const subjectChart = renderSvgBarChart(subjectsLastWeek, { title: 'Study time per subject, last seven days', valueKey: 'minutes', labelKey: 'subject', formatValue: formatMinutes });
  const quickAdd = h('button', { className: 'btn btn-primary quick-add', type: 'button', onClick: onAdd }, [icon('add'), 'Quick add']);

  return h('section', { className: 'dashboard-screen screen-section' }, [
    h('header', { className: 'page-header dashboard-header' }, [
      h('div', {}, [
        h('p', { className: 'eyebrow', text: formatDisplayDate(anchorDate) }),
        h('h1', { text: `${greeting()}. Study smarter.` }),
        h('p', { className: 'muted', text: `Your rolling seven-day window is ${formatDisplayDate(progress.windowStart)} through ${formatDisplayDate(progress.windowEnd)}. Everything is calculated from saved records.` }),
      ]),
      quickAdd,
    ]),

    h('section', { className: 'today-hero card' }, [
      h('div', { className: 'today-hero-main' }, [
        h('div', { className: 'today-hero-top' }, [
          h('span', { className: 'today-badge' }, [icon('review'), h('span', { text: dueCount ? `${dueCount} due` : 'Queue clear' })]),
          h('span', { className: 'muted', text: dueCount ? `about ${estimateReviewMinutes(dueCount)} min` : 'No reviews due' }),
        ]),
        h('h2', { text: dueCount ? 'Your next sprint is ready.' : 'Nothing due. Keep the loop going.' }),
        h('p', { className: 'muted', text: dueCount ? `Next: ${nextDue.topic.title} · ${nextDue.reasons[0]}` : 'Add a topic or log a session with a recall check to schedule the next one.' }),
        h('div', { className: 'hero-actions' }, [
          h('button', { className: 'btn btn-primary', type: 'button', onClick: () => onNavigate(dueCount ? 'review' : 'topics'), text: dueCount ? 'Start review' : 'Add topic' }),
          h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('plan'), text: 'Exam plan' }),
        ]),
      ]),
      h('div', { className: 'today-hero-side' }, [
        metric(dueCount, 'due now'),
        metric(dueQueue.filter((item) => item.overdueDays > 0).length, 'overdue'),
        metric(safeTopics.filter((topic) => !topic.lastReviewedAt).length, 'never reviewed'),
      ]),
    ]),

    h('div', { className: 'stats-grid' }, [
      statCard({ label: 'Study time · last 7 days', value: formatMinutes(progress.completedMinutes), hint: `${formatHours(progress.completedMinutes)} hours · ${recentSevenCount} session${recentSevenCount === 1 ? '' : 's'}`, iconName: 'calendar', accent: 'accent-red' }),
      statCard({ label: 'Weekly target', value: formatMinutes(progress.targetMinutes), hint: `${formatHours(progress.targetMinutes)} hours per rolling week`, iconName: 'goals', accent: 'accent-purple' }),
      statCard({ label: 'Progress', value: `${progress.percentageDisplay}%`, hint: `${formatMinutes(progress.completedMinutes)} completed`, iconName: 'analytics', accent: 'accent-red' }),
      statCard({ label: 'Remaining', value: formatMinutes(progress.remainingMinutes), hint: progress.metTarget ? 'Target achieved · nothing left' : `${formatHours(progress.remainingMinutes)} hours short`, iconName: 'check', accent: 'accent-purple' }),
    ]),

    h('section', { className: 'card goal-overview' }, [
      sectionHeader('Weekly goal', `${progress.percentageDisplay}% complete`, [h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('goals'), text: 'Adjust goal' })]),
      progressBar({ percentage: progress.barPercentage, label: 'Weekly study target progress', valueText: `${progress.percentageDisplay}%; ${formatMinutes(progress.completedMinutes)} completed; ${formatMinutes(progress.remainingMinutes)} remaining`, type: progress.metTarget ? 'success' : 'primary' }),
      h('div', { className: 'progress-meta' }, [h('span', { text: `${formatMinutes(progress.completedMinutes)} studied` }), h('span', { text: progress.metTarget ? 'Weekly target reached' : `${formatMinutes(progress.remainingMinutes)} remaining` })]),
    ]),

    h('div', { className: 'dashboard-grid' }, [
      chartCard('Study time per subject', 'Last seven days · actual saved minutes', subjectChart, 'subject-chart-card'),
      h('section', { className: 'card weakest-card' }, [sectionHeader('Weakest subject', 'Lowest recorded confidence · transparent tie handling'), renderWeakest(weakest)]),
      weakestTopic ? h('section', { className: 'card at-risk-card' }, [
        sectionHeader('At-risk topic', `Risk ${weakestTopic.score} · overdue, lapses, recall and time since review`),
        h('div', { className: 'weakest-subject' }, [h('strong', { text: weakestTopic.topic.title }), h('span', { className: 'pill pill-accent', text: weakestTopic.topic.subject })]),
        h('div', { className: 'review-reasons' }, weakestTopic.reasons.map((reason) => h('span', { className: 'pill', text: reason }))),
        h('button', { className: 'btn btn-primary', type: 'button', onClick: () => onNavigate('review'), text: 'Review now' }),
      ]) : null,
    ]),

    h('section', { className: 'card alerts-card' }, [
      sectionHeader('Smart alerts', 'Dynamic, explainable rules · no hardcoded sample messages', [h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('insights'), text: 'All insights' })]),
      insights.alerts.length
        ? h('div', { className: 'alerts-grid' }, insights.alerts.map(alertCard))
        : emptyState({ title: 'No alerts', message: 'Add records to calculate inactivity and weekly progress.' }),
    ]),

    h('section', { className: 'card recent-card' }, [
      sectionHeader('Recent study sessions', 'Newest first', [h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('history'), text: 'View history' })]),
      recent.length
        ? h('div', { className: 'recent-list' }, recent.map(renderRecentSession))
        : emptyState({ title: 'Your study journey starts here', message: 'Add a session with a date, subject, minutes, and confidence. Fictional practice data is fine.', iconName: 'spark', actionLabel: 'Add session', onAction: onAdd }),
    ]),
  ]);
}

export function renderAnalytics({ sessions = [], calibration = null, topicStats = null, anchorDate = todayISO() } = {}) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const subjectsWeek = subjectTotals(safeSessions, anchorDate, { scope: 'lastSevenDays' });
  const subjectsAll = subjectTotals(safeSessions, anchorDate, { scope: 'all' });
  const daily = dailyTotals(safeSessions, anchorDate, 7);
  const weekly = weeklyTotals(safeSessions, anchorDate, 8);
  const confidence = confidenceBySubject(safeSessions, anchorDate);
  const confidenceCounts = confidenceDistribution(safeSessions, anchorDate);
  const weekday = activityByWeekday(safeSessions, anchorDate);
  const hasData = subjectsAll.length > 0;
  const weakest = weakestSubject(safeSessions, anchorDate);
  const allTimeMinutes = totalMinutesAllCompleted(safeSessions, anchorDate);
  const allTimeSessions = completedSessions(safeSessions, anchorDate).length;
  const header = sectionHeader('Analytics', `Rolling last seven days · ${formatDisplayDate(addDaysISO(anchorDate, -6))} – ${formatDisplayDate(anchorDate)} · future-dated and invalid records excluded. All-time completed: ${formatMinutes(allTimeMinutes)} across ${allTimeSessions} session${allTimeSessions === 1 ? '' : 's'}.`);

  if (!hasData) {
    return h('section', { className: 'screen-section analytics-screen' }, [
      header,
      emptyState({ title: 'No analytics yet', message: 'Add study sessions to see subject distribution, trends, confidence, and activity patterns. Nothing is estimated.', iconName: 'analytics' }),
    ]);
  }

  return h('section', { className: 'screen-section analytics-screen' }, [
    header,
    analyticsGroup('This week', [
      chartCard('Subject-wise study time', 'Last seven days', renderSvgBarChart(subjectsWeek, { title: 'Subject-wise study time, last seven days', valueKey: 'minutes', labelKey: 'subject', formatValue: formatMinutes })),
      chartCard('Daily study trend', 'Last seven local calendar days', renderSvgBarChart(daily, { title: 'Daily study minutes, last seven days', valueKey: 'minutes', labelKey: 'shortLabel', formatValue: formatMinutes })),
    ]),
    analyticsGroup('Across your history', [
      chartCard('Subject distribution', 'All completed recorded history', renderSvgBarChart(subjectsAll, { title: 'Subject-wise study distribution, all completed records', valueKey: 'minutes', labelKey: 'subject', formatValue: formatMinutes })),
      chartCard('Weekly study trends', 'Eight rolling seven-day periods', renderSvgBarChart(weekly, { title: 'Weekly study trends, rolling seven-day periods', valueKey: 'minutes', labelKey: 'label', formatValue: formatMinutes, width: 900, rowHeight: 38 })),
    ]),
    analyticsGroup('Confidence & habits', [
      chartCard('Confidence analysis', 'Recorded ratings distribution, 1–5', renderSvgBarChart(confidenceCounts, { title: 'Confidence rating distribution', valueKey: 'count', labelKey: 'label', formatValue: (value) => `${value} session${value === 1 ? '' : 's'}` })),
      chartCard('Study activity patterns', 'Minutes by local weekday', renderSvgBarChart(weekday, { title: 'Study minutes by weekday', valueKey: 'minutes', labelKey: 'weekday', formatValue: formatMinutes })),
    ]),
    h('section', { className: 'card', id: 'confidence-table' }, [
      sectionHeader('Confidence by subject', 'Minimum = lowest recorded confidence · average shown separately · no unrecorded subjects'),
      confidence.length ? renderConfidenceTable(confidence) : emptyState({ title: 'No confidence records', message: 'Confidence analysis needs at least one saved session.' }),
      weakest ? h('p', { className: 'muted confidence-note', text: weakest.confidenceBasis }) : null,
    ]),
    h('section', { className: 'card calibration-card' }, [
      sectionHeader('Confidence calibration', 'Predicted confidence before recall vs actual recall score'),
      calibration && calibration.count
        ? h('div', {}, [
          h('div', { className: 'calibration-grid' }, [
            calibrationMetric('Predicted', `${calibration.predictedAverage}/5`),
            calibrationMetric('Actual recall', `${calibration.actualAverage}/5`),
            calibrationMetric('Gap', `${calibration.gap > 0 ? '+' : ''}${calibration.gap}`),
          ]),
          h('p', { className: 'muted', text: calibration.gap > 0 ? 'You tend to feel more confident than your recall suggests. Try a harder self-test before marking a topic learned.' : calibration.gap < 0 ? 'Your recall is beating your prediction. You may be underestimating yourself.' : 'Your predictions are well calibrated so far.' }),
          h('p', { className: 'field-hint muted', text: `Based on ${calibration.count} review${calibration.count === 1 ? '' : 's'} with a confidence prediction. Actual recall maps Again=1, Hard=2, Good=4, Easy=5.` }),
        ])
        : emptyState({ title: 'No calibration data yet', message: 'Predict your confidence before revealing a review, then rate your recall. The gap appears here.', iconName: 'analytics' }),
      topicStats ? h('p', { className: 'muted', text: `${topicStats.totalReviews || 0} review${topicStats.totalReviews === 1 ? '' : 's'} recorded across ${topicStats.totalTopics || 0} topic${topicStats.totalTopics === 1 ? '' : 's'}.` }) : null,
    ]),

    h('section', { className: 'card subject-data' }, [
      sectionHeader('Subject totals', 'Last seven days'),
      subjectsWeek.length ? renderSubjectTable(subjectsWeek) : h('p', { className: 'muted', text: 'No subjects in this seven-day window.' }),
    ]),
  ]);
}

function calibrationMetric(label, value) {
  return h('div', { className: 'calibration-metric' }, [
    h('span', { className: 'stat-label', text: label }),
    h('strong', { text: value }),
  ]);
}

function analyticsGroup(label, charts) {
  return h('section', { className: 'analytics-group', 'aria-label': label }, [
    h('p', { className: 'group-label', text: label }),
    h('div', { className: 'analytics-grid' }, charts),
  ]);
}

function renderConfidenceTable(rows) {
  return h('div', { className: 'table-wrap' }, [h('table', { className: 'data-table' }, [
    h('caption', { className: 'sr-only', text: 'Confidence by recorded subject' }),
    h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Subject' }), h('th', { scope: 'col', text: 'Sessions' }), h('th', { scope: 'col', text: 'Lowest' }), h('th', { scope: 'col', text: 'Average' }), h('th', { scope: 'col', text: 'Highest' }), h('th', { scope: 'col', text: '1/5' }), h('th', { scope: 'col', text: '2/5' }), h('th', { scope: 'col', text: '3/5' }), h('th', { scope: 'col', text: '4/5' }), h('th', { scope: 'col', text: '5/5' }), h('th', { scope: 'col', text: 'Study time' })])]),
    h('tbody', {}, rows.map((row) => h('tr', {}, [h('td', { text: row.subject }), h('td', { text: String(row.sessionCount) }), h('td', { text: `${row.minConfidence}/5` }), h('td', { text: `${row.averageConfidenceRounded}/5` }), h('td', { text: `${row.maxConfidence}/5` }), ...[1, 2, 3, 4, 5].map((rating) => h('td', { text: String(row.confidenceCounts[rating] || 0) })), h('td', { text: formatMinutes(row.minutes) })]))),
  ])]);
}

function renderSubjectTable(rows) {
  return h('div', { className: 'table-wrap' }, [h('table', { className: 'data-table' }, [
    h('caption', { className: 'sr-only', text: 'Subject totals for last seven days' }),
    h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Subject' }), h('th', { scope: 'col', text: 'Sessions' }), h('th', { scope: 'col', text: 'Minutes' }), h('th', { scope: 'col', text: 'Hours' })])]),
    h('tbody', {}, rows.map((row) => h('tr', {}, [h('td', { text: row.subject }), h('td', { text: String(row.sessionCount) }), h('td', { text: formatMinutes(row.minutes) }), h('td', { text: `${(row.minutes / 60).toFixed(1)}h` })]))),
  ])]);
}

export function renderGoals({ sessions = [], weeklyTargetMinutes = 600, onSetTarget = () => {}, anchorDate = todayISO(), onAdd = () => {} } = {}) {
  const progress = weeklyProgress(sessions, weeklyTargetMinutes, anchorDate);
  return h('section', { className: 'screen-section goals-screen' }, [
    sectionHeader('Goals', 'Weekly study-hours target · rolling last seven days including today'),
    h('div', { className: 'stats-grid goals-stats' }, [
      statCard({ label: 'Completed', value: formatMinutes(progress.completedMinutes), hint: `${formatHours(progress.completedMinutes)} hours`, iconName: 'check', accent: 'accent-red' }),
      statCard({ label: 'Remaining', value: formatMinutes(progress.remainingMinutes), hint: progress.metTarget ? 'No remaining time' : `${formatHours(progress.remainingMinutes)} hours`, iconName: 'calendar', accent: 'accent-purple' }),
      statCard({ label: 'Weekly target', value: formatMinutes(progress.targetMinutes), hint: `${formatHours(progress.targetMinutes)} hours`, iconName: 'goals' }),
      statCard({ label: 'Progress', value: `${progress.percentageDisplay}%`, hint: progress.metTarget ? 'Target reached' : `${formatMinutes(progress.shortfallMinutes)} short`, iconName: 'analytics' }),
    ]),
    h('div', { className: 'dashboard-grid' }, [
      h('section', { className: 'card' }, [
        h('h2', { text: 'Progress visualization' }),
        progressBar({ percentage: progress.barPercentage, label: 'Weekly study-hours target', valueText: `${progress.percentageDisplay}%`, type: progress.metTarget ? 'success' : 'primary' }),
        h('div', { className: 'progress-meta' }, [h('span', { text: `${formatMinutes(progress.completedMinutes)} / ${formatMinutes(progress.targetMinutes)}` }), h('span', { text: `${progress.percentageDisplay}%` })]),
        h('p', { className: 'muted', text: `${formatDisplayDate(progress.windowStart)} – ${formatDisplayDate(progress.windowEnd)} · percentage = completed minutes ÷ weekly target minutes × 100; remaining never goes below zero.` }),
      ]),
      renderWeeklyGoalForm({ weeklyTargetMinutes, onSubmit: onSetTarget }),
    ]),
    progress.completedMinutes === 0 ? emptyState({ title: 'No completed study time in this window', message: 'Add a non-future study session. Future-dated sessions remain in history but are not counted as completed study time.', iconName: 'calendar', actionLabel: 'Add session', onAction: onAdd }) : null,
  ]);
}

export function renderInsights({ sessions = [], weeklyTargetMinutes = 600, anchorDate = todayISO(), onAdd = () => {}, onNavigate = () => {} } = {}) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const insights = generateInsights(safeSessions, weeklyTargetMinutes, anchorDate);
  const scienceLast = lastStudiedDate(safeSessions, 'Science', anchorDate);
  // Reuse the already-calculated inactivity list instead of rescanning every session.
  const scienceAlert = insights.inactivity.find((alert) => alert.subject.toLocaleLowerCase() === 'science') || null;
  const scienceDays = scienceLast ? diffDaysISO(scienceLast, anchorDate) : null;
  const scienceCompleted = scienceLast !== null;

  return h('section', { className: 'screen-section insights-screen' }, [
    sectionHeader('Smart insights', 'Deterministic, rule-based suggestions from actual records. No live AI, external API, fake predictions, or invented data.'),
    h('div', { className: 'dashboard-grid' }, [
      h('section', { className: 'card' }, [
        h('h2', { text: 'Subject inactivity alerts' }),
        insights.inactivity.length ? h('div', { className: 'alerts-grid' }, insights.inactivity.map(alertCard)) : emptyState({ title: 'No inactive recorded subjects', message: 'No recorded subject has been inactive for 3 days. Subjects without records are not claimed to be inactive.', iconName: 'check' }),
      ]),
      h('section', { className: 'card' }, [
        h('h2', { text: 'Science revision check' }),
        scienceAlert ? alertCard(scienceAlert) : h('p', { className: 'muted', text: scienceCompleted ? `Science was studied within the last 3 days. Last completed Science date: ${formatDisplayDate(scienceLast)} (${scienceDays} day${scienceDays === 1 ? '' : 's'} ago).` : 'No completed Science session yet, so no inactivity duration or revision alert is invented. Future-dated sessions are not counted.' }),
      ]),
      h('section', { className: 'card' }, [
        h('h2', { text: 'Weekly target alert' }),
        alertCard(insights.alerts.find((alert) => alert.id.startsWith('weekly-target')) || insights.alerts[insights.alerts.length - 1]),
      ]),
      h('section', { className: 'card' }, [
        h('h2', { text: 'Weakest recorded subject' }),
        renderWeakest(insights.weakestSubject),
      ]),
    ]),
    h('section', { className: 'card' }, [
      sectionHeader('Contextual suggestions', 'Suggestions change after adding, editing, or deleting records', [h('button', { className: 'btn btn-primary', type: 'button', onClick: onAdd, text: 'Add session' })]),
      insights.suggestions.length ? h('div', { className: 'suggestions-list' }, insights.suggestions.map(alertCard)) : emptyState({ title: 'No suggestions', message: 'Add records to receive relevant revision and pacing suggestions.' }),
      h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('analytics'), text: 'Review analytics' }),
    ]),
  ]);
}
