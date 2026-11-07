/**
 * Queue Display & TV Signage Configuration Constants
 * Path: src/config/queue-display.ts
 */

export const QUEUE_DISPLAY_CONFIG = {
  // Polling & sync
  pollingIntervalMs: 5000,
  staleDataWarningThresholdMs: 30000,

  // Clinical timezone & locale
  clinicTimezone: 'Africa/Cairo',
  locale: 'ar-EG',

  // Benchmarks
  targetConsultationMinutes: 20,
  maxExpectedWaitMinutes: 60,

  // Hardware TV Signage
  wakeLockReacquireIntervalMs: 15000,

  // Audio synthesis parameters (Web Audio API)
  audio: {
    gainLevel: 0.18,
    tone1: {
      startFreqHz: 739.99, // F#5
      endFreqHz: 1108.73,  // C#6
      durationSeconds: 0.35,
    },
    tone2: {
      startFreqHz: 1108.73, // C#6
      endFreqHz: 1479.98,  // F#6
      durationSeconds: 0.7,
      totalDecaySeconds: 1.4,
    },
  },
} as const;
