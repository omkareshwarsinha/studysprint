import { RATING_LABELS, REVIEW_RATINGS } from '../config.js';
import { formatDisplayDate, formatMinutes, todayISO } from '../core/date-utils.js';
import { estimateReviewMinutes } from '../modules/review-scheduler.js';
import { emptyState, h, sectionHeader } from './components.js';

const RATING_HINTS = {
  again: 'Forgot most · back tomorrow',
  hard: 'Partial · short interval',
  good: 'Mostly recalled · normal interval',
  easy: 'Effortless · longer interval',
};

export function renderReview({
  queue = [],
  anchorDate = todayISO(),
  examDate = null,
  onRate = () => {},
  onNavigate = () => {},
} = {}) {
  const safeQueue = Array.isArray(queue) ? queue : [];
  const active = safeQueue[0] || null;
  const upcoming = safeQueue.slice(1, 4);

  if (!active) {
    return h('section', { className: 'screen-section review-screen' }, [
      sectionHeader('Review', 'Recall due topics, then rate how it actually went.'),
      emptyState({
        title: 'No reviews due',
        message: 'Your queue is clear. Add a topic or log a study session with a recall check, and it will come back when it is due.',
        iconName: 'review',
        actionLabel: 'Add topic',
        onAction: () => onNavigate('topics'),
      }),
      h('div', { className: 'card review-tip' }, [
        h('h2', { text: 'Why recall first?' }),
        h('p', { className: 'muted', text: 'Retrieval practice is one of the two study methods with the strongest evidence. Trying to remember before seeing notes is the exercise; re-reading is not.' }),
        h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('plan'), text: 'Open exam plan' }),
      ]),
    ]);
  }

  const { topic, reasons, overdueDays: late } = active;
  const confidence = h('select', { id: 'review-confidence', name: 'predictedConfidence', 'aria-label': 'Predicted confidence before revealing' }, [
    h('option', { value: '', text: 'Confidence before revealing (optional)' }),
    ...[1, 2, 3, 4, 5].map((value) => h('option', { value: String(value), text: `${value} / 5` })),
  ]);
  const note = h('div', { className: 'review-note', id: 'review-note', hidden: true }, [
    h('p', { className: 'eyebrow', text: 'Key idea / note' }),
    h('p', { text: topic.note || 'No note saved for this topic. Rate your recall from memory.' }),
  ]);
  const ratings = h('div', { className: 'rating-row', hidden: true }, REVIEW_RATINGS.map((rating) => h('button', {
    className: `rating-btn rating-${rating}`,
    type: 'button',
    onClick: () => onRate(topic.id, rating, confidence.value === '' ? null : Number(confidence.value)),
  }, [
    h('strong', { text: RATING_LABELS[rating] }),
    h('small', { text: RATING_HINTS[rating] }),
  ])));

  const reveal = h('button', { className: 'btn btn-primary', type: 'button', text: 'Reveal note' }, []);
  reveal.addEventListener('click', () => {
    note.hidden = false;
    ratings.hidden = false;
    confidence.disabled = true;
    reveal.hidden = true;
    ratings.querySelector('button')?.focus();
  });

  return h('section', { className: 'screen-section review-screen' }, [
    sectionHeader('Review', `${safeQueue.length} due · about ${formatMinutes(estimateReviewMinutes(safeQueue.length))} · ${formatDisplayDate(anchorDate)}${examDate ? ` · exam ${formatDisplayDate(examDate)}` : ''}`),
    h('div', { className: 'review-progress-row' }, [
      h('span', { className: 'pill pill-accent', text: `1 of ${safeQueue.length}` }),
      h('span', { className: 'muted', text: late > 0 ? `${late} day${late === 1 ? '' : 's'} overdue` : 'Due today' }),
    ]),
    h('article', { className: 'card review-card' }, [
      h('p', { className: 'eyebrow', text: topic.subject }),
      h('h2', { className: 'review-prompt', text: `Can you explain “${topic.title}” from memory?` }),
      h('div', { className: 'review-reasons' }, reasons.map((reason) => h('span', { className: 'pill', text: reason }))),
      h('div', { className: 'review-confidence' }, [
        h('label', { className: 'form-label', htmlFor: 'review-confidence', text: 'How confident are you that you’ll recall it?' }),
        confidence,
      ]),
      note,
      h('div', { className: 'review-actions' }, [reveal]),
      ratings,
      h('p', { className: 'field-hint muted', text: 'The confidence prediction is optional. If you use it, Progress compares it with your actual recall so you can see overconfidence.' }),
    ]),
    upcoming.length
      ? h('section', { className: 'card review-upcoming' }, [
        h('h2', { text: 'Coming up' }),
        h('div', { className: 'review-upcoming-list' }, upcoming.map(({ topic: next, reasons: nextReasons }) => h('div', { className: 'review-upcoming-row' }, [
          h('div', {}, [h('strong', { text: next.title }), h('small', { className: 'muted block', text: next.subject })]),
          h('small', { className: 'muted', text: nextReasons[0] || 'Due today' }),
        ]))),
      ])
      : null,
    h('div', { className: 'form-actions' }, [
      h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('topics'), text: 'Manage topics' }),
      h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => onNavigate('plan'), text: 'Exam plan' }),
    ]),
  ]);
}
