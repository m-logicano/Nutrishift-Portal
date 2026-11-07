/**
 * Web Audio API Hospital Announcement Chime Synthesizer
 * Path: src/lib/audio/hospital-chime.ts
 */

import { QUEUE_DISPLAY_CONFIG } from '@/config/queue-display';

let globalAudioCtx: AudioContext | null = null;

/**
 * Gets or initializes a singleton AudioContext instance in the browser.
 */
export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  if (!globalAudioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      globalAudioCtx = new AudioContextClass();
    }
  }

  return globalAudioCtx;
}

/**
 * Attempts to resume a suspended AudioContext (required by browser autoplay policies).
 */
export async function unlockAudioContext(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  if ((ctx.state as AudioContextState) === 'suspended') {
    try {
      await ctx.resume();
      return (ctx.state as AudioContextState) === 'running';
    } catch {
      return false;
    }
  }

  return (ctx.state as AudioContextState) === 'running';
}

/**
 * Plays a clean, synthetic two-tone harmonic hospital chime for patient announcements.
 */
export async function playHospitalChime(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    const resumed = await unlockAudioContext();
    if (!resumed) return;
  }

  const now = ctx.currentTime;
  const cfg = QUEUE_DISPLAY_CONFIG.audio;

  // Master Gain Envelope
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(cfg.gainLevel, now);
  masterGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.tone2.totalDecaySeconds);
  masterGain.connect(ctx.destination);

  // Tone 1: First Tone (Rising sweep)
  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(cfg.tone1.startFreqHz, now);
  osc1.frequency.exponentialRampToValueAtTime(cfg.tone1.endFreqHz, now + cfg.tone1.durationSeconds);
  osc1.connect(masterGain);

  // Tone 2: Second Harmonic (Resolution)
  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(cfg.tone2.startFreqHz, now + cfg.tone1.durationSeconds);
  osc2.frequency.exponentialRampToValueAtTime(cfg.tone2.endFreqHz, now + cfg.tone2.durationSeconds);
  osc2.connect(masterGain);

  // Schedule playback
  osc1.start(now);
  osc1.stop(now + cfg.tone1.durationSeconds);

  osc2.start(now + cfg.tone1.durationSeconds);
  osc2.stop(now + cfg.tone2.totalDecaySeconds);
}
