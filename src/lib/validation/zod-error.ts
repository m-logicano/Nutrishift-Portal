import { z } from 'zod';

/**
 * Formats a ZodError (or unknown error) into a clean, human-readable Arabic string.
 * Prevents raw JSON strings (e.g. `[{ origin: "string", code: "invalid_format", ... }]`)
 * from leaking to user-facing interfaces.
 */
export function formatZodError(error: unknown, fallbackMessage = 'البيانات المدخلة غير صحيحة'): string {
  if (error instanceof z.ZodError) {
    if (error.issues.length === 0) {
      return fallbackMessage;
    }
    // Return unique messages joined by Arabic comma
    const messages = Array.from(new Set(error.issues.map((i) => i.message).filter(Boolean)));
    return messages.length > 0 ? messages.join('، ') : fallbackMessage;
  }

  if (error instanceof Error) {
    // If the error message itself is a serialized JSON array of issues (e.g. from error.message of ZodError), parse it
    const trimmed = error.message.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0]?.message === 'string') {
          const messages = Array.from(
            new Set(parsed.map((item: { message?: string }) => item.message).filter(Boolean) as string[])
          );
          if (messages.length > 0) {
            return messages.join('، ');
          }
        }
      } catch {
        // Fall back to original message if not valid JSON
      }
    }
    return error.message;
  }

  return fallbackMessage;
}

/**
 * Extracts a map of top-level field names to their localized validation error message.
 * Useful for binding server-side validation rejections back into form fields.
 */
export function extractZodFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof z.ZodError)) {
    return {};
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const fieldName = issue.path[0];
    if (fieldName !== undefined && typeof fieldName === 'string') {
      if (!fieldErrors[fieldName]) {
        fieldErrors[fieldName] = issue.message;
      }
    }
  }

  return fieldErrors;
}
