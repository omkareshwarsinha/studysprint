import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import { renderSessionForm } from '../js/ui/forms.js';
import { renderSettings } from '../js/ui/settings.js';
import { renderSvgBarChart } from '../js/ui/components.js';
import { renderHistory } from '../js/ui/history.js';
import { createDemoSessions } from '../js/modules/demo-data.js';
import { subjectInactivityAlerts, weeklyTargetAlert } from '../js/modules/insights.js';

function useDom(markup = '<!doctype html><body></body>', url = 'http://localhost/') {
  const dom = new JSDOM(markup, { url, pretendToBeVisual: true });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Node = dom.window.Node;
  globalThis.location = dom.window.location;
  globalThis.localStorage = dom.window.localStorage;
  return dom;
}

test('IMPROVEMENT: confidence has no silent default and is required explicitly', async () => {
  const dom = useDom();
  let submitted = null;
  const form = renderSessionForm({
    onSubmit: async (payload) => { submitted = payload; return { ok: false, errors: { confidence: ['This field is required.'] } }; },
  });
  dom.window.document.body.appendChild(form);

  const confidence = form.querySelector('[name="confidence"]');
  assert.equal(confidence.value, '');
  assert.equal([...confidence.options].find((option) => option.value === '')?.selected, true);
  assert.equal([...confidence.options].find((option) => option.value === '3')?.selected, false);

  form.querySelector('[name="subject"]').value = 'Science';
  form.querySelector('[name="minutes"]').value = '45';
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(submitted.confidence, '');
  assert.equal(form.querySelector('[data-field="confidence"] .field-error').textContent, 'This field is required.');

  confidence.value = '4';
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(submitted.confidence, 4);
});

test('IMPROVEMENT: import is a keyboard-focusable button controlling a hidden file input', () => {
  const dom = useDom();
  const settings = renderSettings();
  const importButton = [...settings.querySelectorAll('button')].find((button) => button.textContent.includes('Import JSON'));
  assert.ok(importButton);
  assert.equal(importButton.tagName, 'BUTTON');
  const fileInput = settings.querySelector('#import-json');
  assert.ok(fileInput);
  assert.equal(fileInput.type, 'file');
  assert.equal(fileInput.hidden, true);
  // No label-as-button pattern remains.
  assert.equal(settings.querySelector('label.file-btn'), null);
});

test('IMPROVEMENT: deleting the last session of a filtered subject resets the invisible filter', () => {
  const dom = useDom();
  const maths = { id: 'm1', date: '2026-12-13', subject: 'Maths', topic: '', minutes: 30, confidence: 3, createdAt: 1, updatedAt: 1 };
  const filters = { subject: 'Science', from: '', to: '', query: '' };
  const history = renderHistory({ sessions: [maths], filters });
  const subjectSelect = history.querySelector('[name="subject"]');
  assert.equal(subjectSelect.value, '');
  assert.equal(filters.subject, '');
  assert.ok(history.querySelector('#history-results').textContent.includes('1 of 1 session'));
  assert.ok(history.querySelector('#history-results').textContent.includes('Maths'));
  dom.window.close();
});

test('IMPROVEMENT: empty Analytics renders one clear empty state instead of seven repeated ones', async () => {
  const dom = useDom();
  const analytics = (await import('../js/ui/dashboard.js')).renderAnalytics({ sessions: [], anchorDate: '2026-12-13' });
  assert.equal(analytics.querySelectorAll('.empty-state').length, 1);
  assert.ok(analytics.textContent.includes('No analytics yet'));
  dom.window.close();
});

test('IMPROVEMENT: chart text alternative includes title and bounded data values', () => {
  const dom = useDom();
  const chart = renderSvgBarChart(
    [{ label: 'Science', minutes: 45 }, { label: 'Maths', minutes: 30 }],
    { title: 'Subject-wise study time', valueKey: 'minutes', labelKey: 'label', formatValue: (value) => `${value}m` },
  );
  assert.equal(chart.getAttribute('role'), 'img');
  const label = chart.getAttribute('aria-label');
  assert.ok(label.includes('Subject-wise study time'));
  assert.ok(label.includes('Science: 45m'));
  assert.ok(label.includes('Maths: 30m'));
  assert.equal(chart.querySelector('title').textContent, label);
  dom.window.close();
});

test('IMPROVEMENT: history announces only a concise result count, not the rebuilt table', () => {
  const dom = useDom();
  const history = renderHistory({ sessions: [] });
  const results = history.querySelector('#history-results');
  assert.equal(results.getAttribute('aria-live'), null);
  const status = history.querySelector('[role="status"][aria-live="polite"]');
  assert.ok(status);
  assert.equal(status.textContent, '0 of 0 sessions shown.');
  dom.window.close();
});

