import {
  DEFAULT_THEME,
  DEFAULT_WEEKLY_TARGET_MINUTES,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from '../config.js';
import { createUniqueId } from './id.js';
import { MAX_ID_LENGTH, validateSessionInput } from './validation.js';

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
    goals: { weeklyTargetMinutes: DEFAULT_WEEKLY_TARGET_MINUTES },
    preferences: { theme: DEFAULT_THEME },
  };
}

export function normalizeState(raw, { generateId = createUniqueId, now = Date.now } = {}) {
  const defaults = createDefaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;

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

  const rawGoals = source.goals && typeof source.goals === 'object' ? source.goals : {};
  const rawTarget = rawGoals.weeklyTargetMinutes;
  const targetIsValidInteger = typeof rawTarget === 'number' && Number.isFinite(rawTarget) && Number.isInteger(rawTarget);
  const weeklyTargetMinutes = targetIsValidInteger && rawTarget >= 1 && rawTarget <= Number.MAX_SAFE_INTEGER
    ? rawTarget
    : DEFAULT_WEEKLY_TARGET_MINUTES;

  const rawPreferences = source.preferences && typeof source.preferences === 'object' ? source.preferences : {};
  const theme = rawPreferences.theme === 'light' ? 'light' : DEFAULT_THEME;

  return {
    schemaVersion: SCHEMA_VERSION,
    sessions,
    goals: { weeklyTargetMinutes },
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
  if (parsed.schemaVersion !== SCHEMA_VERSION) errors.push(`schemaVersion must be ${SCHEMA_VERSION}.`);
  if (!Array.isArray(parsed.sessions)) {
    errors.push('sessions must be an array.');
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

  const goals = parsed.goals;
  const rawWeeklyTarget = goals && typeof goals === 'object' ? goals.weeklyTargetMinutes : undefined;
  if (!goals || typeof goals !== 'object' || typeof rawWeeklyTarget !== 'number' || !Number.isFinite(rawWeeklyTarget) || !Number.isInteger(rawWeeklyTarget) || rawWeeklyTarget <= 0 || rawWeeklyTarget > Number.MAX_SAFE_INTEGER) {
    errors.push('goals.weeklyTargetMinutes must be a positive integer.');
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
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.schemaVersion !== SCHEMA_VERSION) return createDefaultState();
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

export const Storage = StorageManager;
export { validateBackup };
