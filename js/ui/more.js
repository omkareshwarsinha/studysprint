import { ROUTES } from '../config.js';
import { formatDisplayDate } from '../core/date-utils.js';
import { h, icon, sectionHeader } from './components.js';

const GROUPS = [
  { title: 'Learn', routes: ['topics', 'review', 'plan'] },
  { title: 'Track', routes: ['history', 'analytics', 'goals', 'insights'] },
  { title: 'App', routes: ['settings', 'about'] },
];

const DESCRIPTIONS = {
  topics: 'Your revision deck, grouped by subject.',
  review: 'Recall due topics and reschedule them.',
  plan: 'Exam countdown and a realistic review plan.',
  history: 'Every saved session, newest first.',
  analytics: 'Charts, confidence and calibration.',
  goals: 'Weekly hours target and progress.',
  insights: 'Explainable alerts and suggestions.',
  settings: 'Theme, backup, demo data and storage.',
  about: 'Privacy, credits and how it works.',
};

export function renderMore({ onNavigate = () => {}, stats = {}, examDate = null } = {}) {
  const byId = new Map(ROUTES.map((route) => [route.id, route]));
  return h('section', { className: 'screen-section more-screen' }, [
    sectionHeader('More', 'Every screen stays reachable on a phone without stuffing the bottom bar.'),
    h('section', { className: 'card more-summary' }, [
      h('div', {}, [
        h('p', { className: 'eyebrow', text: 'At a glance' }),
        h('h2', { text: `${stats.dueCount || 0} due · ${stats.totalTopics || 0} topic${stats.totalTopics === 1 ? '' : 's'}` }),
        h('p', { className: 'muted', text: examDate ? `Exam plan: ${formatDisplayDate(examDate)} · ${stats.dueMinutes || 0} min of reviews due.` : 'Set an exam date in Exam plan to make the countdown useful.' }),
      ]),
    ]),
    ...GROUPS.map((group) => h('section', { className: 'card more-group' }, [
      h('h2', { text: group.title }),
      h('div', { className: 'more-grid' }, group.routes.map((id) => {
        const route = byId.get(id);
        if (!route) return null;
        return h('button', {
          className: 'more-tile',
          type: 'button',
          onClick: () => onNavigate(id),
        }, [
          h('span', { className: 'more-tile-icon' }, [icon(route.icon)]),
          h('span', { className: 'more-tile-copy' }, [
            h('strong', { text: route.label }),
            h('small', { className: 'muted', text: DESCRIPTIONS[id] || '' }),
          ]),
        ]);
      })),
    ])),
  ]);
}
