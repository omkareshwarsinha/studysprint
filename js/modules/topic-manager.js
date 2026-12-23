import { MAX_TOPIC_NOTE_LENGTH, MAX_TOPIC_TITLE_LENGTH, RATING_SCORE, REVIEW_RATINGS } from '../config.js';
import { isValidISODate, todayISO } from '../core/date-utils.js';
import { createUniqueId } from '../core/id.js';
import { cleanText } from '../core/validation.js';
import {
  buildDueQueue,
  createTopicSchedule,
  estimateReviewMinutes,
  isValidRating,
  riskForTopic,
  scheduleNext,
} from './review-scheduler.js';

function normalizeTopicInput(input = {}) {
  const errors = {};
  const subject = cleanText(input.subject);
  const title = cleanText(input.title);
  const note = typeof input.note === 'string' ? input.note.trim() : '';

  if (!subject) errors.subject = ['Subject is required.'];
  else if (subject.length > 120) errors.subject = ['Subject must be 120 characters or fewer.'];

  if (!title) errors.title = ['Topic title is required.'];
  else if (title.length > MAX_TOPIC_TITLE_LENGTH) errors.title = [`Topic title must be ${MAX_TOPIC_TITLE_LENGTH} characters or fewer.`];

  if (note.length > MAX_TOPIC_NOTE_LENGTH) errors.note = [`Note must be ${MAX_TOPIC_NOTE_LENGTH} characters or fewer.`];

  return { ok: Object.keys(errors).length === 0, errors, value: { subject, title, note } };
}

function matchKey(subject, title) {
  return `${cleanText(subject).toLocaleLowerCase()}\u0000${cleanText(title).toLocaleLowerCase()}`;
}

export class TopicManager {
  constructor(storage, { onChange = () => {}, now = () => Date.now(), idFactory = createUniqueId, today = todayISO } = {}) {
    if (!storage || typeof storage.load !== 'function' || typeof storage.save !== 'function') {
      throw new TypeError('TopicManager requires a StorageManager-compatible repository.');
    }
    this.storage = storage;
    this.onChange = typeof onChange === 'function' ? onChange : () => {};
    this.now = typeof now === 'function' ? now : () => Date.now();
    this.idFactory = typeof idFactory === 'function' ? idFactory : createUniqueId;
    this.today = typeof today === 'function' ? today : todayISO;
  }

  getAll() {
    const topics = this.storage.load().topics;
    return (Array.isArray(topics) ? [...topics] : [])
      .sort((a, b) => a.subject.localeCompare(b.subject)
        || a.nextReviewAt.localeCompare(b.nextReviewAt)
        || a.title.localeCompare(b.title));
  }

  getById(id) {
    return this.getAll().find((topic) => topic.id === id) || null;
  }

