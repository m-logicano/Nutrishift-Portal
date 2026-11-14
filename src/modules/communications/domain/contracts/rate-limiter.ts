export class CommunicationRateLimitError extends Error {
  readonly code = 'RATE_LIMIT_EXCEEDED' as const;
  readonly retryAfterSeconds: number;

  constructor(providerAccountId: string, limitPerMinute: number, retryAfterSeconds: number) {
    super(
      `Rate limit exceeded for provider account ${providerAccountId}. Limit: ${limitPerMinute}/min. Retry after: ${retryAfterSeconds}s`
    );
    this.name = 'CommunicationRateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class CommunicationRateLimitUnavailableError extends Error {
  readonly code = 'RATE_LIMITER_UNAVAILABLE' as const;

  constructor(message: string) {
    super(message);
    this.name = 'CommunicationRateLimitUnavailableError';
  }
}

export interface RateLimitCheckResult {
  allowed: boolean;
  currentCount: number;
  limit: number;
  retryAfterSeconds?: number;
}

export interface IRateLimiterService {
  checkAndIncrement(
    providerAccountId: string,
    limitPerMinute: number
  ): Promise<RateLimitCheckResult>;

  resetLimit(providerAccountId: string): Promise<void>;
}
