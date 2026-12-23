import {
  DEFAULT_THEME,
  DEFAULT_TOPIC_EASE,
  DEFAULT_WEEKLY_TARGET_MINUTES,
  MAX_TOPIC_NOTE_LENGTH,
  MAX_TOPIC_TITLE_LENGTH,
  REVIEW_RATINGS,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from '../config.js';
import { isValidISODate, todayISO } from './date-utils.js';
import { createUniqueId } from './id.js';
import { MAX_ID_LENGTH, cleanText, validateSessionInput } from './validation.js';

function clone(value) {
  return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}

function normalizeTimestamp(value, fallback = Date.now()) {
  if (value === undefined) return fallback;
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0 ? value : fallback;
}

function normalizeId(value, usedIds, generateId) {
  let id = typeof value === 'string' ? value.trim() : '';
  if (!id || id.length > MAX_ID_LENGTH || usedIds.has(id)) id = generateId();
  let attempts = 0;
  while (usedIds.has(id) && attempts < 100) {
    id = generateId();
    attempts += 1;
  }
  if (usedIds.has(id)) id = `${id}_${usedIds.size + 1}`;
  usedIds.add(id);
  return id;
}

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessions: [],
    topics: [],
    reviews: [],
    goals: { weeklyTargetMinutes: DEFAULT_WEEKLY_TARGET_MINUTES, examDate: null },
    preferences: { theme: DEFAULT_THEME },
  };
}

function normalizeCount(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : fallback;
}

function normalizeTopic(record, usedIds, generateId, now, anchorDate) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  const subject = cleanText(record.subject);
  const title = cleanText(record.title);
  if (!subject || subject.length > 120 || !title || title.length > MAX_TOPIC_TITLE_LENGTH) return null;
  const createdAt = normalizeTimestamp(record.createdAt, now());
  const ease = Number(record.ease);
  const lastRating = REVIEW_RATINGS.includes(record.lastRating) ? record.lastRating : null;
  return {
    id: normalizeId(record.id, usedIds, generateId),
    subject,
    title,
    note: typeof record.note === 'string' ? record.note.trim().slice(0, MAX_TOPIC_NOTE_LENGTH) : '',
    createdAt,
    updatedAt: normalizeTimestamp(record.updatedAt, createdAt),
    nextReviewAt: isValidISODate(record.nextReviewAt) ? record.nextReviewAt : anchorDate,
    intervalDays: normalizeCount(record.intervalDays),
    ease: Number.isFinite(ease) && ease >= 1.3 && ease <= 5 ? Math.round(ease * 100) / 100 : DEFAULT_TOPIC_EASE,
    stage: normalizeCount(record.stage),
    lapses: normalizeCount(record.lapses),
    lastReviewedAt: isValidISODate(record.lastReviewedAt) ? record.lastReviewedAt : null,
    lastRating,
    reviewCount: normalizeCount(record.reviewCount),
  };
}

function normalizeReview(record, topicIds, usedIds, generateId, now, anchorDate) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  if (typeof record.topicId !== 'string' || !topicIds.has(record.topicId)) return null;
  if (!REVIEW_RATINGS.includes(record.rating)) return null;
  const date = isValidISODate(record.date) ? record.date : anchorDate;
  const confidence = Number(record.predictedConfidence);
  const predictedConfidence = Number.isInteger(confidence) && confidence >= 1 && confidence <= 5 ? confidence : null;
  return {
    id: normalizeId(record.id, usedIds, generateId),
    topicId: record.topicId,
    date,
    rating: record.rating,
    predictedConfidence,
    createdAt: normalizeTimestamp(record.createdAt, now()),
  };
}

