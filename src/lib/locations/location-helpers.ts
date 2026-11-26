import { Country, State, City } from 'country-state-city';
import locationTranslations from '@/dictionaries/locations-ar.json';
import egyptLocations from '@/config/locations/egypt-locations.json';
import saudiLocations from '@/config/locations/saudi-locations.json';
import type { CuratedCountryDataset } from '@/config/locations/locations.schema';

const locDict: Record<string, string> = locationTranslations as Record<string, string>;

const CURATED_DATASETS: Record<string, CuratedCountryDataset> = {
  EG: egyptLocations as CuratedCountryDataset,
  SA: saudiLocations as CuratedCountryDataset,
};

/**
 * Translates a country, state, or city name to Arabic if available
 */
export function getLocName(name: string, isEn = false): string {
  if (isEn || !name) return name;
  return locDict[name.trim()] || name;
}

// Priority country codes shown at the top of the list
const PRIORITY_COUNTRIES = [
  'EG', // Egypt
  'SA', // Saudi Arabia
  'AE', // UAE
  'KW', // Kuwait
  'QA', // Qatar
  'BH', // Bahrain
  'OM', // Oman
  'JO', // Jordan
  'IQ', // Iraq
  'LB', // Lebanon
  'PS', // Palestine
  'LY', // Libya
  'SD', // Sudan
];

export interface LocationOption {
  label: string;
  value: string;
  phoneCode?: string;
}

/**
 * Returns list of countries, localized in Arabic, with Arab nations prioritized
 */
export function getCountries(isEn = false): LocationOption[] {
  const all = Country.getAllCountries();
  
  const priorityList: LocationOption[] = [];
  const otherList: LocationOption[] = [];

  for (const c of all) {
    const item: LocationOption = {
      label: getLocName(c.name, isEn),
      value: c.isoCode,
      phoneCode: c.phonecode.replace('+', ''),
    };

    if (PRIORITY_COUNTRIES.includes(c.isoCode)) {
      priorityList.push(item);
    } else {
      otherList.push(item);
    }
  }

  // Sort priority items according to PRIORITY_COUNTRIES order
  priorityList.sort((a, b) => {
    return PRIORITY_COUNTRIES.indexOf(a.value) - PRIORITY_COUNTRIES.indexOf(b.value);
  });

  // Sort others alphabetically
  otherList.sort((a, b) => a.label.localeCompare(b.label, isEn ? 'en' : 'ar'));

  return [...priorityList, ...otherList];
}

/**
 * Returns the canonical English country name (ERPNext Country Link compatible) for an ISO2 country code.
 */
export function getCountryEnglishName(countryCode: string): string {
  if (!countryCode) return 'Egypt';
  const normalized = countryCode.trim().toUpperCase();
  const match = Country.getCountryByCode(normalized);
  return match?.name || normalized;
}

/**
 * Returns states/governorates for a given country code
 */
export function getStates(countryCode: string, isEn = false): LocationOption[] {
  if (!countryCode) return [];
  const normalizedCountry = countryCode.trim().toUpperCase();

  const curated = CURATED_DATASETS[normalizedCountry];
  if (curated) {
    return curated.states.map((s) => ({
      label: isEn ? s.name : s.nameAr,
      value: s.isoCode,
    }));
  }

  const states = State.getStatesOfCountry(normalizedCountry);
  return states.map((s) => ({
    label: getLocName(s.name, isEn),
    value: s.isoCode,
  }));
}

/**
 * Returns cities for a given country code and state code
 */
export function getCities(countryCode: string, stateCode: string, isEn = false): LocationOption[] {
  if (!countryCode || !stateCode) return [];
  const normalizedCountry = countryCode.trim().toUpperCase();
  const normalizedState = stateCode.trim().toUpperCase();

  const curated = CURATED_DATASETS[normalizedCountry];
  if (curated) {
    const state = curated.states.find(
      (s) =>
        s.isoCode.toUpperCase() === normalizedState ||
        s.name.toUpperCase() === normalizedState ||
        s.nameAr === stateCode.trim()
    );
    if (state) {
      return state.cities.map((c) => ({
        label: isEn ? c.name : c.nameAr,
        value: isEn ? c.name : c.nameAr,
      }));
    }
  }

  const cities = City.getCitiesOfState(normalizedCountry, normalizedState);
  return cities.map((c) => ({
    label: getLocName(c.name, isEn),
    value: c.name,
  }));
}
