import { describe, it, expect } from 'vitest';
import { DispatchReferralInputSchema } from '../referral.types';
import { ReferralScope, FacilityType, UrgencyLevel, ReferralStatus } from '../referral-enums';
import { calculateSlaDeadlines, isSlaBreached } from '../sla-evaluator';

describe('Referral Dispatch Validator & SLA Evaluator', () => {
  it('validates a correct outbound referral input payload', () => {
    const validPayload = {
      patientId: 'pat-123',
      patientName: 'أحمد محمود',
      patientPhone: '+201012345678',
      scope: ReferralScope.CONTRACTED,
      targetFacilityType: FacilityType.HOSPITAL,
      contractedFacilityId: 'fac-001',
      reasons: ['SPECIALIST_CONSULTATION', 'SURGICAL_INTERVENTION'],
      referralGoal: 'فحص شرايين أطراف سفلية بالدوبلر وعمل تقييم سريري',
      urgency: UrgencyLevel.URGENT,
      specialtiesRequired: ['جراحة أوعية دموية'],
    };

    const parsed = DispatchReferralInputSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
  });

  it('fails validation when reasons array is empty', () => {
    const invalidPayload = {
      patientId: 'pat-123',
      patientName: 'أحمد محمود',
      patientPhone: '+201012345678',
      scope: ReferralScope.EXTERNAL,
      targetFacilityType: FacilityType.CLINIC,
      reasons: [], // Empty reasons!
      referralGoal: 'فحص عام',
      urgency: UrgencyLevel.ROUTINE,
    };

    const parsed = DispatchReferralInputSchema.safeParse(invalidPayload);
    expect(parsed.success).toBe(false);
  });

  it('computes correct SLA deadlines for EMERGENCY, URGENT, and ROUTINE', () => {
    const baseTime = new Date('2026-11-08T10:00:00Z');

    const emergencySla = calculateSlaDeadlines(UrgencyLevel.EMERGENCY, baseTime);
    expect(new Date(emergencySla.targetResponseDeadline).getTime()).toBe(
      baseTime.getTime() + 2 * 60 * 60 * 1000 // 2 hours
    );

    const urgentSla = calculateSlaDeadlines(UrgencyLevel.URGENT, baseTime);
    expect(new Date(urgentSla.targetResponseDeadline).getTime()).toBe(
      baseTime.getTime() + 24 * 60 * 60 * 1000 // 24 hours
    );

    const routineSla = calculateSlaDeadlines(UrgencyLevel.ROUTINE, baseTime);
    expect(new Date(routineSla.targetResponseDeadline).getTime()).toBe(
      baseTime.getTime() + 7 * 24 * 60 * 60 * 1000 // 7 days
    );
  });

  it('detects SLA breach correctly when current time exceeds response deadline', () => {
    const orderedTime = new Date('2026-11-08T10:00:00Z');
    const emergencySla = calculateSlaDeadlines(UrgencyLevel.EMERGENCY, orderedTime);

    // 1 hour later: not breached yet
    const oneHourLater = new Date('2026-11-08T11:00:00Z');
    expect(isSlaBreached(emergencySla, ReferralStatus.PENDING, oneHourLater)).toBe(false);

    // 3 hours later: breached for PENDING status
    const threeHoursLater = new Date('2026-11-08T13:00:00Z');
    expect(isSlaBreached(emergencySla, ReferralStatus.PENDING, threeHoursLater)).toBe(true);

    // But if status is already CLOSED_LOOP, SLA is not breached
    expect(isSlaBreached(emergencySla, ReferralStatus.CLOSED_LOOP, threeHoursLater)).toBe(false);
  });
});
