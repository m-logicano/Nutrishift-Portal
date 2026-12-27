import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { DEFAULT_OCCUPATIONS_SEED } from '@/config/occupations.seed';
import { OCCUPATION_CONFIG } from '@/config/occupations';
import {
  clearOccupationMemoryStoreForTests,
  occupationRepository,
} from '../../infrastructure/occupation.repo';
import {
  createOccupationAction,
  updateOccupationPrefixesAction,
} from '../occupation.actions';
import { listOccupations } from '../occupation.service';

const TENANT_ID = 'tenant-test-occ';

describe('createOccupationAction & listOccupations', () => {
  beforeEach(() => {
    clearOccupationMemoryStoreForTests();
    vi.clearAllMocks();
  });

  it('rejects unauthenticated callers with UNAUTHORIZED', async () => {
    const result = await createOccupationAction(
      { label: 'مهندس ذكاء اصطناعي' },
      'ar',
      {
        repo: occupationRepository,
        getActor: async () => null,
        getTenantId: () => TENANT_ID,
      }
    );

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe('UNAUTHORIZED');
    }
  });

  it('validates input and returns localized field errors', async () => {
    const result = await createOccupationAction(
      { label: 'https://bad.example' },
      'en',
      {
        repo: occupationRepository,
        getActor: async () => ({
          userId: 'u1',
          email: 'staff@example.com',
          kind: 'staff',
          role: 'admin',
        }),
        getTenantId: () => TENANT_ID,
      }
    );

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe('VALIDATION');
      expect(result.fieldErrors?.label).toBeTruthy();
    }
  });

  it('creates a new occupation, audits it, and deduplicates across Arabic/English variants', async () => {
    await occupationRepository.seedDefaults(TENANT_ID, DEFAULT_OCCUPATIONS_SEED);
    const auditMock = vi.fn().mockResolvedValue(undefined);
    const deps = {
      repo: occupationRepository,
      getActor: async () => ({
        userId: 'u1',
        email: 'doctor@example.com',
        kind: 'staff' as const,
        role: 'dietitian',
      }),
      getTenantId: () => TENANT_ID,
      audit: auditMock,
    };

    // Exact English match to seeded Arabic row ("مهندس برمجيات" / "Software Engineer")
    const dupEn = await createOccupationAction({ label: 'software engineer' }, 'en', deps);
    expect(dupEn.success).toBe(true);
    if (dupEn.success) {
      expect(dupEn.created).toBe(false);
      expect(dupEn.item.labelAr).toBe('مهندس برمجيات');
    }
    expect(auditMock).not.toHaveBeenCalled();

    // Brand new job
    const created = await createOccupationAction({ label: 'مهندس ذكاء اصطناعي' }, 'ar', deps);
    expect(created.success).toBe(true);
    if (created.success) {
      expect(created.created).toBe(true);
      expect(created.item.labelAr).toBe('مهندس ذكاء اصطناعي');
    }
    expect(auditMock).toHaveBeenCalledTimes(1);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: OCCUPATION_CONFIG.audit.createAction,
        targetType: OCCUPATION_CONFIG.audit.targetType,
      })
    );

    // Normalized Arabic duplicate (إصطناعي vs اصطناعي)
    const dupAr = await createOccupationAction({ label: 'مهندس ذكاء إصطناعي' }, 'ar', deps);
    expect(dupAr.success).toBe(true);
    if (dupAr.success) {
      expect(dupAr.created).toBe(false);
    }
    expect(auditMock).toHaveBeenCalledTimes(1);

    const all = await listOccupations(TENANT_ID, undefined, { repo: occupationRepository });
    expect(all).toHaveLength(41);
  });

  it('enforces the per-tenant custom occupations limit', async () => {
    const mockRepo = {
      ...occupationRepository,
      findByNormalizedKey: vi.fn().mockResolvedValue(null),
      countCustom: vi.fn().mockResolvedValue(OCCUPATION_CONFIG.limits.maxCustomPerTenant),
      create: vi.fn(),
    };

    const result = await createOccupationAction({ label: 'مهنة جديدة جداً' }, 'ar', {
      repo: mockRepo,
      getActor: async () => ({
        userId: 'u1',
        email: 'admin@example.com',
        kind: 'staff',
        role: 'admin',
      }),
      getTenantId: () => TENANT_ID,
      audit: vi.fn(),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe('LIMIT_REACHED');
    }
    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it('persists optional prefixes on create and restricts prefix updates to staff actors', async () => {
    const auditMock = vi.fn().mockResolvedValue(undefined);
    const staffActor = async () => ({
      userId: 'u-staff',
      email: 'admin@example.com',
      kind: 'staff' as const,
      role: 'admin',
    });

    const created = await createOccupationAction(
      {
        label: 'طبيب بيطري',
        prefixMaleAr: 'د.',
        prefixFemaleAr: 'د.',
        prefixMaleEn: 'Dr.',
        prefixFemaleEn: 'Dr.',
      },
      'ar',
      { repo: occupationRepository, getActor: staffActor, getTenantId: () => TENANT_ID, audit: auditMock }
    );
    expect(created.success).toBe(true);
    if (!created.success) return;
    expect(created.item.prefixMaleAr).toBe('د.');
    expect(created.item.prefixMaleEn).toBe('Dr.');

    const rejected = await updateOccupationPrefixesAction(
      { id: created.item.id, prefixMaleAr: 'أ.' },
      'ar',
      {
        repo: occupationRepository,
        getActor: async () => ({
          userId: 'u-cust',
          email: 'cust@example.com',
          kind: 'portal',
          role: 'customer',
        }),
        getTenantId: () => TENANT_ID,
        audit: auditMock,
      }
    );
    expect(rejected.success).toBe(false);
    if (!rejected.success) expect(rejected.code).toBe('UNAUTHORIZED');

    const updated = await updateOccupationPrefixesAction(
      {
        id: created.item.id,
        prefixMaleAr: 'الدكتور',
        prefixFemaleAr: 'الدكتورة',
        prefixMaleEn: 'Dr.',
        prefixFemaleEn: 'Dr.',
      },
      'ar',
      { repo: occupationRepository, getActor: staffActor, getTenantId: () => TENANT_ID, audit: auditMock }
    );
    expect(updated.success).toBe(true);
    if (updated.success) {
      expect(updated.item.prefixMaleAr).toBe('الدكتور');
      expect(updated.item.prefixFemaleAr).toBe('الدكتورة');
    }
    expect(auditMock).toHaveBeenCalledTimes(2);
  });
});
