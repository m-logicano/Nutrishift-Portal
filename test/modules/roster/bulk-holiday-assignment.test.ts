import { describe, it, expect } from 'vitest';
import { BulkApplyHolidaysInputSchema } from '@/modules/roster/domain/roster.types';

describe('Bulk Holiday Assignment Logic', () => {
  it('validates schema for all-staff cohort', () => {
    const input = {
      holidayListId: 'Holiday-Egypt-2026',
      targetType: 'all' as const,
    };
    const parsed = BulkApplyHolidaysInputSchema.parse(input);
    expect(parsed.targetType).toBe('all');
    expect(parsed.holidayListId).toBe('Holiday-Egypt-2026');
  });

  it('validates schema for specific role cohort', () => {
    const input = {
      holidayListId: 'Holiday-Doctors-2026',
      targetType: 'role' as const,
      targetValue: 'dietitian',
    };
    const parsed = BulkApplyHolidaysInputSchema.parse(input);
    expect(parsed.targetType).toBe('role');
    expect(parsed.targetValue).toBe('dietitian');
  });

  it('validates schema for explicit employee list', () => {
    const input = {
      holidayListId: 'Holiday-Custom-2026',
      targetType: 'specific_staff' as const,
      employeeIds: ['EMP-001', 'EMP-002', 'EMP-003'],
    };
    const parsed = BulkApplyHolidaysInputSchema.parse(input);
    expect(parsed.employeeIds?.length).toBe(3);
  });
});
