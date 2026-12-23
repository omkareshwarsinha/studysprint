import { APP_NAME, DEFAULT_THEME, MOBILE_ROUTES, ROUTES, STORAGE_KEY } from './config.js';
import { formatMinutes, todayISO } from './core/date-utils.js';
import { StorageManager } from './core/storage.js';
import { GoalManager } from './modules/goal-manager.js';
import { InsightEngine } from './modules/insights.js';
import { StudyManager } from './modules/study-manager.js';
import { TopicManager } from './modules/topic-manager.js';
import { createDemoState } from './modules/demo-data.js';
import { FilterEngine } from './modules/filters.js';
import { AnalyticsEngine } from './modules/analytics.js';
import { ValidationEngine } from './core/validation.js';
import { clear, h } from './ui/components.js';
import { renderAnalytics, renderDashboard, renderGoals, renderInsights } from './ui/dashboard.js';
import { renderSessionForm } from './ui/forms.js';
import { renderHistory } from './ui/history.js';
import { renderMore } from './ui/more.js';
import { renderNavigation, routeName } from './ui/navigation.js';
import { renderPlan } from './ui/plan.js';
import { renderReview } from './ui/review.js';
import { renderAbout, renderSettings } from './ui/settings.js';
import { renderTopics } from './ui/topics.js';

const VALID_ROUTES = new Set(ROUTES.map((route) => route.id));
const FIELD_SELECTOR = 'input, select, textarea';

function controlFormKind(control) {
  const form = control.form || control.closest?.('form');
  if (form?.dataset?.form === 'session') return 'session';
  if (form?.classList?.contains('goal-form')) return 'goal';
  if (form?.classList?.contains('session-form')) return 'session';
  return 'root';
}

function controlKey(control) {
  if (!control || !control.tagName) return '';
  return `${controlFormKind(control)}:${control.name || control.id || control.type || 'field'}`;
}

function captureRenderState(root) {
  const snapshot = { fields: [], activeKey: '', selectionStart: null, selectionEnd: null, scrollX: globalThis.scrollX || 0, scrollY: globalThis.scrollY || 0 };
  if (!root?.querySelectorAll) return snapshot;
  const active = document.activeElement;
  snapshot.activeKey = root.contains(active) ? controlKey(active) : '';
  if (snapshot.activeKey && typeof active.selectionStart === 'number') {
    snapshot.selectionStart = active.selectionStart;
    snapshot.selectionEnd = active.selectionEnd;
  }
  for (const control of root.querySelectorAll(FIELD_SELECTOR)) {
    if (control.type === 'file') continue;
    snapshot.fields.push({
      key: controlKey(control),
      value: control.value ?? '',
      checked: Boolean(control.checked),
      type: control.type || '',
    });
  }
  return snapshot;
}

function restoreRenderState(root, snapshot) {
  if (!root?.querySelectorAll || !snapshot?.fields?.length) return;
  const controls = [...root.querySelectorAll(FIELD_SELECTOR)];
  for (const saved of snapshot.fields) {
    const control = controls.find((candidate) => controlKey(candidate) === saved.key);
    if (!control || control.type === 'file') continue;
    if (saved.type === 'checkbox' || saved.type === 'radio') control.checked = saved.checked;
    else if (control.value !== saved.value) control.value = saved.value;
  }

  // Reveal custom-subject fields when their select value was restored.
  for (const form of root.querySelectorAll('form[data-form="session"]')) {
    const showCustom = form.querySelector('[name="subject"]')?.value === '__custom';
    const customWrapper = form.querySelector('[data-field="customSubject"]');
    if (customWrapper) customWrapper.hidden = !showCustom;
    const customInput = form.querySelector('[name="customSubject"]');
    if (customInput) customInput.required = showCustom;
  }

  if (snapshot.activeKey) {
    const target = controls.find((candidate) => controlKey(candidate) === snapshot.activeKey);
    if (target && !target.disabled && !target.closest?.('[hidden]')) {
      target.focus({ preventScroll: true });
      if (snapshot.selectionStart !== null && typeof target.setSelectionRange === 'function') {
        try { target.setSelectionRange(snapshot.selectionStart, snapshot.selectionEnd ?? snapshot.selectionStart); } catch { /* input type has no selection range */ }
      }
    }
  }
}

function focusMainHeading(root) {
  const heading = root?.querySelector?.('h1, h2');
  if (!heading) {
    root?.focus?.({ preventScroll: false });
    return;
  }
  heading.setAttribute('tabindex', '-1');
  heading.focus();
}

