import { Country, State, City } from 'country-state-city';
import locationTranslations from '@/dictionaries/locations-ar.json';

const locDict: Record<string, string> = locationTranslations as Record<string, string>;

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
 * Returns states/governorates for a given country code
 */
export function getStates(countryCode: string, isEn = false): LocationOption[] {
  if (!countryCode) return [];
  const states = State.getStatesOfCountry(countryCode.toUpperCase());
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
  const cities = City.getCitiesOfState(countryCode.toUpperCase(), stateCode);
  return cities.map((c) => ({
    label: getLocName(c.name, isEn),
    value: c.name,
  }));
}
