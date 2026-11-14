import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { DICTIONARIES } from '@/lib/i18n/dictionaries';
import { CARE_CONFIG } from '@/config/care';

describe('AdminSidebar & MobileNavDrawer — Case Follow-ups (متابعة الحالات)', () => {
  const sidebarCode = fs.readFileSync(
    path.resolve(__dirname, '../AdminSidebar.tsx'),
    'utf-8'
  );
  const drawerCode = fs.readFileSync(
    path.resolve(__dirname, '../MobileNavDrawer.tsx'),
    'utf-8'
  );

  it('defines the dedicated caseFollowups group in both Arabic and English dictionaries', () => {
    expect(DICTIONARIES.ar.adminShell.groups.caseFollowups).toBe('متابعة الحالات');
    expect(DICTIONARIES.sa.adminShell.groups.caseFollowups).toBe('متابعة الحالات');
    expect(DICTIONARIES.eg.adminShell.groups.caseFollowups).toBe('متابعة الحالات');
    expect(DICTIONARIES.ae.adminShell.groups.caseFollowups).toBe('متابعة الحالات');
    expect(DICTIONARIES.en.adminShell.groups.caseFollowups).toBe('Case Follow-ups');

    expect(DICTIONARIES.ar.adminShell.nav.onlineCare).toBe('المتابعات الأونلاين');
    expect(DICTIONARIES.ar.adminShell.nav.clinicCare).toBe('متابعات العيادات');
    expect(DICTIONARIES.ar.adminShell.nav.vitalsHub).toBe('السجل الصحي والقياسات');

    expect(DICTIONARIES.en.adminShell.nav.onlineCare).toBe('Online Care');
    expect(DICTIONARIES.en.adminShell.nav.clinicCare).toBe('Clinic Care');
    expect(DICTIONARIES.en.adminShell.nav.vitalsHub).toBe('Vitals & Measurements');
  });

  it('AdminSidebar contains case-followups group and all three clinical hubs', () => {
    expect(sidebarCode).toContain("id: 'case-followups'");
    expect(sidebarCode).toContain('t.adminShell.groups.caseFollowups');
    expect(sidebarCode).toContain(CARE_CONFIG.routes.online.root);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.online.sessions);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.online.assessments);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.online.plans);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.clinic.root);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.clinic.sessions);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.clinic.assessments);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.clinic.plans);
    expect(sidebarCode).toContain(CARE_CONFIG.routes.vitals.root);

    // Ensure case-followups group is accessible to clinical staff (not adminOnly)
    const caseFollowupsBlockStart = sidebarCode.indexOf("id: 'case-followups'");
    const nextGroupStart = sidebarCode.indexOf("id: 'communications-hub'");
    const caseFollowupsBlock = sidebarCode.slice(caseFollowupsBlockStart, nextGroupStart);
    expect(caseFollowupsBlock).not.toContain('adminOnly: true');
  });

  it('MobileNavDrawer mirrors case-followups group and nested items', () => {
    expect(drawerCode).toContain('t.adminShell.groups.caseFollowups');
    expect(drawerCode).toContain(CARE_CONFIG.routes.online.sessions);
    expect(drawerCode).toContain(CARE_CONFIG.routes.online.assessments);
    expect(drawerCode).toContain(CARE_CONFIG.routes.online.plans);
    expect(drawerCode).toContain(CARE_CONFIG.routes.clinic.sessions);
    expect(drawerCode).toContain(CARE_CONFIG.routes.clinic.assessments);
    expect(drawerCode).toContain(CARE_CONFIG.routes.clinic.plans);
    expect(drawerCode).toContain(CARE_CONFIG.routes.vitals.root);
  });
});
