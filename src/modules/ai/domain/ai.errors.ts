/**
 * Explicit typed error hierarchy for Dynamic AI Platform (Constitution Principle I: Fail Loud).
 */

export class ProviderConfigError extends Error {
  readonly code = 'PROVIDER_CONFIG_ERROR' as const;

  constructor(message: string) {
    super(message);
    this.name = 'ProviderConfigError';
  }
}

export class AccountAuthorizationError extends Error {
  readonly code = 'ACCOUNT_AUTHORIZATION_ERROR' as const;

  constructor(message: string) {
    super(message);
    this.name = 'AccountAuthorizationError';
  }
}

export class AccountQuotaExceededError extends Error {
  readonly code = 'ACCOUNT_QUOTA_EXCEEDED' as const;

  constructor(message: string) {
    super(message);
    this.name = 'AccountQuotaExceededError';
  }
}

export class SchemaValidationError extends Error {
  readonly code = 'SCHEMA_VALIDATION_ERROR' as const;

  constructor(message: string) {
    super(message);
    this.name = 'SchemaValidationError';
  }
}

export class ProtocolExecutionError extends Error {
  readonly code = 'PROTOCOL_EXECUTION_ERROR' as const;
  readonly httpStatus: number | null;
  readonly isRateLimit: boolean;
  readonly isTransient: boolean;
  readonly isAuthError: boolean;

  constructor(
    message: string,
    options?: {
      readonly httpStatus?: number | null;
      readonly isRateLimit?: boolean;
      readonly isTransient?: boolean;
      readonly isAuthError?: boolean;
      readonly cause?: unknown;
    }
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'ProtocolExecutionError';
    this.httpStatus = options?.httpStatus ?? null;
    this.isRateLimit = Boolean(options?.isRateLimit || options?.httpStatus === 429);
    this.isAuthError = Boolean(
      options?.isAuthError || options?.httpStatus === 401 || options?.httpStatus === 403
    );
    this.isTransient = Boolean(options?.isTransient);
  }
}
