/**
 * Interface contracts for Feature 042: Multi-Locale Companies, Branches & Settings Management
 */

export type CountryCode = 'EG' | 'SA' | 'AE' | 'KW' | 'QA' | 'GLOBAL';

export type CompanySector =
  | 'telecom_tech'
  | 'banking_finance'
  | 'petroleum_energy'
  | 'construction_real_estate'
  | 'pharma_healthcare'
  | 'fmcg_retail'
  | 'government_syndicate'
  | 'aviation_transport'
  | 'other';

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

/**
 * Normalization function contract:
 * Strips diacritics, normalizes [أإآ] -> ا, ة -> ه, ى -> ي, and trims.
 */
export type NormalizeTextFn = (input: string) => string;

/**
 * Filter contract:
 * Matches query across Arabic/English names, aliases, and branches with normalization.
 */
export type FilterCompaniesFn = (
  companies: CompanyDefinition[],
  query: string,
  options?: CompanyFilterOptions
) => CompanyDefinition[];

/**
 * Server action contract for Settings CRUD management
 */
export interface CompaniesCrudGateway {
  getCompanies(filter?: CompanyFilterOptions): Promise<CompanyDefinition[]>;
  saveCompany(company: Partial<CompanyDefinition> & { nameAr: string; country: CountryCode }): Promise<{
    success: boolean;
    company?: CompanyDefinition;
    error?: string;
  }>;
  deleteCompany(id: string): Promise<{ success: boolean; error?: string }>;
}