  getReviews(topicId = null) {
    const reviews = this.storage.load().reviews;
    const list = Array.isArray(reviews) ? [...reviews] : [];
    return (topicId ? list.filter((review) => review.topicId === topicId) : list)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  findMatch(subject, title) {
    const key = matchKey(subject, title);
    return this.getAll().find((topic) => matchKey(topic.subject, topic.title) === key) || null;
  }

  add(input = {}) {
    const validation = normalizeTopicInput(input);
    if (!validation.ok) return { ok: false, errors: validation.errors, error: 'Please correct the highlighted fields.' };
    if (this.findMatch(validation.value.subject, validation.value.title)) {
      return { ok: false, errors: { title: ['This topic already exists in that subject.'] }, error: 'This topic already exists in that subject.' };
    }

    const current = this.storage.load();
    const timestamp = this.now();
    const topic = {
      id: this.idFactory(),
      ...validation.value,
      ...createTopicSchedule({ today: this.today() }),
      createdAt: timestamp,
      updatedAt: timestamp,
      lastReviewedAt: null,
      lastRating: null,
      reviewCount: 0,
    };
    const result = this.storage.save({ ...current, topics: [...(current.topics || []), topic] });
    if (!result.ok) return { ok: false, errors: { storage: [result.error] }, error: result.error };
    this.onChange({ type: 'topic-add', topic });
    return { ok: true, errors: {}, topic };
  }

  update(id, patch = {}) {
    const existing = this.getById(id);
    if (!existing) return { ok: false, errors: { id: ['Topic not found.'] }, error: 'Topic not found.' };
    const merged = { ...existing, ...(patch && typeof patch === 'object' ? patch : {}) };
    const validation = normalizeTopicInput(merged);
    if (!validation.ok) return { ok: false, errors: validation.errors, error: 'Please correct the highlighted fields.' };
    const duplicate = this.findMatch(validation.value.subject, validation.value.title);
    if (duplicate && duplicate.id !== id) {
      return { ok: false, errors: { title: ['This topic already exists in that subject.'] }, error: 'This topic already exists in that subject.' };
    }

    const current = this.storage.load();
    const updated = { ...existing, ...validation.value, updatedAt: this.now() };
    const topics = (current.topics || []).map((topic) => topic.id === id ? updated : topic);
    const result = this.storage.save({ ...current, topics });
    if (!result.ok) return { ok: false, errors: { storage: [result.error] }, error: result.error };
    this.onChange({ type: 'topic-update', topic: updated });
    return { ok: true, errors: {}, topic: updated };
  }

  remove(id) {
    const existing = this.getById(id);
    if (!existing) return { ok: false, errors: { id: ['Topic not found.'] }, error: 'Topic not found.' };
    const current = this.storage.load();
    const topics = (current.topics || []).filter((topic) => topic.id !== id);
    const reviews = (current.reviews || []).filter((review) => review.topicId !== id);
    const result = this.storage.save({ ...current, topics, reviews });
    if (!result.ok) return { ok: false, errors: { storage: [result.error] }, error: result.error };
    this.onChange({ type: 'topic-delete', topic: existing });
    return { ok: true, errors: {}, topic: existing };
  }

  findOrCreate(subject, title, note = '') {
    const existing = this.findMatch(subject, title);
    if (existing) return { ok: true, topic: existing, created: false };
    const result = this.add({ subject, title, note });
    return result.ok ? { ...result, created: true } : result;
  }

  recordReview(topicId, rating, { predictedConfidence = null, date = this.today() } = {}) {
    const topic = this.getById(topicId);
    if (!topic) return { ok: false, errors: { topicId: ['Topic not found.'] }, error: 'Topic not found.' };
    if (!isValidRating(rating)) return { ok: false, errors: { rating: ['Choose Again, Hard, Good or Easy.'] }, error: 'Invalid recall rating.' };
    const anchorDate = isValidISODate(date) ? date : this.today();
    const confidence = predictedConfidence === null || predictedConfidence === undefined ? null : Number(predictedConfidence);
    if (confidence !== null && !(Number.isInteger(confidence) && confidence >= 1 && confidence <= 5)) {
      return { ok: false, errors: { predictedConfidence: ['Confidence must be 1–5.'] }, error: 'Invalid confidence.' };
    }

    const current = this.storage.load();
    const examDate = current.goals?.examDate || null;
    const schedule = scheduleNext(topic, rating, { today: anchorDate, examDate });
    const timestamp = this.now();
    const updatedTopic = {
      ...topic,
      ...schedule,
      lastReviewedAt: anchorDate,
      lastRating: rating,
      reviewCount: Math.max(0, Number(topic.reviewCount) || 0) + 1,
      updatedAt: timestamp,
    };
    const review = {
      id: this.idFactory(),
      topicId,
      date: anchorDate,
      rating,
      predictedConfidence: confidence,
      createdAt: timestamp,
    };
    const topics = (current.topics || []).map((item) => item.id === topicId ? updatedTopic : item);
    const reviews = [...(current.reviews || []), review];
    const result = this.storage.save({ ...current, topics, reviews });
    if (!result.ok) return { ok: false, errors: { storage: [result.error] }, error: result.error };
    this.onChange({ type: 'review', topic: updatedTopic, review });
    return { ok: true, errors: {}, topic: updatedTopic, review };
  }

  getDueQueue(anchorDate = this.today()) {
    return buildDueQueue(this.getAll(), anchorDate);
  }

  getWeakestTopic(anchorDate = this.today()) {
    const ranked = this.getAll()
      .map((topic) => ({ topic, ...riskForTopic(topic, anchorDate) }))
      .sort((a, b) => b.score - a.score || a.topic.title.localeCompare(b.topic.title));
    return ranked[0] || null;
  }

  getStats(anchorDate = this.today()) {
    const topics = this.getAll();
    const due = this.getDueQueue(anchorDate);
    const reviews = this.getReviews();
    return {
      totalTopics: topics.length,
      dueCount: due.length,
      overdueCount: due.filter((item) => item.overdueDays > 0).length,
      neverReviewed: topics.filter((topic) => !topic.lastReviewedAt).length,
      dueMinutes: estimateReviewMinutes(due.length),
      reviewedToday: reviews.filter((review) => review.date === anchorDate).length,
      totalReviews: reviews.length,
    };
  }

  getCalibration() {
    const scored = this.getReviews()
      .filter((review) => Number.isInteger(review.predictedConfidence))
      .map((review) => ({ predicted: review.predictedConfidence, actual: RATING_SCORE[review.rating] || 3 }));
    if (!scored.length) return { count: 0, predictedAverage: null, actualAverage: null, gap: null };
    const predictedAverage = scored.reduce((sum, item) => sum + item.predicted, 0) / scored.length;
    const actualAverage = scored.reduce((sum, item) => sum + item.actual, 0) / scored.length;
    return {
      count: scored.length,
      predictedAverage: Math.round(predictedAverage * 100) / 100,
      actualAverage: Math.round(actualAverage * 100) / 100,
      gap: Math.round((predictedAverage - actualAverage) * 100) / 100,
    };
  }
}

export { normalizeTopicInput, matchKey, REVIEW_RATINGS };