export function normalizeState(raw, { generateId = createUniqueId, now = Date.now, today = todayISO() } = {}) {
  const defaults = createDefaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;
  const anchorDate = isValidISODate(today) ? today : todayISO();

  const source = raw;
  const usedIds = new Set();
  const sessions = [];
  const rawSessions = Array.isArray(source.sessions) ? source.sessions : [];

  for (const record of rawSessions) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) continue;
    const validation = validateSessionInput(record);
    if (!validation.ok) continue;
    const createdAt = normalizeTimestamp(record.createdAt, now());
    const updatedAt = normalizeTimestamp(record.updatedAt, createdAt);
    sessions.push({
      id: normalizeId(record.id, usedIds, generateId),
      ...validation.value,
      createdAt,
      updatedAt,
    });
  }

  const topicIds = new Set();
  const topics = [];
  const rawTopics = Array.isArray(source.topics) ? source.topics : [];
  for (const record of rawTopics) {
    const topic = normalizeTopic(record, topicIds, generateId, now, anchorDate);
    if (topic) topics.push(topic);
  }

  const reviewIds = new Set();
  const reviews = [];
  const rawReviews = Array.isArray(source.reviews) ? source.reviews : [];
  for (const record of rawReviews) {
    const review = normalizeReview(record, topicIds, reviewIds, generateId, now, anchorDate);
    if (review) reviews.push(review);
  }

  const rawGoals = source.goals && typeof source.goals === 'object' ? source.goals : {};
  const rawTarget = rawGoals.weeklyTargetMinutes;
  const targetIsValidInteger = typeof rawTarget === 'number' && Number.isFinite(rawTarget) && Number.isInteger(rawTarget);
  const weeklyTargetMinutes = targetIsValidInteger && rawTarget >= 1 && rawTarget <= Number.MAX_SAFE_INTEGER
    ? rawTarget
    : DEFAULT_WEEKLY_TARGET_MINUTES;
  const examDate = isValidISODate(rawGoals.examDate) ? rawGoals.examDate : null;

  const rawPreferences = source.preferences && typeof source.preferences === 'object' ? source.preferences : {};
  const theme = rawPreferences.theme === 'light' ? 'light' : DEFAULT_THEME;

  return {
    schemaVersion: SCHEMA_VERSION,
    sessions,
    topics,
    reviews,
    goals: { weeklyTargetMinutes, examDate },
    preferences: { theme },
  };
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error || 'Unknown storage error');
}

function createMemoryBackend() {
  const data = new Map();
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
  };
}

function readGlobalLocalStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

function validateBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { ok: false, errors: [`Invalid JSON: ${errorMessage(error)}`], state: null };
  }

  const errors = [];
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, errors: ['Backup must contain a JSON object.'], state: null };
  }
  if (![1, SCHEMA_VERSION].includes(parsed.schemaVersion)) errors.push(`schemaVersion must be 1 or ${SCHEMA_VERSION}.`);
  if (!Array.isArray(parsed.sessions)) {
    errors.push('sessions must be an array.');
  }
  if (parsed.schemaVersion >= 2) {
    if (!Array.isArray(parsed.topics)) errors.push('topics must be an array.');
    if (!Array.isArray(parsed.reviews)) errors.push('reviews must be an array.');
  }

  const usedIds = new Set();
  if (Array.isArray(parsed.sessions)) {
    parsed.sessions.forEach((record, index) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        errors.push(`Session ${index + 1} must be an object.`);
        return;
      }
      const validation = validateSessionInput(record);
      if (!validation.ok) {
        for (const [field, messages] of Object.entries(validation.errors)) {
          for (const message of messages) errors.push(`Session ${index + 1}: ${field}: ${message}`);
        }
      }
      if (typeof record.id !== 'string' || !record.id.trim()) {
        errors.push(`Session ${index + 1}: id is required.`);
      } else if (record.id.length > MAX_ID_LENGTH) {
        errors.push(`Session ${index + 1}: id is too long.`);
      } else if (usedIds.has(record.id)) {
        errors.push(`Session ${index + 1}: duplicate id.`);
      } else {
        usedIds.add(record.id);
      }
      if (record.createdAt !== undefined && !(typeof record.createdAt === 'number' && Number.isFinite(record.createdAt) && Number.isInteger(record.createdAt) && record.createdAt >= 0)) {
        errors.push(`Session ${index + 1}: createdAt must be a non-negative integer timestamp.`);
      }
      if (record.updatedAt !== undefined && !(typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt) && Number.isInteger(record.updatedAt) && record.updatedAt >= 0)) {
        errors.push(`Session ${index + 1}: updatedAt must be a non-negative integer timestamp.`);
      }
    });
  }

  const topicIds = new Set();
  if (Array.isArray(parsed.topics)) {
    parsed.topics.forEach((topic, index) => {
      if (!topic || typeof topic !== 'object' || Array.isArray(topic)) {
        errors.push(`Topic ${index + 1} must be an object.`);
        return;
      }
      if (typeof topic.id !== 'string' || !topic.id.trim()) errors.push(`Topic ${index + 1}: id is required.`);
      else if (topic.id.length > MAX_ID_LENGTH) errors.push(`Topic ${index + 1}: id is too long.`);
      else if (topicIds.has(topic.id)) errors.push(`Topic ${index + 1}: duplicate id.`);
      else topicIds.add(topic.id);
      if (typeof topic.subject !== 'string' || !topic.subject.trim() || topic.subject.trim().length > 120) errors.push(`Topic ${index + 1}: subject must be 1-120 characters.`);
      if (typeof topic.title !== 'string' || !topic.title.trim() || topic.title.trim().length > MAX_TOPIC_TITLE_LENGTH) errors.push(`Topic ${index + 1}: title must be 1-${MAX_TOPIC_TITLE_LENGTH} characters.`);
      if (topic.note !== undefined && (typeof topic.note !== 'string' || topic.note.length > MAX_TOPIC_NOTE_LENGTH)) errors.push(`Topic ${index + 1}: note must be at most ${MAX_TOPIC_NOTE_LENGTH} characters.`);
      for (const field of ['createdAt', 'updatedAt']) {
        if (topic[field] !== undefined && !(typeof topic[field] === 'number' && Number.isFinite(topic[field]) && Number.isInteger(topic[field]) && topic[field] >= 0)) errors.push(`Topic ${index + 1}: ${field} must be a non-negative integer timestamp.`);
      }
      if (topic.nextReviewAt !== undefined && !isValidISODate(topic.nextReviewAt)) errors.push(`Topic ${index + 1}: nextReviewAt must be YYYY-MM-DD.`);
      for (const field of ['intervalDays', 'stage', 'lapses', 'reviewCount']) {
        if (topic[field] !== undefined && !(Number.isInteger(topic[field]) && topic[field] >= 0)) errors.push(`Topic ${index + 1}: ${field} must be a non-negative integer.`);
      }
      if (topic.ease !== undefined && !(Number.isFinite(topic.ease) && topic.ease >= 1.3 && topic.ease <= 5)) errors.push(`Topic ${index + 1}: ease must be between 1.3 and 5.`);
      if (topic.lastReviewedAt !== undefined && topic.lastReviewedAt !== null && !isValidISODate(topic.lastReviewedAt)) errors.push(`Topic ${index + 1}: lastReviewedAt must be a date or null.`);
      if (topic.lastRating !== undefined && topic.lastRating !== null && !REVIEW_RATINGS.includes(topic.lastRating)) errors.push(`Topic ${index + 1}: lastRating is invalid.`);
    });
  }

  const reviewIds = new Set();
  if (Array.isArray(parsed.reviews)) {
    parsed.reviews.forEach((review, index) => {
      if (!review || typeof review !== 'object' || Array.isArray(review)) {
        errors.push(`Review ${index + 1} must be an object.`);
        return;
      }
      if (typeof review.id !== 'string' || !review.id.trim()) errors.push(`Review ${index + 1}: id is required.`);
      else if (review.id.length > MAX_ID_LENGTH) errors.push(`Review ${index + 1}: id is too long.`);
      else if (reviewIds.has(review.id)) errors.push(`Review ${index + 1}: duplicate id.`);
      else reviewIds.add(review.id);
      if (typeof review.topicId !== 'string' || !topicIds.has(review.topicId)) errors.push(`Review ${index + 1}: topicId must reference a topic in this backup.`);
      if (!isValidISODate(review.date)) errors.push(`Review ${index + 1}: date must be YYYY-MM-DD.`);
      if (!REVIEW_RATINGS.includes(review.rating)) errors.push(`Review ${index + 1}: rating is invalid.`);
      if (review.predictedConfidence !== undefined && review.predictedConfidence !== null && !(Number.isInteger(review.predictedConfidence) && review.predictedConfidence >= 1 && review.predictedConfidence <= 5)) errors.push(`Review ${index + 1}: predictedConfidence must be 1-5 or null.`);
      if (review.createdAt !== undefined && !(typeof review.createdAt === 'number' && Number.isFinite(review.createdAt) && Number.isInteger(review.createdAt) && review.createdAt >= 0)) errors.push(`Review ${index + 1}: createdAt must be a non-negative integer timestamp.`);
    });
  }

  const goals = parsed.goals;
  const rawWeeklyTarget = goals && typeof goals === 'object' ? goals.weeklyTargetMinutes : undefined;
  if (!goals || typeof goals !== 'object' || typeof rawWeeklyTarget !== 'number' || !Number.isFinite(rawWeeklyTarget) || !Number.isInteger(rawWeeklyTarget) || rawWeeklyTarget <= 0 || rawWeeklyTarget > Number.MAX_SAFE_INTEGER) {
    errors.push('goals.weeklyTargetMinutes must be a positive integer.');
  }
  if (goals && typeof goals === 'object' && goals.examDate !== undefined && goals.examDate !== null && !isValidISODate(goals.examDate)) {
    errors.push('goals.examDate must be a valid YYYY-MM-DD date or null.');
  }
  const preferences = parsed.preferences;
  if (preferences !== undefined) {
    if (!preferences || typeof preferences !== 'object') errors.push('preferences must be an object.');
    else if (preferences.theme !== undefined && !['dark', 'light'].includes(preferences.theme)) errors.push('preferences.theme must be dark or light.');
  }

  if (errors.length) return { ok: false, errors, state: null };
  return { ok: true, errors: [], state: normalizeState(parsed) };
}

