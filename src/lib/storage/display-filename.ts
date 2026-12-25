import { STORAGE_CONFIG } from '@/config/storage';

/**
 * Extracts the final filename segment while stripping both Unix (`/`) and Windows (`\`) paths.
 */
export function extractFileBasename(rawFileName: string): string {
  const normalized = (rawFileName || STORAGE_CONFIG.FILENAME.DEFAULT_NAME).trim();
  if (!normalized) {
    return STORAGE_CONFIG.FILENAME.DEFAULT_NAME;
  }
  const parts = normalized.split(/[\\/]/);
  const last = parts[parts.length - 1]?.trim();
  return last || STORAGE_CONFIG.FILENAME.DEFAULT_NAME;
}

function splitNameExtension(fileName: string): { readonly stem: string; readonly ext: string } {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === fileName.length - 1) {
    return { stem: fileName, ext: '' };
  }
  return {
    stem: fileName.slice(0, dotIdx),
    ext: fileName.slice(dotIdx).toLowerCase(),
  };
}

/**
 * Splits a raw filename into a clean editable base title and lowercase extension (browser- & server-safe).
 */
export function splitFileTitleAndExtension(
  rawFileName: string,
  mimeType?: string
): {
  readonly displayTitle: string;
  readonly extension: string;
} {
  const cleanName = extractFileBasename(rawFileName);
  const { stem, ext } = splitNameExtension(cleanName);
  const mimeFallbackExt =
    mimeType && mimeType in STORAGE_CONFIG.MIME_TO_EXTENSION
      ? STORAGE_CONFIG.MIME_TO_EXTENSION[
          mimeType as keyof typeof STORAGE_CONFIG.MIME_TO_EXTENSION
        ]
      : undefined;

  return {
    displayTitle: (stem.trim() || STORAGE_CONFIG.FILENAME.FALLBACK_BASE_NAME).slice(
      0,
      STORAGE_CONFIG.FILENAME.MAX_DISPLAY_TITLE_LENGTH
    ),
    extension: ext || mimeFallbackExt || STORAGE_CONFIG.FILENAME.DEFAULT_EXTENSION,
  };
}

/**
 * Recombines an edited title with the original extension without duplicating extensions.
 */
export function buildDisplayFileName(displayTitle: string, extension: string): string {
  const cleaned = extractFileBasename(displayTitle.trim());
  const normalizedExt = extension.startsWith('.')
    ? extension.toLowerCase()
    : `.${extension.toLowerCase()}`;

  if (!displayTitle.trim()) {
    return `${STORAGE_CONFIG.FILENAME.FALLBACK_BASE_NAME}${normalizedExt}`;
  }

  const { ext } = splitNameExtension(cleaned);
  if (ext === normalizedExt) {
    return cleaned;
  }
  return `${cleaned}${normalizedExt}`;
}
