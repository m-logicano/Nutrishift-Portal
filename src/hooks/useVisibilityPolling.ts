'use client';

import { useEffect, useRef } from 'react';

const DEFAULT_MAX_BACKOFF_MS = 120_000;
const DEFAULT_JITTER_RATIO = 0.1;

/**
 * Thrown by polling callbacks when retrying is futile (for example HTTP 401 or 403).
 * Stops the polling loop permanently until the hook's `enabled` or `intervalMs` changes.
 */
export class PollingStopError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'PollingStopError';
  }
}

export interface UseVisibilityPollingOptions {
  /** Enables or pauses polling cleanly. */
  readonly enabled: boolean;
  /** Base delay between completed polls in milliseconds. */
  readonly intervalMs: number;
  /** Upper bound for exponential backoff after transient errors. */
  readonly maxBackoffMs?: number;
  /** Fractional jitter applied to scheduled delays (e.g. 0.1 = ±10%). */
  readonly jitterRatio?: number;
  /** Whether to trigger one poll immediately upon mount/enable when visible. */
  readonly immediate?: boolean;
  /** Context label used in structured error logs. */
  readonly label: string;
  /** Async poll callback receiving an AbortSignal cancelled on hide or unmount. */
  readonly onPoll: (signal: AbortSignal) => Promise<void>;
  /** Optional hook for surfacing non-abort poll errors in UI state. */
  readonly onError?: (error: unknown) => void;
}

function isTabVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState === 'visible';
}

function computeNextDelayMs(
  baseMs: number,
  failures: number,
  maxBackoffMs: number,
  jitterRatio: number
): number {
  const backoff = Math.min(baseMs * 2 ** failures, Math.max(baseMs, maxBackoffMs));
  const clampedJitter = Math.min(Math.max(jitterRatio, 0), 0.5);
  const multiplier = 1 + (Math.random() * 2 - 1) * clampedJitter;
  return Math.max(0, Math.round(backoff * multiplier));
}

function isAbortError(error: unknown, signal: AbortSignal): boolean {
  if (signal.aborted) return true;
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Reusable visibility-aware HTTP polling hook built for serverless deployments.
 *
 * Uses chained `setTimeout` scheduling (never `setInterval`) to guarantee zero overlapping
 * requests, pauses and aborts in-flight fetches when the tab is hidden, runs one catch-up
 * poll on focus return, applies bounded exponential backoff with jitter, and stops cleanly
 * on terminal auth failures (`PollingStopError`).
 */
export function useVisibilityPolling(options: UseVisibilityPollingOptions): void {
  const {
    enabled,
    intervalMs,
    maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
    jitterRatio = DEFAULT_JITTER_RATIO,
    immediate = false,
    label,
  } = options;

  const onPollRef = useRef(options.onPoll);
  const onErrorRef = useRef(options.onError);

  useEffect(() => {
    onPollRef.current = options.onPoll;
    onErrorRef.current = options.onError;
  }, [options.onPoll, options.onError]);

  useEffect(() => {
    if (!enabled || intervalMs <= 0 || typeof document === 'undefined') {
      return;
    }

    let isDisposed = false;
    let isStopped = false;
    let inFlight = false;
    let failureCount = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;

    const clearScheduled = (): void => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const abortInFlight = (): void => {
      if (activeController) {
        activeController.abort();
        activeController = null;
      }
    };

    const scheduleNext = (): void => {
      clearScheduled();
      if (isDisposed || isStopped || !isTabVisible()) {
        return;
      }
      const delay = computeNextDelayMs(intervalMs, failureCount, maxBackoffMs, jitterRatio);
      timeoutId = setTimeout(() => {
        timeoutId = null;
        void executePoll();
      }, delay);
    };

    const handlePollFailure = (error: unknown, controller: AbortController): void => {
      if (isAbortError(error, controller.signal) || isDisposed) {
        return;
      }
      if (error instanceof PollingStopError) {
        isStopped = true;
        clearScheduled();
        console.warn(`[useVisibilityPolling:${label}] Stopped (${error.status}): ${error.message}`);
        onErrorRef.current?.(error);
        return;
      }
      failureCount += 1;
      console.error(`[useVisibilityPolling:${label}] Poll failed (attempt ${failureCount}):`, error);
      onErrorRef.current?.(error);
    };

    const executePoll = async (): Promise<void> => {
      if (isDisposed || isStopped || inFlight || !isTabVisible()) {
        return;
      }
      inFlight = true;
      const controller = new AbortController();
      activeController = controller;

      try {
        await onPollRef.current(controller.signal);
        if (!controller.signal.aborted) {
          failureCount = 0;
        }
      } catch (error) {
        handlePollFailure(error, controller);
      } finally {
        inFlight = false;
        if (activeController === controller) {
          activeController = null;
        }
        scheduleNext();
      }
    };

    const handleVisibilityChange = (): void => {
      if (isTabVisible()) {
        clearScheduled();
        void executePoll();
        return;
      }
      clearScheduled();
      abortInFlight();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (immediate && isTabVisible()) {
      void executePoll();
    } else if (isTabVisible()) {
      scheduleNext();
    }

    return () => {
      isDisposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearScheduled();
      abortInFlight();
    };
  }, [enabled, intervalMs, maxBackoffMs, jitterRatio, immediate, label]);
}
