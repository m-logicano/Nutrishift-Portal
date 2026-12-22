import type { AdminUiLocale } from '@/config/locale';
import { getStorageCopy } from '@/copy/storage';
import { AuthenticationError, AuthorizationError } from '@/lib/errors';
import { InvalidFileSignatureError } from '@/lib/storage/magic-bytes';
import { StorageUpstreamError, UploadValidationError } from '../domain/storage.errors';

export interface MappedUploadError {
  readonly message: string;
  readonly statusCode: number;
  readonly code: string;
}

function isTimeoutError(err: unknown): boolean {
  if (err instanceof StorageUpstreamError && err.upstreamStatus === 504) {
    return true;
  }
  return err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
}

/**
 * Maps internal upload/storage errors into safe, localized user-facing messages and HTTP status codes
 * without leaking upstream ERPNext payloads or internal stack details.
 */
export function mapUploadError(
  err: unknown,
  locale: AdminUiLocale = 'ar',
  fallbackMessage?: string
): MappedUploadError {
  const copy = getStorageCopy(locale).errors;

  if (err instanceof UploadValidationError) {
    return { message: err.message, statusCode: err.statusCode, code: err.code };
  }
  if (err instanceof InvalidFileSignatureError) {
    return { message: err.message, statusCode: 400, code: 'INVALID_FILE_SIGNATURE' };
  }
  if (err instanceof AuthenticationError) {
    return { message: copy.unauthorized, statusCode: 401, code: 'UNAUTHORIZED' };
  }
  if (err instanceof AuthorizationError) {
    return { message: copy.forbidden, statusCode: 403, code: 'FORBIDDEN' };
  }
  if (isTimeoutError(err)) {
    return { message: copy.uploadTimeout, statusCode: 504, code: 'UPLOAD_TIMEOUT' };
  }
  if (err instanceof StorageUpstreamError) {
    return { message: copy.upstreamStorageError, statusCode: 502, code: 'UPSTREAM_STORAGE_ERROR' };
  }

  return {
    message: fallbackMessage || copy.uploadFailed,
    statusCode: 500,
    code: 'UPLOAD_FAILED',
  };
}
