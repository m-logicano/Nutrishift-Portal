import { PORTAL_PROFILE_COPY_AR, type PortalProfileCopy } from './portal-profile.ar';
import { PORTAL_PROFILE_COPY_EN } from './portal-profile.en';

export type { PortalProfileCopy };
export { PORTAL_PROFILE_COPY_AR, PORTAL_PROFILE_COPY_EN };

/**
 * Returns the localized AR/EN copy dictionary for portal profile management.
 */
export function getPortalProfileCopy(locale: string): PortalProfileCopy {
  return locale === 'en' ? PORTAL_PROFILE_COPY_EN : PORTAL_PROFILE_COPY_AR;
}
