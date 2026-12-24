import { z } from 'zod';

const GOOGLE_DRIVE_ALLOWED_HOSTS = new Set([
  'drive.google.com',
  'drive.usercontent.google.com',
  'docs.google.com',
]);

const DRIVE_FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;
const DRIVE_PATH_ID_REGEX = /\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/;

const SafeHttpUrlSchema = z.string().trim().min(1).refine(
  (value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  },
  { message: 'URL must use http or https protocol.' }
);

/**
 * Extracts a Google Drive file ID from common share and download URL formats:
 * - https://drive.google.com/file/d/<ID>/view?usp=drive_link
 * - https://drive.google.com/file/u/0/d/<ID>/view
 * - https://drive.google.com/open?id=<ID>
 * - https://drive.google.com/uc?export=download&id=<ID>
 * - https://drive.usercontent.google.com/download?id=<ID>&export=download
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const parsed = parseSafeUrl(rawUrl);
  if (!parsed || !GOOGLE_DRIVE_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    return null;
  }

  const pathMatch = DRIVE_PATH_ID_REGEX.exec(parsed.pathname);
  if (pathMatch?.[1] && DRIVE_FILE_ID_PATTERN.test(pathMatch[1])) {
    return pathMatch[1];
  }

  const idParam = parsed.searchParams.get('id')?.trim();
  if (idParam && DRIVE_FILE_ID_PATTERN.test(idParam)) {
    return idParam;
  }

  return null;
}

/**
 * Converts Google Drive view/share links to direct auto-download URLs.
 * Passes non-Drive HTTP(S) URLs through unchanged and rejects unsafe protocols.
 */
export function toDirectDownloadUrl(rawUrl: string): string {
  const validated = SafeHttpUrlSchema.parse(rawUrl);
  const driveFileId = extractGoogleDriveFileId(validated);
  if (!driveFileId) {
    return validated;
  }
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveFileId)}`;
}

function parseSafeUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
