import { formatDisplayDate, formatMinutes } from '../core/date-utils.js';
import { applyFilters, createEmptyFilters, listSubjects, validateDateRange } from '../modules/filters.js';
import { confidenceBadge, emptyState, h, icon, sectionHeader } from './components.js';
import { renderEditSession } from './forms.js';

function renderSessionActions(session, onEdit, onDelete) {
  return h('div', { className: 'row-actions' }, [
    h('button', { className: 'icon-btn', type: 'button', onClick: () => onEdit(session.id), 'aria-label': `Edit ${session.subject} session on ${session.date}`, title: 'Edit' }, [icon('edit')]),
    h('button', { className: 'icon-btn icon-btn-danger', type: 'button', onClick: () => onDelete(session.id, session), 'aria-label': `Delete ${session.subject} session on ${session.date}`, title: 'Delete' }, [icon('trash')]),
  ]);
}

function renderSessionRow(session, onEdit, onDelete) {
  return h('tr', {}, [
    h('td', { dataset: { label: 'Date' } }, [h('time', { datetime: session.date, text: formatDisplayDate(session.date) }), h('small', { className: 'muted block', text: session.date })]),
    h('td', { dataset: { label: 'Subject' }, className: 'subject-cell' }, [h('strong', { text: session.subject })]),
    h('td', { dataset: { label: 'Topic' }, text: session.topic || '—' }),
    h('td', { dataset: { label: 'Minutes' }, className: 'numeric', text: `${session.minutes}` }),
    h('td', { dataset: { label: 'Confidence' } }, [confidenceBadge(session.confidence)]),
    h('td', { dataset: { label: 'Actions' } }, [renderSessionActions(session, onEdit, onDelete)]),
  ]);
}

function renderSessionCard(session, onEdit, onDelete) {
  return h('article', { className: 'history-card' }, [
    h('div', { className: 'history-card-head' }, [
      h('div', {}, [h('strong', { text: session.subject }), h('small', { className: 'muted block', text: session.topic || 'No topic' })]),
      confidenceBadge(session.confidence),
    ]),
    h('div', { className: 'history-card-meta' }, [
      h('time', { datetime: session.date, text: formatDisplayDate(session.date) }),
      h('span', { text: formatMinutes(session.minutes) }),
    ]),
    renderSessionActions(session, onEdit, onDelete),
  ]);
}

