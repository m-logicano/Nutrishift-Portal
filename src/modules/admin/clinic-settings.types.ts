import { z } from 'zod';
import { CommissionRuleSchema } from './domain/accruals/accrual-types';
import { CompositePackageSchema, DoctorCustomizationSchema } from '../catalog/domain/catalog.types';
import { QUEUE_TIMING_BOUNDS } from '@/config/queue';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { STORAGE_CONFIG } from '@/config/storage';
import { ManualPaymentSettingsSchema } from '../appointments/domain/payment-proof.types';

export const CLINICAL_SERVICE_DEFAULT_DURATIONS: Record<string, number> = {
  new_visit: 30,
  vip_visit: 45,
  '1st_revisit': 20,
  '2nd_revisit': 20,
  free_visit: 30,
  'SRV-COUNSELING': 45,
  'SRV-INBODY-BASIC': 15,
  'SRV-INBODY-H40': 15,
  'SRV-INBODY-OMRON-BF511': 15,
  'SRV-INBODY-USA-H40': 10,
  'SRV-INBODY-OMRON-JP-BF511': 10,
  'SRV-INBODY-OMRON-DUAL-H40-BF511': 15,
};

export const PractitionerConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  specialty: z.string().default('Clinical Nutritionist'),
  active: z.boolean().default(true),
});

export type PractitionerConfig = z.infer<typeof PractitionerConfigSchema>;

export const QueueWaitThresholdsSchema = z.object({
  normalMinutes: z.number().int().min(1).max(180).default(15),
  moderateMinutes: z.number().int().min(1).max(240).default(30),
});

export type QueueWaitThresholds = z.infer<typeof QueueWaitThresholdsSchema>;

export const QueueTimingSettingsSchema = z.object({
  /** Rank threshold below which high-confidence projected slot time is displayed and alerted (default: 4) */
  projectionWindowRank: z
    .number()
    .int()
    .min(QUEUE_TIMING_BOUNDS.minWindowRank)
    .max(QUEUE_TIMING_BOUNDS.maxWindowRank)
    .default(QUEUE_TIMING_BOUNDS.defaultProjectionWindowRank),

  /** Delay variance in minutes required before showing an alert badge (default: 10m) */
  delayThresholdMinutes: z
    .number()
    .int()
    .min(1)
    .max(QUEUE_TIMING_BOUNDS.maxDurationMinutes)
    .default(QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes),

  /** Inter-appointment turnaround buffer inserted between consultations (default: 2m) */
  turnaroundBufferMinutes: z
    .number()
    .int()
    .min(0)
    .max(30)
    .default(QUEUE_TIMING_BOUNDS.defaultTurnaroundBufferMinutes),

  /** Flag to toggle adaptive pacing factor calculation vs flat nominal durations */
  enableAdaptivePacing: z.boolean().default(true),

  /** Minimum completed consultations required today before pacing multiplier activates */
  minCompletedSamplesForPacing: z
    .number()
    .int()
    .min(1)
    .max(10)
    .default(QUEUE_TIMING_BOUNDS.minCompletedSamplesForPacing),

  /** Outlier duration ceiling in minutes (default: 90m) */
  maxPacingDurationMinutes: z
    .number()
    .int()
    .min(30)
    .max(180)
    .default(QUEUE_TIMING_BOUNDS.maxPacingDurationMinutes),

  /** Outlier duration floor in minutes (default: 5m) */
  minPacingDurationMinutes: z
    .number()
    .int()
    .min(QUEUE_TIMING_BOUNDS.minDurationMinutes)
    .max(30)
    .default(QUEUE_TIMING_BOUNDS.minDurationMinutes),
});

export type QueueTimingSettings = z.infer<typeof QueueTimingSettingsSchema>;

export const CatalogConfigSchema = z.object({
  allowedItemGroups: z.array(z.string()).default([
    'استشارات عامة',
    'Nutrition Services',
    'Services',
    'خدمات التغذية',
    'استشارات التغذية',
  ]),
  excludedItemGroups: z.array(z.string()).default([
    'Demo Item Group',
    'Products',
    'Supplements',
    'Healthcare Services',
    'المختبرات والتحاليل',
    'الأشعة والتصوير',
    'طب الأسنان',
    'القلب والأوعية الدموية',
    'الطوارئ',
    'الأطفال',
    'الجلدية والتجميل',
  ]),
  excludedItemCodePrefixes: z.array(z.string()).default(['sku', 'sup-', 'ebook', 'ideal-weight', 'magical-tool']),
  subscriptionPackageItemCodes: z.array(z.string()).default([
    'prod_VGuLP2wWqCwfU4',
    'prod_VGuLKzWMT9TVVE',
    'prod_VGuLgsySQx2YWO',
    'prod_VGuLgXBRxzwktA',
    'SRV-NUTRI-PLAN-VIP',
    'SRV-NUTRI-PLAN-INT',
    'SRV-NUTRI-PLAN-COMP',
    'SRV-NUTRI-PLAN-BASIC',
    'SRV-NUTRITION-PLAN',
  ]),
});

