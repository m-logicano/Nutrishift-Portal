import { AI_CONFIG } from '@/config/ai';
import { ProviderConfigError } from './ai.errors';

export function assertSafePathSegments(dotPath: string): readonly string[] {
  const segments = dotPath.split('.').filter(Boolean);
  for (const seg of segments) {
    if ((AI_CONFIG.forbiddenPathSegments as readonly string[]).includes(seg)) {
      throw new ProviderConfigError(`Prototype pollution segment "${seg}" is forbidden.`);
    }
  }
  return segments;
}

/**
 * Safely retrieves a nested value using dot-notation (supporting array indices)
 * while strictly blocking `__proto__`, `constructor`, and `prototype`.
 */
export function getByDotPath(source: unknown, dotPath: string): unknown {
  const segments = assertSafePathSegments(dotPath);
  let current: unknown = source;

  for (const seg of segments) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const idx = Number.parseInt(seg, 10);
      if (!Number.isInteger(idx) || idx < 0 || String(idx) !== seg) return undefined;
      current = current[idx];
      continue;
    }
    if (typeof current !== 'object') return undefined;
    const record = current as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(record, seg)) return undefined;
    current = record[seg];
  }

  return current;
}

/**
 * Safely assigns a nested property via dot-notation with prototype-pollution guards.
 */
export function setByDotPath(
  target: Record<string, unknown>,
  dotPath: string,
  value: unknown
): void {
  const segments = assertSafePathSegments(dotPath);
  if (segments.length === 0) {
    throw new ProviderConfigError('Target dotPath cannot be empty.');
  }

  let cursor: Record<string, unknown> = target;
  for (let idx = 0; idx < segments.length - 1; idx++) {
    const seg = segments[idx];
    const nextVal = Object.prototype.hasOwnProperty.call(cursor, seg) ? cursor[seg] : undefined;
    if (typeof nextVal !== 'object' || nextVal === null || Array.isArray(nextVal)) {
      Object.defineProperty(cursor, seg, {
        value: {},
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    cursor = cursor[seg] as Record<string, unknown>;
  }

  const leaf = segments[segments.length - 1];
  Object.defineProperty(cursor, leaf, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
}