test('IMPROVEMENT: fictional demo data is valid, relative to today, inside the seven-day window, and drives real alerts', () => {
  const anchor = '2026-12-13';
  let counter = 0;
  const sessions = createDemoSessions({ anchorDate: anchor, idFactory: () => `demo_${++counter}`, now: () => 1000 });
  assert.equal(sessions.length, 7);
  assert.equal(new Set(sessions.map((session) => session.id)).size, 7);
  assert.ok(sessions.every((session) => session.date >= '2026-12-07' && session.date <= anchor));
  assert.ok(sessions.every((session) => session.minutes > 0 && session.confidence >= 1 && session.confidence <= 5));
  assert.equal(sessions.find((session) => session.subject === 'Science')?.date, '2026-12-09');

  const scienceAlert = subjectInactivityAlerts(sessions, anchor).find((alert) => alert.subject === 'Science');
  assert.ok(scienceAlert);
  assert.equal(scienceAlert.daysSince, 4);
  assert.equal(weeklyTargetAlert(sessions, 600, anchor).message, `You're 5.33 hours short of this week's target.`);
});

test('IMPROVEMENT: Settings demo action loads data only after confirmation and navigates to dashboard', async () => {
  const dom = useDom('<!doctype html><body><main id="root"></main></body>', 'http://localhost/#settings');
  const { UIController } = await import('../js/app.js');
  const { StorageManager } = await import('../js/core/storage.js');
  const { StudyManager } = await import('../js/modules/study-manager.js');
  const { GoalManager } = await import('../js/modules/goal-manager.js');

  const backend = { data: null, getItem() { return this.data; }, setItem(key, value) { this.data = value; }, removeItem() { this.data = null; } };
  const storage = new StorageManager({ backend, key: 'demo-test' });
  const root = dom.window.document.getElementById('root');
  const app = new UIController({ storage, studyManager: new StudyManager(storage), goalManager: new GoalManager(storage), root });
  app.render();
  assert.ok([...root.querySelectorAll('button')].some((button) => button.textContent.includes('Load demo data')));

  dom.window.confirm = () => false;
  assert.equal(app.loadDemoData().cancelled, true);
  assert.equal(app.studyManager.getAll().length, 0);

  dom.window.confirm = () => true;
  const result = app.loadDemoData();
  assert.equal(result.ok, true);
  assert.equal(app.studyManager.getAll().length, 7);
  assert.equal(dom.window.location.hash, '#dashboard');
  dom.window.close();
});

test('ANDROID BRIDGE: JSON export uses the native bridge when the APK provides it', async () => {
  const dom = useDom('<!doctype html><body><main id="root"></main></body>', 'http://localhost/#settings');
  const { UIController } = await import('../js/app.js');
  const { StorageManager } = await import('../js/core/storage.js');
  const { StudyManager } = await import('../js/modules/study-manager.js');
  const { GoalManager } = await import('../js/modules/goal-manager.js');

  const backend = { data: null, getItem() { return this.data; }, setItem(key, value) { this.data = value; }, removeItem() { this.data = null; } };
  const storage = new StorageManager({ backend, key: 'android-bridge-test' });
  const app = new UIController({ storage, studyManager: new StudyManager(storage), goalManager: new GoalManager(storage), root: dom.window.document.getElementById('root') });
  let captured = null;
  globalThis.StudySprintAndroid = { exportBackup(json, filename) { captured = { json, filename }; } };
  try {
    app.exportData();
  } finally {
    delete globalThis.StudySprintAndroid;
  }
  assert.ok(captured);
  assert.equal(JSON.parse(captured.json).schemaVersion, 2);
  assert.match(captured.filename, /^studysprint-backup-\d{4}-\d{2}-\d{2}\.json$/);
  dom.window.close();
});

test('IMPROVEMENT: route changes move focus to the new view heading; same-route renders keep field focus', async () => {
  const dom = useDom('<!doctype html><body><main id="root"></main></body>', 'http://localhost/#dashboard');
  const { UIController } = await import('../js/app.js');
  const { StorageManager } = await import('../js/core/storage.js');
  const { StudyManager } = await import('../js/modules/study-manager.js');
  const { GoalManager } = await import('../js/modules/goal-manager.js');

  const storage = new StorageManager({ backend: { getItem: () => null, setItem() {}, removeItem() {} }, key: 'focus-test' });
  const root = dom.window.document.getElementById('root');
  const app = new UIController({ storage, studyManager: new StudyManager(storage), goalManager: new GoalManager(storage), root });
  app.render();
  assert.equal(dom.window.document.activeElement, dom.window.document.body);

  dom.window.location.hash = '#analytics';
  app.render();
  const heading = root.querySelector('h2');
  assert.equal(heading.textContent, 'Analytics');
  assert.equal(dom.window.document.activeElement, heading);
  assert.equal(heading.getAttribute('tabindex'), '-1');

  dom.window.location.hash = '#add';
  app.render();
  const topic = root.querySelector('[name="topic"]');
  topic.value = 'Heredity';
  topic.focus();
  app.render();
  const restored = root.querySelector('[name="topic"]');
  assert.equal(restored.value, 'Heredity');
  assert.equal(dom.window.document.activeElement, restored);
  dom.window.close();
});