export type CatalogConfig = z.infer<typeof CatalogConfigSchema>;

export const PublicQueueAnnouncementCategorySchema = z.enum([
  'general',
  'medical',
  'guideline',
  'schedule',
  'urgent',
]);
export type PublicQueueAnnouncementCategory = z.infer<typeof PublicQueueAnnouncementCategorySchema>;

export const PublicQueueAnnouncementSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  category: PublicQueueAnnouncementCategorySchema.default('general'),
  active: z.boolean().default(true),
  priority: z.number().int().default(1),
});

export type PublicQueueAnnouncement = z.infer<typeof PublicQueueAnnouncementSchema>;

export const PublicQueueDisplaySettingsSchema = z.object({
  marqueeTitle: z.string().default('تنبيهات العيادة:'),
  marqueeSpeedSeconds: z.number().int().min(5).max(120).default(25),
  announcements: z.array(PublicQueueAnnouncementSchema).default([
    {
      id: 'ann-1',
      text: 'يرجى من السادة المراجعين الكرام تجهيز بطاقة الهوية والتحاليل المخبرية السابقة قبل الدخول للطبيب',
      category: 'guideline',
      active: true,
      priority: 1,
    },
    {
      id: 'ann-2',
      text: 'يرجى إبقاء الهواتف في وضع الصامت داخل صالة الانتظار للحفاظ على هدوء وراحة المرضى',
      category: 'guideline',
      active: true,
      priority: 2,
    },
    {
      id: 'ann-3',
      text: 'استشارات التغذية العلاجية ومتابعة القياسات متوفرة يومياً من 9 صباحاً حتى 8 مساءً',
      category: 'schedule',
      active: true,
      priority: 3,
    },
    {
      id: 'ann-4',
      text: 'فريق التمريض جاهز لقياس المؤشرات الحيوية وفحص InBody قبل الدخول لعيادة الطبيب',
      category: 'medical',
      active: true,
      priority: 4,
    },
  ]),
  publicViewNotes: z.array(z.string()).default([
    'الرجاء التواجد في صالة الانتظار قبل الموعد بـ 10 دقائق لإجراء الفحوصات الأولية.',
    'في حال التأخر عن الموعد لأكثر من 15 دقيقة، سيتم إعادة جدولة الدور وفقاً للطاقة الاستيعابية.',
    'يرجى إبراز الباركود أو رقم التذكرة لموظف الاستقبال عند الدخول.',
  ]),
});

export type PublicQueueDisplaySettings = z.infer<typeof PublicQueueDisplaySettingsSchema>;

// --- Clinic Profile & Facility Identity Schema ---
export const ClinicProfileSchema = z.object({
  nameAr: z.string().default('عيادات نوتري شيفت التخصصية'),
  nameEn: z.string().default('NutriShift Specialized Clinics'),
  legalName: z.string().default('NutriShift Health Care LLC'),
  taxId: z.string().default(''),
  commercialRegister: z.string().default(''),
  phone: z.string().default('+20 100 000 0000'),
  phoneSecondary: z.string().default(''),
  whatsapp: z.string().default('+20 100 000 0000'),
  email: z.string().default('info@nutrishift.com'),
  supportEmail: z.string().default('support@nutrishift.com'),
  website: z.string().default('https://nutrishift.net'),
  addressStreet: z.string().default('شارع النصر، المعادي'),
  city: z.string().default('القاهرة'),
  state: z.string().default('القاهرة'),
  country: z.string().default('مصر'),
  postalCode: z.string().default('11728'),
  googleMapsUrl: z.string().default(''),
  logoUrl: z.string().default('/logo.png'),
  faviconUrl: z.string().default('/favicon.ico'),
});

export type ClinicProfile = z.infer<typeof ClinicProfileSchema>;

// --- Booking & Appointment Policies Schema ---
const leadTimeChannelSchema = (defaultMinutes: number) =>
  z
    .number()
    .int()
    .min(APPOINTMENTS_CONFIG.leadTimeBounds.minMinutes)
    .max(APPOINTMENTS_CONFIG.leadTimeBounds.maxMinutes)
    .default(defaultMinutes);

