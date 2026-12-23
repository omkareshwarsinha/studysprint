import { COMMON_SUBJECTS, CONFIDENCE_LABELS, RATING_LABELS, REVIEW_RATINGS } from '../config.js';
import { todayISO } from '../core/date-utils.js';
import { h } from './components.js';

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

function fieldShell(formId, name, label, control, hint = '') {
  const errorId = `${formId}-${name}-error`;
  const hintId = `${formId}-${name}-hint`;
  control.setAttribute('id', `${formId}-${name}`);
  control.setAttribute('name', name);
  control.setAttribute('aria-invalid', 'false');
  const describedBy = [hint ? hintId : '', errorId].filter(Boolean).join(' ');
  control.setAttribute('aria-describedby', describedBy);
  if (name !== 'topic') control.required = true;

  const error = h('p', { className: 'field-error', id: errorId });
  error.hidden = true;
  return h('div', { className: 'form-field', dataset: { field: name } }, [
    h('label', { className: 'form-label', htmlFor: `${formId}-${name}`, text: label }),
    control,
    hint ? h('p', { className: 'field-hint muted', id: hintId, text: hint }) : null,
    error,
  ]);
}

export function renderSessionForm({
  initial = {},
  subjects = [],
  onSubmit,
  onCancel = null,
  title = 'Add session',
  description = 'Record what you studied and how confident you feel.',
  submitLabel = 'Save session',
  topicSuggestions = [],
  formId = `session-form-${++formCounter}`,
} = {}) {
  const source = initial && typeof initial === 'object' ? initial : {};
  const dateInput = h('input', { type: 'date', value: source.date || todayISO(), autocomplete: 'off' });
  const subjectSelect = h('select', { className: 'subject-select' });
  const customSubject = h('input', { type: 'text', className: 'custom-subject', placeholder: 'Enter subject name', maxlength: '120', autocomplete: 'off' });

  const customSubjectField = fieldShell(formId, 'customSubject', 'Custom subject', customSubject, 'Enter a subject not listed above.');
  customSubjectField.hidden = true;
  customSubject.required = false;

  const knownSubjects = uniqueSorted([...COMMON_SUBJECTS, ...subjects, source.subject || '']);
  const blankOption = h('option', { value: '', text: 'Choose a subject' });
  blankOption.selected = !source.subject;
  subjectSelect.appendChild(blankOption);

  let sourceSubjectPresent = false;
  for (const subject of knownSubjects) {
    const option = h('option', { value: subject, text: subject });
    if (source.subject && subject.toLocaleLowerCase() === String(source.subject).trim().toLocaleLowerCase()) {
      option.selected = true;
      sourceSubjectPresent = true;
    }
    subjectSelect.appendChild(option);
  }
  const customOption = h('option', { value: '__custom', text: 'Other / custom subject' });
  subjectSelect.appendChild(customOption);
  if (source.subject && !sourceSubjectPresent) {
    // uniqueSorted normally includes it; retain this fallback for malformed initial data.
    const option = h('option', { value: String(source.subject), text: String(source.subject) });
    option.selected = true;
    subjectSelect.appendChild(option);
  }

  const minutesInput = h('input', { type: 'number', min: '1', step: 'any', inputmode: 'decimal', placeholder: 'e.g. 45', value: source.minutes ?? '' });
  const confidenceSelect = h('select', {});
  const confidenceBlank = h('option', { value: '', text: 'Choose confidence (1–5)' });
  confidenceBlank.selected = !source.confidence;
  confidenceSelect.appendChild(confidenceBlank);
  for (let value = 1; value <= 5; value += 1) {
    const option = h('option', { value: String(value), text: CONFIDENCE_LABELS[value] });
    if (Number(source.confidence) === value) option.selected = true;
    confidenceSelect.appendChild(option);
  }
  const topicInput = h('input', { type: 'text', maxlength: '240', autocomplete: 'off', placeholder: 'Optional topic', value: source.topic || '', list: `${formId}-topic-suggestions` });
  const topicDatalist = h('datalist', { id: `${formId}-topic-suggestions` }, uniqueSorted(topicSuggestions).map((value) => h('option', { value })));

  const recallSelect = h('select', {});
  recallSelect.appendChild(h('option', { value: '', text: 'No recall check' }));
  const recallHints = { again: 'forgot most', hard: 'partial recall', good: 'mostly recalled', easy: 'recalled easily' };
  for (const rating of REVIEW_RATINGS) {
    recallSelect.appendChild(h('option', { value: rating, text: `${RATING_LABELS[rating]} · ${recallHints[rating]}` }));
  }

  const syncCustomSubject = () => {
    const showCustom = subjectSelect.value === '__custom';
    customSubjectField.hidden = !showCustom;
    customSubject.required = showCustom;
    if (showCustom && !customSubject.value && !source.subject) customSubject.value = '';
    if (showCustom) customSubject.focus();
  };
  subjectSelect.addEventListener('change', syncCustomSubject);

  const form = h('form', { className: 'session-form card', id: formId, noValidate: true, dataset: { form: 'session' } }, [
    h('div', { className: 'form-heading' }, [h('h2', { text: title }), h('p', { className: 'muted', text: description })]),
    h('div', { className: 'form-grid' }, [
      fieldShell(formId, 'date', 'Date', dateInput, 'A future date is saved but not counted until that day.'),
      fieldShell(formId, 'subject', 'Subject', subjectSelect, 'Choose a subject or add your own.'),
      customSubjectField,
      fieldShell(formId, 'minutes', 'Minutes studied', minutesInput, 'Positive number of minutes.'),
      fieldShell(formId, 'confidence', 'Confidence rating', confidenceSelect, '1 = very shaky · 5 = very confident.'),
      fieldShell(formId, 'topic', 'Topic (optional)', topicInput, 'Used to match or create a topic in your revision deck.'),
      source.id ? null : fieldShell(formId, 'recallRating', 'Recall check (optional)', recallSelect, 'Requires a topic. Rates how well you recalled it and schedules the next review.'),
    ]),
    topicDatalist,
    h('div', { className: 'form-summary', role: 'alert', hidden: true, 'aria-live': 'polite' }),
    h('div', { className: 'form-actions' }, [
      h('button', { className: 'btn btn-primary', type: 'submit', text: submitLabel }),
      onCancel ? h('button', { className: 'btn btn-ghost', type: 'button', onClick: onCancel, text: 'Cancel' }) : null,
    ]),
  ]);

  function clearErrors() {
    for (const field of form.querySelectorAll('[data-field]')) {
      field.querySelector('.field-error').hidden = true;
      field.querySelector('.field-error').textContent = '';
      field.querySelector('input, select, textarea')?.setAttribute('aria-invalid', 'false');
    }
    const summary = form.querySelector('.form-summary');
    summary.hidden = true;
    summary.textContent = '';
  }

  function showErrors(errors = {}) {
    clearErrors();
    let firstInvalid = null;
    const summaryMessages = [];
    for (const [name, rawMessages] of Object.entries(errors || {})) {
      const messages = Array.isArray(rawMessages) ? rawMessages : [rawMessages];
      let fieldName = name;
      if (name === 'customSubject') fieldName = 'customSubject';
      else if (name === 'subject' && subjectSelect.value === '__custom') fieldName = 'customSubject';
      const wrapper = form.querySelector(`[data-field="${fieldName}"]`);
      if (!wrapper) {
        summaryMessages.push(...messages.map(String));
        continue;
      }
      const message = messages.filter(Boolean).map(String).join(' ');
      const errorNode = wrapper.querySelector('.field-error');
      errorNode.textContent = message;
      errorNode.hidden = !message;
      const control = wrapper.querySelector('input, select, textarea');
      control?.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (message && !firstInvalid) firstInvalid = control;
      summaryMessages.push(...messages.filter(Boolean).map(String));
    }
    // Subject errors target customSubject only when the custom option is selected.
    const summary = form.querySelector('.form-summary');
    summary.textContent = summaryMessages.length ? `Please correct ${summaryMessages.length} field${summaryMessages.length === 1 ? '' : 's'}. ${summaryMessages[0]}` : 'Please correct the highlighted fields.';
    summary.hidden = false;
    if (firstInvalid) firstInvalid.focus();
    return summaryMessages;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();
    const chosenSubject = subjectSelect.value === '__custom' ? customSubject.value : subjectSelect.value;
    const payload = {
      date: dateInput.value,
      subject: chosenSubject,
      topic: topicInput.value,
      minutes: minutesInput.value === '' ? '' : Number(minutesInput.value),
      confidence: confidenceSelect.value === '' ? '' : Number(confidenceSelect.value),
      recallRating: source.id ? '' : recallSelect.value,
    };

    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    try {
      const result = typeof onSubmit === 'function' ? await onSubmit(payload) : { ok: true };
      if (result && result.ok === false) showErrors(result.errors || {});
    } catch (error) {
      showErrors({ form: [error instanceof Error ? error.message : 'Unable to save session.'] });
    } finally {
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
    }
  });

  return form;
}

