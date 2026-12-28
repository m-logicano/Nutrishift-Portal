import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/erpnext/services', () => ({
  createERPNextUserWithPassword: vi.fn(),
}));

vi.mock('@/modules/auth/application/check-registration-conflicts.service', () => ({
  checkRegistrationConflicts: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock('@/lib/ghost/admin', () => ({
  findOrCreateGhostMember: vi.fn().mockResolvedValue({ id: 'ghost_mem_123' }),
}));

vi.mock('@/modules/workflows/infrastructure/event-bus.listener', () => ({
  publishDomainEvent: vi.fn().mockResolvedValue(true),
}));

import { POST } from '../route';
import { createERPNextUserWithPassword } from '@/lib/erpnext/services';
import { checkRegistrationConflicts } from '@/modules/auth/application/check-registration-conflicts.service';

describe('POST /api/auth/register (Phone + Password Default, Optional Email)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(checkRegistrationConflicts).mockResolvedValue({ ok: true });
  });

  it('creates Phone + Password customer account without email using canonical E.164 synthetic email', async () => {
    vi.mocked(createERPNextUserWithPassword).mockResolvedValueOnce({
      success: true,
      customer: {
        name: 'CUST-0098',
        customer_name: 'سارة أحمد',
        email_id: '201012345678@portal.nutri-shift.com',
        mobile_no: '+201012345678',
      },
      patient: null,
      role: 'customer',
    });

    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        phone: '01012345678',
        phoneCountry: 'eg',
        password: 'Password123!',
        country: 'مصر',
      }),
    });

    const res = await POST(request);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.user.email).toBe('201012345678@portal.nutri-shift.com');
    expect(json.user.phone).toBe('+201012345678');
    expect(json.user.patient_id).toBe('');
    expect(json.user.kind).toBe('customer');
  });

  it('creates customer account with Phone + optional Email + Password', async () => {
    vi.mocked(createERPNextUserWithPassword).mockResolvedValueOnce({
      success: true,
      customer: {
        name: 'CUST-0099',
        customer_name: 'سارة أحمد',
        email_id: 'sara@example.com',
        mobile_no: '+201012345678',
      },
      patient: null,
      role: 'customer',
    });

    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        phone: '01012345678',
        email: 'sara@example.com',
        password: 'Password123!',
        country: 'مصر',
      }),
    });

    const res = await POST(request);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.user.email).toBe('sara@example.com');
  });

  it('rejects missing phone number with 400 (phone is always required)', async () => {
    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        email: 'sara@example.com',
        password: 'Password123!',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it('rejects invalid email address with 400', async () => {
    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        phone: '01012345678',
        email: 'invalid-email',
        password: 'Password123!',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(400);
  });

  it('rejects passwords shorter than 8 characters with 400', async () => {
    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'سارة أحمد',
        phone: '01012345678',
        email: 'sara@example.com',
        password: '123456',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(400);
  });

  it('blocks signup with 409 when clinic phone/email conflict guard triggers', async () => {
    vi.mocked(checkRegistrationConflicts).mockResolvedValueOnce({
      ok: false,
      statusCode: 409,
      code: 'EXISTING_CLINIC_PHONE',
      error: 'يوجد ملف طبي مسجل بالعيادة برقم الهاتف هذا بالفعل',
    });

    const request = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'محمود',
        phone: '01012345678',
        password: 'StrongPassword9!',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe('EXISTING_CLINIC_PHONE');
    expect(createERPNextUserWithPassword).not.toHaveBeenCalled();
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
        phone: '01012345678',
        email: 'mahmoud.imp@yahoo.com',
        password: '12345678',
      }),
    });

    const res = await POST(request);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain('شروط الأمان');
  });
});
