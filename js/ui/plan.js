import { diffDaysISO, formatDisplayDate, formatMinutes, isValidISODate, todayISO } from '../core/date-utils.js';
import { nextSevenDayLoad, planRecommendation } from '../modules/review-scheduler.js';
import { h, progressBar, sectionHeader } from './components.js';

export function renderPlan({
  examDate = null,
  today = todayISO(),
  topics = [],
  stats = {},
  onSaveExamDate = async () => ({ ok: true }),
  onNavigate = () => {},
} = {}) {
  const anchor = isValidISODate(today) ? today : todayISO();
  const daysLeft = isValidISODate(examDate) ? diffDaysISO(anchor, examDate) : null;
  const recommendation = planRecommendation({ dueCount: stats.dueCount || 0, examDate, today: anchor });
  const load = nextSevenDayLoad(topics, anchor);
  const maxLoad = Math.max(1, ...load.map((day) => day.due));
  const dateInput = h('input', { id: 'exam-date', name: 'examDate', type: 'date', value: examDate || '' });
  const error = h('p', { className: 'field-error', hidden: true });
  const save = h('button', { className: 'btn btn-primary', type: 'submit', text: examDate ? 'Update exam date' : 'Set exam date' });
  const clear = h('button', { className: 'btn btn-ghost', type: 'button', text: 'Clear', onClick: async () => { const result = await onSaveExamDate(null); if (result?.ok) dateInput.value = ''; } });

  const form = h('form', { className: 'card plan-form', noValidate: true }, [
    h('h2', { text: 'Exam date' }),
    h('p', { className: 'muted', text: 'Used to cap review intervals and to show how many days remain. Nothing is uploaded.' }),
    h('div', { className: 'plan-form-row' }, [
      h('div', { className: 'form-field' }, [
        h('label', { className: 'form-label', htmlFor: 'exam-date', text: 'Exam date (optional)' }),
        dateInput,
        h('p', { className: 'field-hint muted', text: 'A past date is allowed but clearly marked.' }),
      ]),
      save,
      examDate ? clear : null,
    ]),
    error,
  ]);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.hidden = true;
    error.textContent = '';
    save.disabled = true;
    try {
      const result = await onSaveExamDate(dateInput.value || null);
      if (result?.ok === false) {
        error.textContent = Object.values(result.errors || {}).flat().join(' ') || result.error || 'Enter a real calendar date.';
        error.hidden = false;
        dateInput.focus();
      }
    } finally {
      save.disabled = false;
    }
  });

  return h('section', { className: 'screen-section plan-screen' }, [
    sectionHeader('Exam plan', 'A countdown grounded in your real topic backlog, not a guessed number of study hours.'),
    h('div', { className: 'stats-grid plan-stats' }, [
      stat('Days left', daysLeft === null ? 'No exam date' : daysLeft < 0 ? 'Past exam' : `${daysLeft}`, daysLeft === null ? 'Set a date below' : daysLeft < 0 ? 'Update the date' : daysLeft === 0 ? 'Exam is today' : 'calendar days'),
      stat('Due today', String(stats.dueCount || 0), `${formatMinutes(stats.dueMinutes || 0)} estimated`),
      stat('Overdue', String(stats.overdueCount || 0), 'Topics past their review date'),
      stat('Never reviewed', String(stats.neverReviewed || 0), `of ${stats.totalTopics || 0} topics`),
    ]),
    form,
    h('div', { className: 'dashboard-grid' }, [
      h('section', { className: 'card' }, [
        h('h2', { text: 'Today’s recommendation' }),
        recommendation.perDay
          ? h('p', { className: 'plan-recommendation', text: `${recommendation.perDay} review${recommendation.perDay === 1 ? '' : 's'} per day` })
          : h('p', { className: 'plan-recommendation', text: 'Nothing is due.' }),
        h('p', { className: 'muted', text: recommendation.reason }),
        h('p', { className: 'field-hint muted', text: 'Formula: ceil(due topics ÷ min(7 days, days until exam)). It is a backlog-clearing estimate, not a prediction of marks.' }),
        h('div', { className: 'form-actions' }, [
          h('button', { className: 'btn btn-primary', type: 'button', onClick: () => onNavigate('review'), text: 'Start review' }),
          h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('topics'), text: 'Manage topics' }),
        ]),
      ]),
      h('section', { className: 'card' }, [
        h('h2', { text: 'Seven-day load' }),
        h('p', { className: 'muted', text: 'Scheduled review dates already in your deck. Bars are cumulative due topics.' }),
        h('div', { className: 'plan-load' }, load.map((day) => h('div', { className: 'plan-load-row' }, [
          h('div', { className: 'plan-load-label' }, [
            h('span', { text: formatDisplayDate(day.date) }),
            h('strong', { text: String(day.due) }),
          ]),
          progressBar({ percentage: (day.due / maxLoad) * 100, label: `Due by ${day.date}`, valueText: `${day.due} topics`, type: 'primary' }),
        ]))),
      ]),
    ]),
    h('section', { className: 'card' }, [
      h('h2', { text: 'What this screen does not do' }),
      h('p', { className: 'muted', text: 'It does not invent a study timetable, predict your marks, or assume you can study every hour. It shows your real backlog, your real exam date, and one transparent daily number.' }),
    ]),
  ]);
}

function stat(label, value, hint) {
  return h('article', { className: 'card stat-card' }, [
    h('div', { className: 'stat-copy' }, [
      h('p', { className: 'stat-label', text: label }),
      h('p', { className: 'stat-value', text: value }),
      h('p', { className: 'stat-hint muted', text: hint }),
    ]),
  ]);
}
