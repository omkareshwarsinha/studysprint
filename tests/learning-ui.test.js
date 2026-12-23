import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import { renderTopics } from '../js/ui/topics.js';
import { renderReview } from '../js/ui/review.js';
import { renderPlan } from '../js/ui/plan.js';
import { renderMore } from '../js/ui/more.js';
import { renderDashboard } from '../js/ui/dashboard.js';
import { StorageManager } from '../js/core/storage.js';
import { StudyManager } from '../js/modules/study-manager.js';
import { GoalManager } from '../js/modules/goal-manager.js';
import { TopicManager } from '../js/modules/topic-manager.js';
import { UIController } from '../js/app.js';

function useDom(markup = '<!doctype html><body></body>', url = 'http://localhost/') {
  const dom = new JSDOM(markup, { url, pretendToBeVisual: true });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Node = dom.window.Node;
  globalThis.location = dom.window.location;
  globalThis.localStorage = dom.window.localStorage;
  return dom;
}

function memoryStorage(key = 'learning-ui') {
  let value = null;
  const backend = { getItem: () => value, setItem: (_key, next) => { value = next; }, removeItem: () => { value = null; } };
  return new StorageManager({ backend, key });
}

const TODAY = '2026-12-19';
const topic = {
  id: 'topic_1', subject: 'Science', title: 'Heredity', note: 'Genes pass traits.',
  createdAt: 1, updatedAt: 1, nextReviewAt: TODAY, intervalDays: 0, ease: 2.3,
  stage: 0, lapses: 0, lastReviewedAt: null, lastRating: null, reviewCount: 0,
};

test('Topics screen groups by subject, shows due badges, and offers an accessible add form', () => {
  const dom = useDom();
  const rendered = renderTopics({ topics: [topic], anchorDate: TODAY });
  assert.ok(rendered.querySelector('.topic-group h2').textContent === 'Science');
  assert.ok(rendered.textContent.includes('Heredity'));
  assert.ok(rendered.textContent.includes('New · due now'));
  const form = rendered.querySelector('form[data-form="topic"]');
  assert.ok(form);
  assert.ok(form.querySelector('label[for]'));
  assert.ok(form.querySelector('[name="subject"]'));
  assert.ok(form.querySelector('[name="title"]'));
  assert.ok(form.querySelector('[name="note"]'));
  const empty = renderTopics({ topics: [], anchorDate: TODAY });
  assert.ok(empty.textContent.includes('No topics yet'));
  assert.ok(empty.querySelector('form[data-form="topic"]'));
  dom.window.close();
});

test('Topics edit mode renders one form and row actions are labelled', () => {
  const dom = useDom();
  const rendered = renderTopics({ topics: [topic], editingId: topic.id, anchorDate: TODAY });
  assert.equal(rendered.querySelectorAll('form[data-form="topic"]').length, 1);
  assert.ok(rendered.textContent.includes('Edit topic'));
  const edit = rendered.querySelector('button[aria-label="Edit Heredity"]');
  const remove = rendered.querySelector('button[aria-label="Delete Heredity"]');
  assert.ok(edit && remove);
  dom.window.close();
});

test('Review flow hides ratings until reveal and passes the predicted confidence', () => {
  const dom = useDom();
  const calls = [];
  const queue = [{ topic, score: 12, overdueDays: 0, daysSinceReview: null, reasons: ['Never reviewed'] }];
  const rendered = renderReview({ queue, anchorDate: TODAY, onRate: (...args) => calls.push(args) });
  const note = rendered.querySelector('#review-note');
  const ratings = rendered.querySelector('.rating-row');
  assert.equal(note.hidden, true);
  assert.equal(ratings.hidden, true);
  const confidence = rendered.querySelector('#review-confidence');
  confidence.value = '5';
  [...rendered.querySelectorAll('button')].find((button) => button.textContent.includes('Reveal note')).click();
  assert.equal(note.hidden, false);
  assert.equal(ratings.hidden, false);
  assert.equal(confidence.disabled, true);
  [...rendered.querySelectorAll('.rating-btn')].find((button) => button.textContent.includes('Good')).click();
  assert.deepEqual(calls, [[topic.id, 'good', 5]]);
  dom.window.close();
});

test('Review empty state routes to Topics and Plan without inventing a queue', () => {
  const dom = useDom();
  const navigated = [];
  const rendered = renderReview({ queue: [], onNavigate: (route) => navigated.push(route) });
  assert.ok(rendered.textContent.includes('No reviews due'));
  [...rendered.querySelectorAll('button')].find((button) => button.textContent === 'Add topic').click();
  [...rendered.querySelectorAll('button')].find((button) => button.textContent === 'Open exam plan').click();
  assert.deepEqual(navigated, ['topics', 'plan']);
  dom.window.close();
});

