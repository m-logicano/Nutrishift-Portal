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

export class ConfigurationError extends Error {
  public readonly configKey: string;
  public readonly hint: string;

  constructor(configKey: string, hint: string) {
    super(`[Configuration Missing] ${configKey}: ${hint}`);
    this.name = 'ConfigurationError';
    this.configKey = configKey;
    this.hint = hint;
  }
}

export class SlotUnavailableError extends Error {
  constructor(public readonly requestedSlot: string) {
    super(`Slot ${requestedSlot} is no longer available. Please select another time.`);
    this.name = 'SlotUnavailableError';
  }
}

export class ServiceConfigurationError extends Error {
  constructor(public readonly itemId: string, reason: string) {
    super(`Service '${itemId}' is misconfigured: ${reason}`);
    this.name = 'ServiceConfigurationError';
  }
}


export class CatalogError extends Error {
  constructor(public readonly itemId: string, reason: string) {
    super(`[CatalogError] Service or Package '${itemId}': ${reason}`);
    this.name = 'CatalogError';
  }
}

export class PackageEntitlementError extends Error {
  constructor(
    public readonly entitlementId: string,
    public readonly serviceId: string,
    reason: string
  ) {
    super(`[PackageEntitlementError] Entitlement '${entitlementId}' for service '${serviceId}': ${reason}`);
    this.name = 'PackageEntitlementError';
  }
}
