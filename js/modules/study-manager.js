import { todayISO } from '../core/date-utils.js';
import { createUniqueId } from '../core/id.js';
import { validateSessionInput } from '../core/validation.js';

const EDITABLE_FIELDS = ['date', 'subject', 'topic', 'minutes', 'confidence'];
const MUTATION_SOURCE = 'StudyManager';

function copy(session) {
  return session ? { ...session } : session;
}

export function compareSessionsNewestFirst(a, b) {
  const byDate = String(b.date || '').localeCompare(String(a.date || ''));
  if (byDate !== 0) return byDate;
  const byCreated = Number(b.createdAt || 0) - Number(a.createdAt || 0);
  if (byCreated !== 0) return byCreated;
  const byUpdated = Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
  if (byUpdated !== 0) return byUpdated;
  return String(b.id || '').localeCompare(String(a.id || ''));
}

export function sortSessionsNewestFirst(sessions = []) {
  return [...sessions].sort(compareSessionsNewestFirst);
}

export class StudyManager {
  constructor(storage, { onChange = () => {}, now = () => Date.now(), idFactory = createUniqueId, today = todayISO } = {}) {
    if (!storage || typeof storage.load !== 'function' || typeof storage.save !== 'function') {
      throw new TypeError('StudyManager requires a StorageManager-compatible repository.');
    }
    this.storage = storage;
    this.onChange = typeof onChange === 'function' ? onChange : () => {};
    this.now = typeof now === 'function' ? now : () => Date.now();
    this.idFactory = typeof idFactory === 'function' ? idFactory : createUniqueId;
    this.today = typeof today === 'function' ? today : todayISO;
    this.source = MUTATION_SOURCE;
  }

  getAll() {
    const state = this.storage.load();
    return sortSessionsNewestFirst(Array.isArray(state.sessions) ? state.sessions : []).map(copy);
  }

  getSortedSessions() {
    return this.getAll();
  }

  getById(id) {
    const session = this.getAll().find((item) => item.id === id);
    return copy(session);
  }

  list() {
    return this.getAll();
  }

  createUniqueSessionId(existingIds = new Set()) {
    let id = this.idFactory();
    let attempts = 0;
    while ((!id || existingIds.has(id)) && attempts < 100) {
      id = this.idFactory();
      attempts += 1;
    }
    if (!id || existingIds.has(id)) id = `${id || 'session'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    return id;
  }

  _saveSessions(sessions) {
    const current = this.storage.load();
    const result = this.storage.save({ ...current, sessions });
    if (!result.ok) return { ok: false, errors: { storage: [result.error || 'Unable to save in browser storage.'] }, error: result.error || 'Unable to save in browser storage.' };
    return { ok: true, storageState: result.state };
  }

  add(input = {}) {
    const validation = validateSessionInput(input);
    if (!validation.ok) return { ok: false, errors: validation.errors, error: 'Please correct the highlighted fields.' };

    const currentSessions = Array.isArray(this.storage.load().sessions) ? this.storage.load().sessions : [];
    const existingIds = new Set(currentSessions.map((session) => session.id));
    const timestamp = this.now();
    const session = {
      id: this.createUniqueSessionId(existingIds),
      ...validation.value,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const saved = this._saveSessions([...currentSessions, session]);
    if (!saved.ok) return { ...saved, session: null };
    this.onChange({ type: 'add', session: copy(session), source: MUTATION_SOURCE });
    return { ok: true, errors: {}, session: copy(session) };
  }

  create(input = {}) {
    return this.add(input);
  }

  addSession(input = {}) {
    return this.add(input);
  }

  update(id, patch = {}) {
    if (typeof id !== 'string' || !id) return { ok: false, errors: { id: ['A valid session id is required.'] }, error: 'A valid session id is required.' };
    const currentSessions = Array.isArray(this.storage.load().sessions) ? this.storage.load().sessions : [];
    const index = currentSessions.findIndex((session) => session.id === id);
    if (index === -1) return { ok: false, errors: { id: ['Study session not found.'] }, error: 'Study session not found.' };

    const existing = currentSessions[index];
    const safePatch = patch && typeof patch === 'object' ? patch : {};
    const merged = { ...existing };
    for (const field of EDITABLE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(safePatch, field)) merged[field] = safePatch[field];
    }

    const validation = validateSessionInput(merged);
    if (!validation.ok) return { ok: false, errors: validation.errors, error: 'Please correct the highlighted fields.' };

    const updated = {
      ...existing,
      ...validation.value,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: this.now(),
    };
    const nextSessions = [...currentSessions];
    nextSessions[index] = updated;
    const saved = this._saveSessions(nextSessions);
    if (!saved.ok) return { ...saved, session: null };
    this.onChange({ type: 'update', session: copy(updated), previous: copy(existing), source: MUTATION_SOURCE });
    return { ok: true, errors: {}, session: copy(updated) };
  }

  edit(id, patch = {}) {
    return this.update(id, patch);
  }

  updateSession(id, patch = {}) {
    return this.update(id, patch);
  }

  remove(id) {
    if (typeof id !== 'string' || !id) return { ok: false, errors: { id: ['A valid session id is required.'] }, error: 'A valid session id is required.' };
    const currentSessions = Array.isArray(this.storage.load().sessions) ? this.storage.load().sessions : [];
    const removed = currentSessions.find((session) => session.id === id);
    if (!removed) return { ok: false, errors: { id: ['Study session not found.'] }, error: 'Study session not found.' };

    const saved = this._saveSessions(currentSessions.filter((session) => session.id !== id));
    if (!saved.ok) return { ...saved, session: null };
    this.onChange({ type: 'delete', session: copy(removed), source: MUTATION_SOURCE });
    return { ok: true, errors: {}, session: copy(removed) };
  }

  delete(id) {
    return this.remove(id);
  }

  removeSession(id) {
    return this.remove(id);
  }

  clear() {
    const currentSessions = this.storage.load().sessions || [];
    const saved = this._saveSessions([]);
    if (!saved.ok) return saved;
    this.onChange({ type: 'clear', count: currentSessions.length, source: MUTATION_SOURCE });
    return { ok: true };
  }
}

export { StudyManager as StudyManagerModule };
export { todayISO };
