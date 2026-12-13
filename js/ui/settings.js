import { SCHEMA_VERSION } from '../config.js';
import { emptyState, h, icon, sectionHeader } from './components.js';

export function renderSettings({ theme = 'dark', sessionCount = 0, onThemeChange = () => {}, onExport = () => {}, onImportFile = async () => {}, onLoadDemo = () => {}, onClear = () => {}, storageError = '' } = {}) {
  const themeSelect = h('select', { id: 'theme-select', name: 'theme', value: theme === 'light' ? 'light' : 'dark', onChange: (event) => onThemeChange(event.target.value) }, [
    h('option', { value: 'dark', text: 'Dark hybrid glass' }),
    h('option', { value: 'light', text: 'Light accessible' }),
  ]);
  themeSelect.value = theme === 'light' ? 'light' : 'dark';

  const importInput = h('input', { id: 'import-json', type: 'file', accept: '.json,application/json', hidden: true });
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    await onImportFile(file);
    importInput.value = '';
  });

  return h('section', { className: 'screen-section settings-screen' }, [
    sectionHeader('Settings and data management', 'Your data stays in this browser. Export a backup or restore a validated StudySprint JSON file.'),
    storageError ? h('div', { className: 'form-summary', role: 'alert', text: `Storage notice: ${storageError}` }) : null,
    h('div', { className: 'dashboard-grid' }, [
      h('section', { className: 'card' }, [
        h('h2', { text: 'Appearance' }),
        h('div', { className: 'form-field' }, [h('label', { className: 'form-label', htmlFor: 'theme-select', text: 'Theme' }), themeSelect]),
        h('p', { className: 'muted', text: 'Dark is the competition-ready hybrid-glass default. Light preserves readable contrast. Solid surfaces are used when blur is unsupported.' }),
      ]),
      h('section', { className: 'card' }, [
        h('h2', { text: 'Local data' }),
        h('p', { text: `${sessionCount} saved study session${sessionCount === 1 ? '' : 's'}` }),
        h('p', { className: 'muted', text: `Schema version ${SCHEMA_VERSION}. No account, login, cloud sync, server, API key, or hidden personal information.` }),
        sessionCount === 0 ? emptyState({ title: 'No local records', message: 'Export an empty backup or add study sessions first.', iconName: 'download' }) : null,
      ]),
    ]),
    h('section', { className: 'card' }, [
      h('h2', { text: 'Export / import' }),
      h('p', { className: 'muted', text: 'Backups contain only schemaVersion, saved sessions, weeklyTargetMinutes, and theme. Import validates structure, real dates, positive minutes, confidence 1–5, unique IDs, and required fields before replacing current data.' }),
      h('div', { className: 'form-actions' }, [
        h('button', { className: 'btn btn-primary', type: 'button', onClick: onExport }, [icon('download'), 'Export JSON']),
        h('button', { className: 'btn btn-ghost', type: 'button', onClick: () => importInput.click() }, [icon('upload'), 'Import JSON']),
        h('button', { className: 'btn btn-ghost', type: 'button', onClick: onLoadDemo }, [icon('spark'), 'Load demo data']),
        importInput,
      ]),
    ]),
    h('section', { className: 'card danger-zone' }, [
      h('h2', { text: 'Clear data' }),
      h('p', { className: 'muted', text: 'Remove every saved session, reset weekly target and preferences. Export first if you want a backup.' }),
      h('button', { className: 'btn btn-danger', type: 'button', onClick: onClear, text: 'Clear all local data' }),
    ]),
    h('section', { className: 'card' }, [
      h('h2', { text: 'About StudySprint' }),
      h('p', { className: 'muted', text: 'Privacy, architecture, features, credits, and AI disclosure.' }),
      h('a', { className: 'btn btn-ghost', href: '#about', text: 'About & credits' }),
    ]),
  ]);
}

export function renderAbout() {
  return h('section', { className: 'screen-section about-screen' }, [
    sectionHeader('About StudySprint', 'Study smarter. Grow consistently.'),
    h('div', { className: 'dashboard-grid' }, [
      h('section', { className: 'card' }, [
        h('h2', { text: 'Problem solved' }),
        h('p', { text: 'Students often cannot see where study time goes, which subjects receive less attention, which recorded subjects need revision, or whether weekly progress is realistic. StudySprint turns daily logs into transparent feedback.' }),
        h('h2', { text: 'Who it helps' }),
        h('p', { text: 'Students preparing revision plans, weekly schedules, school tests, or competitions. All examples are fictional; no real personal information is needed.' }),
      ]),
      h('section', { className: 'card' }, [
        h('h2', { text: 'Privacy and security' }),
        h('ul', { className: 'check-list' }, [
          h('li', { text: 'No login, registration, backend, cloud database, external AI, analytics tracking, or hidden requests.' }),
          h('li', { text: 'Records remain in your browser localStorage; clearing browser/site data removes them.' }),
          h('li', { text: 'User-generated text is rendered safely; imported JSON is validated, never executed.' }),
          h('li', { text: 'Offline reload works after assets have been cached by the service worker.' }),
        ]),
      ]),
    ]),
    h('section', { className: 'card' }, [
      h('h2', { text: 'Architecture' }),
      h('p', { text: 'A lightweight modular monolithic PWA: presentation → application → domain → data. Pure date/validation/analytics/filter logic is independently testable. StudyManager, GoalManager, InsightEngine, FilterEngine, ValidationEngine, AnalyticsEngine, StorageManager, and UIController keep responsibilities separated.' }),
      h('p', { className: 'muted', text: 'HTML5 · CSS3 · Vanilla JavaScript ES Modules · Native SVG · localStorage · PWA Manifest · Service Worker · Node built-in test runner. No runtime third-party library or copied asset.' }),
    ]),
    h('section', { className: 'card' }, [
      h('h2', { text: 'Credits and AI disclosure' }),
      h('p', { text: 'StudySprint was implemented with AI coding assistance. Requirements were reviewed, generated code was tested and corrected, and no output is claimed to be unaided. Product name, code, icons, charts, styles, sample demo content, and documentation in this repository; no copyrighted image, font, music, external icon pack, or other unlicensed resource.' }),
      h('p', { className: 'muted', text: 'The intelligence in this app is transparent rule-based analysis, not a live AI model or generated prediction.' }),
    ]),
  ]);
}
