import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDueQueue,
  createTopicSchedule,
  isValidRating,
  isTopicDue,
  nextSevenDayLoad,
  overdueDays,
  planRecommendation,
  riskForTopic,
  scheduleNext,
} from '../js/modules/review-scheduler.js';

const TODAY = '2026-12-10';

test('new topics are due immediately; invalid ratings are rejected', () => {
  assert.deepEqual(createTopicSchedule({ today: TODAY }), {
    nextReviewAt: TODAY,
    intervalDays: 0,
    ease: 2.3,
    stage: 0,
    lapses: 0,
  });
  assert.equal(isValidRating('good'), true);
  assert.equal(isValidRating('medium'), false);
  assert.throws(() => scheduleNext({}, 'medium', { today: TODAY }), /Invalid recall rating/);
});

test('ratings produce deterministic intervals and explainable ease/stage changes', () => {
  const base = { intervalDays: 0, ease: 2.3, stage: 0, lapses: 0 };
  const again = scheduleNext(base, 'again', { today: TODAY });
  assert.equal(again.intervalDays, 1);
  assert.equal(again.nextReviewAt, '2026-12-11');
  assert.equal(again.lapses, 1);
  assert.equal(again.stage, 0);
  assert.equal(again.ease, 2.1);

  const hard = scheduleNext(base, 'hard', { today: TODAY });
  assert.equal(hard.intervalDays, 1);
  assert.equal(hard.stage, 1);
  assert.equal(hard.ease, 2.25);

  const good = scheduleNext(base, 'good', { today: TODAY });
  assert.equal(good.intervalDays, 3);
  assert.equal(good.nextReviewAt, '2026-12-13');

  const easy = scheduleNext(base, 'easy', { today: TODAY });
  assert.equal(easy.intervalDays, 5);
  assert.equal(easy.ease, 2.45);
});

test('later reviews grow from the previous interval and stay bounded', () => {
  const learned = { intervalDays: 3, ease: 2.3, stage: 2, lapses: 0 };
  assert.equal(scheduleNext(learned, 'hard', { today: TODAY }).intervalDays, 4);
  assert.equal(scheduleNext(learned, 'good', { today: TODAY }).intervalDays, 7);
  assert.equal(scheduleNext(learned, 'easy', { today: TODAY }).intervalDays, 9);

  const low = scheduleNext({ intervalDays: 1, ease: 1.3 }, 'again', { today: TODAY });
  assert.equal(low.ease, 1.3);
  const high = scheduleNext({ intervalDays: 1, ease: 5 }, 'easy', { today: TODAY });
  assert.equal(high.ease, 5);
});

test('exam dates cap the next review but never move it into the past', () => {
  const capped = scheduleNext({ intervalDays: 0, ease: 2.3 }, 'easy', { today: TODAY, examDate: '2026-12-12' });
  assert.equal(capped.nextReviewAt, '2026-12-12');
  const pastExam = scheduleNext({ intervalDays: 0, ease: 2.3 }, 'easy', { today: TODAY, examDate: '2026-12-01' });
  assert.equal(pastExam.nextReviewAt, '2026-12-15');
});

test('due checks and overdue days use local calendar dates', () => {
  assert.equal(isTopicDue({ nextReviewAt: TODAY }, TODAY), true);
  assert.equal(isTopicDue({ nextReviewAt: '2026-12-09' }, TODAY), true);
  assert.equal(isTopicDue({ nextReviewAt: '2026-12-11' }, TODAY), false);
  assert.equal(isTopicDue({ nextReviewAt: '2026-02-30' }, TODAY), false);
  assert.equal(overdueDays({ nextReviewAt: '2026-12-07' }, TODAY), 3);
  assert.equal(overdueDays({ nextReviewAt: '2026-12-11' }, TODAY), 0);
});

test('risk score prioritizes overdue, lapsed, poorly recalled topics with reasons', () => {
  const weak = { id: 'weak', subject: 'Science', title: 'Heredity', nextReviewAt: '2026-12-08', lastReviewedAt: '2026-12-08', lastRating: 'again', lapses: 2, ease: 1.5, intervalDays: 1 };
  const better = { id: 'better', subject: 'Maths', title: 'Algebra', nextReviewAt: '2026-12-09', lastReviewedAt: '2026-12-09', lastRating: 'good', lapses: 0, ease: 2.3, intervalDays: 3 };
  const future = { id: 'future', subject: 'English', title: 'Poetry', nextReviewAt: '2026-12-20', lastReviewedAt: '2026-12-01', lastRating: 'good', lapses: 0, ease: 2.3, intervalDays: 10 };

  const weakRisk = riskForTopic(weak, TODAY);
  const betterRisk = riskForTopic(better, TODAY);
  assert.ok(weakRisk.score > betterRisk.score);
  assert.ok(weakRisk.reasons.some((reason) => reason.includes('Overdue by 2 days')));
  assert.ok(weakRisk.reasons.some((reason) => reason.includes('2 lapses')));
  assert.ok(weakRisk.reasons.some((reason) => reason.includes('Again')));

  const queue = buildDueQueue([better, future, weak], TODAY);
  assert.deepEqual(queue.map((item) => item.topic.id), ['weak', 'better']);
  assert.equal(queue.some((item) => item.topic.id === 'future'), false);
});

test('never-reviewed topics get a risk reason and appear in the due queue', () => {
  const fresh = { id: 'new', subject: 'Science', title: 'Cells', nextReviewAt: TODAY, lastReviewedAt: null, lastRating: null, lapses: 0 };
  const risk = riskForTopic(fresh, TODAY);
  assert.ok(risk.reasons.includes('Never reviewed'));
  assert.equal(buildDueQueue([fresh], TODAY).length, 1);
});

test('plan recommendation is transparent and capped by the exam horizon', () => {
  assert.equal(planRecommendation({ dueCount: 0 }).perDay, 0);
  assert.equal(planRecommendation({ dueCount: 20 }).perDay, 3); // ceil(20/7)
  assert.equal(planRecommendation({ dueCount: 20, examDate: '2026-12-13', today: TODAY }).perDay, 7); // 3 days
  assert.equal(planRecommendation({ dueCount: 2, examDate: TODAY, today: TODAY }).perDay, 2);
});

test('seven-day load separates exact scheduled counts from cumulative due counts', () => {
  const topics = [
    { nextReviewAt: TODAY },
    { nextReviewAt: TODAY },
    { nextReviewAt: '2026-12-11' },
    { nextReviewAt: '2026-12-16' },
    { nextReviewAt: '2026-12-17' },
  ];
  const load = nextSevenDayLoad(topics, TODAY);
  assert.equal(load.length, 7);
  assert.equal(load[0].count, 2);
  assert.equal(load[0].due, 2);
  assert.equal(load[1].count, 1);
  assert.equal(load[1].due, 3);
  assert.equal(load[6].count, 1);
});
