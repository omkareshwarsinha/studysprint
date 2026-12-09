export function memoryBackend(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
    clear() { data.clear(); },
    dump() { return Object.fromEntries(data); },
  };
}

let sessionCounter = 0;
export function makeSession(date, subject, minutes = 45, confidence = 3, overrides = {}) {
  sessionCounter += 1;
  return {
    id: `test_session_${sessionCounter}`,
    date,
    subject,
    topic: '',
    minutes,
    confidence,
    createdAt: sessionCounter,
    updatedAt: sessionCounter,
    ...overrides,
  };
}

export function resetSessionCounter() { sessionCounter = 0; }
