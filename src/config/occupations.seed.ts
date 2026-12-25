/**
 * Default bilingual seed data for the MariaDB `occupations` catalog (40 items).
 *
 * IMPORTANT: Imported strictly by database seeding scripts (`seed-occupations.ts`).
 * Never import this file from runtime UI components, API routes, or Server Actions.
 */
export interface OccupationSeedItem {
  readonly labelAr: string;
  readonly labelEn: string;
  readonly category: string;
  readonly sortOrder: number;
}

export const DEFAULT_OCCUPATIONS_SEED: readonly OccupationSeedItem[] = [
  // Healthcare (6)
  { labelAr: 'طبيب', labelEn: 'Physician', category: 'healthcare', sortOrder: 10 },
  { labelAr: 'طبيب أسنان', labelEn: 'Dentist', category: 'healthcare', sortOrder: 20 },
  { labelAr: 'صيدلي', labelEn: 'Pharmacist', category: 'healthcare', sortOrder: 30 },
  { labelAr: 'ممرض / ممرضة', labelEn: 'Nurse', category: 'healthcare', sortOrder: 40 },
  { labelAr: 'أخصائي تغذية', labelEn: 'Nutritionist', category: 'healthcare', sortOrder: 50 },
  { labelAr: 'أخصائي علاج طبيعي', labelEn: 'Physiotherapist', category: 'healthcare', sortOrder: 60 },

  // Engineering & Technology (6)
  { labelAr: 'مهندس برمجيات', labelEn: 'Software Engineer', category: 'engineering_tech', sortOrder: 70 },
  { labelAr: 'مهندس مدني', labelEn: 'Civil Engineer', category: 'engineering_tech', sortOrder: 80 },
  { labelAr: 'مهندس معماري', labelEn: 'Architect', category: 'engineering_tech', sortOrder: 90 },
  { labelAr: 'مهندس كهرباء', labelEn: 'Electrical Engineer', category: 'engineering_tech', sortOrder: 100 },
  { labelAr: 'مهندس ميكانيكا', labelEn: 'Mechanical Engineer', category: 'engineering_tech', sortOrder: 110 },
  { labelAr: 'أخصائي تكنولوجيا معلومات', labelEn: 'IT Specialist', category: 'engineering_tech', sortOrder: 120 },

  // Business, Finance & Office (7)
  { labelAr: 'محاسب', labelEn: 'Accountant', category: 'business_finance', sortOrder: 130 },
  { labelAr: 'مدير مالي', labelEn: 'Financial Manager', category: 'business_finance', sortOrder: 140 },
  { labelAr: 'موظف بنك', labelEn: 'Banker', category: 'business_finance', sortOrder: 150 },
  { labelAr: 'موظف إداري', labelEn: 'Administrative Employee', category: 'business_finance', sortOrder: 160 },
  { labelAr: 'مدير مشروع', labelEn: 'Project Manager', category: 'business_finance', sortOrder: 170 },
  { labelAr: 'أخصائي موارد بشرية', labelEn: 'HR Specialist', category: 'business_finance', sortOrder: 180 },
  { labelAr: 'رائد أعمال / صاحب عمل', labelEn: 'Business Owner', category: 'business_finance', sortOrder: 190 },

  // Sales, Marketing & Media (4)
  { labelAr: 'أخصائي تسويق', labelEn: 'Marketing Specialist', category: 'sales_media', sortOrder: 200 },
  { labelAr: 'مسؤول مبيعات', labelEn: 'Sales Representative', category: 'sales_media', sortOrder: 210 },
  { labelAr: 'مصمم جرافيك', labelEn: 'Graphic Designer', category: 'sales_media', sortOrder: 220 },
  { labelAr: 'صحفي / صانع محتوى', labelEn: 'Journalist / Content Creator', category: 'sales_media', sortOrder: 230 },

  // Education, Research & Sports (4)
  { labelAr: 'معلم / مدرس', labelEn: 'Teacher', category: 'education_sports', sortOrder: 240 },
  { labelAr: 'أستاذ جامعي', labelEn: 'University Professor', category: 'education_sports', sortOrder: 250 },
  { labelAr: 'باحث أكاديمي', labelEn: 'Academic Researcher', category: 'education_sports', sortOrder: 260 },
  { labelAr: 'مدرب رياضي', labelEn: 'Fitness Trainer', category: 'education_sports', sortOrder: 270 },

  // Legal & Public Sector (3)
  { labelAr: 'محامي', labelEn: 'Lawyer', category: 'legal_public', sortOrder: 280 },
  { labelAr: 'مستشار قانوني', labelEn: 'Legal Counsel', category: 'legal_public', sortOrder: 290 },
  { labelAr: 'موظف حكومي', labelEn: 'Government Employee', category: 'legal_public', sortOrder: 300 },

  // Operations, Aviation, Trades & Hospitality (5)
  { labelAr: 'طيار', labelEn: 'Pilot', category: 'operations_trades', sortOrder: 310 },
  { labelAr: 'مضيف طيران', labelEn: 'Flight Attendant', category: 'operations_trades', sortOrder: 320 },
  { labelAr: 'سائق', labelEn: 'Driver', category: 'operations_trades', sortOrder: 330 },
  { labelAr: 'فني / حرفي', labelEn: 'Technician / Craftsman', category: 'operations_trades', sortOrder: 340 },
  { labelAr: 'شيف / طاهي', labelEn: 'Chef', category: 'operations_trades', sortOrder: 350 },

  // Lifestyle & Flexible Work Status (5)
  { labelAr: 'عمل حر', labelEn: 'Freelancer', category: 'lifestyle_status', sortOrder: 360 },
  { labelAr: 'ربة منزل', labelEn: 'Homemaker', category: 'lifestyle_status', sortOrder: 370 },
  { labelAr: 'طالب / طالبة', labelEn: 'Student', category: 'lifestyle_status', sortOrder: 380 },
  { labelAr: 'متقاعد / متقاعدة', labelEn: 'Retired', category: 'lifestyle_status', sortOrder: 390 },
  { labelAr: 'باحث عن عمل', labelEn: 'Unemployed', category: 'lifestyle_status', sortOrder: 400 },
] as const;
