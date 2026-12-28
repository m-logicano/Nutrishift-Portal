export const PATIENT_PROFILE_SECTIONS = [
  'data',
  'appointments',
  'communications',
  'resources',
  'documents',
  'assessments',
  'vitals',
  'inbody',
  'investigations',
  'invoices',
  'audit',
] as const;

export type PatientProfileSectionKey = (typeof PATIENT_PROFILE_SECTIONS)[number];

export const PATIENT_DATA_SUB_SECTIONS = [
  'identity',
  'medical',
  'food_recall',
  'symptoms',
] as const;

export type PatientDataSubSectionKey = (typeof PATIENT_DATA_SUB_SECTIONS)[number];

export const PATIENT_EDITABLE_STATUSES = ['Active', 'Disabled'] as const;
export type PatientEditableStatus = (typeof PATIENT_EDITABLE_STATUSES)[number];

export const PATIENT_EDITABLE_SEX_VALUES = ['Female', 'Male', 'Other'] as const;
export type PatientEditableSex = (typeof PATIENT_EDITABLE_SEX_VALUES)[number];

export const NUTRITION_EDITABLE_SECTIONS = [
  'eatingBehavior',
  'dietaryPreferences',
  'weightHistory',
  'lifestyleActivity',
  'familyHistory',
] as const;
export type NutritionEditableSectionKey = (typeof NUTRITION_EDITABLE_SECTIONS)[number];

export const PATIENT_REFERRAL_SOURCE_VALUES = [
  'زيارة مباشرة (Walk-in)',
  'ترشيح من مريض سابق',
  'إعلان فيسبوك / انستجرام',
  'تحويل طبيب آخر',
  'تأمين صحي / تعاقد شركة',
  'جوجل ماب / الموقع',
] as const;

export const PATIENT_EDIT_CONFIG = {
  validation: {
    minNameLength: 2,
    maxNameLength: 120,
    maxShortTextLength: 120,
    maxNotesLength: 2_000,
    maxTagsLength: 500,
    maxPolicyNoLength: 80,
    maxCodeLength: 80,
    maxBirthAgeYears: 130,
    targetWeightKg: { min: 20, max: 400 },
    historyWeightKg: { min: 1, max: 500 },
    mealsPerDay: { min: 1, max: 12 },
    waterLitersPerDay: { min: 0, max: 20 },
    caffeineCupsPerDay: { min: 0, max: 30 },
    exerciseFrequencyPerWeek: { min: 0, max: 14 },
    previousDietAttemptsCount: { min: 0, max: 100 },
  },
  auditActions: {
    identityUpdate: 'patient.identity.update',
    emailLink: 'patient.email.link',
    insuranceUpdate: 'patient.insurance.update',
    clinicalUpdate: 'patient.clinical.update',
    nutritionSectionUpdate: 'patient.nutrition_section.update',
    accountDeactivate: 'patient.account.deactivate',
    accountReactivate: 'patient.account.reactivate',
    accountDelete: 'patient.account.delete',
    accountMerge: 'patient.account.merge',
  },
  cacheTags: {
    practitionersList: 'practitioners-list',
  },
} as const;

/**
 * Centralized Configuration for the Admin Full Patient Profile (Spec 077/078).
 * Adheres strictly to Constitution Principle II (No Hardcoded Values).
 */
