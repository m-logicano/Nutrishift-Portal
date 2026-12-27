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
  readonly prefixMaleAr: string;
  readonly prefixFemaleAr: string;
  readonly prefixMaleEn: string;
  readonly prefixFemaleEn: string;
}

export const DEFAULT_OCCUPATIONS_SEED: readonly OccupationSeedItem[] = [
  // Healthcare (6)
  { labelAr: 'طبيب', labelEn: 'Physician', category: 'healthcare', sortOrder: 10, prefixMaleAr: 'د.', prefixFemaleAr: 'د.', prefixMaleEn: 'Dr.', prefixFemaleEn: 'Dr.' },
  { labelAr: 'طبيب أسنان', labelEn: 'Dentist', category: 'healthcare', sortOrder: 20, prefixMaleAr: 'د.', prefixFemaleAr: 'د.', prefixMaleEn: 'Dr.', prefixFemaleEn: 'Dr.' },
  { labelAr: 'صيدلي', labelEn: 'Pharmacist', category: 'healthcare', sortOrder: 30, prefixMaleAr: 'د.', prefixFemaleAr: 'د.', prefixMaleEn: 'Dr.', prefixFemaleEn: 'Dr.' },
  { labelAr: 'ممرض / ممرضة', labelEn: 'Nurse', category: 'healthcare', sortOrder: 40, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'أخصائي تغذية', labelEn: 'Nutritionist', category: 'healthcare', sortOrder: 50, prefixMaleAr: 'د.', prefixFemaleAr: 'د.', prefixMaleEn: 'Dr.', prefixFemaleEn: 'Dr.' },
  { labelAr: 'أخصائي علاج طبيعي', labelEn: 'Physiotherapist', category: 'healthcare', sortOrder: 60, prefixMaleAr: 'د.', prefixFemaleAr: 'د.', prefixMaleEn: 'Dr.', prefixFemaleEn: 'Dr.' },

  // Engineering & Technology (6)
  { labelAr: 'مهندس برمجيات', labelEn: 'Software Engineer', category: 'engineering_tech', sortOrder: 70, prefixMaleAr: 'م.', prefixFemaleAr: 'م.', prefixMaleEn: 'Eng.', prefixFemaleEn: 'Eng.' },
  { labelAr: 'مهندس مدني', labelEn: 'Civil Engineer', category: 'engineering_tech', sortOrder: 80, prefixMaleAr: 'م.', prefixFemaleAr: 'م.', prefixMaleEn: 'Eng.', prefixFemaleEn: 'Eng.' },
  { labelAr: 'مهندس معماري', labelEn: 'Architect', category: 'engineering_tech', sortOrder: 90, prefixMaleAr: 'م.', prefixFemaleAr: 'م.', prefixMaleEn: 'Eng.', prefixFemaleEn: 'Eng.' },
  { labelAr: 'مهندس كهرباء', labelEn: 'Electrical Engineer', category: 'engineering_tech', sortOrder: 100, prefixMaleAr: 'م.', prefixFemaleAr: 'م.', prefixMaleEn: 'Eng.', prefixFemaleEn: 'Eng.' },
  { labelAr: 'مهندس ميكانيكا', labelEn: 'Mechanical Engineer', category: 'engineering_tech', sortOrder: 110, prefixMaleAr: 'م.', prefixFemaleAr: 'م.', prefixMaleEn: 'Eng.', prefixFemaleEn: 'Eng.' },
  { labelAr: 'أخصائي تكنولوجيا معلومات', labelEn: 'IT Specialist', category: 'engineering_tech', sortOrder: 120, prefixMaleAr: 'م.', prefixFemaleAr: 'م.', prefixMaleEn: 'Eng.', prefixFemaleEn: 'Eng.' },

  // Business, Finance & Office (7)
  { labelAr: 'محاسب', labelEn: 'Accountant', category: 'business_finance', sortOrder: 130, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'مدير مالي', labelEn: 'Financial Manager', category: 'business_finance', sortOrder: 140, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'موظف بنك', labelEn: 'Banker', category: 'business_finance', sortOrder: 150, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'موظف إداري', labelEn: 'Administrative Employee', category: 'business_finance', sortOrder: 160, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'مدير مشروع', labelEn: 'Project Manager', category: 'business_finance', sortOrder: 170, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'أخصائي موارد بشرية', labelEn: 'HR Specialist', category: 'business_finance', sortOrder: 180, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'رائد أعمال / صاحب عمل', labelEn: 'Business Owner', category: 'business_finance', sortOrder: 190, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },

  // Sales, Marketing & Media (4)
  { labelAr: 'أخصائي تسويق', labelEn: 'Marketing Specialist', category: 'sales_media', sortOrder: 200, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'مسؤول مبيعات', labelEn: 'Sales Representative', category: 'sales_media', sortOrder: 210, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'مصمم جرافيك', labelEn: 'Graphic Designer', category: 'sales_media', sortOrder: 220, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'صحفي / صانع محتوى', labelEn: 'Journalist / Content Creator', category: 'sales_media', sortOrder: 230, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },

  // Education, Research & Sports (4)
  { labelAr: 'معلم / مدرس', labelEn: 'Teacher', category: 'education_sports', sortOrder: 240, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'أستاذ جامعي', labelEn: 'University Professor', category: 'education_sports', sortOrder: 250, prefixMaleAr: 'د.', prefixFemaleAr: 'د.', prefixMaleEn: 'Dr.', prefixFemaleEn: 'Dr.' },
  { labelAr: 'باحث أكاديمي', labelEn: 'Academic Researcher', category: 'education_sports', sortOrder: 260, prefixMaleAr: 'د.', prefixFemaleAr: 'د.', prefixMaleEn: 'Dr.', prefixFemaleEn: 'Dr.' },
  { labelAr: 'مدرب رياضي', labelEn: 'Fitness Trainer', category: 'education_sports', sortOrder: 270, prefixMaleAr: 'كابتن', prefixFemaleAr: 'كابتن', prefixMaleEn: 'Coach', prefixFemaleEn: 'Coach' },

  // Legal & Public Sector (3)
  { labelAr: 'محامي', labelEn: 'Lawyer', category: 'legal_public', sortOrder: 280, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'مستشار قانوني', labelEn: 'Legal Counsel', category: 'legal_public', sortOrder: 290, prefixMaleAr: 'المستشار', prefixFemaleAr: 'المستشارة', prefixMaleEn: 'Counsel', prefixFemaleEn: 'Counsel' },
  { labelAr: 'موظف حكومي', labelEn: 'Government Employee', category: 'legal_public', sortOrder: 300, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },

  // Operations, Aviation, Trades & Hospitality (5)
  { labelAr: 'طيار', labelEn: 'Pilot', category: 'operations_trades', sortOrder: 310, prefixMaleAr: 'كابتن', prefixFemaleAr: 'كابتن', prefixMaleEn: 'Capt.', prefixFemaleEn: 'Capt.' },
  { labelAr: 'مضيف طيران', labelEn: 'Flight Attendant', category: 'operations_trades', sortOrder: 320, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'سائق', labelEn: 'Driver', category: 'operations_trades', sortOrder: 330, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'فني / حرفي', labelEn: 'Technician / Craftsman', category: 'operations_trades', sortOrder: 340, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'شيف / طاهي', labelEn: 'Chef', category: 'operations_trades', sortOrder: 350, prefixMaleAr: 'شيف', prefixFemaleAr: 'شيف', prefixMaleEn: 'Chef', prefixFemaleEn: 'Chef' },

  // Lifestyle & Flexible Work Status (5)
  { labelAr: 'عمل حر', labelEn: 'Freelancer', category: 'lifestyle_status', sortOrder: 360, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'ربة منزل', labelEn: 'Homemaker', category: 'lifestyle_status', sortOrder: 370, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'طالب / طالبة', labelEn: 'Student', category: 'lifestyle_status', sortOrder: 380, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'متقاعد / متقاعدة', labelEn: 'Retired', category: 'lifestyle_status', sortOrder: 390, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
  { labelAr: 'باحث عن عمل', labelEn: 'Unemployed', category: 'lifestyle_status', sortOrder: 400, prefixMaleAr: 'أستاذ', prefixFemaleAr: 'أستاذة', prefixMaleEn: 'Mr.', prefixFemaleEn: 'Ms.' },
] as const;
