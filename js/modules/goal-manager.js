import { DEFAULT_WEEKLY_TARGET_MINUTES } from '../config.js';
import { isValidISODate, todayISO } from '../core/date-utils.js';
import { validateWeeklyTargetHours, validateWeeklyTargetMinutes } from '../core/validation.js';
import { weeklyProgress } from './analytics.js';

export class GoalManager {
  constructor(storage, { onChange = () => {} } = {}) {
    if (!storage || typeof storage.load !== 'function' || typeof storage.save !== 'function') {
      throw new TypeError('GoalManager requires a StorageManager-compatible repository.');
    }
    this.storage = storage;
    this.onChange = typeof onChange === 'function' ? onChange : () => {};
  }

  getWeeklyTargetMinutes() {
    const value = Number(this.storage.load().goals?.weeklyTargetMinutes);
    return Number.isFinite(value) && value > 0 ? Math.round(value) : DEFAULT_WEEKLY_TARGET_MINUTES;
  }

  getWeeklyTargetHours() {
    return this.getWeeklyTargetMinutes() / 60;
  }

  getWeeklyGoal() {
    return this.getWeeklyTargetHours();
  }

  setWeeklyTargetMinutes(minutes) {
    const validation = validateWeeklyTargetMinutes(minutes);
    if (!validation.ok) return { ok: false, errors: validation.errors, error: 'Enter a weekly target greater than zero.' };
    return this._saveTarget(validation.value);
  }

  setWeeklyTargetHours(hours) {
    const validation = validateWeeklyTargetHours(hours);
    if (!validation.ok) {
      return { ok: false, errors: { weeklyTargetHours: validation.errors.weeklyTargetHours || validation.errors.weeklyTargetMinutes || ['Enter a weekly target greater than zero.'] }, error: 'Enter a weekly target greater than zero.' };
    }
    return this._saveTarget(validation.value);
  }

  setWeeklyGoalHours(hours) {
    return this.setWeeklyTargetHours(hours);
  }

  getExamDate() {
    const value = this.storage.load().goals?.examDate;
    return isValidISODate(value) ? value : null;
  }

  setExamDate(date) {
    const value = typeof date === 'string' ? date.trim() : '';
    if (value && !isValidISODate(value)) {
      return { ok: false, errors: { examDate: ['Enter a real calendar date.'] }, error: 'Enter a real calendar date.' };
    }
    const current = this.storage.load();
    const result = this.storage.save({
      ...current,
      goals: { ...(current.goals || {}), examDate: value || null },
    });
    if (!result.ok) return { ok: false, errors: { storage: [result.error] }, error: result.error };
    this.onChange({ type: 'exam-date', examDate: value || null });
    return { ok: true, errors: {}, examDate: value || null };
  }

  _saveTarget(weeklyTargetMinutes) {
    const current = this.storage.load();
    const result = this.storage.save({
      ...current,
      goals: { ...(current.goals || {}), weeklyTargetMinutes },
    });
    if (!result.ok) return { ok: false, errors: { storage: [result.error || 'Unable to save weekly target.'] }, error: result.error || 'Unable to save weekly target.' };
    this.onChange({ type: 'goal', weeklyTargetMinutes });
    return { ok: true, errors: {}, weeklyTargetMinutes, weeklyTargetHours: weeklyTargetMinutes / 60 };
  }

  getProgress(sessions = [], anchorDate = todayISO()) {
    return weeklyProgress(sessions, this.getWeeklyTargetMinutes(), anchorDate);
  }
}
