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

export class ConflictError extends AppError {
  constructor(message = 'Resource was modified concurrently by another actor') {
    super(message, 'CONFLICT', 409);
    this.name = 'ConflictError';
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

export interface AppointmentDurationPersistenceDetails {
  appointmentId: string;
  expectedDuration: number;
  actualNativeDuration: number | null;
  actualCustomDuration: number | null;
  rollbackSucceeded: boolean;
  remediationHint: string;
}

/**
 * Thrown when ERPNext persists a duration or snapshot incompatible with the booked visit,
 * triggering immediate compensatory cleanup before downstream side effects execute.
 */
export class AppointmentDurationPersistenceError extends AppError {
  public readonly appointmentId: string;
  public readonly expectedDuration: number;
  public readonly actualNativeDuration: number | null;
  public readonly actualCustomDuration: number | null;
  public readonly rollbackSucceeded: boolean;
  public readonly remediationHint: string;

  constructor(details: AppointmentDurationPersistenceDetails) {
    super(
      `[Duration Persistence Mismatch] Appointment '${details.appointmentId}' expected ${details.expectedDuration}m, got native=${details.actualNativeDuration ?? 'null'}m custom=${details.actualCustomDuration ?? 'null'}m (rollback=${details.rollbackSucceeded ? 'ok' : 'failed'}). ${details.remediationHint}`,
      'APPOINTMENT_DURATION_PERSISTENCE_ERROR',
      500,
      { ...details }
    );
    this.name = 'AppointmentDurationPersistenceError';
    this.appointmentId = details.appointmentId;
    this.expectedDuration = details.expectedDuration;
    this.actualNativeDuration = details.actualNativeDuration;
    this.actualCustomDuration = details.actualCustomDuration;
    this.rollbackSucceeded = details.rollbackSucceeded;
    this.remediationHint = details.remediationHint;
  }
}
