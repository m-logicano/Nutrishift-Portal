# Data Model: Appointments Booking Tab Localization

**Feature**: `045-booking-tab-localization`
**Date**: 2026-11-10

---

## 1. Schema: Appointments Copy Extensions (`src/copy/appointments.ts`)

```typescript
export interface AppointmentsCopySchema {
  ar: AppointmentsLocaleDictionary;
  en: AppointmentsLocaleDictionary;
}

export interface AppointmentsLocaleDictionary {
  // Existing namespaces:
  slots: SlotsCopy;
  dayStatus: DayStatusCopy;
  calendar: CalendarCopy;
  confirmationToggle: ConfirmationToggleCopy;
  confirmationSelector: ConfirmationSelectorCopy;
  directoryConfirmation: DirectoryConfirmationCopy;
  publicBooking: PublicBookingCopy;
  doctorStatus: DoctorStatusCopy;
  addons: AddonsCopy;
  paymentPresets: PaymentPresetsCopy;
  primaryServiceCatalog: PrimaryServiceCatalogCopy;
  customization: CustomizationCopy;
  publicBookingShare: PublicBookingShareCopy;
  feeCollectionModal: FeeCollectionModalCopy;

  // NEW namespaces for Feature 045:
  desk: DeskCopy;
  quickBooking: QuickBookingCopy;
  paymentControl: PaymentControlCopy;
}

export interface DeskCopy {
  quickAppointmentBtn: string;
  tabDirectory: string;
  tabCalendar: string;
  tabBooking: string;
}

export interface QuickBookingCopy {
  totalDurationLabel: (mins: number) => string;
  activePackageBanner: {
    title: (packageName: string) => string;
    activeBadge: string;
    quotasLabel: (quotasFormatted: string) => string;
    deductOption: string;
  };
  primaryServiceLabel: string;
  addons: {
    selectedCountBadge: (count: number) => string;
    totalAddedSummary: (mins: number, fee: number) => string;
    hint: string;
    availableCount: (count: number) => string;
    emptySearch: string;
    zeroDuration: string;
    durationMins: (mins: number) => string;
    feeAmount: (fee: number) => string;
    addonBadge: string;
    removeTooltip: string;
    removeAriaLabel: string;
    footerTitle: string;
    footerDuration: (mins: number) => string;
    footerFee: (fee: number) => string;
  };
  summary: {
    durationUnit: string;
    packageCoveredNotice: string;
    submittingBtn: string;
  };
}

export interface PaymentControlCopy {
  timingLabel: string;
  timingOptions: {
    immediate: { title: string; desc: string };
    later: { title: string; desc: string };
    insurance: { title: string; desc: string };
    free: { title: string; desc: string };
  };
  modesLabel: string;
  modes: {
    Cash: string;
    Card: string;
    InstaPay: string;
    'Vodafone Cash': string;
    'Bank Transfer': string;
    Insurance: string;
  };
  amountSection: {
    title: string;
    serviceFee: (amount: number) => string;
    currency: string;
    presetAriaLabel: string;
    presets: {
      full: (amount: number) => string;
      p75: (amount: number) => string;
      p50: (amount: number) => string;
      p25: (amount: number) => string;
      zero: string;
      custom: (amount: number) => string;
    };
    stepper: {
      decreaseTitle: (step: number) => string;
      increaseTitle: (step: number) => string;
      decreaseAria: (step: number) => string;
      increaseAria: (step: number) => string;
    };
  };
  referenceSection: {
    label: string;
    optionalBadge: string;
    placeholder: string;
    ariaLabel: string;
    hint: string;
  };
  insuranceSection: {
    title: string;
    companyLabel: string;
    companyPlaceholder: string;
    policyLabel: string;
    policyPlaceholder: string;
    copayLabel: string;
    copayPlaceholder: string;
  };
  ledger: {
    title: string;
    patientPrefix: (name: string) => string;
    statuses: {
      paid: string;
      partiallyPaid: string;
      unpaid: string;
      insurance: string;
      free: string;
    };
    grossLabel: string;
    paidLabel: string;
    remainingLabel: string;
    discountTitle: string;
    discountPercent: string;
    discountFixed: string;
    discountAriaLabel: string;
    discountFullGrant: string;
  };
}
```

---

## 2. Schema: Portal Translations Extensions (`src/lib/i18n/dictionaries.ts`)

Extension of `PortalTranslations['reception']`:
```typescript
interface PortalTranslations {
  reception?: {
    // existing fields...
    tabCalendar?: string;
    quickAppointmentBtn?: string;
    noPatientsYet?: string;
  };
}
```