export const BookingLeadTimeByChannelSchema = z.object({
  staff: leadTimeChannelSchema(APPOINTMENTS_CONFIG.leadTimeMinutesByChannel.staff),
  patient_portal: leadTimeChannelSchema(APPOINTMENTS_CONFIG.leadTimeMinutesByChannel.patient_portal),
  public: leadTimeChannelSchema(APPOINTMENTS_CONFIG.leadTimeMinutesByChannel.public),
});

export type BookingLeadTimeByChannel = z.infer<typeof BookingLeadTimeByChannelSchema>;

export const BookingPoliciesSchema = z.object({
  defaultDurationMinutes: z.number().int().min(10).max(180).default(30),
  slotIntervalMinutes: z.number().int().min(5).max(60).default(30),
  advanceBookingMaxDays: z.number().int().min(1).max(365).default(60),
  cancellationCutoffHours: z.number().int().min(0).max(168).default(12),
  reschedulingCutoffHours: z.number().int().min(0).max(168).default(6),
  slotHoldTimeoutMinutes: z.number().int().min(5).max(60).default(15),
  autoConfirmOnlineBookings: z.boolean().default(true),
  leadTimeMinutesByChannel: BookingLeadTimeByChannelSchema.default(() =>
    BookingLeadTimeByChannelSchema.parse({})
  ),
  intakeDefaults: z
    .object({
      defaultSex: z.enum(['Male', 'Female', 'Other']).default('Other'),
      defaultCountry: z.string().default('Egypt'),
      defaultCustomerGroup: z.string().default('Commercial'),
    })
    .default({
      defaultSex: 'Other',
      defaultCountry: 'Egypt',
      defaultCustomerGroup: 'Commercial',
    }),
});

export type BookingPolicies = z.infer<typeof BookingPoliciesSchema>;

// --- Currencies & FX Rates Schema ---
export const CurrencySettingsSchema = z.object({
  baseCurrency: z.string().default('EGP'),
  supportedCurrencies: z.array(z.string()).default(['EGP', 'USD', 'SAR', 'AED', 'EUR']),
  fxRates: z.record(z.string(), z.number().positive()).default({
    USD: 50.0,
    SAR: 13.33,
    AED: 13.61,
    EUR: 54.5,
  }),
  decimalPrecision: z.number().int().min(0).max(4).default(2),
});

export type CurrencySettings = z.infer<typeof CurrencySettingsSchema>;

// --- Examination Suite & Service Unit Schema ---
export const ExaminationRoomSchema = z.object({
  id: z.string(),
  nameAr: z.string().min(1, 'اسم الغرفة مطلوب'),
  nameEn: z.string().optional(),
  serviceUnitDocName: z.string().optional(),
  roomType: z.enum(['consultation', 'inbody', 'procedure', 'triage']).default('consultation'),
  isActive: z.boolean().default(true),
});

export type ExaminationRoom = z.infer<typeof ExaminationRoomSchema>;

// --- Clinic Branch & Physical Facility Schema ---
export const ClinicBranchSchema = z.object({
  id: z.string(),
  code: z.string().min(2).max(10).toUpperCase(),
  nameAr: z.string().min(2, 'اسم الفرع بالعربية مطلوب'),
  nameEn: z.string().min(2, 'English branch name required'),
  isPrimary: z.boolean().default(false),
  isActive: z.boolean().default(true),
  phone: z.string().default(''),
  whatsapp: z.string().optional(),
  addressStreet: z.string().default(''),
  city: z.string().default('القاهرة'),
  state: z.string().default('القاهرة'),
  googleMapsUrl: z.string().optional().or(z.literal('')),
  workingDays: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4]),
  workingHoursStart: z.string().default('09:00'),
  workingHoursEnd: z.string().default('21:00'),
  costCenter: z.string().optional(),
  examinationRooms: z.array(ExaminationRoomSchema).default([]),
});

export type ClinicBranch = z.infer<typeof ClinicBranchSchema>;

/**
 * Resolves the primary/default branch from clinic defaults.
 * Fails loud if no physical branches are configured.
 */
export function getPrimaryBranch(defaults: { branches?: ClinicBranch[] }): ClinicBranch {
  if (!defaults.branches || defaults.branches.length === 0) {
    throw new Error('Configuration Error: No physical clinic branches registered in ClinicDefaults.');
  }
  const primary = defaults.branches.find((b) => b.isPrimary);
  if (primary) return primary;
  return defaults.branches[0];
}

