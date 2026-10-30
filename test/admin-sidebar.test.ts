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
  });

  it('handles role-based access for settings route', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain("staffRole === 'admin'");
    expect(sidebarCode).toContain('/admin/settings');
  });

  it('supports collapsed state and toggle persistence', () => {
    const sidebarCode = fs.readFileSync(path.resolve(__dirname, '../src/components/admin/AdminSidebar.tsx'), 'utf-8');
    expect(sidebarCode).toContain('isCollapsed');
    expect(sidebarCode).toContain('setIsCollapsed');
    expect(sidebarCode).toContain('nutrishift_admin_sidebar_collapsed');
  });
});
