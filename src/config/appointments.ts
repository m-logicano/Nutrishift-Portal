/**
 * Centralized Appointments & Desk Configuration
 * Strictly adheres to Rule §2 (No Hardcoded Values)
 */

export const BOOKING_CHANNELS = ['staff', 'patient_portal', 'public'] as const;
export type BookingChannel = (typeof BOOKING_CHANNELS)[number];

export const BOOKING_MODES = ['time_slotted', 'sequential'] as const;
export type BookingMode = (typeof BOOKING_MODES)[number];

export const PERIOD_ONLINE_ACCESS_MODES = ['all_hours', 'staff_only', 'custom_window'] as const;
export type PeriodOnlineAccess = (typeof PERIOD_ONLINE_ACCESS_MODES)[number];

export const APPOINTMENTS_CONFIG = {
  /**
   * Validation bounds and defaults for sequential (order-based) period capacity and locking.
   */
  sequential: {
    defaultMaxCapacity: 20,
    minCapacity: 1,
    maxCapacity: 200,
    periodLockTtlSeconds: 15,
  },

  /**
   * Validation bounds (in minutes) for configurable per-channel booking lead times.
   */
  leadTimeBounds: {
    minMinutes: 0,
    maxMinutes: 1440,
  },

  /**
   * Default minimum lead time (in minutes from "now") required before a same-day slot can be booked.
   * Overridden at runtime by ClinicDefaults.bookingPolicies.leadTimeMinutesByChannel.
   * Staff walk-in/reception booking allows immediate slots (0 min), while patient portal
   * and public self-booking enforce a buffer to prevent zero-notice bookings.
   */
  leadTimeMinutesByChannel: {
    staff: 0,
    patient_portal: 30,
    public: 30,
  } satisfies Record<BookingChannel, number>,

  /**
   * Pagination limits for ERPNext API queries
   */
  pagination: {
    /** Default page length for reception desk and queue listing */
    defaultDeskPageSize: Number(process.env.APPOINTMENT_DESK_PAGE_SIZE) || 100,
    /** Default batch size for background worker processing (no-shows, queue recalculation) */
    defaultBatchPageSize: Number(process.env.APPOINTMENT_BATCH_PAGE_SIZE) || 200,
    /** Absolute upper bound for single query requests to prevent OOM/timeouts */
    maxPageSize: 500,
  },

  /**
   * Next.js cache revalidation and tagging
   */
  cache: {
    /** Revalidation TTL in seconds for appointment desk lists */
    deskRevalidateSeconds: 30,
    /** Tag used for Next.js on-demand cache revalidation */
    tag: 'doctype-appointment',
  },

  /**
   * Default fallback values when not specified in ERPNext or Clinic Defaults
   */
  defaults: {
    /** Standard appointment duration in minutes */
    durationMinutes: 30,
    /** Organization standard currency code */
    currency: 'EGP',
    /** Standard healthcare consultation doctype category */
    appointmentType: 'Nutrition Consultation',
    /** Default starting state for newly created appointments */
    initialStatus: 'Open',
  },

  /**
   * Centralized fallback copy (Rule §2: No inline magic strings)
   */
  fallbacks: {
    /** Fallback practitioner title in Arabic when practitioner_name is missing */
    practitionerNameAr: 'طبيب استشاري',
    /** Fallback patient salutation in Arabic */
    patientSalutationAr: 'عزيزي العميل',
  },

  /**
   * Duration-scoped Appointment Type master data & Redis cache settings
   */
  appointmentTypes: {
    /** Fallback base ERPNext Appointment Type name */
    baseTypeFallback: 'Nutrition Consultation',
    /** Separator between base type and duration label */
    durationNameSeparator: ' - ',
    /** Unit suffix appended after duration minutes */
    durationSuffix: 'm',
    /** Maximum allowed schedulable appointment duration in minutes */
    maxDurationMinutes: 480,
    /** Pre-seeded clinical duration presets provisioned in ERPNext */
    preseededDurationsMinutes: [5, 10, 15, 20, 25, 30, 40, 45, 60, 90],
    /** Redis cache key prefix for resolved Appointment Type names */
    cacheKeyPrefix: 'clinic:appointment-types:resolved:',
    /** Redis cache TTL in seconds for resolved Appointment Type names */
    cacheTtlSeconds: 300,
  },

  /**
   * Application routes related to appointments
   */
  routes: {
    /** Public self-service booking wizard route */
    publicBooking: '/book',
    /** Reception appointments desk route */
    adminDesk: '/admin/appointments',
    /** Reception appointments desk route filtered by status */
    adminDeskByStatus: (status: string) =>
      `/admin/appointments?status=${encodeURIComponent(status)}`,
    /** Dedicated full (regular) appointment booking route */
    adminNewBooking: '/admin/appointments/new',
  },

  /**
   * BullMQ background job identifiers and scheduling thresholds
   */
  jobs: {
    noShowSchedulerId: 'daily-end-of-day-no-shows',
    noShowJobName: 'process-end-of-day-no-shows',
    /** Runs daily shortly after clinic midnight to sweep appointments dated before today */
    noShowCronPattern: process.env.APPOINTMENT_NO_SHOW_CRON || '5 0 * * *',
    /** Maximum age (calendar days) for sending patient no-show reminder emails during backlog sweep */
    noShowNotificationMaxAgeDays: 1,
  },
} as const;

export type AppointmentsConfig = typeof APPOINTMENTS_CONFIG;