export class StorageManager {
  constructor({ backend, key = STORAGE_KEY } = {}) {
    const selectedBackend = backend === undefined ? readGlobalLocalStorage() : backend;
    this.persistent = Boolean(selectedBackend);
    this.backend = selectedBackend || createMemoryBackend();
    this.key = key;
    this.lastError = '';
  }

  load() {
    try {
      const raw = this.backend.getItem(this.key);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || ![1, SCHEMA_VERSION].includes(parsed.schemaVersion)) return createDefaultState();
      const normalized = normalizeState(parsed);
      this.lastError = '';
      return clone(normalized);
    } catch (error) {
      this.lastError = errorMessage(error);
      return createDefaultState();
    }
  }

  save(state) {
    const normalized = normalizeState(state);
    try {
      this.backend.setItem(this.key, JSON.stringify(normalized));
      this.lastError = '';
      return { ok: true, state: clone(normalized), error: '' };
    } catch (error) {
      this.lastError = errorMessage(error);
      return { ok: false, state: clone(normalized), error: this.lastError };
    }
  }

  update(mutator) {
    const current = this.load();
    const next = typeof mutator === 'function' ? mutator(clone(current)) : current;
    return this.save(next);
  }

  clear() {
    try {
      this.backend?.removeItem(this.key);
      this.lastError = '';
      return { ok: true, error: '' };
    } catch (error) {
      this.lastError = errorMessage(error);
      return { ok: false, error: this.lastError };
    }
  }

  exportJSON() {
    return JSON.stringify(this.load(), null, 2);
  }

  importJSON(text, { confirmReplace = true } = {}) {
    const checked = validateBackup(String(text || ''));
    if (!checked.ok) return { ok: false, errors: checked.errors, error: checked.errors.join(' ') };
    if (confirmReplace === false) return { ok: true, errors: [], state: checked.state };
    const saved = this.save(checked.state);
    return saved.ok
      ? { ok: true, errors: [], state: saved.state, error: '' }
      : { ok: false, errors: [saved.error], error: saved.error };
  }

  setTheme(theme) {
    const current = this.load();
    return this.save({ ...current, preferences: { ...current.preferences, theme: theme === 'light' ? 'light' : 'dark' } });
  }
}

export { validateBackup };