test('Exam plan shows honest no-date state, countdown, backlog recommendation, and load', async () => {
  const dom = useDom();
  const noDate = renderPlan({ examDate: null, today: TODAY, topics: [topic], stats: { dueCount: 1, overdueCount: 0, neverReviewed: 1, totalTopics: 1, dueMinutes: 2 } });
  assert.ok(noDate.textContent.includes('No exam date'));
  assert.ok(noDate.querySelector('#exam-date'));

  const saved = [];
  const withDate = renderPlan({ examDate: '2026-12-26', today: TODAY, topics: [topic], stats: { dueCount: 4, overdueCount: 1, neverReviewed: 1, totalTopics: 1, dueMinutes: 8 }, onSaveExamDate: async (date) => { saved.push(date); return { ok: true }; } });
  assert.ok(withDate.textContent.includes('7'));
  assert.ok(withDate.textContent.includes('1 review per day')); // ceil(4 due / 7 days)
  const form = withDate.querySelector('form.plan-form');
  withDate.querySelector('#exam-date').value = '2026-12-31';
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(saved, ['2026-12-31']);
  dom.window.close();
});

test('More hub exposes every secondary destination and navigates', () => {
  const dom = useDom();
  const navigated = [];
  const rendered = renderMore({ onNavigate: (route) => navigated.push(route), stats: { dueCount: 2, totalTopics: 5, dueMinutes: 4 }, examDate: TODAY });
  const labels = [...rendered.querySelectorAll('.more-tile strong')].map((node) => node.textContent);
  for (const expected of ['Topics', 'Review', 'Exam plan', 'History', 'Progress', 'Goals', 'Insights', 'Settings', 'About']) {
    assert.ok(labels.includes(expected), expected);
  }
  rendered.querySelector('.more-tile').click();
  assert.deepEqual(navigated, ['topics']);
  dom.window.close();
});

test('Today hero summarizes due topics and routes to Review or Topics', () => {
  const dom = useDom();
  const navigated = [];
  const withDue = renderDashboard({ sessions: [], topics: [topic], anchorDate: TODAY, onNavigate: (route) => navigated.push(route) });
  assert.ok(withDue.querySelector('.today-hero').textContent.includes('1 due'));
  assert.ok(withDue.querySelector('.today-hero').textContent.includes('Heredity'));
  [...withDue.querySelectorAll('.today-hero button')].find((button) => button.textContent === 'Start review').click();
  assert.deepEqual(navigated, ['review']);

  const clear = renderDashboard({ sessions: [], topics: [], anchorDate: TODAY, onNavigate: () => {} });
  assert.ok(clear.querySelector('.today-hero').textContent.includes('Queue clear'));
  dom.window.close();
});

test('UIController integrates session → topic → review, topic CRUD, and review deletion safely', () => {
  const dom = useDom('<!doctype html><body><main id="root"></main></body>', 'http://localhost/#dashboard');
  const storage = memoryStorage();
  const studyManager = new StudyManager(storage);
  const goalManager = new GoalManager(storage);
  const topicManager = new TopicManager(storage, { today: () => TODAY, idFactory: (() => { let i = 0; return () => `id_${++i}`; })() });
  const root = dom.window.document.getElementById('root');
  const app = new UIController({ storage, studyManager, goalManager, topicManager, root, today: () => TODAY });
  dom.window.confirm = () => true;
  app.render();

  const missingTopic = app.handleAdd({ date: TODAY, subject: 'Science', topic: '', minutes: 30, confidence: 3, recallRating: 'good' });
  assert.equal(missingTopic.ok, false);
  assert.ok(missingTopic.errors.topic);

  const added = app.handleAdd({ date: TODAY, subject: 'Science', topic: 'Heredity', minutes: 45, confidence: 3, recallRating: 'hard' });
  assert.equal(added.ok, true);
  assert.equal(studyManager.getAll().length, 1);
  assert.equal(topicManager.getAll().length, 1);
  assert.equal(topicManager.getReviews().length, 1);
  const savedTopic = topicManager.getAll()[0];
  assert.equal(savedTopic.lastRating, 'hard');
  assert.equal(savedTopic.reviewCount, 1);
  assert.equal(topicManager.getReviews()[0].predictedConfidence, 3);

  const reviewed = app.handleReview(savedTopic.id, 'good', 5);
  assert.equal(reviewed.ok, true);
  assert.equal(topicManager.getReviews().length, 2);
  assert.equal(topicManager.getById(savedTopic.id).reviewCount, 2);

  const maths = app.handleTopicAdd({ subject: 'Maths', title: 'Algebra' });
  assert.equal(maths.ok, true);
  assert.equal(topicManager.getAll().length, 2);
  assert.equal(app.handleTopicUpdate(maths.topic.id, { title: 'Quadratics' }).ok, true);
  assert.equal(topicManager.getById(maths.topic.id).title, 'Quadratics');
  app.handleTopicDelete(maths.topic.id, { title: 'Quadratics' });
  assert.equal(topicManager.getAll().length, 1);
  assert.equal(studyManager.getAll().length, 1);

  assert.equal(app.handleExamDate('2026-12-26').ok, true);
  assert.equal(goalManager.getExamDate(), '2026-12-26');
  assert.equal(app.handleExamDate(null).ok, true);
  assert.equal(goalManager.getExamDate(), null);
  dom.window.close();
});
