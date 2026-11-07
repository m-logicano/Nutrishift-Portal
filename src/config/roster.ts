/**
 * Clinic Roster Configuration & Domain Constants
 * Central source of truth for shift grace periods, official Egyptian holidays, and leave policy limits.
 * Adheres strictly to Constitution Principle II (No Hardcoded Values).
 */

export interface OfficialHolidayPreset {
  date: string; // 'YYYY-MM-DD'
  nameAr: string;
  nameEn: string;
}

/**
 * Official Public & Religious Holidays in Egypt for Year 2026
 * Sourced from official Egyptian government gazette & astronomical calendar.
 */
export const EGYPT_OFFICIAL_HOLIDAYS_2026: ReadonlyArray<OfficialHolidayPreset> = [
  { date: '2026-01-07', nameAr: 'عيد الميلاد المجيد', nameEn: 'Coptic Christmas Day' },
  { date: '2026-01-25', nameAr: 'ثورة 25 يناير وعيد الشرطة', nameEn: 'Revolution & Police Day' },
  { date: '2026-03-20', nameAr: 'وقفة عيد الفطر المبارك', nameEn: 'Eid al-Fitr Eve' },
  { date: '2026-03-21', nameAr: 'أول أيام عيد الفطر المبارك', nameEn: 'Eid al-Fitr Day 1' },
  { date: '2026-03-22', nameAr: 'ثاني أيام عيد الفطر المبارك', nameEn: 'Eid al-Fitr Day 2' },
  { date: '2026-03-23', nameAr: 'ثالث أيام عيد الفطر المبارك', nameEn: 'Eid al-Fitr Day 3' },
  { date: '2026-04-13', nameAr: 'عيد شم النسيم', nameEn: 'Sham El-Nessim' },
  { date: '2026-04-25', nameAr: 'عيد تحرير سيناء', nameEn: 'Sinai Liberation Day' },
  { date: '2026-05-01', nameAr: 'عيد العمال', nameEn: 'Labor Day' },
  { date: '2026-05-26', nameAr: 'وقفة عرفات', nameEn: 'Arafat Day' },
  { date: '2026-05-27', nameAr: 'أول أيام عيد الأضحى المبارك', nameEn: 'Eid al-Adha Day 1' },
  { date: '2026-05-28', nameAr: 'ثاني أيام عيد الأضحى المبارك', nameEn: 'Eid al-Adha Day 2' },
  { date: '2026-05-29', nameAr: 'ثالث أيام عيد الأضحى المبارك', nameEn: 'Eid al-Adha Day 3' },
  { date: '2026-06-16', nameAr: 'رأس السنة الهجرية 1448', nameEn: 'Islamic New Year' },
  { date: '2026-06-30', nameAr: 'ذكرى ثورة 30 يونيو', nameEn: 'June 30 Revolution' },
  { date: '2026-07-23', nameAr: 'ذكرى ثورة 23 يوليو', nameEn: 'July 23 Revolution' },
  { date: '2026-08-25', nameAr: 'المولد النبوي الشريف', nameEn: 'Prophet’s Birthday (Mawlid)' },
  { date: '2026-10-06', nameAr: 'عيد القوات المسلحة (ذكرى 6 أكتوبر)', nameEn: 'Armed Forces Day (6th of October)' },
];

export const ROSTER_DEFAULTS = {
  /** Late entry grace period in minutes before attendance is flagged late */
  DEFAULT_LATE_GRACE_MINUTES: 15,
  /** Early exit grace period in minutes */
  DEFAULT_EARLY_EXIT_GRACE_MINUTES: 15,
  /** Nominal break duration for clinical staff in minutes */
  DEFAULT_BREAK_DURATION_MINUTES: 30,
  /** Default official weekend off pattern */
  DEFAULT_WEEKLY_OFF: 'Friday' as const,
  /** Redis cache TTL for monthly roster availability (1 hour) */
  CACHE_TTL_SECONDS: 3600,
  /** Standard consultation slot raster in minutes */
  SLOT_RASTER_MINUTES: 30,
} as const;

export const LEAVE_POLICY_LIMITS = {
  annual: { maxDays: 21, requiresProof: false, allowHalfDay: true },
  sick: { maxDays: 30, requiresProof: true, allowHalfDay: false },
  casual: { maxDays: 7, requiresProof: false, allowHalfDay: true },
  unpaid: { maxDays: 60, requiresProof: false, allowHalfDay: true },
  maternity: { maxDays: 90, requiresProof: true, allowHalfDay: false },
  exam: { maxDays: 14, requiresProof: true, allowHalfDay: true },
} as const;
