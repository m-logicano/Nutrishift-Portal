/**
 * Core TypeScript definitions for Companies, Branches, Sectors, and Regional Catalogs
 */

export type CountryCode = 'EG' | 'SA' | 'AE' | 'KW' | 'QA' | 'GLOBAL';

export type CompanySector =
  | 'telecom_tech'              // الاتصالات وتكنولوجيا المعلومات
  | 'banking_finance'           // البنوك والخدمات المالية
  | 'petroleum_energy'          // البترول والغاز والطاقة
  | 'construction_real_estate'  // المقاولات والتطوير العقاري
  | 'pharma_healthcare'         // الأدوية والرعاية الصحية
  | 'fmcg_retail'               // الأغذية والمشروبات والتجزئة
  | 'government_syndicate'      // القطاع الحكومي والنقابات
  | 'aviation_transport'        // الطيران والنقل واللوجستيات
  | 'other';                    // قطاعات أخرى

export interface CompanyBranch {
  id: string;
  nameAr: string;
  nameEn?: string;
  city?: string;
  country?: CountryCode;
}

export interface CompanyDefinition {
  id: string;
  nameAr: string;
  nameEn?: string;
  displayName: string;
  country: CountryCode;
  sector: CompanySector;
  isMultinational?: boolean;
  parentCompanyId?: string;
  branches?: CompanyBranch[];
  aliases?: string[];
  isCustom?: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyFilterOptions {
  country?: CountryCode | 'ALL';
  sector?: CompanySector;
  limit?: number;
  includeInactive?: boolean;
}
