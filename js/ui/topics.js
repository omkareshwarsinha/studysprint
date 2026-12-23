import { COMMON_SUBJECTS, MAX_TOPIC_NOTE_LENGTH, MAX_TOPIC_TITLE_LENGTH, RATING_LABELS } from '../config.js';
import { diffDaysISO, formatDisplayDate, isValidISODate, todayISO } from '../core/date-utils.js';
import { emptyState, h, icon, sectionHeader } from './components.js';

let formCounter = 0;

function uniqueSorted(values) {
  const map = new Map();
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const cleaned = value.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLocaleLowerCase();
    if (!map.has(key)) map.set(key, cleaned);
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

export function dueInfo(topic, anchorDate = todayISO()) {
  if (!isValidISODate(topic?.nextReviewAt) || !isValidISODate(anchorDate)) return { label: 'Scheduled', className: 'future' };
  if (!topic.lastReviewedAt) return { label: 'New · due now', className: 'new' };
  const diff = diffDaysISO(topic.nextReviewAt, anchorDate);
  if (diff > 0) return { label: `Overdue ${diff}d`, className: 'overdue' };
  if (diff === 0) return { label: 'Due today', className: 'today' };
  return { label: `In ${-diff}d`, className: 'future' };
}

function field(labelText, control, hint = '') {
  const wrapper = h('div', { className: 'form-field' }, [
    h('label', { className: 'form-label', htmlFor: control.id, text: labelText }),
    control,
    hint ? h('p', { className: 'field-hint muted', text: hint }) : null,
    h('p', { className: 'field-error', hidden: true }),
  ]);
  return wrapper;
}

function renderTopicForm({
  initial = {},
  subjects = [],
  onSubmit,
  onCancel = null,
  title = 'Add topic',
  description = 'A topic is the unit you actually revise.',
  submitLabel = 'Save topic',
} = {}) {
  const formId = `topic-form-${++formCounter}`;
  const subject = h('input', { id: `${formId}-subject`, name: 'subject', type: 'text', value: initial.subject || '', list: `${formId}-subjects`, autocomplete: 'off', placeholder: 'e.g. Science', maxlength: '120' });
  const datalist = h('datalist', { id: `${formId}-subjects` }, uniqueSorted([...COMMON_SUBJECTS, ...subjects]).map((value) => h('option', { value })));
  const topicTitle = h('input', { id: `${formId}-title`, name: 'title', type: 'text', value: initial.title || '', autocomplete: 'off', placeholder: 'e.g. Heredity', maxlength: String(MAX_TOPIC_TITLE_LENGTH) });
  const note = h('textarea', { id: `${formId}-note`, name: 'note', rows: '3', maxlength: String(MAX_TOPIC_NOTE_LENGTH), placeholder: 'Optional: the key idea or a question you want to be able to answer.' });
  note.value = initial.note || '';
  const summary = h('div', { className: 'form-summary', role: 'alert', hidden: true });

  const form = h('form', { className: 'topic-form card', id: formId, noValidate: true, dataset: { form: 'topic' } }, [
    h('div', { className: 'form-heading' }, [h('h2', { text: title }), h('p', { className: 'muted', text: description })]),
    h('div', { className: 'form-grid' }, [
      field('Subject', subject),
      field('Topic title', topicTitle),
      field('Key idea / question (optional)', note, 'Shown after you try to recall the topic.'),
    ]),
    datalist,
    summary,
    h('div', { className: 'form-actions' }, [
      h('button', { className: 'btn btn-primary', type: 'submit', text: submitLabel }),
      onCancel ? h('button', { className: 'btn btn-ghost', type: 'button', onClick: onCancel, text: 'Cancel' }) : null,
    ]),
  ]);

  function clearErrors() {
    for (const wrapper of form.querySelectorAll('.form-field')) {
      const error = wrapper.querySelector('.field-error');
      if (error) { error.hidden = true; error.textContent = ''; }
      wrapper.querySelector('input, textarea, select')?.setAttribute('aria-invalid', 'false');
    }
    summary.hidden = true;
    summary.textContent = '';
  }

  function showErrors(errors = {}) {
    clearErrors();
    const messages = [];
    for (const [name, raw] of Object.entries(errors || {})) {
      const list = Array.isArray(raw) ? raw : [raw];
      messages.push(...list.map(String));
      const control = form.querySelector(`[name="${name}"]`);
      const wrapper = control?.closest('.form-field');
      if (!wrapper) continue;
      const error = wrapper.querySelector('.field-error');
      error.textContent = list.map(String).join(' ');
      error.hidden = false;
      control.setAttribute('aria-invalid', 'true');
      if (!form.querySelector('[aria-invalid="true"]:focus')) control.focus();
    }
    summary.textContent = messages.join(' ') || 'Please correct the highlighted fields.';
    summary.hidden = false;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const result = await onSubmit({ subject: subject.value, title: topicTitle.value, note: note.value });
      if (result?.ok === false) showErrors(result.errors || {});
    } catch (error) {
      showErrors({ form: [error instanceof Error ? error.message : 'Unable to save topic.'] });
    } finally {
      submit.disabled = false;
    }
  });

  return form;
}

