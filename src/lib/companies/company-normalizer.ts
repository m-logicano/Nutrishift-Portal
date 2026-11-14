import type { CompanyDefinition, CompanyFilterOptions } from '@/config/companies/types';

/**
 * Normalizes Arabic and English text for resilient search matching:
 * - Strips Arabic diacritics (tashkeel)
 * - Normalizes Alef variations (أ, إ, آ, ٱ -> ا)
 * - Normalizes Taa Marbuta & Haa (ة -> ه)
 * - Normalizes Yaa & Alif Maqsura (ى -> ي)
 * - Normalizes Hamza characters (ؤ, ئ -> ء)
 * - Lowercases and trims
 */
export function normalizeSearchText(input?: string | null): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .trim()
    // Strip Arabic diacritics (tashkeel)
    .replace(/[\u064B-\u0652\u0670]/g, '')
    // Normalize Alefs
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize Taa Marbuta
    .replace(/ة/g, 'ه')
    // Normalize Alif Maqsura to Yaa
    .replace(/ى/g, 'ي')
    // Normalize Hamza chairs
    .replace(/[ؤئ]/g, 'ء');
}

/**
 * Formats a company name with an optional branch cleanly:
 * e.g., formatCompanyWithBranch("فودافون مصر", "القرية الذكية") -> "فودافون مصر - القرية الذكية"
 */
export function formatCompanyWithBranch(companyName: string, branchName?: string | null): string {
  const cleanCompany = (companyName || '').trim();
  const cleanBranch = (branchName || '').trim();
  if (!cleanBranch) return cleanCompany;
  if (cleanCompany.includes(cleanBranch)) return cleanCompany;
  return `${cleanCompany} - ${cleanBranch}`;
}

/**
 * Parses a combined string into company and branch if hyphenated:
 * e.g., "فودافون مصر - القرية الذكية" -> { company: "فودافون مصر", branch: "القرية الذكية" }
 */
export function parseCompanyWithBranch(combined: string): { company: string; branch?: string } {
  if (!combined) return { company: '' };
  const parts = combined.split(' - ').map((p) => p.trim());
  if (parts.length > 1) {
    return { company: parts[0], branch: parts.slice(1).join(' - ') };
  }
  return { company: combined.trim() };
}

/**
 * Filters a company list by query with Arabic normalization and token search
 */
export function filterCompanies(
  companies: CompanyDefinition[],
  query: string,
  options?: CompanyFilterOptions
): CompanyDefinition[] {
  const normQuery = normalizeSearchText(query);

  let filtered = companies;

  if (options?.country && options.country !== 'ALL') {
    filtered = filtered.filter((c) => c.country === options.country || c.country === 'GLOBAL');
  }

  if (options?.sector) {
    filtered = filtered.filter((c) => c.sector === options.sector);
  }

  if (!options?.includeInactive) {
    filtered = filtered.filter((c) => c.isActive !== false);
  }

  if (!normQuery) {
    if (options?.limit && options.limit > 0) {
      return filtered.slice(0, options.limit);
    }
    return filtered;
  }

  const queryTokens = normQuery.split(/\s+/).filter(Boolean);

  const matched = filtered.filter((company) => {
    // Build searchable haystack
    const haystacks: string[] = [
      normalizeSearchText(company.nameAr),
      normalizeSearchText(company.nameEn),
      normalizeSearchText(company.displayName),
      ...(company.aliases || []).map((a) => normalizeSearchText(a)),
      ...(company.branches || []).map((b) => normalizeSearchText(b.nameAr)),
      ...(company.branches || []).map((b) => normalizeSearchText(b.nameEn)),
    ];

    const combinedHaystack = haystacks.join(' ');

    // Match if all query tokens exist in the combined haystack
    return queryTokens.every((token) => combinedHaystack.includes(token));
  });

  if (options?.limit && options.limit > 0) {
    return matched.slice(0, options.limit);
  }

  return matched;
}
