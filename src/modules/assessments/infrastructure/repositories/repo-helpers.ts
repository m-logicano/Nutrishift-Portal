export function parseJsonColumn<T>(raw: string | T | null | undefined, fallback: T): T {
  if (raw === null || raw === undefined) {
    return fallback;
  }
  if (typeof raw === 'string') {
    if (!raw.trim()) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  }
  return raw;
}
