/**
 * Resilient JSON Sanitization Service: sanitize-recall-json.service.ts
 * Feature 085: Multi-Scope Food Recall System
 *
 * Repairs common LLM and webhook payload glitches (control chars, missing commas in arrays)
 * and normalizes encoding without silent data swallowing.
 */

export type SanitizeRecallJsonResult<T = unknown> =
  | {
      ok: true;
      data: T;
      repairsApplied: string[];
      wasRepaired: boolean;
    }
  | {
      ok: false;
      error: string;
      rawSnippet: string;
    };

export function sanitizeAndParseRecallJson<T = unknown>(
  input: string | unknown
): SanitizeRecallJsonResult<T> {
  if (typeof input !== 'string') {
    if (input && typeof input === 'object') {
      return {
        ok: true,
        data: input as T,
        repairsApplied: [],
        wasRepaired: false,
      };
    }
    return {
      ok: false,
      error: 'Input is neither a string nor a valid JSON object',
      rawSnippet: String(input).slice(0, 100),
    };
  }

  // Pass 1: Try pristine parse
  try {
    const parsed = JSON.parse(input) as T;
    return {
      ok: true,
      data: parsed,
      repairsApplied: [],
      wasRepaired: false,
    };
  } catch {
    // Proceed to repair passes
  }

  let text = input;
  const repairsApplied: string[] = [];

  // Repair 1: Strip non-printable ASCII control characters (preserving \t, \n, \r)
  const stripped = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  if (stripped !== text) {
    text = stripped;
    repairsApplied.push('stripped_control_characters');
  }

  // Repair 2: Insert missing commas between JSON objects: } { -> }, {
  const repairedObjectCommas = text.replace(/\}\s*\{/g, '},{');
  if (repairedObjectCommas !== text) {
    text = repairedObjectCommas;
    repairsApplied.push('repaired_missing_commas');
  }

  // Repair 3: Insert missing commas between closing brace and property key: } "prop" -> }, "prop"
  const repairedPropertyCommas = text.replace(/\}\s*"/g, '},"');
  if (repairedPropertyCommas !== text) {
    text = repairedPropertyCommas;
    if (!repairsApplied.includes('repaired_missing_commas')) {
      repairsApplied.push('repaired_missing_commas');
    }
  }

  // Repair 4: Insert missing commas between closing bracket and property key: ] "prop" -> ], "prop"
  const repairedArrayPropertyCommas = text.replace(/\]\s*"/g, '],"');
  if (repairedArrayPropertyCommas !== text) {
    text = repairedArrayPropertyCommas;
    if (!repairsApplied.includes('repaired_missing_commas')) {
      repairsApplied.push('repaired_missing_commas');
    }
  }

  // Pass 2: Try parse on repaired string
  try {
    const parsed = JSON.parse(text) as T;
    return {
      ok: true,
      data: parsed,
      repairsApplied,
      wasRepaired: true,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: `Failed to parse JSON even after sanitization: ${message}`,
      rawSnippet: text.slice(0, 200),
    };
  }
}
