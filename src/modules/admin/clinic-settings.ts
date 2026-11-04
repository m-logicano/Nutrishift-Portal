import 'server-only';
import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { logAudit } from '@/lib/audit/logger';
import { CommissionRuleSchema } from './domain/accruals/accrual-types';
import { CompositePackageSchema, DoctorCustomizationSchema } from '../catalog/domain/catalog.types';
import { QUEUE_TIMING_BOUNDS } from '@/config/queue';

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

export const ClinicDefaultsSchema = z.object({
  // --- Branch & Facility Level Settings ---
  /** Fallback duration for services that do not define an explicit duration in the catalog */
  defaultAppointmentDurationMinutes: z.number().default(30),
  /** Default appointment service category */
  defaultAppointmentType: z.string().default('Nutrition Consultation'),
  /** Branch / Facility Name (ERPNext Branch) */
  defaultClinicBranch: z.string().default('NutriShift Main Clinic'),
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

  // Centralized Document Categories
  documentCategories: z.array(z.string()).default([
    'Diet Plan',
    'Lab Test / InBody',
    'Prescription',
    'Medical Report',
    'General Document',
  ]),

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
});

export type ClinicDefaults = z.infer<typeof ClinicDefaultsSchema>;

export const DEFAULT_CLINIC_DEFAULTS: ClinicDefaults = ClinicDefaultsSchema.parse({});

const REDIS_CONFIG_KEY = 'clinic:defaults';
const REDIS_TTL_SECONDS = 3600; // 1 hour cache
const ERPNEXT_NOTE_TITLE = 'nutrishift_clinic_defaults';

// ERPNext Note DocType schema
const NoteDocSchema = z.object({
  name: z.string(),
  title: z.string().optional(),
  content: z.string().optional().nullable(),
});

/**
 * Retrieves the clinic defaults JSON configuration.
 * Resolution chain: Redis cache (<1ms) -> ERPNext Note DocType -> Default fallback with auto-bootstrap.
 */
export async function getClinicDefaults(): Promise<ClinicDefaults> {
  // 1. Check Redis cache
  try {
    const cached = await redis.get(REDIS_CONFIG_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      return ClinicDefaultsSchema.parse(parsed);
    }
  } catch (redisErr) {
    console.warn('[Clinic Defaults] Redis read notice:', redisErr);
  }

  // 2. Fetch from ERPNext
  try {
    const notes = await erpnext.get<Array<z.infer<typeof NoteDocSchema>>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_NOTE_TITLE}"]]&fields=["name","title","content"]`,
      z.array(NoteDocSchema),
      { revalidate: 60, tags: ['clinic-defaults'] }
    );

    if (notes && notes.length > 0 && notes[0].content) {
      try {
        const rawJson = JSON.parse(notes[0].content);
        const validated = ClinicDefaultsSchema.parse(rawJson);

        // Store back into Redis
        await redis.set(REDIS_CONFIG_KEY, JSON.stringify(validated), 'EX', REDIS_TTL_SECONDS);
        return validated;
      } catch (jsonErr) {
        console.error('[Clinic Defaults] Corrupted JSON in ERPNext Note:', jsonErr);
      }
    } else {
      // 3. Auto-bootstrap defaults in ERPNext so it exists permanently
      await bootstrapClinicDefaultsInERPNext();
    }
  } catch (erpErr) {
    console.warn('[Clinic Defaults] Error fetching from ERPNext, returning fallback:', erpErr);
  }

  return DEFAULT_CLINIC_DEFAULTS;
}

/**
 * Persists updated clinic defaults into ERPNext and purges caches.
 */
export async function updateClinicDefaults(
  updated: Partial<ClinicDefaults>,
  actor: { email: string; role: string }
): Promise<ClinicDefaults> {
  const current = await getClinicDefaults();
  const merged = ClinicDefaultsSchema.parse({
    ...current,
    ...updated,
  });

  const serialized = JSON.stringify(merged, null, 2);

  // 1. Upsert into ERPNext Note
  try {
    const existing = await erpnext.get<Array<{ name: string; title?: string }>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_NOTE_TITLE}"]]&fields=["name","title"]`,
      z.array(z.object({ name: z.string(), title: z.string().optional() }))
    );

    if (existing && existing.length > 0) {
      await erpnext.put(
        `/api/resource/Note/${encodeURIComponent(existing[0].name)}`,
        z.any(),
        { content: serialized }
      );
    } else {
      await erpnext.post(
        '/api/resource/Note',
        z.any(),
        {
          title: ERPNEXT_NOTE_TITLE,
          content: serialized,
          public: 0,
        }
      );
    }
  } catch (err) {
    console.error('[Clinic Defaults] Failed to persist to ERPNext:', err);
    throw new Error('Failed to update clinic defaults in ERPNext.');
  }

  // 2. Refresh Redis cache
  await redis.set(REDIS_CONFIG_KEY, JSON.stringify(merged), 'EX', REDIS_TTL_SECONDS);
  try {
    revalidateTag('catalog', { expire: 0 });
    revalidateTag('clinic-defaults', { expire: 0 });
    await redis.del('clinic:catalog-config');
  } catch (cErr) {
    console.warn('[Clinic Defaults] Cache revalidation notice:', cErr);
  }

  // 3. Log audit event
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'clinic_defaults.update',
    targetType: 'ClinicDefaults',
    targetId: ERPNEXT_NOTE_TITLE,
    metadata: {
      updatedFields: Object.keys(updated),
    },
  });

  return merged;
}

/**
 * Creates the initial Note record in ERPNext with default settings.
 */
async function bootstrapClinicDefaultsInERPNext(): Promise<void> {
  try {
    const serialized = JSON.stringify(DEFAULT_CLINIC_DEFAULTS, null, 2);
    await erpnext.post(
      '/api/resource/Note',
      z.any(),
      {
        title: ERPNEXT_NOTE_TITLE,
        content: serialized,
        public: 0,
      }
    );
    await redis.set(REDIS_CONFIG_KEY, JSON.stringify(DEFAULT_CLINIC_DEFAULTS), 'EX', REDIS_TTL_SECONDS);
  } catch (err) {
    console.warn('[Clinic Defaults Bootstrap] Notice creating initial defaults in ERPNext:', err);
  }
}