function currentRoute() {
  const requested = globalThis.location?.hash?.replace(/^#/, '').trim().toLowerCase() || 'dashboard';
  return VALID_ROUTES.has(requested) ? requested : 'dashboard';
}

function safeLocalStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function showToast(message, type = 'info') {
  const region = document.getElementById('toast');
  if (!region) return;
  region.textContent = message;
  region.dataset.type = type;
  region.hidden = false;
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => { region.hidden = true; }, 4500);
}

export class UIController {
  constructor({ storage, studyManager, goalManager, topicManager = null, root, today = todayISO } = {}) {
    this.storage = storage;
    this.studyManager = studyManager;
    this.goalManager = goalManager;
    this.root = root || document.getElementById('main');
    this.today = today;
    this.filters = { subject: '', from: '', to: '', query: '' };
    this.editingId = null;
    this.editingTopicId = null;
    this.topicManager = topicManager || (storage
      ? new TopicManager(storage, { onChange: () => this.render(), today: this.today })
      : null);
  }

  navigate(route) {
    const next = VALID_ROUTES.has(route) ? route : 'dashboard';
    if (globalThis.location.hash === `#${next}`) this.render();
    else globalThis.location.hash = `#${next}`;
  }

  render() {
    const previousRoute = this.lastRoute ?? null;
    const snapshot = captureRenderState(this.root);
    try {
      this._render();
      const route = currentRoute();
      if (previousRoute === null || previousRoute === route) restoreRenderState(this.root, snapshot);
      else focusMainHeading(this.root);
      this.lastRoute = route;
    } catch (error) {
      this.renderError(error);
    }
  }

