/**
 * Centralized NutriShift main marketing website configuration.
 * Keeps links to products, guides, and external catalog sections tied to one source of truth.
 */
export const MAIN_SITE_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_BUSINESS_WEBSITE_URL || 'https://nutri-shift.com',
  paths: {
    home: '/',
    products: '/products',
  },
} as const;

export type MainSitePathKey = keyof typeof MAIN_SITE_CONFIG.paths;

export interface MainSiteUtmParams {
  source?: string;
  medium?: string;
  campaign?: string;
}

/**
 * Builds an absolute URL pointing to a section of the main NutriShift website.
 */
export function buildMainSiteUrl(
  section: MainSitePathKey,
  utm?: MainSiteUtmParams
): string {
  const normalizedBase = MAIN_SITE_CONFIG.baseUrl.replace(/\/+$/, '');
  const url = new URL(`${normalizedBase}${MAIN_SITE_CONFIG.paths[section]}`);

  if (utm?.source) url.searchParams.set('utm_source', utm.source);
  if (utm?.medium) url.searchParams.set('utm_medium', utm.medium);
  if (utm?.campaign) url.searchParams.set('utm_campaign', utm.campaign);

  return url.toString();
}
