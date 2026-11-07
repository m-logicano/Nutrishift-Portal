import path from 'path';
import crypto from 'crypto';

export interface SanitizedFilenameResult {
  storageFileName: string;
  displayFileName: string;
  extension: string;
}

/**
 * Generates a collision-resistant safe ASCII storage filename
 * while preserving the original UTF-8 (Arabic) title for UI display.
 */
export function sanitizeFileName(rawFileName: string): SanitizedFilenameResult {
  const normalized = (rawFileName || 'document.pdf').trim();
  const ext = path.extname(normalized).toLowerCase() || '.pdf';
  const baseName = path.basename(normalized, ext);

  // Safe ASCII slug for physical storage: keep only alphanumeric, hyphens, and underscores
  const asciiBase = baseName
    .replace(/[^\w.-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 40) || 'doc';

  const timestamp = Date.now();
  const randomSuffix = crypto.randomBytes(4).toString('hex');
  const storageFileName = `${asciiBase}_${timestamp}_${randomSuffix}${ext}`;

  return {
    storageFileName,
    displayFileName: normalized,
    extension: ext,
  };
}
