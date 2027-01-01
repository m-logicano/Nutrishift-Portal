import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const effectCleanups: Array<() => void> = [];
const mockRefs: Array<{ current: unknown }> = [];

vi.mock('react', () => ({
  useRef: (initial: unknown) => {
    const ref = { current: initial };
    mockRefs.push(ref);
    return ref;
  },
  useEffect: (fn: () => void | (() => void)) => {
    const cleanup = fn();
    if (typeof cleanup === 'function') {
      effectCleanups.push(cleanup);
    }
  },
}));

import {
  PollingStopError,
  useVisibilityPolling,
} from '../useVisibilityPolling';

type VisibilityListener = () => void;

function createFakeDocument(initialState: 'visible' | 'hidden' = 'visible') {
  const listeners = new Set<VisibilityListener>();
  let state: 'visible' | 'hidden' = initialState;

  return {
    get visibilityState() {
      return state;
    },
    addEventListener(event: string, cb: VisibilityListener) {
      if (event === 'visibilitychange') listeners.add(cb);
    },
    removeEventListener(event: string, cb: VisibilityListener) {
      if (event === 'visibilitychange') listeners.delete(cb);
    },
    setVisibility(next: 'visible' | 'hidden') {
      state = next;
      for (const cb of listeners) cb();
    },
    get listenerCount() {
      return listeners.size;
    },
  };
}

function unmount() {
  while (effectCleanups.length > 0) {
    effectCleanups.pop()?.();
  }
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('useVisibilityPolling', () => {
  const originalDocument = globalThis.document;
  let fakeDoc: ReturnType<typeof createFakeDocument>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // zero jitter for deterministic assertions
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fakeDoc = createFakeDocument('visible');
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: fakeDoc,
    });
    mockRefs.length = 0;
  });

  afterEach(() => {
    unmount();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument,
    });
  });

  it('polls immediately when immediate=true and chains next poll via setTimeout', async () => {
    const onPoll = vi.fn().mockResolvedValue(undefined);

    useVisibilityPolling({
      enabled: true,
      intervalMs: 10_000,
      jitterRatio: 0,
      immediate: true,
      label: 'test-immediate',
      onPoll,
    });

    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(9_999);
    expect(onPoll).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(2);
  });

  it('waits one interval before first poll when immediate=false', async () => {
    const onPoll = vi.fn().mockResolvedValue(undefined);

    useVisibilityPolling({
      enabled: true,
      intervalMs: 5_000,
      jitterRatio: 0,
      immediate: false,
      label: 'test-delayed',
      onPoll,
    });

    await flushMicrotasks();
    expect(onPoll).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(5_000);
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(1);
  });

  it('never overlaps requests while a poll is still in flight', async () => {
    const capture: { resolveFirst: (() => void) | null } = { resolveFirst: null };
    const onPoll = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          capture.resolveFirst = resolve;
        })
    );

    useVisibilityPolling({
      enabled: true,
      intervalMs: 5_000,
      jitterRatio: 0,
      immediate: true,
      label: 'test-overlap',
      onPoll,
    });

    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(onPoll).toHaveBeenCalledTimes(1);

    capture.resolveFirst?.();
    await flushMicrotasks();

    await vi.advanceTimersByTimeAsync(5_000);
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(2);
  });

  it('aborts in-flight poll when hidden and catches up immediately when visible again', async () => {
    const capture: { lastSignal: AbortSignal | null } = { lastSignal: null };
    const onPoll = vi.fn().mockImplementation(
      (signal: AbortSignal) =>
        new Promise<void>((_resolve, reject) => {
          capture.lastSignal = signal;
          signal.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        })
    );

    useVisibilityPolling({
      enabled: true,
      intervalMs: 10_000,
      jitterRatio: 0,
      immediate: true,
      label: 'test-visibility',
      onPoll,
    });

    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(1);
    expect(capture.lastSignal?.aborted).toBe(false);

    fakeDoc.setVisibility('hidden');
    expect(capture.lastSignal?.aborted).toBe(true);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(onPoll).toHaveBeenCalledTimes(1);

    fakeDoc.setVisibility('visible');
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(2);
  });

  it('applies bounded exponential backoff on transient failures and resets on success', async () => {
    const onPoll = vi
      .fn()
      .mockRejectedValueOnce(new Error('HTTP 500'))
      .mockRejectedValueOnce(new Error('HTTP 502'))
      .mockResolvedValue(undefined);

    useVisibilityPolling({
      enabled: true,
      intervalMs: 10_000,
      maxBackoffMs: 30_000,
      jitterRatio: 0,
      immediate: true,
      label: 'test-backoff',
      onPoll,
    });

    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(1);

    // After 1st failure: 10_000 * 2^1 = 20_000ms
    await vi.advanceTimersByTimeAsync(19_999);
    expect(onPoll).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(2);

    // After 2nd failure: min(10_000 * 2^2, 30_000) = 30_000ms
    await vi.advanceTimersByTimeAsync(29_999);
    expect(onPoll).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(3);

    // After success: resets back to base 10_000ms
    await vi.advanceTimersByTimeAsync(10_000);
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(4);
  });

  it('stops permanently when PollingStopError is thrown (401/403)', async () => {
    const onError = vi.fn();
    const onPoll = vi.fn().mockRejectedValue(new PollingStopError('Unauthorized', 401));

    useVisibilityPolling({
      enabled: true,
      intervalMs: 5_000,
      jitterRatio: 0,
      immediate: true,
      label: 'test-stop',
      onPoll,
      onError,
    });

    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(120_000);
    expect(onPoll).toHaveBeenCalledTimes(1);

    fakeDoc.setVisibility('hidden');
    fakeDoc.setVisibility('visible');
    await flushMicrotasks();
    expect(onPoll).toHaveBeenCalledTimes(1);
  });

  it('removes listeners and aborts pending work on unmount', async () => {
    const onPoll = vi.fn().mockResolvedValue(undefined);

    useVisibilityPolling({
      enabled: true,
      intervalMs: 5_000,
      jitterRatio: 0,
      immediate: false,
      label: 'test-cleanup',
      onPoll,
    });

    expect(fakeDoc.listenerCount).toBe(1);
    unmount();
    expect(fakeDoc.listenerCount).toBe(0);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(onPoll).not.toHaveBeenCalled();
  });
});
