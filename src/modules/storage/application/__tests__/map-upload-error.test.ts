import { describe, it, expect } from 'vitest';
import { STORAGE_COPY } from '@/copy/storage';
import { AuthenticationError, AuthorizationError } from '@/lib/errors';
import { InvalidFileSignatureError } from '@/lib/storage/magic-bytes';
import { StorageUpstreamError, UploadValidationError } from '../../domain/storage.errors';
import { ERPNextStorageError } from '../../infrastructure/erpnext-storage.provider';
import { mapUploadError } from '../map-upload-error';

describe('mapUploadError', () => {
  it('preserves UploadValidationError message, code, and status', () => {
    const err = new UploadValidationError('File too large', 'FILE_TOO_LARGE', 413);
    expect(mapUploadError(err, 'en')).toEqual({
      message: 'File too large',
      statusCode: 413,
      code: 'FILE_TOO_LARGE',
    });
  });

  it('maps InvalidFileSignatureError to 400', () => {
    const err = new InvalidFileSignatureError('Corrupted file');
    expect(mapUploadError(err, 'en')).toEqual({
      message: 'Corrupted file',
      statusCode: 400,
      code: 'INVALID_FILE_SIGNATURE',
    });
  });

  it('maps AuthenticationError and AuthorizationError to 401 and 403', () => {
    expect(mapUploadError(new AuthenticationError('No session'), 'en')).toEqual({
      message: STORAGE_COPY.en.errors.unauthorized,
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
    expect(mapUploadError(new AuthorizationError('Denied'), 'ar')).toEqual({
      message: STORAGE_COPY.ar.errors.forbidden,
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  });

  it('maps 504 ERPNextStorageError and raw TimeoutError to localized 504 uploadTimeout', () => {
    const erpTimeout = new ERPNextStorageError('ERPNext upload timed out after 108000ms', 504);
    expect(mapUploadError(erpTimeout, 'ar')).toEqual({
      message: STORAGE_COPY.ar.errors.uploadTimeout,
      statusCode: 504,
      code: 'UPLOAD_TIMEOUT',
    });

    const rawTimeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    expect(mapUploadError(rawTimeout, 'en')).toEqual({
      message: STORAGE_COPY.en.errors.uploadTimeout,
      statusCode: 504,
      code: 'UPLOAD_TIMEOUT',
    });
  });

  it('maps non-timeout StorageUpstreamError to 502 without leaking upstream internals', () => {
    const upstreamErr = new StorageUpstreamError(
      'ERPNextStorage',
      'ERPNext upload failed with HTTP 500: Traceback secret token',
      500
    );
    const mapped = mapUploadError(upstreamErr, 'en');
    expect(mapped).toEqual({
      message: STORAGE_COPY.en.errors.upstreamStorageError,
      statusCode: 502,
      code: 'UPSTREAM_STORAGE_ERROR',
    });
    expect(mapped.message).not.toContain('Traceback');
  });

  it('maps unknown internal errors to 500 generic message without leaking internals', () => {
    const mapped = mapUploadError(new Error('SQL constraint violation on internal_table'), 'en');
    expect(mapped).toEqual({
      message: STORAGE_COPY.en.errors.uploadFailed,
      statusCode: 500,
      code: 'UPLOAD_FAILED',
    });
    expect(mapped.message).not.toContain('SQL');
  });
});
