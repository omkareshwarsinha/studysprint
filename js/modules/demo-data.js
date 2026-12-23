import { addDaysISO, todayISO } from '../core/date-utils.js';
import { createUniqueId } from '../core/id.js';

/**
 * Fictional, relative-to-today study data for evaluation and video recording.
 * Dates stay inside the rolling seven-day window so charts and progress are
 * immediately meaningful. Science is intentionally four days old so the
 * date-based revision alert can be demonstrated; it is not a hardcoded alert.
 */
export const DEMO_SESSIONS = [
  { daysAgo: 0, subject: 'Mathematics', topic: 'Quadratic equations', minutes: 60, confidence: 4 },
  { daysAgo: 1, subject: 'English', topic: 'Essay structure', minutes: 30, confidence: 5 },
  { daysAgo: 2, subject: 'Physics', topic: 'Newton’s laws', minutes: 50, confidence: 3 },
  { daysAgo: 3, subject: 'Mathematics', topic: 'Practice set', minutes: 25, confidence: 2 },
  { daysAgo: 4, subject: 'Science', topic: 'Heredity', minutes: 45, confidence: 2 },
  { daysAgo: 5, subject: 'History', topic: 'Modern India', minutes: 40, confidence: 4 },
  { daysAgo: 6, subject: 'Science', topic: 'Cell structure', minutes: 30, confidence: 3 },
];

export function createDemoSessions({ anchorDate = todayISO(), idFactory = createUniqueId, now = Date.now } = {}) {
  const timestamp = now();
  return DEMO_SESSIONS.map((item, index) => ({
    id: idFactory(),
    date: addDaysISO(anchorDate, -item.daysAgo),
    subject: item.subject,
    topic: item.topic,
    minutes: item.minutes,
    confidence: item.confidence,
    createdAt: timestamp + index,
    updatedAt: timestamp + index,
  }));
}

const DEMO_TOPICS = [
  { subject: 'Mathematics', title: 'Quadratic equations', note: 'Factorise, complete the square, and check roots.', nextOffsetDays: 0, intervalDays: 3, ease: 2.2, stage: 2, lapses: 1, reviews: [{ daysAgo: 2, rating: 'hard', predicted: 4 }] },
  { subject: 'Science', title: 'Heredity', note: 'How genes and alleles pass traits to offspring.', nextOffsetDays: -3, intervalDays: 1, ease: 1.7, stage: 0, lapses: 2, reviews: [{ daysAgo: 6, rating: 'again', predicted: 4 }, { daysAgo: 4, rating: 'again', predicted: 5 }] },
  { subject: 'English', title: 'Essay structure', note: 'Thesis, topic sentences, evidence, and a conclusion that answers the question.', nextOffsetDays: 4, intervalDays: 5, ease: 2.3, stage: 2, lapses: 0, reviews: [{ daysAgo: 1, rating: 'good', predicted: 3 }] },
  { subject: 'Physics', title: 'Newton’s laws', note: 'Force changes momentum; equal and opposite pairs act on different bodies.', nextOffsetDays: 0, intervalDays: 0, ease: 2.3, stage: 0, lapses: 0, reviews: [] },
  { subject: 'History', title: 'Modern India', note: 'Key movements and dates from the freedom struggle.', nextOffsetDays: 2, intervalDays: 7, ease: 2.4, stage: 3, lapses: 0, reviews: [{ daysAgo: 5, rating: 'good', predicted: 4 }] },
];

/** Complete fictional state for evaluating the loop: sessions, topics and reviews. */
export function createDemoState({ anchorDate = todayISO(), idFactory = createUniqueId, now = Date.now } = {}) {
  const timestamp = now();
  const sessions = createDemoSessions({ anchorDate, idFactory, now });
  const topics = [];
  const reviews = [];

  for (const item of DEMO_TOPICS) {
    const topicId = idFactory();
    const sortedReviews = [...item.reviews].sort((a, b) => a.daysAgo - b.daysAgo); // latest first (smallest daysAgo)
    const latest = sortedReviews[0] || null;
    topics.push({
      id: topicId,
      subject: item.subject,
      title: item.title,
      note: item.note,
      createdAt: timestamp - 10 * 24 * 60 * 60 * 1000,
      updatedAt: latest ? timestamp - latest.daysAgo * 24 * 60 * 60 * 1000 : timestamp,
      nextReviewAt: addDaysISO(anchorDate, item.nextOffsetDays),
      intervalDays: item.intervalDays,
      ease: item.ease,
      stage: item.stage,
      lapses: item.lapses,
      lastReviewedAt: latest ? addDaysISO(anchorDate, -latest.daysAgo) : null,
      lastRating: latest ? latest.rating : null,
      reviewCount: sortedReviews.length,
    });
    sortedReviews.forEach((review, index) => {
      reviews.push({
        id: idFactory(),
        topicId,
        date: addDaysISO(anchorDate, -review.daysAgo),
        rating: review.rating,
        predictedConfidence: review.predicted,
        createdAt: timestamp + index,
      });
    });
  }

  return { sessions, topics, reviews };
}