function renderTopicRow(topic, anchorDate, onEdit, onDelete) {
  const due = dueInfo(topic, anchorDate);
  return h('article', { className: 'topic-row' }, [
    h('div', { className: 'topic-row-main' }, [
      h('div', { className: 'topic-row-title' }, [
        h('strong', { text: topic.title }),
        h('span', { className: `topic-badge ${due.className}`, text: due.label }),
      ]),
      topic.note ? h('p', { className: 'topic-note muted', text: topic.note }) : null,
      h('div', { className: 'topic-meta' }, [
        h('span', { text: topic.lastReviewedAt ? `Last recall: ${RATING_LABELS[topic.lastRating] || 'recorded'} · ${formatDisplayDate(topic.lastReviewedAt)}` : 'Never reviewed' }),
        h('span', { text: `${topic.reviewCount} review${topic.reviewCount === 1 ? '' : 's'}` }),
        h('span', { text: `Next: ${formatDisplayDate(topic.nextReviewAt)}` }),
      ]),
    ]),
    h('div', { className: 'topic-actions' }, [
      h('button', { className: 'icon-btn', type: 'button', onClick: () => onEdit(topic.id), 'aria-label': `Edit ${topic.title}`, title: 'Edit' }, [icon('edit')]),
      h('button', { className: 'icon-btn icon-btn-danger', type: 'button', onClick: () => onDelete(topic.id, topic), 'aria-label': `Delete ${topic.title}`, title: 'Delete' }, [icon('trash')]),
    ]),
  ]);
}

export function renderTopics({
  topics = [],
  anchorDate = todayISO(),
  editingId = null,
  dueCount = 0,
  onAdd = async () => ({ ok: true }),
  onUpdate = async () => ({ ok: true }),
  onDelete = () => {},
  onEdit = () => {},
  onCancelEdit = () => {},
  onStartReview = () => {},
} = {}) {
  const safeTopics = Array.isArray(topics) ? topics : [];
  const editing = editingId ? safeTopics.find((topic) => topic.id === editingId) : null;
  const subjects = [...new Set(safeTopics.map((topic) => topic.subject))];
  const groups = new Map();
  for (const topic of safeTopics) {
    const key = topic.subject.toLocaleLowerCase();
    if (!groups.has(key)) groups.set(key, { subject: topic.subject, topics: [] });
    groups.get(key).topics.push(topic);
  }
  const grouped = [...groups.values()].sort((a, b) => a.subject.localeCompare(b.subject));

  return h('section', { className: 'screen-section topics-screen' }, [
    sectionHeader('Topics', 'The revision deck behind the review queue. Grouped by subject, newest schedule first.', [
      dueCount ? h('button', { className: 'btn btn-primary', type: 'button', onClick: onStartReview, text: `Review ${dueCount} due` }) : null,
    ]),
    editing
      ? renderTopicForm({
        initial: editing,
        subjects,
        title: 'Edit topic',
        submitLabel: 'Save changes',
        onCancel: onCancelEdit,
        onSubmit: (payload) => onUpdate(editing.id, payload),
      })
      : renderTopicForm({ subjects, onSubmit: onAdd }),
    grouped.length
      ? h('div', { className: 'topic-groups' }, grouped.map((group) => h('section', { className: 'card topic-group' }, [
        h('div', { className: 'topic-group-head' }, [
          h('h2', { text: group.subject }),
          h('span', { className: 'muted', text: `${group.topics.length} topic${group.topics.length === 1 ? '' : 's'}` }),
        ]),
        h('div', { className: 'topic-list' }, group.topics.map((topic) => renderTopicRow(topic, anchorDate, onEdit, onDelete))),
      ])))
      : emptyState({
        title: 'No topics yet',
        message: 'Add the first thing you want to remember. A topic can be a chapter, a formula, a concept or a single question.',
        iconName: 'topics',
      }),
  ]);
}
