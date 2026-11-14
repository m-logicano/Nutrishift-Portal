import { describe, it, expect } from 'vitest';
import { resolveAdminRouteMeta } from '@/components/admin/AdminTopBarContextPills';
import { DICTIONARIES } from '@/lib/i18n/dictionaries';

describe('Admin Top Bar Dynamic Route Metadata Resolution', () => {
  it('resolves /admin/appointments to direct reception desk with live pulse indicator', () => {
    const meta = resolveAdminRouteMeta('/admin/appointments');
    expect(meta.title).toBe('مكتب الاستقبال المباشر');
    expect(meta.live).toBe(true);
    expect(meta.color).toBe('emerald');
  });

  it('resolves /admin/queue to patient waiting queue board with live pulse indicator', () => {
    const meta = resolveAdminRouteMeta('/admin/queue');
    expect(meta.title).toBe('شاشة انتظار المرضى');
    expect(meta.live).toBe(true);
    expect(meta.color).toBe('amber');
  });

  it('resolves /admin/patients to patients registry', () => {
    const meta = resolveAdminRouteMeta('/admin/patients');
    expect(meta.title).toBe('سجل المرضى والمشتركين');
    expect(meta.live).toBe(false);
  });

  it('resolves /admin/financial to financial ledger & treasury hub', () => {
    const meta = resolveAdminRouteMeta('/admin/financial/invoices');
    expect(meta.title).toBe('مركز الإيرادات والخزينة');
    expect(meta.live).toBe(false);
  });

  it('resolves /admin/notifications to notifications & alerts hub', () => {
    const meta = resolveAdminRouteMeta('/admin/notifications/broadcast');
    expect(meta.title).toBe('الاشعارات و التنبيهات');
  });

  it('resolves /admin/communications to communications hub', () => {
    const meta = resolveAdminRouteMeta('/admin/communications/chat');
    expect(meta.title).toBe('مركز التواصل والمراسلات');
  });

  it('resolves /admin/catalog to services & packages catalog', () => {
    const meta = resolveAdminRouteMeta('/admin/catalog/services');
    expect(meta.title).toBe('كتالوج الخدمات والباقات');
  });

  it('resolves settings routes to domain-specific groups (facility, staff, security)', () => {
    const staffMeta = resolveAdminRouteMeta('/admin/settings/staff');
    expect(staffMeta.title).toBe('إدارة الطاقم والصلاحيات');
    expect(staffMeta.color).toBe('indigo');

    const facilityMeta = resolveAdminRouteMeta('/admin/settings/general');
    expect(facilityMeta.title).toBe('إعدادات المنشأة والتشغيل');
    expect(facilityMeta.color).toBe('purple');

    const securityMeta = resolveAdminRouteMeta('/admin/settings/audit');
    expect(securityMeta.title).toBe('الأمان والتكاملات والنظام');
    expect(securityMeta.color).toBe('rose');
  });

  it('resolves /admin/dashboard or fallback routes to clinical dashboard', () => {
    const meta = resolveAdminRouteMeta('/admin/dashboard');
    expect(meta.title).toBe('لوحة التحكم والمؤشرات');
  });

  it('supports English translations when provided', () => {
    const meta = resolveAdminRouteMeta('/admin/appointments', DICTIONARIES.en);
    expect(meta.title).toBe('Live Reception Desk');
    expect(meta.live).toBe(true);

    const queueMeta = resolveAdminRouteMeta('/admin/queue', DICTIONARIES.en);
    expect(queueMeta.title).toBe('Live Patient Queue');
  });
});
