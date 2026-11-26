/**
 * Centralized Ghost CMS editorial & medical hub configuration.
 * All portal links to articles, clinical topics, and free digital guides resolve here.
 */
export const GHOST_CMS_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_GHOST_URL || 'https://blog.nutri-shift.com',
  paths: {
    home: '/',
    topics: '/#clinical-topics',
    articles: '/#latest-articles',
    freeGuides: '/#free-guides',
  },
} as const;

export type GhostCmsPathKey = keyof typeof GHOST_CMS_CONFIG.paths;

/**
 * Builds an absolute URL pointing to a section of the Ghost CMS medical hub.
 */
export function buildGhostCmsUrl(section: GhostCmsPathKey): string {
  const normalizedBase = GHOST_CMS_CONFIG.baseUrl.replace(/\/+$/, '');
  return `${normalizedBase}${GHOST_CMS_CONFIG.paths[section]}`;
}
