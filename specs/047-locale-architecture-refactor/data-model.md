# Data Model & Dictionary Schema: Admin Shell & Scalable Localization

**Feature**: `047-locale-architecture-refactor`  
**Date**: 2026-11-11  

---

## 1. Admin Shell Translation Schema (`AdminShellTranslations`)

The `adminShell` property in `PortalTranslations` defines all shell-level navigation, roles, topbar pills, and quick search strings.

```typescript
export interface AdminShellTranslations {
  roles: {
    admin: string;
    receptionist: string;
    dietitian: string;
    staff: string;
  };
  groups: {
    dailyOps: string;
    communications: string;
    referrals: string;
    financial: string;
  };
  nav: {
    dashboard: string;
    appointments: string;
    queue: string;
    patients: string;
    notifications: string;
    communications: string;
    workflows: string;
    referrals: string;
    invoices: string;
    payments: string;
    refunds: string;
    closeout: string;
    insurance: string;
    accruals: string;
  };
  badges: {
    live: string;
    new: string;
  };
  topBar: {
    connectedServer: string;
    patientPortalLink: string;
    shiftHoursPrefix: string;
    commandPalettePlaceholder: string;
    commandPaletteAria: string;
    languageToggleAria: string;
    languageArabic: string;
    languageEnglish: string;
  };
}
```

---

## 2. Updated `PortalTranslations` Interface

```typescript
export interface PortalTranslations {
  common: CommonTranslations;
  nav: NavigationTranslations;
  reception: ReceptionTranslations;
  adminShell: AdminShellTranslations;
  // ... other existing domain slices
}
```

Every supported locale (`saTranslations`, `egTranslations`, `enTranslations`) must strictly provide an `adminShell` object. Missing fields will trigger compile-time type errors without runtime fallbacks.

---

## 3. Cookie & Locale State Schema

| Field | Source | Allowed Values | Default | Storage Mechanism |
|---|---|---|---|---|
| `locale` | Cookie `NEXT_LOCALE` | `'eg'`, `'sa'`, `'ae'`, `'ar'`, `'en'` | `'eg'` | Cookie (365 days, `SameSite=Lax`) |
| `dir` | `LOCALES_CONFIG[locale].dir` | `'rtl'`, `'ltr'` | `'rtl'` | HTML attribute `dir` |
| `lang` | `isEn ? 'en' : 'ar'` | `'en'`, `'ar'` | `'ar'` | HTML attribute `lang` |