  renderError(error) {
    if (!this.root) return;
    const detail = error instanceof Error ? error.message : String(error || 'Unknown rendering error');
    console.warn('StudySprint rendering failed:', detail);
    clear(this.root);
    this.root.appendChild(h('section', { className: 'card render-error', role: 'alert' }, [
      h('p', { className: 'eyebrow', text: 'Recoverable error' }),
      h('h1', { text: 'StudySprint could not render this view' }),
      h('p', { className: 'muted', text: 'Your browser data was not intentionally changed. Reload, export a backup, or return to a safe view.' }),
      h('p', { className: 'field-error', text: detail }),
      h('div', { className: 'form-actions' }, [
        h('button', { className: 'btn btn-primary', type: 'button', onClick: () => globalThis.location.reload(), text: 'Reload' }),
        h('a', { className: 'btn btn-ghost', href: '#dashboard', text: 'Dashboard' }),
        h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => this.exportData(), text: 'Export backup' }),
      ]),
    ]));
    renderNavigation(document.getElementById('sidebar-nav'), currentRoute(), (next) => this.navigate(next));
    renderNavigation(document.getElementById('bottom-nav'), currentRoute(), (next) => this.navigate(next), { mobileOnly: MOBILE_ROUTES });
  }

  _render() {
    if (!this.root) return;
    const route = currentRoute();
    const sessions = this.studyManager.getAll();
    const weeklyTargetMinutes = this.goalManager.getWeeklyTargetMinutes();
    const anchorDate = this.today();
    const topics = this.topicManager ? this.topicManager.getAll() : [];
    const topicStats = this.topicManager
      ? this.topicManager.getStats(anchorDate)
      : { totalTopics: 0, dueCount: 0, overdueCount: 0, neverReviewed: 0, dueMinutes: 0, reviewedToday: 0, totalReviews: 0 };
    const calibration = this.topicManager ? this.topicManager.getCalibration() : { count: 0, predictedAverage: null, actualAverage: null, gap: null };
    const weakestTopic = this.topicManager ? this.topicManager.getWeakestTopic(anchorDate) : null;
    const examDate = this.goalManager.getExamDate ? this.goalManager.getExamDate() : null;
    const onAdd = () => this.navigate('add');
    const onNavigate = (next) => this.navigate(next);
    let view;

    switch (route) {
      case 'add':
        view = h('section', { className: 'screen-section add-screen' }, [
          h('header', { className: 'page-header' }, [h('p', { className: 'eyebrow', text: 'New study session' }), h('h1', { text: 'Add session' }), h('p', { className: 'muted', text: 'Required: real date, non-blank subject, positive minutes, confidence 1–5. Topic is optional.' })]),
          renderSessionForm({
            subjects: [...new Set(sessions.map((session) => session.subject))],
            topicSuggestions: topics.map((topic) => topic.title),
            onSubmit: (payload) => this.handleAdd(payload),
            onCancel: () => this.navigate('dashboard'),
          }),
        ]);
        break;
      case 'history':
        view = renderHistory({
          sessions,
          filters: this.filters,
          editingId: this.editingId,
          onFiltersChange: (filters) => { this.filters = { ...this.filters, ...filters }; },
          onAdd,
          onEdit: (id) => { this.editingId = id; this.render(); },
          onCancelEdit: () => { this.editingId = null; this.render(); },
          onUpdate: (id, patch) => this.handleUpdate(id, patch),
          onDelete: (id, session) => this.handleDelete(id, session),
        });
        break;
      case 'analytics':
        view = renderAnalytics({ sessions, calibration, topicStats, anchorDate });
        break;
      case 'review':
        view = renderReview({
          queue: this.topicManager ? this.topicManager.getDueQueue(anchorDate) : [],
          anchorDate,
          examDate,
          onRate: (topicId, rating, predictedConfidence) => this.handleReview(topicId, rating, predictedConfidence),
          onNavigate,
        });
        break;
      case 'topics':
        view = renderTopics({
          topics,
          anchorDate,
          editingId: this.editingTopicId,
          dueCount: topicStats.dueCount,
          onAdd: (payload) => this.handleTopicAdd(payload),
          onUpdate: (id, patch) => this.handleTopicUpdate(id, patch),
          onDelete: (id, topic) => this.handleTopicDelete(id, topic),
          onEdit: (id) => { this.editingTopicId = id; this.render(); },
          onCancelEdit: () => { this.editingTopicId = null; this.render(); },
          onStartReview: () => this.navigate('review'),
        });
        break;
      case 'plan':
        view = renderPlan({
          examDate,
          today: anchorDate,
          topics,
          stats: topicStats,
          onSaveExamDate: (date) => this.handleExamDate(date),
          onNavigate,
        });
        break;
      case 'more':
        view = renderMore({ onNavigate, stats: topicStats, examDate });
        break;
      case 'goals':
        view = renderGoals({ sessions, weeklyTargetMinutes, anchorDate, onAdd, onSetTarget: (hours) => this.handleGoal(hours) });
        break;
      case 'insights':
        view = renderInsights({ sessions, weeklyTargetMinutes, anchorDate, onAdd, onNavigate: (next) => this.navigate(next) });
        break;
      case 'settings':
        view = renderSettings({
          theme: this.storage.load().preferences?.theme === 'light' ? 'light' : 'dark',
          sessionCount: sessions.length,
          storageError: this.storage.lastError || '',
          onThemeChange: (theme) => { this.storage.setTheme(theme); this.applyTheme(); this.render(); },
          onExport: () => this.exportData(),
          onImportFile: (file) => this.importData(file),
          onLoadDemo: () => this.loadDemoData(),
          onClear: () => this.clearData(),
        });
        break;
      case 'about':
        view = renderAbout();
        break;
      case 'dashboard':
      default:
        view = renderDashboard({ sessions, topics, weakestTopic, weeklyTargetMinutes, anchorDate, onAdd, onNavigate });
        break;
    }

    clear(this.root);
    this.root.appendChild(view);
    this.root.dataset.route = route;
    document.title = route === 'dashboard' ? `${APP_NAME} — Smart Study Planner` : `${routeName(route)} · ${APP_NAME}`;

    renderNavigation(document.getElementById('sidebar-nav'), route, (next) => this.navigate(next));
    renderNavigation(document.getElementById('bottom-nav'), route, (next) => this.navigate(next), { mobileOnly: MOBILE_ROUTES });
  }

  handleAdd(payload = {}) {
    const { recallRating = '', ...sessionInput } = payload;
    if (recallRating && !String(sessionInput.topic || '').trim()) {
      return { ok: false, errors: { topic: ['Add a topic to use a recall check.'] }, error: 'Add a topic to use a recall check.' };
    }
    const result = this.studyManager.add(sessionInput);
    if (!result.ok) return result;

    let review = null;
    if (recallRating && this.topicManager) {
      const topicResult = this.topicManager.findOrCreate(result.session.subject, result.session.topic);
      if (topicResult.ok) {
        review = this.topicManager.recordReview(topicResult.topic.id, recallRating, {
          predictedConfidence: result.session.confidence,
          date: result.session.date,
        });
      }
    }
    showToast(review?.ok
      ? `Study session saved. Next review: ${review.topic.nextReviewAt}.`
      : 'Study session saved. Dashboard, charts, progress, and alerts recalculated.', 'success');
    this.navigate('history');
    return result;
  }

  handleReview(topicId, rating, predictedConfidence = null) {
    if (!this.topicManager) return { ok: false, errors: { topic: ['Topic deck unavailable.'] }, error: 'Topic deck unavailable.' };
    const result = this.topicManager.recordReview(topicId, rating, { predictedConfidence, date: this.today() });
    if (result.ok) showToast(`Review saved. Next review: ${result.topic.nextReviewAt}.`, 'success');
    else showToast(result.error || 'Unable to save review.', 'error');
    return result;
  }

  handleTopicAdd(payload) {
    if (!this.topicManager) return { ok: false, errors: { topic: ['Topic deck unavailable.'] } };
    const result = this.topicManager.add(payload);
    if (result.ok) showToast('Topic added to your revision deck.', 'success');
    return result;
  }

  handleTopicUpdate(id, patch) {
    if (!this.topicManager) return { ok: false, errors: { topic: ['Topic deck unavailable.'] } };
    const result = this.topicManager.update(id, patch);
    if (result.ok) {
      this.editingTopicId = null;
      this.render();
      showToast('Topic updated.', 'success');
    }
    return result;
  }

  handleTopicDelete(id, topic = {}) {
    if (!this.topicManager) return { ok: false, errors: { topic: ['Topic deck unavailable.'] } };
    const confirmed = window.confirm(`Delete “${topic.title || 'this topic'}” and its review history?\n\nStudy sessions remain in History.`);
    if (!confirmed) return { ok: false, cancelled: true };
    const result = this.topicManager.remove(id);
    if (result.ok) showToast('Topic deleted.', 'success');
    else showToast(result.error || 'Unable to delete topic.', 'error');
    return result;
  }

  handleExamDate(date) {
    const result = this.goalManager.setExamDate(date);
    if (result.ok) showToast(date ? `Exam date saved: ${date}.` : 'Exam date cleared.', 'success');
    return result;
  }

  handleUpdate(id, patch) {
    const result = this.studyManager.update(id, patch);
    if (result.ok) {
      this.editingId = null;
      showToast('Session updated. Every dependent statistic has recalculated.', 'success');
    }
    return result;
  }

  handleDelete(id, session = {}) {
    const description = `${session.subject || 'This study session'} · ${session.date || ''} · ${session.minutes || ''} minutes`.trim();
    const confirmed = window.confirm(`Delete this study session?\n\n${description}\n\nThis action cannot be undone.`);
    if (!confirmed) return { ok: false, cancelled: true };
    const result = this.studyManager.remove(id);
    if (result.ok) {
      if (this.editingId === id) this.editingId = null;
      showToast('Session deleted. Totals, charts, progress, and alerts updated.', 'success');
    } else showToast(result.error || 'Unable to delete session.', 'error');
    return result;
  }

  handleGoal(weeklyTargetHours) {
    const result = this.goalManager.setWeeklyTargetHours(weeklyTargetHours);
    if (result.ok) showToast(`Weekly target saved: ${formatMinutes(result.weeklyTargetMinutes)}.`, 'success');
    return result;
  }

  exportData() {
    try {
      const json = this.storage.exportJSON();
      const filename = `studysprint-backup-${todayISO()}.json`;
      const androidBridge = globalThis.StudySprintAndroid;
      if (androidBridge && typeof androidBridge.exportBackup === 'function') {
        androidBridge.exportBackup(json, filename);
        return; // The native shell reports the saved location.
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Revoke after the browser has had a chance to start the download.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Validated local backup exported.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to export data.', 'error');
    }
  }

  async importData(file) {
    try {
      if (!file) return { ok: false, errors: ['No file selected.'] };
      if (file.size > 5 * 1024 * 1024) {
        showToast('Import rejected: backup is larger than 5 MB.', 'error');
        return { ok: false, errors: ['File too large.'] };
      }
      if (file.name && !file.name.toLocaleLowerCase().endsWith('.json')) {
        showToast('Import rejected: choose a .json backup.', 'error');
        return { ok: false, errors: ['Not a JSON file.'] };
      }
      const confirmed = window.confirm('Replace all current local records, weekly target, and theme with this backup? Existing data will be overwritten.');
      if (!confirmed) return { ok: false, cancelled: true };
      const text = await file.text();
      const result = this.storage.importJSON(text);
      if (result.ok) {
        this.editingId = null;
        this.render();
        showToast(`Backup imported: ${this.studyManager.getAll().length} session${this.studyManager.getAll().length === 1 ? '' : 's'}.`, 'success');
      } else showToast(`Import rejected: ${result.errors?.slice(0, 3).join(' ') || result.error}`, 'error');
      return result;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to import backup.', 'error');
      return { ok: false, errors: [error instanceof Error ? error.message : 'Unable to import backup.'] };
    }
  }

  loadDemoData() {
    const current = this.storage.load();
    const hasData = ['sessions', 'topics', 'reviews'].some((key) => Array.isArray(current[key]) && current[key].length > 0);
    const confirmed = window.confirm(hasData
      ? 'Replace all current study sessions, topics, and reviews with clearly fictional demo data? Export a backup first if you want to keep them. Weekly target, exam date, and theme stay unchanged.'
      : 'Load fictional demo study data? It is clearly labelled sample data, and you can clear it later.');
    if (!confirmed) return { ok: false, cancelled: true };

    const demo = createDemoState({ anchorDate: this.today() });
    const result = this.storage.save({ ...current, sessions: demo.sessions, topics: demo.topics, reviews: demo.reviews });
    if (result.ok) {
      this.filters = { subject: '', from: '', to: '', query: '' };
      this.editingId = null;
      this.editingTopicId = null;
      this.navigate('dashboard');
      showToast('Fictional demo data loaded. Add, edit, or clear it like any record.', 'success');
      return { ok: true, ...demo };
    }
    showToast(result.error || 'Unable to load demo data.', 'error');
    return { ok: false, errors: { storage: [result.error] } };
  }

  clearData() {
    const confirmed = window.confirm('Clear ALL local StudySprint records, weekly target, and preferences? Export a backup first if needed.');
    if (!confirmed) return { ok: false, cancelled: true };
    const result = this.storage.clear();
    if (result.ok) {
      this.editingId = null;
      this.filters = { subject: '', from: '', to: '', query: '' };
      this.applyTheme();
      this.render();
      showToast('All local data cleared.', 'success');
    } else showToast(result.error || 'Unable to clear local data.', 'error');
    return result;
  }

  applyTheme() {
    const saved = this.storage.load().preferences?.theme;
    document.documentElement.dataset.theme = saved === 'light' ? 'light' : DEFAULT_THEME;
  }
}

