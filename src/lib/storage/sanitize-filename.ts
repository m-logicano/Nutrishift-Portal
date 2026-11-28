import path from 'path';
import crypto from 'crypto';
import { STORAGE_CONFIG } from '@/config/storage';

export interface SanitizedFilenameResult {
  storageFileName: string;
  displayFileName: string;
  extension: string;
}

/**
 * Generates a collision-resistant safe ASCII storage filename
 * while preserving a path-safe UTF-8 title for UI display.
 */
export function sanitizeFileName(rawFileName: string): SanitizedFilenameResult {
  const safeBaseInput = path.basename((rawFileName || STORAGE_CONFIG.FILENAME.DEFAULT_NAME).trim());
  const normalized = safeBaseInput || STORAGE_CONFIG.FILENAME.DEFAULT_NAME;
  const rawExt = path.extname(normalized).toLowerCase();
  const ext = rawExt || STORAGE_CONFIG.FILENAME.DEFAULT_EXTENSION;
  const baseName = path.basename(normalized, rawExt);

  const asciiBase =
    baseName
      .replace(/[^\w.-]/g, '_')
      .replace(/\.{2,}/g, '_')
      .replace(/_+/g, '_')
      .slice(0, STORAGE_CONFIG.FILENAME.MAX_BASE_LENGTH) ||
    STORAGE_CONFIG.FILENAME.FALLBACK_BASE_NAME;

  const timestamp = Date.now();
  const randomSuffix = crypto.randomBytes(STORAGE_CONFIG.FILENAME.RANDOM_BYTES).toString('hex');
  const storageFileName = `${asciiBase}_${timestamp}_${randomSuffix}${ext}`;

  return {
    storageFileName,
    displayFileName: normalized,
    extension: ext,
  };
}
