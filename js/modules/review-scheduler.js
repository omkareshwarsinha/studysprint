import { DEFAULT_TOPIC_EASE, RATING_LABELS, RATING_SCORE, REVIEW_RATINGS } from '../config.js';
import { addDaysISO, diffDaysISO, isValidISODate, todayISO } from '../core/date-utils.js';

export const RATINGS = REVIEW_RATINGS;
export { RATING_LABELS, RATING_SCORE };

export function isValidRating(rating) {
  return REVIEW_RATINGS.includes(rating);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

/** Initial schedule for a brand-new topic: due immediately. */
export function createTopicSchedule({ today = todayISO() } = {}) {
  return {
    nextReviewAt: isValidISODate(today) ? today : todayISO(),
    intervalDays: 0,
    ease: DEFAULT_TOPIC_EASE,
    stage: 0,
    lapses: 0,
  };
}

/**
 * Deterministic SM-2-lite scheduler.
 * Again resets, Hard grows slowly, Good grows by ease, Easy grows faster.
 */
export function scheduleNext(topic = {}, rating, { today = todayISO(), examDate = null } = {}) {
  if (!isValidRating(rating)) throw new Error(`Invalid recall rating: ${rating}`);
  const anchor = isValidISODate(today) ? today : todayISO();
  const intervalDays = Math.max(0, Number(topic.intervalDays) || 0);
  const ease = clamp(Number(topic.ease) || DEFAULT_TOPIC_EASE, 1.3, 5);
  let stage = Math.max(0, Number(topic.stage) || 0);
  let lapses = Math.max(0, Number(topic.lapses) || 0);
  let nextInterval;
  let nextEase = ease;

  switch (rating) {
    case 'again':
      nextInterval = 1;
      nextEase = Math.max(1.3, ease - 0.2);
      stage = 0;
      lapses += 1;
      break;
    case 'hard':
      nextInterval = Math.max(1, Math.round(Math.max(1, intervalDays) * 1.2));
      nextEase = Math.max(1.3, ease - 0.05);
      stage += 1;
      break;
    case 'good':
      nextInterval = intervalDays === 0 ? 3 : Math.max(2, Math.round(intervalDays * ease));
      stage += 1;
      break;
    case 'easy':
      nextInterval = intervalDays === 0 ? 5 : Math.max(3, Math.round(intervalDays * ease * 1.3));
      nextEase = Math.min(5, ease + 0.15);
      stage += 1;
      break;
    default:
      throw new Error(`Invalid recall rating: ${rating}`);
  }

  let nextReviewAt = addDaysISO(anchor, nextInterval);
  if (isValidISODate(examDate) && examDate >= anchor && nextReviewAt > examDate) {
    nextReviewAt = examDate;
  }

  return {
    nextReviewAt,
    intervalDays: nextInterval,
    ease: round2(nextEase),
    stage,
    lapses,
  };
}

export function isTopicDue(topic, today = todayISO()) {
  if (!topic || !isValidISODate(topic.nextReviewAt) || !isValidISODate(today)) return false;
  return topic.nextReviewAt <= today;
}

export function overdueDays(topic, today = todayISO()) {
  if (!topic || !isValidISODate(topic.nextReviewAt) || !isValidISODate(today)) return 0;
  return Math.max(0, diffDaysISO(topic.nextReviewAt, today));
}

export function daysSinceReview(topic, today = todayISO()) {
  if (!topic || !isValidISODate(topic.lastReviewedAt) || !isValidISODate(today)) return null;
  return Math.max(0, diffDaysISO(topic.lastReviewedAt, today));
}

export function riskForTopic(topic, today = todayISO()) {
  const overdue = overdueDays(topic, today);
  const since = daysSinceReview(topic, today);
  const lastScore = topic.lastRating ? RATING_SCORE[topic.lastRating] || 3 : null;
  const ratingPenalty = lastScore === null ? 2 : (5 - lastScore);
  const lapsePenalty = Math.max(0, Number(topic.lapses) || 0) * 3;
  const neverReviewed = topic.lastReviewedAt ? 0 : 4;
  const sincePenalty = since === null ? 0 : Math.min(since, 14) * 0.5;
  const score = overdue * 4 + lapsePenalty + ratingPenalty * 2 + neverReviewed + sincePenalty;

  const reasons = [];
  if (overdue > 0) reasons.push(`Overdue by ${overdue} day${overdue === 1 ? '' : 's'}`);
  if (!topic.lastReviewedAt) reasons.push('Never reviewed');
  if (topic.lapses > 0) reasons.push(`${topic.lapses} lapse${topic.lapses === 1 ? '' : 's'}`);
  if (topic.lastRating) reasons.push(`Last recall: ${RATING_LABELS[topic.lastRating] || topic.lastRating}`);
  if (since !== null && since > 0) reasons.push(`Last reviewed ${since} day${since === 1 ? '' : 's'} ago`);
  if (!reasons.length) reasons.push('Scheduled for today');

  return { score: Math.round(score * 10) / 10, overdueDays: overdue, daysSinceReview: since, reasons };
}

export function buildDueQueue(topics = [], today = todayISO()) {
  return (Array.isArray(topics) ? topics : [])
    .filter((topic) => isTopicDue(topic, today))
    .map((topic) => ({ topic, ...riskForTopic(topic, today) }))
    .sort((a, b) => b.score - a.score
      || a.topic.nextReviewAt.localeCompare(b.topic.nextReviewAt)
      || a.topic.title.localeCompare(b.topic.title));
}

export function estimateReviewMinutes(count) {
  const safe = Math.max(0, Math.floor(Number(count) || 0));
  return safe * 2;
}

export function nextSevenDayLoad(topics = [], today = todayISO()) {
  const safe = Array.isArray(topics) ? topics : [];
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDaysISO(today, index);
    return {
      date,
      count: safe.filter((topic) => topic.nextReviewAt === date).length,
      due: safe.filter((topic) => isValidISODate(topic.nextReviewAt) && topic.nextReviewAt <= date).length,
    };
  });
}

/**
 * Transparent backlog recommendation: clear today's due queue within a week,
 * or within the remaining exam days if that is sooner.
 */
export function planRecommendation({ dueCount = 0, examDate = null, today = todayISO() } = {}) {
  const count = Math.max(0, Math.floor(Number(dueCount) || 0));
  if (count === 0) return { perDay: 0, horizonDays: 0, reason: 'No reviews are due right now.' };
  let horizon = 7;
  if (isValidISODate(examDate) && isValidISODate(today)) {
    const daysLeft = diffDaysISO(today, examDate);
    if (daysLeft >= 0) horizon = Math.min(horizon, Math.max(1, daysLeft));
  }
  const perDay = Math.ceil(count / horizon);
  return {
    perDay,
    horizonDays: horizon,
    reason: `Clear ${count} due review${count === 1 ? '' : 's'} over ${horizon} day${horizon === 1 ? '' : 's'} (7-day cap, or sooner before the exam).`,
  };
}

export const ReviewScheduler = {
  RATINGS,
  isValidRating,
  createTopicSchedule,
  scheduleNext,
  isTopicDue,
  overdueDays,
  daysSinceReview,
  riskForTopic,
  buildDueQueue,
  estimateReviewMinutes,
  nextSevenDayLoad,
  planRecommendation,
};
