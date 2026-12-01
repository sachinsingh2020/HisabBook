const memoryCache = new Map<string, { data: unknown; ts: number }>();
const PREFIX = "hb_cache_v1_";

export function getCached<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem) return mem.data as T;

  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw) {
        const parsed = JSON.parse(raw) as { data: T; ts: number };
        memoryCache.set(key, parsed);
        return parsed.data;
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

export function setCached<T>(key: string, data: T): void {
  const entry = { data, ts: Date.now() };
  memoryCache.set(key, entry);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(entry));
    } catch {
      // ignore quota errors
    }
  }
}

export function invalidateCache(keys?: string[]): void {
  if (!keys) {
    memoryCache.clear();
    if (typeof window !== "undefined") {
      try {
        Object.keys(localStorage)
          .filter((k) => k.startsWith(PREFIX))
          .forEach((k) => localStorage.removeItem(k));
      } catch {
        // ignore
      }
    }
    return;
  }

  for (const k of keys) {
    memoryCache.delete(k);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(PREFIX + k);
      } catch {
        // ignore
      }
    }
  }
}
