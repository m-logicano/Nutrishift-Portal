/**
 * Contract: Redis Sliding-Window Rate Limiter (Fail-Closed EC-002)
 * Must NEVER fall back to in-memory counters on Redis failure.
 */

export interface RateLimitResult {
  allowed: boolean;
  currentCount: number;
  limit: number;
  retryAfterSeconds: number;
}

export interface IRateLimiterService {
  /**
   * Atomically increments the 1-minute sliding window counter for an account.
   * Throws CommunicationRateLimitUnavailableError ('RATE_LIMITER_UNAVAILABLE') if Redis fails.
   */
  checkAndIncrement(accountId: string, rateLimitPerMinute: number): Promise<RateLimitResult>;

  /**
   * Clears active minute-window counter for the specified account.
   */
  resetLimit(accountId: string): Promise<void>;
}

export class CommunicationRateLimitError extends Error {
  public readonly code = 'RATE_LIMIT_EXCEEDED' as const;

  constructor(
    public readonly accountId: string,
    public readonly limit: number,
    public readonly retryAfterSeconds: number
  ) {
    super(
      `Rate limit exceeded for provider account "${accountId}": max ${limit} messages/minute. Retry after ${retryAfterSeconds}s.`
    );
    this.name = 'CommunicationRateLimitError';
  }
}

export class CommunicationRateLimitUnavailableError extends Error {
  public readonly code = 'RATE_LIMITER_UNAVAILABLE' as const;

  constructor(accountId: string, causeMessage: string) {
    super(
      `Fail-Closed Rate Limiter Unavailable for account "${accountId}": ${causeMessage}`
    );
    this.name = 'CommunicationRateLimitUnavailableError';
  }
}