export const PATIENT_PROFILE_CONFIG = {
  clipboardFeedbackMs: 2_500,
  hoverPreview: {
    openDelayMs: 120,
    closeDelayMs: 80,
    contactCacheTtlMs: 5 * 60 * 1_000, // 5 minutes — reuse fetched hover contact info
    contactBatchChunkSize: 100, // safe ERPNext "in" filter chunk size
  } as const,
  defaultSection: 'data' as PatientProfileSectionKey,
  defaultDataSubSection: 'identity' as PatientDataSubSectionKey,
  events: {
    refreshRequested: 'nutrishift:patient-profile:refresh',
    syncStateChanged: 'nutrishift:patient-profile:sync-state',
  } as const,
  dossierHeaderTones: {
    emerald: {
      headerBg: 'bg-emerald-50/90 hover:bg-emerald-100/70 border-emerald-200/80',
      iconWrap: 'bg-white border-emerald-200 text-[#1C3B2B]',
      titleColor: 'text-emerald-950',
      subtitleColor: 'text-emerald-800/80',
      chevronColor: 'text-emerald-700',
    },
    teal: {
      headerBg: 'bg-teal-50/90 hover:bg-teal-100/70 border-teal-200/80',
      iconWrap: 'bg-white border-teal-200 text-teal-800',
      titleColor: 'text-teal-950',
      subtitleColor: 'text-teal-800/80',
      chevronColor: 'text-teal-700',
    },
    amber: {
      headerBg: 'bg-amber-50/90 hover:bg-amber-100/70 border-amber-200/80',
      iconWrap: 'bg-white border-amber-200 text-amber-800',
      titleColor: 'text-amber-950',
      subtitleColor: 'text-amber-800/80',
      chevronColor: 'text-amber-700',
    },
    rose: {
      headerBg: 'bg-rose-50/90 hover:bg-rose-100/70 border-rose-200/80',
      iconWrap: 'bg-white border-rose-200 text-rose-700',
      titleColor: 'text-rose-950',
      subtitleColor: 'text-rose-800/80',
      chevronColor: 'text-rose-700',
    },
  } as const,
  assessmentSectionHeaderTones: {
    indigo: {
      cardBorder: 'border-indigo-200/90 hover:border-indigo-300',
      headerBg:
        'bg-gradient-to-r rtl:bg-gradient-to-l from-indigo-100/95 via-indigo-50/90 to-white hover:from-indigo-200/70 hover:via-indigo-50 hover:to-indigo-50/40 border-s-4 border-s-indigo-600 border-b-indigo-200/80',
      iconWrap:
        'bg-gradient-to-br from-indigo-600 to-indigo-700 border-indigo-500/40 text-white shadow-sm',
      titleColor: 'text-indigo-950',
      subtitleColor: 'text-indigo-800/85',
      badgeClass: 'bg-indigo-950 border-indigo-900 text-[#E7C67A] shadow-2xs',
      chevronWrap:
        'bg-white border-indigo-200 text-indigo-700 shadow-2xs group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600',
    },
    emerald: {
      cardBorder: 'border-emerald-200/90 hover:border-emerald-300',
      headerBg:
        'bg-gradient-to-r rtl:bg-gradient-to-l from-emerald-100/95 via-teal-50/85 to-white hover:from-emerald-200/70 hover:via-teal-50/95 hover:to-emerald-50/40 border-s-4 border-s-[#1C3B2B] border-b-emerald-200/80',
      iconWrap:
        'bg-gradient-to-br from-[#1C3B2B] to-emerald-700 border-[#1C3B2B]/40 text-[#E7C67A] shadow-sm',
      titleColor: 'text-[#12251B]',
      subtitleColor: 'text-emerald-900/80',
      badgeClass: 'bg-[#1C3B2B] border-[#12251B] text-[#E7C67A] shadow-2xs',
      chevronWrap:
        'bg-white border-emerald-200 text-[#1C3B2B] shadow-2xs group-hover:bg-[#1C3B2B] group-hover:text-[#E7C67A] group-hover:border-[#1C3B2B]',
    },
  } as const,
  auditLogLimit: 30,
  appointmentsFetchLimit: 200,
  minTelDigits: 6,
  missingTimeSortSentinel: '23:59:59' as const,
  defaultBadgeStyle: 'bg-slate-100 text-slate-700 border-slate-200' as const,
  ageBounds: {
    minYears: 0,
    maxYears: 130,
  },
  subscription: {
    expiringSoonThresholdDays: 7,
    freeTierKey: 'free' as const,
  },
  appointmentStatusBuckets: {
    completed: ['Closed'] as const,
    upcoming: ['Scheduled', 'Open', 'Checked In', 'Rescheduled', 'In Examination'] as const,
    cancelledOrNoShow: ['Cancelled', 'No-Show'] as const,
  },
  routes: {
    patientsDirectory: '/admin/patients',
    bookAppointment: '/admin/appointments',
    uploadDocument: '/admin/documents',
    profile: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId.trim())}`,
  },
  api: {
    sectionsBundle: (patientId: string): string =>
      `/api/admin/patients/${encodeURIComponent(patientId)}/sections`,
    lifecyclePreflight: (patientId: string): string =>
      `/api/admin/patients/${encodeURIComponent(patientId)}/lifecycle-preflight`,
    contactSummary: (patientId: string): string =>
      `/api/admin/patients/${encodeURIComponent(patientId.trim())}/contact`,
    mergePreflight: '/api/admin/patients/merge-preflight',
    orphanLeadsSearch: '/api/admin/patients/leads-search',
  },
  appointmentStatusStyles: {
    Scheduled: 'bg-sky-50 text-sky-800 border-sky-200',
    Open: 'bg-sky-50 text-sky-800 border-sky-200',
    'Checked In': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'In Examination': 'bg-teal-50 text-teal-800 border-teal-200',
    Closed: 'bg-slate-100 text-slate-700 border-slate-200',
    Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    'No-Show': 'bg-amber-50 text-amber-800 border-amber-200',
    Rescheduled: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  } as const,
  assessmentStatusStyles: {
    Submitted: 'bg-sky-50 text-sky-700 border-sky-200',
    In_Review: 'bg-amber-50 text-amber-800 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Archived: 'bg-slate-100 text-slate-600 border-slate-200',
    Conflict: 'bg-rose-50 text-rose-700 border-rose-200',
  } as const,
  invoiceStatusStyles: {
    Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Unpaid: 'bg-amber-50 text-amber-800 border-amber-200',
    Overdue: 'bg-rose-50 text-rose-800 border-rose-200',
    PartlyPaid: 'bg-sky-50 text-sky-800 border-sky-200',
    'Partly Paid': 'bg-sky-50 text-sky-800 border-sky-200',
    Return: 'bg-purple-50 text-purple-800 border-purple-200',
    Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  } as const,
} as const;
