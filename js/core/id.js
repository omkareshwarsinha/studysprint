let fallbackCounter = 0;

export function createUniqueId(prefix = 'session') {
  const cleanPrefix = typeof prefix === 'string' && prefix.trim() ? prefix.trim() : 'session';
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return `${cleanPrefix}_${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Fall through to a local non-cryptographic unique ID; IDs are not secrets.
  }
  fallbackCounter += 1;
  return `${cleanPrefix}_${Date.now().toString(36)}_${fallbackCounter.toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
