import { describe, it, expect } from 'vitest';
import {
  parseTimeToMinutes,
  formatMinutesToArabicTime,
  calculateShiftProgress,
  calculatePunctualityScore,
} from './doctor-duty-calculator';

describe('doctor-duty-calculator', () => {
  describe('parseTimeToMinutes', () => {
    it('parses standard 24h format', () => {
      expect(parseTimeToMinutes('09:00')).toBe(540);
      expect(parseTimeToMinutes('15:30')).toBe(930);
      expect(parseTimeToMinutes('00:00')).toBe(0);
    });

    it('parses Arabic 12h format correctly', () => {
      expect(parseTimeToMinutes('09:00 ص')).toBe(540);
      expect(parseTimeToMinutes('03:30 م')).toBe(930);
      expect(parseTimeToMinutes('12:00 م')).toBe(720); // Noon
      expect(parseTimeToMinutes('12:00 ص')).toBe(0);   // Midnight
    });

    it('throws error for invalid format', () => {
      expect(() => parseTimeToMinutes('invalid')).toThrow();
    });
  });

  describe('formatMinutesToArabicTime', () => {
    it('formats minutes into Arabic 12h representation', () => {
      expect(formatMinutesToArabicTime(540)).toBe('09:00 ص');
      expect(formatMinutesToArabicTime(930)).toBe('03:30 م');
      expect(formatMinutesToArabicTime(720)).toBe('12:00 م');
    });
  });

  describe('calculateShiftProgress', () => {
    it('calculates 50% when half the shift has elapsed', () => {
      // 09:00 (540m) to 15:00 (900m) total 360m. Half is 12:00 (720m).
      const res = calculateShiftProgress('09:00', '15:00', 720);
      expect(res.elapsedMinutes).toBe(180);
      expect(res.totalMinutes).toBe(360);
      expect(res.progressPercentage).toBe(50);
    });

    it('clamps progress to 0% before shift starts', () => {
      const res = calculateShiftProgress('09:00', '15:00', 500); // 08:20
      expect(res.elapsedMinutes).toBe(0);
      expect(res.progressPercentage).toBe(0);
    });

    it('clamps progress to 100% after shift ends', () => {
      const res = calculateShiftProgress('09:00', '15:00', 950); // 15:50
      expect(res.elapsedMinutes).toBe(360);
      expect(res.progressPercentage).toBe(100);
    });
  });

  describe('calculatePunctualityScore', () => {
    it('returns 100% for early or on-time clock-in', () => {
      expect(calculatePunctualityScore('09:00', '08:52')).toBe(100);
      expect(calculatePunctualityScore('09:00', '09:00')).toBe(100);
    });

    it('decreases score for delayed arrival', () => {
      // 5 minutes late -> 100 - (5 * 2) = 90
      expect(calculatePunctualityScore('09:00', '09:05')).toBe(90);
    });
  });
});
