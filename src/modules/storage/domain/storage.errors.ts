import { AppError, AuthenticationError, AuthorizationError, ExternalServiceError } from '@/lib/errors';

/**
 * Raised when client upload input fails validation (empty buffer, size limit, or bad metadata).
 */
export class UploadValidationError extends AppError {
  constructor(
    message: string,
    code: string,
    statusCode: 400 | 403 | 413 = 400
  ) {
    super(message, code, statusCode);
    this.name = 'UploadValidationError';
  }
}

/**
 * Raised when file stream/metadata access lacks an authenticated actor.
 */
export class FileAccessUnauthorizedError extends AuthenticationError {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'FileAccessUnauthorizedError';
  }
}

/**
 * Raised when an authenticated actor lacks ownership, role, or download permissions for a file.
 */
export class FileAccessForbiddenError extends AuthorizationError {
  constructor(message = 'Forbidden: Access denied to this file.') {
    super(message);
    this.name = 'FileAccessForbiddenError';
  }
}

/**
 * Raised when a requested File document does not exist in storage metadata.
 */
export class FileNotFoundError extends AppError {
  constructor(message = 'File not found.') {
    super(message, 'FILE_NOT_FOUND', 404);
    this.name = 'FileNotFoundError';
  }
}

/**
 * Raised when an upstream storage backend (e.g. ERPNext) fails with a non-404 error or invalid payload.
 */
export class StorageUpstreamError extends ExternalServiceError {
  public readonly upstreamStatus?: number;
  public readonly details?: unknown;

  constructor(
    service: string,
    message: string,
    upstreamStatus?: number,
    details?: unknown
  ) {
    super(service, message);
    this.name = 'StorageUpstreamError';
    this.message = message;
    this.upstreamStatus = upstreamStatus;
    this.details = details;
  }
}

/**
 * Raised when a storage governance method is explicitly unimplemented rather than silently returning success.
 */
export class StorageOperationNotImplementedError extends AppError {
  constructor(operation: string, reason: string) {
    super(`[NotImplemented] ${operation}: ${reason}`, 'NOT_IMPLEMENTED', 501);
    this.name = 'StorageOperationNotImplementedError';
  }
}
