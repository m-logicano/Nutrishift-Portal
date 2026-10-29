/**
 * Centralized Application Error Classes for Nutrishift Portal
 */

export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 'AUTH_REQUIRED', 401);
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Insufficient permissions for this clinical resource') {
    super(message, 'FORBIDDEN', 403);
  }
}

export class RateLimitError extends AppError {
  constructor(public retryAfterSeconds: number, message = 'Rate limit quota exceeded') {
    super(message, 'RATE_LIMITED', 429, { retryAfterSeconds });
  }
}

export class ExternalServiceError extends AppError {
  constructor(service: string, originalError?: unknown) {
    super(`${service} service unavailable`, 'EXTERNAL_SERVICE_ERROR', 502, {
      service,
      originalError: originalError instanceof Error ? originalError.message : String(originalError),
    });
  }
}
