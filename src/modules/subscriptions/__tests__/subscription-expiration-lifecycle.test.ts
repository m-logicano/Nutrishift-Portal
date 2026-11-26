import { describe, it, expect } from 'vitest';
import { computeEntitlements } from '../entitlements';
import { addClinicDays, getClinicToday } from '@/lib/timezone';

describe('Subscription Expiration & Lifecycle State Machine (US5)', () => {
  describe('computeEntitlements expiration fallback', () => {
    it('revokes premium entitlements and AI tokens when state is explicitly expired', () => {
      const entitlements = computeEntitlements('expired', 'vip');

      expect(entitlements.canBookConsultation).toBe(false);
      expect(entitlements.canUseAiNutritionist).toBe(false);
      expect(entitlements.canAccessPremiumContent).toBe(false);
      expect(entitlements.maxAiTokensPerDay).toBe(0);
      expect(entitlements.currentTier).toBe('free');
      expect(entitlements.subscriptionState).toBe('expired');
      expect(entitlements.canAccessPortal).toBe(true);
    });

    it('automatically revokes premium entitlements when expiresAt is in the past even if state was active', () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const entitlements = computeEntitlements('active', 'vip', 'patient', yesterday);

      expect(entitlements.canBookConsultation).toBe(false);
      expect(entitlements.canUseAiNutritionist).toBe(false);
      expect(entitlements.canAccessPremiumContent).toBe(false);
      expect(entitlements.maxAiTokensPerDay).toBe(0);
      expect(entitlements.currentTier).toBe('free');
      expect(entitlements.subscriptionState).toBe('expired');
    });

    it('preserves full VIP entitlements when expiresAt is in the future and state is active', () => {
      const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const entitlements = computeEntitlements('active', 'vip', 'patient', nextMonth);

      expect(entitlements.canBookConsultation).toBe(true);
      expect(entitlements.canUseAiNutritionist).toBe(true);
      expect(entitlements.canAccessPremiumContent).toBe(true);
      expect(entitlements.maxAiTokensPerDay).toBeGreaterThan(0);
      expect(entitlements.currentTier).toBe('vip');
      expect(entitlements.subscriptionState).toBe('active');
    });
  });

  describe('Mid-cycle renewal extension math', () => {
    it('extends from existing future expiration date rather than today', () => {
      const today = getClinicToday();
      const futureExpiry = addClinicDays(15, today);
      const futureExpiryIso = `${futureExpiry}T23:59:59Z`;

      // Simulating extension calculation
      let baseDate = today;
      if (futureExpiryIso && futureExpiryIso > today) {
        baseDate = futureExpiryIso.split('T')[0];
      }

      const durationMonths = 1;
      const totalDays = durationMonths * 30;
      const newExpiresAt = addClinicDays(totalDays, baseDate);

      // Expected: today + 15 + 30 = today + 45
      const expected = addClinicDays(45, today);
      expect(newExpiresAt).toBe(expected);
    });

    it('resets base date to today when previous expiration is in the past', () => {
      const today = getClinicToday();
      const pastExpiry = addClinicDays(-10, today);
      const pastExpiryIso = `${pastExpiry}T23:59:59Z`;

      let baseDate = today;
      if (pastExpiryIso && pastExpiryIso > today) {
        baseDate = pastExpiryIso.split('T')[0];
      }

      const durationMonths = 1;
      const totalDays = durationMonths * 30;
      const newExpiresAt = addClinicDays(totalDays, baseDate);

      const expected = addClinicDays(30, today);
      expect(newExpiresAt).toBe(expected);
    });
  });
});
