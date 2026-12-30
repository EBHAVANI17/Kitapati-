/** Small JSON wrapper round localStorage that never throws (private windows, full storage). */
const listeners = new Set<(key: string) => void>();
export const store = {
  /** Hears about every saved key; the online copy uses this to know when to sync. */
  watch(fn: (key: string) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  get<T = any>(key: string): T | null { try { return JSON.parse(localStorage.getItem('mitti.' + key) ?? 'null') as T | null; } catch { return null; } },
  set(key: string, value: unknown) { try { localStorage.setItem('mitti.' + key, JSON.stringify(value)); } catch { /* the game plays on without saving */ } listeners.forEach(fn => fn(key)); },
};