/**
 * Resolves the active branch by ID, or falls back to the primary branch.
 * Fails loud if no physical branches are configured.
 */
export function getActiveBranch(
  defaults: { branches?: ClinicBranch[] },
  activeBranchId?: string | null
): ClinicBranch {
  if (!defaults.branches || defaults.branches.length === 0) {
    throw new Error('Configuration Error: No physical clinic branches registered in ClinicDefaults.');
  }
  if (activeBranchId) {
    const matched = defaults.branches.find((b) => b.id === activeBranchId);
    if (matched) return matched;
  }
  return getPrimaryBranch(defaults);
}

export const ClinicDefaultsSchema = z.object({
  // --- Branch & Facility Level Settings ---
  /**
   * Multi-branch registry for physical clinic facilities
   */
  branches: z.array(ClinicBranchSchema).default([
    {
      id: 'br_main',
      code: 'MDI',
      nameAr: 'عيادات نوتري شيفت - المقر الرئيسي (المعادي)',
      nameEn: 'NutriShift Specialized Clinics - HQ (Maadi)',
      isPrimary: true,
      isActive: true,
      phone: '+20 100 000 0000',
      addressStreet: 'شارع النصر، المعادي الجديدة',
      city: 'القاهرة',
      state: 'القاهرة',
      googleMapsUrl: '',
      workingDays: [0, 1, 2, 3, 4],
      workingHoursStart: '09:00',
      workingHoursEnd: '21:00',
      costCenter: 'Physical Clinic Operations - Main - NS',
      examinationRooms: [
        {
          id: 'room_01',
          nameAr: 'عيادة الكشف 1 (التغذية الإكلينيكية)',
          nameEn: 'Consultation Suite 1',
          roomType: 'consultation',
          isActive: true,
        },
        {
          id: 'room_inbody',
          nameAr: 'غرفة فحص InBody والقياسات الحيوية',
          nameEn: 'InBody Body Composition Suite',
          roomType: 'inbody',
          isActive: true,
        },
      ],
    },
  ]),

  /** Fallback duration for services that do not define an explicit duration in the catalog */
  defaultAppointmentDurationMinutes: z.number().default(30),
  /** Default appointment service category */
  defaultAppointmentType: z.string().default('Nutrition Consultation'),
  /**
   * Organization / Company Base Currency
   * @note Synced with ERPNext Company Document via CompanyAccountingGateway
   */
  defaultCurrency: z.string().default('EGP'),
  /**
   * @deprecated DOCTOR-LEVEL PARAMETER.
   * Appointment buffers are now configured per-doctor via DoctorCustomization.buffer_minutes
   * and evaluated directly in get-available-slots.action.ts.
   */
  bufferMinutes: z.number().int().min(0).max(120).default(0),

  // --- Facility Operating Schedule (Doors Open / Close) ---
  /** Days the physical facility is open */
  workingDays: z.array(z.number()).default([0, 1, 2, 3, 4]), // Sunday=0, Thursday=4
  /** Physical facility doors opening time (outer boundary for doctor shifts) */
  workingHoursStart: z.string().default('09:00'),
  /** Physical facility doors closing time (outer boundary for doctor shifts) */
  workingHoursEnd: z.string().default('21:00'),
  slotIntervalMinutes: z.number().default(30),

  // --- Doctor Master Data Fallback ---
  /**
   * @deprecated MASTER DATA.
   * Roster should resolve dynamically from ERPNext Healthcare Practitioner DocType.
   */
  activePractitioners: z.array(PractitionerConfigSchema).default([
    {
      id: 'Mahmoud Mostafa',
      name: 'د. محمود مصطفى',
      specialty: 'استشاري التغذية العلاجية والسمنة',
      active: true,
    },
    {
      id: 'Dr. Nada Ahmed',
      name: 'د. ندى أحمد',
      specialty: 'أخصائي التغذية العلاجية والسمنة',
      active: true,
    },
    {
      id: 'clinical-team',
      name: 'فريق التغذية الإكلينيكية',
      specialty: 'متابعة الحميات والقياسات',
      active: false,
    },
  ]),

  // Quick Patient Intake Presets
  defaultPatientSex: z.enum(['Male', 'Female', 'Other']).default('Other'),
  defaultCountry: z.string().default('Egypt'),
  defaultCustomerGroup: z.string().default('Commercial'),

  // --- Pricing Fallback ---
  /**
   * @deprecated CONFLICTING LEGACY PRICING.
   * Pricing is mastered dynamically in CatalogService (item standard rate) and DoctorCustomization.service_overrides.
   */
  consultationFees: z
    .object({
      initialEGP: z.number().default(500),
      followUpEGP: z.number().default(350),
      vipEGP: z.number().default(1000),
    })
    .default({
      initialEGP: 500,
      followUpEGP: 350,
      vipEGP: 1000,
    }),

  // Centralized Document Categories (aligned with STORAGE_CONFIG.CATEGORIES)
  documentCategories: z.array(z.string()).default([...STORAGE_CONFIG.CATEGORIES]),

  // Dynamic Catalog Configuration
  catalogConfig: CatalogConfigSchema.default(() => CatalogConfigSchema.parse({})),

  // FX Rate for EGP -> USD conversions
  fxRateEgpToUsd: z.number().positive().default(50),

  // Practitioner -> Service mapping (item_codes allowed for each practitioner; empty = all)
  practitionerServices: z.record(z.string(), z.array(z.string())).default({}),

  // Practitioner Pricing Overrides: { [practitionerId]: { [item_code]: { rateEgp?, durationMinutes? } } }
  practitionerPricing: z
    .record(
      z.string(),
      z.record(
        z.string(),
        z.object({
          rateEgp: z.number().nonnegative().optional(),
          durationMinutes: z.number().int().positive().optional(),
        })
      )
    )
    .default({}),

  // Practitioner Commission Rules: { [practitionerId]: CommissionRule }
  practitionerCommissionRules: z.record(z.string(), CommissionRuleSchema).default({}),

  // Composite Packages: { [packageId]: CompositePackage }
  compositePackages: z.record(z.string(), CompositePackageSchema).default({}),

  // Structured Practitioner Customizations: { [practitionerId]: DoctorCustomization }
  practitionerCustomizations: z.record(z.string(), DoctorCustomizationSchema).default({}),

  // Live Queue Elapsed Wait Severity Thresholds (Dynamic Config)
  queueWaitThresholds: QueueWaitThresholdsSchema.default(() => QueueWaitThresholdsSchema.parse({})),

  // Live Queue Timing & Adaptive Doctor Delay Telemetry (Dynamic Config)
  queueTimingSettings: QueueTimingSettingsSchema.default(() => QueueTimingSettingsSchema.parse({})),

  // Public Queue TV Signage Announcements & Visits-Queue-Public-View Notes (Dynamic & Customizable)
  publicQueueDisplaySettings: PublicQueueDisplaySettingsSchema.default(() =>
    PublicQueueDisplaySettingsSchema.parse({})
  ),

  // Extended Domain-Driven Settings
  clinicProfile: ClinicProfileSchema.default(() => ClinicProfileSchema.parse({})),
  bookingPolicies: BookingPoliciesSchema.default(() => BookingPoliciesSchema.parse({})),
  currencySettings: CurrencySettingsSchema.default(() => CurrencySettingsSchema.parse({})),
  manualPaymentSettings: ManualPaymentSettingsSchema.default(() =>
    ManualPaymentSettingsSchema.parse({
      enabled: true,
      channels: [
        {
          id: 'instapay_primary',
          type: 'instapay',
          nameAr: 'إنستاباي (InstaPay)',
          nameEn: 'InstaPay',
          accountIdentifier: 'nutrishift@instapay',
          accountHolderName: 'عيادات نوتري شفت التخصصية',
          instructionsAr:
            'قم بفتح تطبيق إنستاباي وتحويل الرسوم إلى عنوان الدفع أعلاه، ثم أدخل رقم المعاملة المرجعي لتأكيد حجزك فورياً.',
          instructionsEn:
            'Open InstaPay app and transfer to the payment address above, then enter your transaction reference number to confirm your booking immediately.',
          active: true,
          displayOrder: 1,
        },
        {
          id: 'vodafone_cash_primary',
          type: 'vodafone_cash',
          nameAr: 'فودافون كاش / محفظة ذكية',
          nameEn: 'Vodafone Cash / Smart Wallet',
          accountIdentifier: '01024146412',
          accountHolderName: 'عيادات نوتري شفت',
          instructionsAr:
            'قم بتحويل المبلغ إلى رقم فودافون كاش أعلاه، ثم أدخل رقم هاتفك المحول منه ورقم العملية.',
          instructionsEn:
            'Transfer to the Vodafone Cash number above, then enter your sender number and transaction ID.',
          active: true,
          displayOrder: 2,
        },
      ],
    })
  ),
});

export type ClinicDefaults = z.infer<typeof ClinicDefaultsSchema>;

export const DEFAULT_CLINIC_DEFAULTS: ClinicDefaults = ClinicDefaultsSchema.parse({});