function registerServiceWorker() {
  // The APK already ships every asset locally; a service worker adds no offline value there.
  if (!('serviceWorker' in navigator) || globalThis.StudySprintAndroid) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch((error) => {
      // Offline enhancement must never prevent local-storage app functionality.
      console.warn('StudySprint service worker registration failed:', error instanceof Error ? error.message : error);
    });
  });
}

function bootstrap() {
  const storage = new StorageManager({ backend: safeLocalStorage(), key: STORAGE_KEY });
  const storageBanner = document.getElementById('storage-banner');
  if (storageBanner && !storage.persistent) {
    storageBanner.hidden = false;
    storageBanner.textContent = 'Browser storage is unavailable. StudySprint still works, but your records will be lost when this page closes. Export any important data.';
  }
  let app;
  const studyManager = new StudyManager(storage, { onChange: () => app?.render() });
  const goalManager = new GoalManager(storage, { onChange: () => app?.render() });
  const topicManager = new TopicManager(storage, { onChange: () => app?.render() });
  app = new UIController({ storage, studyManager, goalManager, topicManager, root: document.getElementById('main') });
  app.applyTheme();
  app.render();

  if (globalThis.StudySprintAndroid) {
    // Native wrapper hooks: dismiss the splash once the first view is ready.
    try { globalThis.StudySprintAndroid.onAppReady?.(); } catch { /* bridge unavailable */ }
    window.addEventListener('error', (event) => {
      try { globalThis.StudySprintAndroid.onAppError?.(event.message || 'Unknown error'); } catch { /* bridge unavailable */ }
    });
    window.addEventListener('unhandledrejection', (event) => {
      try { globalThis.StudySprintAndroid.onAppError?.(String(event.reason || 'Unknown error')); } catch { /* bridge unavailable */ }
    });
  }

  window.addEventListener('hashchange', () => app.render());
  window.addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) app.render(); });
  registerServiceWorker();

  // Expose read-only diagnostics for browser QA without exposing any user data globally.
  if (globalThis.location.hostname === 'localhost' || globalThis.location.hostname === '127.0.0.1') {
    globalThis.StudySprint = { app, storage, studyManager, goalManager, analytics: AnalyticsEngine, insights: InsightEngine, filters: FilterEngine, validation: ValidationEngine };
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
}
