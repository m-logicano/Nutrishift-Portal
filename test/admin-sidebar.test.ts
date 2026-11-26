import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { DICTIONARIES } from '@/lib/i18n/dictionaries';

describe('AdminSidebar Component', () => {
  it('contains the official Nutrishift logo and navigation categories', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain('logo_Nutri-General_smooth_lines.jpg');
    expect(sidebarCode).toContain('/admin/dashboard');
    expect(sidebarCode).toContain('/admin/appointments');
    expect(sidebarCode).toContain('/admin/patients');
    expect(sidebarCode).toContain('/admin/documents');
    expect(sidebarCode).toContain('/admin/ops');
    expect(sidebarCode).toContain('communications-hub');
    expect(sidebarCode).toContain('/admin/communications');
    expect(sidebarCode).toContain('/admin/communications/chat');
    expect(sidebarCode).toContain('/admin/communications/campaigns');
    expect(sidebarCode).toContain('notifications-hub');
    expect(sidebarCode).toContain('/admin/notifications');
    expect(sidebarCode).toContain('/admin/notifications/broadcast');
    expect(sidebarCode).toContain('/admin/notifications/sent');
    expect(sidebarCode).toContain('t.adminShell.groups.communications');
    expect(DICTIONARIES.ar.adminShell.groups.communications).toBe('مركز التواصل');
    expect(sidebarCode).toContain("id: 'referrals-center'");
    expect(sidebarCode).toContain('/admin/referrals/outbound');
    expect(sidebarCode).toContain('/admin/referrals/inbound');
    expect(sidebarCode).toContain('/admin/referrals/directory');
    expect(sidebarCode).toContain('/admin/referrals/analytics');
    expect(sidebarCode).not.toContain("id: 'referral-hub'");
    expect(DICTIONARIES.ar.adminShell.groups.referrals).toBe('مركز الإحالات الطبية والتوجيه');
    expect(sidebarCode).toContain('/admin/financial/invoices');
    expect(sidebarCode).toContain('/admin/financial/payments');
    expect(sidebarCode).toContain('/admin/financial/refunds');
    expect(sidebarCode).toContain('/admin/financial/closeout');
    expect(sidebarCode).toContain('/admin/financial/insurance');
    expect(sidebarCode).toContain('/admin/financial/accruals');
    expect(sidebarCode).toContain('/admin/catalog/services');
    expect(sidebarCode).toContain('/admin/catalog/packages');
    expect(sidebarCode).toContain('/admin/catalog/practitioners');
  });

  it('handles role-based access for settings route', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain("staffRole === 'admin'");
    expect(sidebarCode).toContain('/admin/settings');
  });

  it('renders category headers with highlighted pill styling and compact navigation rhythm', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain('text-[14px] font-black tracking-tight text-slate-800 truncate');
    expect(sidebarCode).toContain("fontFamily: \"'Cairo', sans-serif\"");
    expect(sidebarCode).toContain('bg-gradient-to-r from-slate-100/95 via-emerald-50/40 to-slate-50/90');
    expect(sidebarCode).toContain('border-s-[3px] border-s-emerald-600/70');
    expect(sidebarCode).not.toContain('<h3 className="text-[11px]');
  });

  it('supports collapsed state and toggle persistence', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain('isCollapsed');
    expect(sidebarCode).toContain('toggleCollapse');
    expect(sidebarCode).toContain('nutrishift_admin_sidebar_collapsed');
  });

  it('MobileNavDrawer contains unified communication center and direct items for financial and catalog', () => {
    const drawerCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/MobileNavDrawer.tsx'), 'utf-8');
    expect(drawerCode).toContain('t.adminShell.groups.communications');
    expect(drawerCode).toContain('t.adminShell.nav.notifications');
    expect(drawerCode).toContain('t.adminShell.nav.communications');
    expect(drawerCode).toContain('t.adminShell.groups.referrals');
    expect(drawerCode).toContain('/admin/referrals/outbound');
    expect(drawerCode).toContain('/admin/referrals/inbound');
    expect(drawerCode).toContain('/admin/referrals/directory');
    expect(drawerCode).toContain('/admin/referrals/analytics');
    expect(drawerCode).toContain('/admin/financial/invoices');
    expect(drawerCode).toContain('/admin/financial/payments');
    expect(drawerCode).toContain('/admin/financial/refunds');
    expect(drawerCode).toContain('/admin/financial/closeout');
    expect(drawerCode).toContain('/admin/financial/insurance');
    expect(drawerCode).toContain('/admin/financial/accruals');
    expect(drawerCode).toContain('/admin/catalog/services');
    expect(drawerCode).toContain('/admin/catalog/packages');
    expect(drawerCode).toContain('/admin/catalog/practitioners');
    expect(drawerCode).toContain('t.adminShell.nav.settingsFacility');
    expect(drawerCode).toContain('t.adminShell.nav.settingsStaff');
    expect(drawerCode).toContain('t.adminShell.nav.settingsSecurity');

    // Confirm Arabic dictionary definitions match canonical copy
    expect(DICTIONARIES.ar.adminShell.groups.communications).toBe('مركز التواصل');
    expect(DICTIONARIES.ar.adminShell.nav.notifications).toBe('الاشعارات و التنبيهات');
    expect(DICTIONARIES.ar.adminShell.nav.communications).toBe('الحملات و المراسلات');
    expect(DICTIONARIES.ar.adminShell.nav.settingsFacility).toBe('إعدادات المنشأة والتشغيل');
    expect(DICTIONARIES.ar.adminShell.nav.settingsStaff).toBe('إدارة الطاقم والصلاحيات');
    expect(DICTIONARIES.ar.adminShell.nav.settingsSecurity).toBe('الأمان والتكاملات والنظام');
  });
});
