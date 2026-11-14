import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/erpnext/services', () => ({
  createERPNextUserWithPassword: vi.fn(),
}));

vi.mock('@/lib/ghost/admin', () => ({
  findOrCreateGhostMember: vi.fn().mockResolvedValue({ id: 'ghost_mem_123' }),
}));

vi.mock('@/modules/workflows/infrastructure/event-bus.listener', () => ({
  publishDomainEvent: vi.fn().mockResolvedValue(true),
}));

import { POST } from '../route';
import { createERPNextUserWithPassword } from '@/lib/erpnext/services';

describe('POST /api/auth/register (Single Entry Point)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('successfully creates customer account without patient_id and provisions ghost member', async () => {
    vi.mocked(createERPNextUserWithPassword).mockResolvedValueOnce({
      success: true,
      customer: {
        name: 'CUST-0099',
        customer_name: 'سارة أحمد',
        email_id: 'sara@example.com',
        mobile_no: '01012345678',
      },
      patient: null,
      role: 'customer',
    });

    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        email: 'sara@example.com',
        password: 'Password123!',
        phone: '01012345678',
        country: 'مصر',
      }),
    });

    const res = await POST(request);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.user.email).toBe('sara@example.com');
    expect(json.user.patient_id).toBe('');
    expect(json.user.kind).toBe('customer');
  });

  it('rejects invalid email address with 400', async () => {
    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        email: 'invalid-email',
        password: 'Password123!',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it('rejects passwords shorter than 8 characters with 400', async () => {
    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        email: 'sara@example.com',
        password: '123456',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it('fails loud with 409 when user already exists in ERPNext', async () => {
    vi.mocked(createERPNextUserWithPassword).mockResolvedValueOnce({
      success: false,
      statusCode: 409,
      customer: null,
      patient: null,
      role: 'customer',
      error: 'هذا البريد الإلكتروني مسجل بالفعل.',
    });

    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'محمود',
        email: 'mahmoud.imp@yahoo.com',
        password: 'StrongPassword9!',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error).toContain('مسجل بالفعل');
  });

  it('fails loud with 400 when Frappe rejects weak password policy', async () => {
    vi.mocked(createERPNextUserWithPassword).mockResolvedValueOnce({
      success: false,
      statusCode: 400,
      customer: null,
      patient: null,
      role: 'customer',
      error: 'كلمة المرور لا تستوفي شروط الأمان',
    });

    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'محمود',
        email: 'mahmoud.imp@yahoo.com',
        password: '12345678',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error).toContain('شروط الأمان');
  });
});
