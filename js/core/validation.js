import { CONFIDENCE_MAX, CONFIDENCE_MIN } from '../config.js';
import { isValidISODate } from './date-utils.js';

export const MAX_SUBJECT_LENGTH = 120;
export const MAX_TOPIC_LENGTH = 240;
export const MAX_ID_LENGTH = 160;

const BLANK = 'This field is required.';

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === '';
}

function toFiniteNumber(value) {
  // Only real numbers and explicitly numeric strings cross this boundary. In
  // particular, singleton arrays, booleans, null, and objects are not numbers.
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return Number.NaN;
    const number = Number(trimmed);
    return Number.isFinite(number) ? number : Number.NaN;
  }
  return Number.NaN;
}

function push(errors, field, message) {
  if (!errors[field]) errors[field] = [];
  errors[field].push(message);
}

export function cleanText(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

export function cleanTopic(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function flattenErrors(errors = {}) {
  return Object.entries(errors).flatMap(([field, messages]) =>
    (Array.isArray(messages) ? messages : [messages]).map((message) => ({ field, message })),
  );
}

/**
 * Validate a new or complete study session. Numeric form strings are accepted,
 * then returned as numbers. Blank, invalid, negative, zero, and invalid
 * values are rejected; future calendar dates are left to analytics to exclude.
 */
export function validateSessionInput(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const errors = {};

  if (isBlank(source.date)) {
    push(errors, 'date', BLANK);
  } else if (!isValidISODate(String(source.date))) {
    push(errors, 'date', 'Enter a real calendar date in YYYY-MM-DD format.');
  }

  if (isBlank(source.subject)) {
    push(errors, 'subject', 'Subject cannot be blank.');
  } else {
    const subject = cleanText(source.subject);
    if (!subject) push(errors, 'subject', 'Subject cannot be blank.');
    if (subject.length > MAX_SUBJECT_LENGTH) push(errors, 'subject', `Subject must be ${MAX_SUBJECT_LENGTH} characters or fewer.`);
  }

  const rawMinutes = source.minutes;
  const minutes = toFiniteNumber(rawMinutes);
  if (isBlank(rawMinutes)) {
    push(errors, 'minutes', BLANK);
  } else if (Number.isNaN(minutes)) {
    push(errors, 'minutes', 'Minutes must be a valid number.');
  } else if (minutes < 0) {
    push(errors, 'minutes', 'Minutes cannot be negative.');
  } else if (minutes === 0) {
    push(errors, 'minutes', 'Minutes must be greater than zero.');
  } else if (minutes <= 0) {
    push(errors, 'minutes', 'Minutes must be a positive number.');
  } else if (minutes > Number.MAX_SAFE_INTEGER) {
    push(errors, 'minutes', 'Minutes are too large; enter a realistic study duration.');
  }

  const rawConfidence = source.confidence;
  const confidence = toFiniteNumber(rawConfidence);
  if (isBlank(rawConfidence)) {
    push(errors, 'confidence', BLANK);
  } else if (Number.isNaN(confidence)) {
    push(errors, 'confidence', 'Confidence must be a number from 1 to 5.');
  } else if (!Number.isInteger(confidence) || confidence < CONFIDENCE_MIN || confidence > CONFIDENCE_MAX) {
    push(errors, 'confidence', 'Confidence must be a whole number from 1 to 5.');
  }

  const topic = cleanTopic(source.topic);
  if (topic.length > MAX_TOPIC_LENGTH) push(errors, 'topic', `Topic must be ${MAX_TOPIC_LENGTH} characters or fewer.`);

  const value = {
    date: typeof source.date === 'string' ? source.date.trim() : source.date,
    subject: cleanText(source.subject),
    topic,
    minutes,
    confidence,
  };

  return { ok: Object.keys(errors).length === 0, errors, value };
}

export function validatePersistedSession(record) {
  if (!record || typeof record !== 'object') return { ok: false, errors: { record: ['Not an object.'] }, value: null };
  const result = validateSessionInput(record);
  return { ...result, value: result.ok ? result.value : null };
}

export function validateWeeklyTargetMinutes(minutes) {
  const value = toFiniteNumber(minutes);
  if (isBlank(minutes)) return { ok: false, errors: { weeklyTargetMinutes: [BLANK] }, value: null };
  if (Number.isNaN(value)) return { ok: false, errors: { weeklyTargetMinutes: ['Weekly target must be a valid number.'] }, value: null };
  if (value <= 0) return { ok: false, errors: { weeklyTargetMinutes: ['Weekly target must be greater than zero.'] }, value: null };
  const rounded = Math.round(value);
  if (!Number.isFinite(rounded) || rounded < 1 || rounded > Number.MAX_SAFE_INTEGER) return { ok: false, errors: { weeklyTargetMinutes: ['Weekly target is too large; enter a realistic number.'] }, value: null };
  return { ok: true, errors: {}, value: rounded };
}

export function validateWeeklyTargetHours(hours) {
  const numericHours = toFiniteNumber(hours);
  if (isBlank(hours)) return { ok: false, errors: { weeklyTargetHours: [BLANK] }, value: null };
  if (Number.isNaN(numericHours)) return { ok: false, errors: { weeklyTargetHours: ['Weekly target must be a valid number.'] }, value: null };
  if (numericHours <= 0) return { ok: false, errors: { weeklyTargetHours: ['Weekly target must be greater than zero.'] }, value: null };
  const exactMinutes = numericHours * 60;
  const minutes = Math.round(exactMinutes);
  if (!Number.isFinite(exactMinutes) || !Number.isFinite(minutes)) return { ok: false, errors: { weeklyTargetHours: ['Weekly target is too large; enter a realistic number.'] }, value: null };
  if (minutes < 1) return { ok: false, errors: { weeklyTargetHours: ['Weekly target must be at least one minute.'] }, value: null };
  if (minutes > Number.MAX_SAFE_INTEGER) return { ok: false, errors: { weeklyTargetHours: ['Weekly target is too large; enter a realistic number.'] }, value: null };
  return { ok: true, errors: {}, value: minutes };
}

export const ValidationEngine = {
  validateSessionInput,
  validateSession: validateSessionInput,
  validatePersistedSession,
  validateWeeklyTargetMinutes,
  validateWeeklyTargetHours,
  cleanText,
  cleanTopic,
  flattenErrors,
  isValidISODate,
  BLANK,
};
