import { describe, it, expect } from 'vitest';
import { DICTIONARIES, getPortalTranslations } from '@/lib/i18n/dictionaries';
import { isArabicLocale } from '@/lib/formatters/time';
import type { SupportedLocale } from '@/lib/i18n/types';

describe('Feature 047: Admin Shell Localization & Dictionaries (T001 - T003)', () => {
  const supportedLocales: SupportedLocale[] = ['sa', 'eg', 'ae', 'ar', 'en'];

  describe('Locale & Direction Helpers', () => {
    it('identifies Arabic dialect locales as RTL', () => {
      expect(isArabicLocale('ar')).toBe(true);
      expect(isArabicLocale('eg')).toBe(true);
      expect(isArabicLocale('sa')).toBe(true);
      expect(isArabicLocale('ae')).toBe(true);
    });

    it('identifies English as LTR / non-Arabic', () => {
      expect(isArabicLocale('en')).toBe(false);
    });
  });

  describe('AdminShellTranslations Completeness Across Locales', () => {
    supportedLocales.forEach((locale) => {
      it(`provides full adminShell translation object for '${locale}' without missing keys`, () => {
        const t = getPortalTranslations(locale);
        expect(t.adminShell).toBeDefined();

        // Roles
        expect(t.adminShell.roles.admin).toBeTruthy();
        expect(t.adminShell.roles.receptionist).toBeTruthy();
        expect(t.adminShell.roles.dietitian).toBeTruthy();
        expect(t.adminShell.roles.staff).toBeTruthy();

        // Groups
        expect(t.adminShell.groups.dailyOps).toBeTruthy();
        expect(t.adminShell.groups.communications).toBeTruthy();
        expect(t.adminShell.groups.referrals).toBeTruthy();
        expect(t.adminShell.groups.financial).toBeTruthy();
        expect(t.adminShell.groups.catalog).toBeTruthy();
        expect(t.adminShell.groups.clinicalVault).toBeTruthy();
        expect(t.adminShell.groups.systemConfig).toBeTruthy();

        // Nav
        expect(t.adminShell.nav.dashboard).toBeTruthy();
        expect(t.adminShell.nav.appointments).toBeTruthy();
        expect(t.adminShell.nav.queue).toBeTruthy();
        expect(t.adminShell.nav.patients).toBeTruthy();
        expect(t.adminShell.nav.onlineCare).toBeTruthy();
        expect(t.adminShell.nav.notifications).toBeTruthy();
        expect(t.adminShell.nav.communications).toBeTruthy();
        expect(t.adminShell.nav.workflows).toBeTruthy();
        expect(t.adminShell.nav.referrals).toBeTruthy();
        expect(t.adminShell.nav.invoices).toBeTruthy();
        expect(t.adminShell.nav.payments).toBeTruthy();
        expect(t.adminShell.nav.refunds).toBeTruthy();
        expect(t.adminShell.nav.closeout).toBeTruthy();
        expect(t.adminShell.nav.insurance).toBeTruthy();
        expect(t.adminShell.nav.accruals).toBeTruthy();
        expect(t.adminShell.nav.settingsFacility).toBeTruthy();
        expect(t.adminShell.nav.settingsStaff).toBeTruthy();
        expect(t.adminShell.nav.settingsSecurity).toBeTruthy();

        // Badges
        expect(t.adminShell.badges.live).toBeTruthy();
        expect(t.adminShell.badges.newBadge).toBeTruthy();
        expect(t.adminShell.badges.remote).toBeTruthy();
        expect(t.adminShell.badges.adminBadge).toBeTruthy();

        // Routes
        expect(t.adminShell.routes.appointments).toBeTruthy();
        expect(t.adminShell.routes.queue).toBeTruthy();
        expect(t.adminShell.routes.patients).toBeTruthy();
        expect(t.adminShell.routes.financial).toBeTruthy();
        expect(t.adminShell.routes.notifications).toBeTruthy();
        expect(t.adminShell.routes.communications).toBeTruthy();
        expect(t.adminShell.routes.catalog).toBeTruthy();
        expect(t.adminShell.routes.documents).toBeTruthy();
        expect(t.adminShell.routes.staff).toBeTruthy();
        expect(t.adminShell.routes.security).toBeTruthy();
        expect(t.adminShell.routes.settings).toBeTruthy();
        expect(t.adminShell.routes.ops).toBeTruthy();
        expect(t.adminShell.routes.dashboard).toBeTruthy();

        // TopBar
        expect(t.adminShell.topBar.connectedServer).toBeTruthy();
        expect(t.adminShell.topBar.patientPortalLink).toBeTruthy();
        expect(t.adminShell.topBar.shiftHoursPrefix).toBeTruthy();
        expect(t.adminShell.topBar.commandPaletteTrigger).toBeTruthy();
        expect(t.adminShell.topBar.commandPalettePlaceholder).toBeTruthy();
        expect(t.adminShell.topBar.commandPaletteTitle).toBeTruthy();
        expect(t.adminShell.topBar.commandPaletteEmpty).toBeTruthy();
        expect(t.adminShell.topBar.commandPaletteLoading).toBeTruthy();
        expect(t.adminShell.topBar.languageToggleAria).toBeTruthy();
        expect(t.adminShell.topBar.languageArabic).toBeTruthy();
        expect(t.adminShell.topBar.languageEnglish).toBeTruthy();
        expect(t.adminShell.topBar.branchPrefix).toBeTruthy();
        expect(t.adminShell.topBar.minutesShort).toBeTruthy();
        expect(t.adminShell.topBar.visitShort).toBeTruthy();
        expect(t.adminShell.topBar.logout).toBeTruthy();

        // Drawer
        expect(t.adminShell.drawer.activeUserPrefix).toBeTruthy();
        expect(t.adminShell.drawer.openMenuAria).toBeTruthy();
        expect(t.adminShell.drawer.closeMenuAria).toBeTruthy();
        expect(t.adminShell.drawer.consoleTagline).toBeTruthy();
        expect(t.adminShell.drawer.adminConsoleBadge).toBeTruthy();
        expect(t.adminShell.drawer.brandName).toBeTruthy();
      });
    });
  });

  describe('Bilingual Parity & No Silent Fallbacks', () => {
    it('provides genuine English translations for English locale without Arabic characters', () => {
      const en = DICTIONARIES.en.adminShell;
      const arabicPattern = /[\u0600-\u06FF]/;

      expect(arabicPattern.test(en.roles.admin)).toBe(false);
      expect(arabicPattern.test(en.roles.receptionist)).toBe(false);
      expect(arabicPattern.test(en.groups.dailyOps)).toBe(false);
      expect(arabicPattern.test(en.nav.appointments)).toBe(false);
      expect(arabicPattern.test(en.nav.queue)).toBe(false);
      expect(arabicPattern.test(en.badges.live)).toBe(false);
      expect(arabicPattern.test(en.topBar.connectedServer)).toBe(false);
      expect(arabicPattern.test(en.topBar.commandPalettePlaceholder)).toBe(false);

      expect(en.roles.admin).toBe('System Admin');
      expect(en.roles.receptionist).toBe('Reception Desk');
      expect(en.groups.dailyOps).toBe('Daily Operations');
      expect(en.nav.appointments).toBe('Reception & Bookings');
      expect(en.badges.live).toBe('Live');
      expect(en.topBar.connectedServer).toBe('Server Connected');
    });

    it('provides genuine Arabic translations for Arabic locales with Arabic characters', () => {
      const sa = DICTIONARIES.sa.adminShell;
      const eg = DICTIONARIES.eg.adminShell;
      const arabicPattern = /[\u0600-\u06FF]/;

      expect(arabicPattern.test(sa.roles.admin)).toBe(true);
      expect(arabicPattern.test(sa.nav.appointments)).toBe(true);
      expect(arabicPattern.test(sa.topBar.connectedServer)).toBe(true);

      expect(arabicPattern.test(eg.roles.admin)).toBe(true);
      expect(arabicPattern.test(eg.nav.appointments)).toBe(true);
      expect(arabicPattern.test(eg.topBar.connectedServer)).toBe(true);
    });

    it('strictly satisfies Constitution Principle I: no undefined leaf values in any dictionary', () => {
      function assertNoUndefinedLeaves(obj: Record<string, unknown>, path = '') {
        for (const [key, value] of Object.entries(obj)) {
          const currentPath = path ? `${path}.${key}` : key;
          expect(value, `Expected leaf at ${currentPath} to not be undefined or null`).not.toBeUndefined();
          expect(value, `Expected leaf at ${currentPath} to not be undefined or null`).not.toBeNull();
          if (typeof value === 'object' && value !== null) {
            assertNoUndefinedLeaves(value as Record<string, unknown>, currentPath);
          } else {
            expect(typeof value, `Expected leaf at ${currentPath} to be a string`).toBe('string');
            expect((value as string).trim().length, `Expected leaf at ${currentPath} to not be empty`).toBeGreaterThan(0);
          }
        }
      }

      supportedLocales.forEach((loc) => {
        assertNoUndefinedLeaves(DICTIONARIES[loc].adminShell as unknown as Record<string, unknown>, `DICTIONARIES.${loc}.adminShell`);
      });
    });
  });
});
