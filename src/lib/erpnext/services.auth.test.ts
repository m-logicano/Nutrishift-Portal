import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDelete = vi.fn();

const mockFindCustomerByIdentifier = vi.fn();
const mockCreateCustomer = vi.fn();

vi.mock('./client', () => {
  class MockERPNextApiError extends Error {
    constructor(
      public status: number,
      public endpoint: string,
      public responseBody?: unknown
    ) {
      super(`ERPNext API Error [${status}]: ${String(responseBody || '')}`);
      this.name = 'ERPNextApiError';
    }
  }
  return {
    ERPNextApiError: MockERPNextApiError,
    erpnext: {
      get: (...args: unknown[]) => mockGet(...args),
      post: (...args: unknown[]) => mockPost(...args),
      delete: (...args: unknown[]) => mockDelete(...args),
    },
  };
});

vi.mock('@/modules/patients/infrastructure/erpnext-customer.gateway', () => ({
  ERPNextCustomerGateway: class {
    findCustomerByIdentifier = mockFindCustomerByIdentifier;
    createCustomer = mockCreateCustomer;
  },
}));

import { createERPNextUserWithPassword } from './services';
import { ERPNextApiError } from './client';
import { resolveCustomerTerritory } from '@/config/auth';
import { mapFrappeAuthError } from '@/copy/auth';

describe('createERPNextUserWithPassword (Fail-Loud Auth Provisioning)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fails loud with 400 and skips customer creation when Frappe rejects weak password (417)', async () => {
    mockGet.mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/User/test@example.com', 'Not found'));
    mockPost.mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/User', '<ul><li>Avoid sequences like abc or 6543</li></ul>')
    );

    const result = await createERPNextUserWithPassword({
      email: 'mahmoud.imp@yahoo.com',
      name: 'محمود المهم',
      password: 'Password123!',
      country: 'مصر',
      locale: 'ar',
    });

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(400);
    expect(result.error).toContain('شروط الأمان');
    expect(mockCreateCustomer).not.toHaveBeenCalled();
  });

  it('fails loud with 409 when user already exists in Frappe', async () => {
    mockGet.mockResolvedValueOnce({ name: 'mahmoud.imp@yahoo.com' });

    const result = await createERPNextUserWithPassword({
      email: 'mahmoud.imp@yahoo.com',
      name: 'محمود المهم',
      password: 'StrongPassword#849',
      locale: 'ar',
    });

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(409);
    expect(result.error).toContain('مسجل بالفعل');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('creates Frappe User and maps UAE / Kuwait territories accurately', async () => {
    mockGet.mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/User/u@test.com', 'Not found'));
    mockPost.mockResolvedValueOnce({ name: 'u@test.com' });
    mockFindCustomerByIdentifier.mockResolvedValueOnce(null);
    mockCreateCustomer.mockResolvedValueOnce({
      name: 'Sara Test',
      customer_name: 'Sara Test',
      email_id: 'u@test.com',
    });

    const result = await createERPNextUserWithPassword({
      email: 'u@test.com',
      name: 'Sara Test',
      password: 'StrongPassword#849',
      phone: '0501234567',
      country: 'الإمارات',
      locale: 'en',
    });

    expect(result.success).toBe(true);
    expect(mockCreateCustomer).toHaveBeenCalledWith(
      expect.objectContaining({
        territory: 'UAE',
        email_id: 'u@test.com',
      })
    );
  });

  it('rolls back newly created Frappe User if Customer creation fails completely', async () => {
    mockGet.mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/User/u@test.com', 'Not found'));
    mockPost.mockResolvedValueOnce({ name: 'u@test.com' });
    mockFindCustomerByIdentifier.mockResolvedValue(null);
    mockCreateCustomer.mockRejectedValueOnce(new Error('Territory error'));
    mockDelete.mockResolvedValueOnce('ok');

    const result = await createERPNextUserWithPassword({
      email: 'u@test.com',
      name: 'Sara Test',
      password: 'StrongPassword#849',
      country: 'الكويت',
      locale: 'en',
    });

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(500);
    expect(mockDelete).toHaveBeenCalledWith(
      '/api/resource/User/u%40test.com',
      expect.anything(),
      { revalidate: 0 }
    );
  });
});

describe('Auth Config & Error Mapping Helpers', () => {
  it('maps all portal country choices to existing ERPNext territories', () => {
    expect(resolveCustomerTerritory('مصر')).toBe('Egypt');
    expect(resolveCustomerTerritory('السعودية')).toBe('Saudi Arabia');
    expect(resolveCustomerTerritory('الإمارات')).toBe('UAE');
    expect(resolveCustomerTerritory('الكويت')).toBe('Rest Of The World');
    expect(resolveCustomerTerritory('قطر')).toBe('Rest Of The World');
  });

  it('strips HTML tags and maps Frappe password errors cleanly', () => {
    const mapped = mapFrappeAuthError(
      'ERPNext API Error [417]: <ul><li>Avoid sequences like abc or 6543</li></ul>',
      'en'
    );
    expect(mapped).not.toContain('<ul>');
    expect(mapped).toContain('security requirements');
  });
});
