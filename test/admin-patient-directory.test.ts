import { describe, it, expect } from 'vitest';
import { PatientDocSchema } from '@/lib/erpnext/types';

describe('Admin Patient Directory Schemas & Logic', () => {
  it('parses valid PatientDoc with custom subscription tier', () => {
    const raw = {
      name: 'PAT-00042',
      patient_name: 'سارة أحمد علي',
      email: 'sara@example.com',
      mobile: '01012345678',
      status: 'Active',
      custom_subscription_tier: 'vip',
      country: 'Egypt',
      sex: 'Female',
      creation: '2026-03-15 10:30:00',
    };

    const parsed = PatientDocSchema.parse(raw);
    expect(parsed.name).toBe('PAT-00042');
    expect(parsed.patient_name).toBe('سارة أحمد علي');
    expect(parsed.custom_subscription_tier).toBe('vip');
    expect(parsed.status).toBe('Active');
  });

  it('provides safe fallback defaults for missing optional patient fields', () => {
    const minimal = {
      name: 'PAT-00099',
    };

    const parsed = PatientDocSchema.parse(minimal);
    expect(parsed.name).toBe('PAT-00099');
    expect(parsed.patient_name).toBe('');
    expect(parsed.custom_subscription_tier).toBe('free');
    expect(parsed.status).toBe('Active');
    expect(parsed.email).toBeUndefined();
    expect(parsed.mobile).toBeUndefined();
  });

  it('correctly handles pagination math for patient lists', () => {
    const calculatePagination = (total: number, page: number, pageSize: number) => {
      const totalPages = Math.ceil(total / pageSize);
      const startCount = total === 0 ? 0 : page * pageSize + 1;
      const endCount = Math.min((page + 1) * pageSize, total);
      return { totalPages, startCount, endCount };
    };

    // First page of 45 items
    const p1 = calculatePagination(45, 0, 20);
    expect(p1.totalPages).toBe(3);
    expect(p1.startCount).toBe(1);
    expect(p1.endCount).toBe(20);

    // Second page
    const p2 = calculatePagination(45, 1, 20);
    expect(p2.startCount).toBe(21);
    expect(p2.endCount).toBe(40);

    // Last partial page
    const p3 = calculatePagination(45, 2, 20);
    expect(p3.startCount).toBe(41);
    expect(p3.endCount).toBe(45);

    // Empty list
    const pEmpty = calculatePagination(0, 0, 20);
    expect(pEmpty.totalPages).toBe(0);
    expect(pEmpty.startCount).toBe(0);
    expect(pEmpty.endCount).toBe(0);
  });
});
