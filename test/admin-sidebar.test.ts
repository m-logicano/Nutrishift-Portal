import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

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
    expect(sidebarCode).toContain('مركز التواصل');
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

  it('supports collapsed state and toggle persistence', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain('isCollapsed');
    expect(sidebarCode).toContain('toggleCollapse');
    expect(sidebarCode).toContain('nutrishift_admin_sidebar_collapsed');
  });

  it('MobileNavDrawer contains unified communication center and direct items for financial and catalog', () => {
    const drawerCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/MobileNavDrawer.tsx'), 'utf-8');
    expect(drawerCode).toContain('مركز التواصل');
    expect(drawerCode).toContain('الاشعارات و التنبيهات');
    expect(drawerCode).toContain('الحملات و المراسلات');
    expect(drawerCode).toContain('/admin/financial/invoices');
    expect(drawerCode).toContain('/admin/financial/payments');
    expect(drawerCode).toContain('/admin/financial/refunds');
    expect(drawerCode).toContain('/admin/financial/closeout');
    expect(drawerCode).toContain('/admin/financial/insurance');
    expect(drawerCode).toContain('/admin/financial/accruals');
    expect(drawerCode).toContain('/admin/catalog/services');
    expect(drawerCode).toContain('/admin/catalog/packages');
    expect(drawerCode).toContain('/admin/catalog/practitioners');
    expect(drawerCode).toContain('إعدادات المنشأة والتشغيل');
    expect(drawerCode).toContain('إدارة الطاقم والصلاحيات');
    expect(drawerCode).toContain('الأمان والتكاملات والنظام');
  });
});
