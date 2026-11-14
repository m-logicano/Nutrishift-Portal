/**
 * Pure Arabic Name Normalizer Utility
 * Normalizes Egyptian Arabic orthographic variations for deterministic patient matching.
 */

export function normalizeArabicText(text: string): string {
  if (!text) return '';

  return (
    text
      // 1. Remove diacritics / Tashkeel
      .replace(/[\u064B-\u065F\u0670]/g, '')
      // 2. Remove Tatweel / Kashida
      .replace(/\u0640/g, '')
      // 3. Normalize Alef variants (أ / إ / آ / ٱ) -> ا
      .replace(/[أإآٱ]/g, 'ا')
      // 4. Normalize Taa Marbuta (ة) -> ه
      .replace(/ة/g, 'ه')
      // 5. Normalize Alef Maqsura (ى) -> ي
      .replace(/ى/g, 'ي')
      // 6. Trim and collapse multiple whitespace
      .trim()
      .replace(/\s+/g, ' ')
  );
}

/**
 * Extracts and normalizes the first name from a full name string
 */
export function extractNormalizedFirstName(fullName: string): string {
  const normalized = normalizeArabicText(fullName);
  const parts = normalized.split(' ');
  return parts[0] || '';
}

/**
 * Compares two Arabic names checking if their normalized first names match
 */
export function areFirstNamesMatching(nameA: string, nameB: string): boolean {
  const firstA = extractNormalizedFirstName(nameA);
  const firstB = extractNormalizedFirstName(nameB);

  if (!firstA || !firstB) return false;
  return firstA.toLowerCase() === firstB.toLowerCase();
}
