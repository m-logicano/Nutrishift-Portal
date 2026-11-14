import type { CompanyDefinition, CountryCode, CompanySector, CompanyBranch } from '@/config/companies/types';

const STORAGE_KEY = 'nutrishift:custom_employers:v2';

// In-memory fallback for SSR and test environments where window is undefined
const memoryStore: Record<string, string> = {};

function getRawStorage(): string | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return memoryStore[STORAGE_KEY] || null;
    }
  }
  return memoryStore[STORAGE_KEY] || null;
}

function setRawStorage(value: string): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      memoryStore[STORAGE_KEY] = value;
    }
  } else {
    memoryStore[STORAGE_KEY] = value;
  }
}

function removeRawStorage(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      delete memoryStore[STORAGE_KEY];
    }
  } else {
    delete memoryStore[STORAGE_KEY];
  }
}

/**
 * Retrieves custom companies saved by clinic operators
 */
export function getCustomCompanies(): CompanyDefinition[] {
  try {
    const raw = getRawStorage();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === 'object' && item.id);
  } catch (err) {
    console.warn('[CustomCompaniesStorage] Failed to read storage:', err);
    return [];
  }
}

/**
 * Saves a new custom company to storage (or updates if existing)
 */
export function saveCustomCompany(
  name: string,
  country: CountryCode = 'EG',
  sector: CompanySector = 'other',
  branches?: CompanyBranch[]
): CompanyDefinition {
  const cleanName = name.trim();
  const existing = getCustomCompanies();

  // Deduplicate by name
  const existingIndex = existing.findIndex(
    (c) => c.nameAr.toLowerCase() === cleanName.toLowerCase() || c.displayName.toLowerCase() === cleanName.toLowerCase()
  );

  if (existingIndex >= 0) {
    const matched = existing[existingIndex];
    if (branches && branches.length > 0) {
      matched.branches = branches;
      matched.updatedAt = new Date().toISOString();
      persistCustomCompanies(existing);
    }
    return matched;
  }

  const newCompany: CompanyDefinition = {
    id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    nameAr: cleanName,
    displayName: cleanName,
    country,
    sector,
    isCustom: true,
    isActive: true,
    branches: branches || [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const updated = [newCompany, ...existing];
  persistCustomCompanies(updated);
  return newCompany;
}

/**
 * Updates an existing custom company
 */
export function updateCustomCompany(company: CompanyDefinition): boolean {
  const existing = getCustomCompanies();
  const idx = existing.findIndex((c) => c.id === company.id);
  if (idx < 0) return false;

  existing[idx] = {
    ...company,
    updatedAt: new Date().toISOString(),
  };

  persistCustomCompanies(existing);
  return true;
}

/**
 * Deactivates or removes a custom company from storage
 */
export function removeCustomCompany(id: string): boolean {
  const existing = getCustomCompanies();
  const filtered = existing.filter((c) => c.id !== id);
  if (filtered.length === existing.length) return false;
  persistCustomCompanies(filtered);
  return true;
}

/**
 * Clears all custom companies from storage
 */
export function clearCustomCompanies(): void {
  removeRawStorage();
}

function persistCustomCompanies(companies: CompanyDefinition[]): void {
  try {
    setRawStorage(JSON.stringify(companies));
  } catch (err) {
    console.warn('[CustomCompaniesStorage] Failed to write storage:', err);
  }
}
