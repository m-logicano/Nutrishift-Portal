import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PatientDocSchema } from '@/lib/erpnext/types';
import { searchPatients } from '@/modules/admin/patient-directory';
import { erpnext } from '@/lib/erpnext/client';

describe('Admin Patient Directory Schemas & Logic', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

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

  it('fetches latest 5 created patients when query is empty (combobox focus state)', async () => {
    let capturedEndpoint = '';
    const mockRecent = [
      { name: 'PAT-00005', patient_name: 'أحدث مريض 5', mobile: '01011111111', creation: '2026-10-31 18:00:00' },
      { name: 'PAT-00004', patient_name: 'مريض 4', mobile: '01022222222', creation: '2026-10-31 17:00:00' },
      { name: 'PAT-00003', patient_name: 'مريض 3', mobile: '01033333333', creation: '2026-10-31 16:00:00' },
      { name: 'PAT-00002', patient_name: 'مريض 2', mobile: '01044444444', creation: '2026-10-31 15:00:00' },
      { name: 'PAT-00001', patient_name: 'مريض 1', mobile: '01055555555', creation: '2026-10-31 14:00:00' },
    ];

    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      capturedEndpoint = endpoint;
      return mockRecent as never;
    });

    const results = await searchPatients('', 5);

    expect(results).toHaveLength(5);
    expect(results[0].name).toBe('PAT-00005');
    expect(capturedEndpoint).toContain('order_by=creation%20desc');
    expect(capturedEndpoint).toContain('limit_page_length=5');
    expect(capturedEndpoint).not.toContain('or_filters');
  });

  it('searches patients by keyword when query is provided', async () => {
    let capturedEndpoint = '';
    const mockMatches = [
      { name: 'PAT-00042', patient_name: 'محمود عبد الفتاح', mobile: '01012345678' },
    ];

    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      capturedEndpoint = endpoint;
      return mockMatches as never;
    });

    const results = await searchPatients('محمود', 10);

    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('PAT-00042');
    expect(capturedEndpoint).toContain('or_filters=');
    expect(capturedEndpoint).toContain('limit_page_length=10');
  });

  it('allows custom limit for recent patients (configurable recentLimit)', async () => {
    let capturedEndpoint = '';
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      capturedEndpoint = endpoint;
      return [] as never;
    });

    await searchPatients('', 3);
    expect(capturedEndpoint).toContain('limit_page_length=3');

    await searchPatients('', 8);
    expect(capturedEndpoint).toContain('limit_page_length=8');
  });
});
