import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageManager } from '../js/core/storage.js';
import { TopicManager } from '../js/modules/topic-manager.js';
import { memoryBackend } from './helpers.js';

function setup() {
  const storage = new StorageManager({ backend: memoryBackend(), key: 'topic-test' });
  let counter = 0;
  let time = 1000;
  let changes = 0;
  const topics = new TopicManager(storage, {
    idFactory: () => `topic_${++counter}`,
    now: () => ++time,
    today: () => '2026-12-10',
    onChange: () => { changes += 1; },
  });
  return { storage, topics, getChanges: () => changes };
}

test('topics are created due today, validated, and duplicates are rejected case-insensitively', () => {
  const { topics } = setup();
  const added = topics.add({ subject: 'Science', title: 'Heredity', note: 'Genes and traits' });
  assert.equal(added.ok, true);
  assert.equal(added.topic.nextReviewAt, '2026-12-10');
  assert.equal(added.topic.intervalDays, 0);
  assert.equal(added.topic.reviewCount, 0);
  assert.equal(added.topic.lastRating, null);
  assert.ok(added.topic.id);

  const duplicate = topics.add({ subject: ' science ', title: 'HEREDITY' });
  assert.equal(duplicate.ok, false);
  assert.ok(duplicate.errors.title);
  assert.equal(topics.getAll().length, 1);

  assert.equal(topics.add({ subject: '', title: '' }).ok, false);
  assert.equal(topics.add({ subject: 'Science', title: 'x'.repeat(161) }).ok, false);
  assert.equal(topics.add({ subject: 'Science', title: 'Valid', note: 'x'.repeat(1001) }).ok, false);
});

test('topic edit preserves scheduling state and rejects duplicates with another topic', () => {
  const { topics } = setup();
  const first = topics.add({ subject: 'Science', title: 'Heredity' }).topic;
  const second = topics.add({ subject: 'Maths', title: 'Algebra' }).topic;
  topics.recordReview(first.id, 'good');
  const before = topics.getById(first.id);
  const edited = topics.update(first.id, { title: 'Genetics', note: 'Updated note' });
  assert.equal(edited.ok, true);
  assert.equal(edited.topic.id, first.id);
  assert.equal(edited.topic.intervalDays, before.intervalDays);
  assert.equal(edited.topic.nextReviewAt, before.nextReviewAt);
  assert.equal(edited.topic.reviewCount, before.reviewCount);
  assert.equal(topics.update(first.id, { subject: 'Maths', title: 'Algebra' }).ok, false);
  assert.equal(topics.update(second.id, { subject: 'Maths', title: 'Algebra' }).ok, true);
});

test('findOrCreate reuses the existing topic and creates only when missing', () => {
  const { topics } = setup();
  const first = topics.findOrCreate('Science', 'Heredity');
  assert.equal(first.created, true);
  const again = topics.findOrCreate('science', ' heredity ');
  assert.equal(again.created, false);
  assert.equal(again.topic.id, first.topic.id);
  assert.equal(topics.getAll().length, 1);
});

test('recording a review updates the topic atomically and appends review history', () => {
  const { storage, topics } = setup();
  const topic = topics.add({ subject: 'Science', title: 'Heredity' }).topic;
  const result = topics.recordReview(topic.id, 'hard', { predictedConfidence: 5, date: '2026-12-10' });
  assert.equal(result.ok, true);
  assert.equal(result.topic.intervalDays, 1);
  assert.equal(result.topic.nextReviewAt, '2026-12-11');
  assert.equal(result.topic.lastReviewedAt, '2026-12-10');
  assert.equal(result.topic.lastRating, 'hard');
  assert.equal(result.topic.reviewCount, 1);
  assert.equal(result.review.predictedConfidence, 5);
  assert.equal(topics.getReviews(topic.id).length, 1);
  assert.equal(storage.load().sessions.length, 0);

  const noConfidence = topics.recordReview(topic.id, 'good');
  assert.equal(noConfidence.ok, true);
  assert.equal(noConfidence.review.predictedConfidence, null);
  assert.equal(topics.recordReview(topic.id, 'medium').ok, false);
  assert.equal(topics.recordReview(topic.id, 'good', { predictedConfidence: 6 }).ok, false);
  assert.equal(topics.recordReview('missing', 'good').ok, false);
});

test('exam date caps scheduled reviews in TopicManager', () => {
  const { storage, topics } = setup();
  storage.save({ ...storage.load(), goals: { weeklyTargetMinutes: 600, examDate: '2026-12-12' } });
  const topic = topics.add({ subject: 'Science', title: 'Heredity' }).topic;
  const result = topics.recordReview(topic.id, 'easy', { date: '2026-12-10' });
  assert.equal(result.topic.nextReviewAt, '2026-12-12');
});

test('deleting a topic removes its reviews but keeps sessions', () => {
  const { storage, topics } = setup();
  const topic = topics.add({ subject: 'Science', title: 'Heredity' }).topic;
  topics.recordReview(topic.id, 'good');
  const current = storage.load();
  storage.save({ ...current, sessions: [{ id: 's1', date: '2026-12-10', subject: 'Science', topic: 'Heredity', minutes: 30, confidence: 3, createdAt: 1, updatedAt: 1 }] });
  const removed = topics.remove(topic.id);
  assert.equal(removed.ok, true);
  assert.equal(topics.getAll().length, 0);
  assert.equal(topics.getReviews().length, 0);
  assert.equal(storage.load().sessions.length, 1);
  assert.equal(topics.remove('missing').ok, false);
});

test('stats and calibration are derived from actual reviews', () => {
  const { topics } = setup();
  assert.deepEqual(topics.getStats('2026-12-10'), {
    totalTopics: 0, dueCount: 0, overdueCount: 0, neverReviewed: 0, dueMinutes: 0, reviewedToday: 0, totalReviews: 0,
  });
  assert.equal(topics.getCalibration().count, 0);
  assert.equal(topics.getWeakestTopic('2026-12-10'), null);

  const first = topics.add({ subject: 'Science', title: 'Heredity' }).topic;
  const second = topics.add({ subject: 'Maths', title: 'Algebra' }).topic;
  topics.recordReview(first.id, 'again', { predictedConfidence: 5, date: '2026-12-09' });
  topics.recordReview(second.id, 'good', { predictedConfidence: 3, date: '2026-12-10' });

  const stats = topics.getStats('2026-12-10');
  assert.equal(stats.totalTopics, 2);
  assert.equal(stats.reviewedToday, 1);
  assert.equal(stats.totalReviews, 2);

  const calibration = topics.getCalibration();
  assert.equal(calibration.count, 2);
  assert.equal(calibration.predictedAverage, 4);
  assert.equal(calibration.actualAverage, 2.5); // Again=1, Good=4
  assert.equal(calibration.gap, 1.5);

  const weakest = topics.getWeakestTopic('2026-12-10');
  assert.equal(weakest.topic.id, first.id);
  assert.ok(weakest.reasons.length > 0);
});