export function renderHistory({
  sessions = [],
  filters = createEmptyFilters(),
  editingId = null,
  onFiltersChange = () => {},
  onEdit = () => {},
  onCancelEdit = () => {},
  onUpdate = async () => ({ ok: true }),
  onDelete = () => {},
  onAdd = () => {},
} = {}) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const activeFilters = { ...createEmptyFilters(), ...(filters || {}) };
  const formId = 'history-filters';
  const results = h('div', { id: 'history-results', className: 'history-results' });
  // Announce only the result count, not the entire rebuilt table on every keystroke.
  const resultStatus = h('p', { className: 'sr-only', role: 'status', 'aria-live': 'polite' });

  const subjectSelect = h('select', { id: `${formId}-subject`, name: 'subject', 'aria-label': 'Filter by subject' });
  const availableSubjects = listSubjects(safeSessions);
  const activeSubject = activeFilters.subject
    ? availableSubjects.find((subject) => subject.toLocaleLowerCase() === activeFilters.subject.toLocaleLowerCase()) || ''
    : '';
  // Deleting the last session of a filtered subject must not leave an invisible filter applied.
  if (activeSubject !== activeFilters.subject) {
    activeFilters.subject = activeSubject;
    filters.subject = activeSubject;
  }
  subjectSelect.appendChild(h('option', { value: '', text: 'All subjects' }));
  for (const subject of availableSubjects) subjectSelect.appendChild(h('option', { value: subject, text: subject }));
  subjectSelect.value = activeSubject;

  const queryInput = h('input', { id: `${formId}-query`, name: 'query', type: 'search', placeholder: 'Search subject, topic, date…', value: activeFilters.query || '', autocomplete: 'off', 'aria-label': 'Search study records' });
  const fromInput = h('input', { id: `${formId}-from`, name: 'from', type: 'date', value: activeFilters.from || '', 'aria-label': 'Filter start date' });
  const toInput = h('input', { id: `${formId}-to`, name: 'to', type: 'date', value: activeFilters.to || '', 'aria-label': 'Filter end date' });

  function emitFilters() {
    const next = { subject: subjectSelect.value, query: queryInput.value, from: fromInput.value, to: toInput.value };
    Object.assign(activeFilters, next);
    Object.assign(filters, next);
    onFiltersChange({ ...next });
    renderResults();
  }
  subjectSelect.addEventListener('change', emitFilters);
  queryInput.addEventListener('input', emitFilters);
  fromInput.addEventListener('change', emitFilters);
  toInput.addEventListener('change', emitFilters);

  const clearButton = h('button', { className: 'btn btn-ghost', type: 'button', text: 'Clear filters', onClick: () => {
    Object.assign(activeFilters, createEmptyFilters());
    Object.assign(filters, createEmptyFilters());
    subjectSelect.value = '';
    queryInput.value = '';
    fromInput.value = '';
    toInput.value = '';
    onFiltersChange(createEmptyFilters());
    renderResults();
  } });

  const filterPanel = h('section', { className: 'filter-panel card', 'aria-label': 'Filter study history' }, [
    h('div', { className: 'filter-grid' }, [
      h('div', { className: 'form-field search-field' }, [h('label', { className: 'form-label', htmlFor: `${formId}-query`, text: 'Search' }), queryInput]),
      h('div', { className: 'form-field' }, [h('label', { className: 'form-label', htmlFor: `${formId}-subject`, text: 'Subject' }), subjectSelect]),
      h('div', { className: 'form-field' }, [h('label', { className: 'form-label', htmlFor: `${formId}-from`, text: 'From date' }), fromInput]),
      h('div', { className: 'form-field' }, [h('label', { className: 'form-label', htmlFor: `${formId}-to`, text: 'To date' }), toInput]),
    ]),
    h('div', { className: 'filter-actions' }, [clearButton]),
  ]);

  function renderResults() {
    while (results.firstChild) results.removeChild(results.firstChild);
    const matching = applyFilters(safeSessions, activeFilters);
    const range = validateDateRange(activeFilters.from, activeFilters.to);
    const hasFilters = Boolean(activeFilters.subject || activeFilters.query || activeFilters.from || activeFilters.to);

    const count = h('div', { className: 'results-meta' }, [
      h('p', { text: `${matching.length} of ${safeSessions.length} session${safeSessions.length === 1 ? '' : 's'}` }),
      h('p', { className: 'muted', text: 'Newest first' }),
    ]);
    results.appendChild(count);
    resultStatus.textContent = `${matching.length} of ${safeSessions.length} session${safeSessions.length === 1 ? '' : 's'} shown.`;
    if (!range.ok) {
      const errorList = h('div', { className: 'form-summary', role: 'alert' }, Object.values(range.errors).flat().map((message) => h('p', { text: message })));
      results.appendChild(errorList);
    }

    if (safeSessions.length === 0) {
      results.appendChild(emptyState({ title: 'No study sessions yet', message: 'Add your first session. Your history, totals, charts, goals, and alerts will update automatically.', iconName: 'history', actionLabel: 'Add session', onAction: onAdd }));
      return;
    }
    if (matching.length === 0) {
      results.appendChild(emptyState({ title: 'No matching records', message: hasFilters ? 'No sessions match your current filters. Try changing or clearing them.' : 'No records to display.', iconName: 'search', actionLabel: 'Clear filters', onAction: () => clearButton.click() }));
      return;
    }

    const table = h('table', { className: 'history-table' }, [
      h('caption', { className: 'sr-only', text: `${matching.length} study session${matching.length === 1 ? '' : 's'}, newest first` }),
      h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: 'Date' }), h('th', { scope: 'col', text: 'Subject' }), h('th', { scope: 'col', text: 'Topic' }), h('th', { scope: 'col', text: 'Minutes' }), h('th', { scope: 'col', text: 'Confidence' }), h('th', { scope: 'col', text: 'Actions' })])]),
      h('tbody', {}, matching.map((session) => renderSessionRow(session, onEdit, onDelete))),
    ]);
    results.appendChild(h('div', { className: 'history-table-wrap' }, [table]));
    results.appendChild(h('div', { className: 'history-cards' }, matching.map((session) => renderSessionCard(session, onEdit, onDelete))));
  }

  const editingSession = editingId ? safeSessions.find((session) => session.id === editingId) : null;
  const editPanel = editingSession
    ? renderEditSession(editingSession, {
      subjects: listSubjects(safeSessions),
      onCancel: onCancelEdit,
      onSubmit: async (patch) => {
        const result = await onUpdate(editingSession.id, patch);
        if (result?.ok) onCancelEdit();
        return result;
      },
    })
    : null;

  renderResults();
  return h('section', { className: 'screen-section' }, [
    sectionHeader('Study history', 'All saved records, newest first. Edit or delete anything; every dependent view recalculates.', [h('button', { className: 'btn btn-primary', type: 'button', onClick: onAdd, text: 'Add session' })]),
    editPanel,
    filterPanel,
    resultStatus,
    results,
  ]);
}