export function renderEditSession(session, options = {}) {
  return renderSessionForm({ initial: session, title: 'Edit session', submitLabel: 'Save changes', ...options });
}

export function renderWeeklyGoalForm({ weeklyTargetMinutes = 600, onSubmit, onCancel = null } = {}) {
  const formId = `goal-form-${++formCounter}`;
  const hours = Number(weeklyTargetMinutes || 600) / 60;
  const input = h('input', { type: 'number', min: '0.01', step: '0.25', inputmode: 'decimal', value: String(Math.round(hours * 100) / 100), name: 'weeklyTargetHours', id: `${formId}-weeklyTargetHours`, 'aria-invalid': 'false', 'aria-describedby': `${formId}-weeklyTargetHours-error` });
  const error = h('p', { className: 'field-error', id: `${formId}-weeklyTargetHours-error`, hidden: true });
  const summary = h('p', { className: 'form-summary', role: 'alert', hidden: true });

  const form = h('form', { className: 'goal-form card', id: formId, noValidate: true }, [
    h('div', { className: 'form-heading' }, [h('h2', { text: 'Weekly study-hours goal' }), h('p', { className: 'muted', text: 'Set a realistic target for any rolling seven-day period.' })]),
    h('div', { className: 'goal-input-row' }, [
      h('div', { className: 'form-field' }, [
        h('label', { className: 'form-label', htmlFor: `${formId}-weeklyTargetHours`, text: 'Study hours per week' }),
        input,
        h('p', { className: 'field-hint muted', text: 'For example, 10 hours = 600 minutes. Must be greater than zero.' }),
        error,
      ]),
      h('button', { className: 'btn btn-primary', type: 'submit', text: 'Save goal' }),
    ]),
    summary,
    onCancel ? h('button', { className: 'btn btn-ghost', type: 'button', onClick: onCancel, text: 'Cancel' }) : null,
  ]);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.hidden = true;
    error.textContent = '';
    summary.hidden = true;
    summary.textContent = '';
    input.setAttribute('aria-invalid', 'false');
    const hoursValue = input.value === '' ? Number.NaN : Number(input.value);
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    try {
      const result = typeof onSubmit === 'function' ? await onSubmit(hoursValue) : { ok: true };
      if (result && result.ok === false) {
        const errors = result.errors || {};
        const messages = Object.values(errors).flatMap((value) => Array.isArray(value) ? value : [value]).map(String);
        error.textContent = messages.join(' ') || 'Enter a weekly target greater than zero.';
        error.hidden = false;
        summary.textContent = error.textContent;
        summary.hidden = false;
        input.setAttribute('aria-invalid', 'true');
        input.focus();
      }
    } catch (caught) {
      error.textContent = caught instanceof Error ? caught.message : 'Unable to save goal.';
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
    } finally {
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
    }
  });
  return form;
}
