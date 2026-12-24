/**
 * Domain Service: Service Presentation Resolver
 * Normalizes service codes, packages, and appointment types into localized display names
 * and centralized visual styling tokens.
 */

import {
  type ServiceCategory,
  type ServiceColorToken,
  SERVICE_CATEGORY_TOKENS,
} from '@/config/service-presentation.config';
import { SERVICES_COPY } from '@/copy/services';

export interface ServicePresentation {
  key: string;
  category: ServiceCategory;
  name: string;
  badgeClass: string;
  dotClass: string;
  borderClass: string;
  subtleBg: string;
  iconName: ServiceColorToken['iconName'];
}

/**
 * Normalizes input code/name to canonical key and resolves its category.
 */
export function resolveServiceCategory(rawCodeOrName?: string | null): {
  canonicalKey: string;
  category: ServiceCategory;
} {
  const normalized = (rawCodeOrName || '').trim().toLowerCase();

  if (!normalized) {
    return { canonicalKey: 'new_visit', category: 'consultation' };
  }

  // 1. Follow-up 1
  if (normalized === 'srv-nutri-followup-1') {
    return { canonicalKey: 'SRV-NUTRI-FOLLOWUP-1', category: 'follow_up_1' };
  }
  if (
    normalized === '1st_revisit' ||
    normalized.includes('1st_revisit') ||
    normalized === 'revisit_1' ||
    normalized === 'followup_1' ||
    normalized === 'nutrition_followup_1' ||
    normalized.includes('متابعة تغذية أولى') ||
    normalized.includes('متابعة تغذية اولى') ||
    normalized.includes('اعادة كشف ( اول مرة )') ||
    normalized.includes('إعادة كشف (أول مرة)')
  ) {
    return { canonicalKey: '1st_revisit', category: 'follow_up_1' };
  }

  // 2. Follow-up 2
  if (normalized === 'srv-nutri-followup-2') {
    return { canonicalKey: 'SRV-NUTRI-FOLLOWUP-2', category: 'follow_up_2' };
  }
  if (
    normalized === '2nd_revisit' ||
    normalized.includes('2nd_revisit') ||
    normalized === 'revisit_2' ||
    normalized === 'followup_2' ||
    normalized === 'nutrition_followup_2' ||
    normalized.includes('متابعة تغذية ثانية') ||
    normalized.includes('اعادة كشف ( ثاني مرة )') ||
    normalized.includes('إعادة كشف (ثاني مرة)')
  ) {
    return { canonicalKey: '2nd_revisit', category: 'follow_up_2' };
  }

  // 3. Subscription / Nutrition Packages (check before VIP visit because of package codes like SRV-NUTRI-PLAN-VIP)
  if (
    normalized.startsWith('prod_') ||
    normalized.startsWith('srv-nutri-plan') ||
    normalized.startsWith('pkg-') ||
    normalized.includes('package') ||
    normalized.includes('باقة') ||
    normalized.includes('خطة تغذية')
  ) {
    // Check if exact product code exists in copy
    const exactKey = Object.keys(SERVICES_COPY.ar.services).find(
      (k) => k.toLowerCase() === normalized
    );
    return { canonicalKey: exactKey || rawCodeOrName!.trim(), category: 'package' };
  }

  // 4. VIP Consultation
  if (
    normalized === 'vip_visit' ||
    normalized.includes('vip_visit') ||
    normalized === 'vip' ||
    (normalized.includes('vip') && !normalized.includes('plan') && !normalized.includes('pkg')) ||
    normalized.includes('مميز')
  ) {
    return { canonicalKey: 'vip_visit', category: 'vip' };
  }

  // 5. Free Consultation
  if (
    normalized === 'free_visit' ||
    normalized.includes('free_visit') ||
    normalized.includes('مجاني')
  ) {
    return { canonicalKey: 'free_visit', category: 'free' };
  }

  // 6. InBody Scan & Diagnostics
  if (
    normalized === 'inbody_scan' ||
    normalized.includes('inbody') ||
    normalized.includes('omron') ||
    normalized.includes('bf511') ||
    normalized === 'srv-inbody-770' ||
    normalized === 'ecg' ||
    normalized.includes('تخطيط قلب')
  ) {
    let key = 'inbody_scan';
    if (normalized === 'ecg') key = 'ecg';
    else if (normalized === 'srv-inbody-omron-dual-h40-bf511' || normalized.includes('جهازين'))
      key = 'SRV-INBODY-OMRON-DUAL-H40-BF511';
    else if (normalized === 'srv-inbody-omron-jp-bf511' || normalized.includes('الياباني'))
      key = 'SRV-INBODY-OMRON-JP-BF511';
    else if (
      normalized === 'srv-inbody-usa-h40' ||
      normalized.includes('الامريكي') ||
      normalized.includes('الأمريكي')
    )
      key = 'SRV-INBODY-USA-H40';
    else if (normalized.includes('770')) key = 'SRV-INBODY-770';
    else if (normalized.includes('omron') || normalized.includes('bf511')) key = 'SRV-INBODY-OMRON-BF511';
    else if (normalized.includes('h40')) key = 'SRV-INBODY-H40';
    else if (normalized === 'srv-inbody-basic') key = 'SRV-INBODY-BASIC';
    return { canonicalKey: key, category: 'inbody_scan' };
  }

  // 7. Telehealth / Remote Care
  if (
    normalized === 'online_nutrition_program' ||
    normalized.includes('telehealth') ||
    normalized.includes('online') ||
    normalized.includes('عن بعد') ||
    normalized.includes('أونلاين')
  ) {
    return { canonicalKey: 'online_nutrition_program', category: 'online' };
  }

  // 8. General Consultation / Initial Nutrition Exam
  if (normalized === 'srv-nutri-assess-comp') {
    return { canonicalKey: 'SRV-NUTRI-ASSESS-COMP', category: 'consultation' };
  }
  if (normalized === 'srv-nutri-assess-std') {
    return { canonicalKey: 'SRV-NUTRI-ASSESS-STD', category: 'consultation' };
  }
  if (
    normalized === 'new_visit' ||
    normalized === 'consultation' ||
    normalized === 'nutrition consultation' ||
    normalized === 'nutrition_consultation' ||
    normalized.includes('كشف تغذية') ||
    normalized.includes('كشف عيادة') ||
    normalized.includes('كشف جديد') ||
    normalized === 'srv-counseling' ||
    normalized.includes('counseling') ||
    normalized.includes('استشارة')
  ) {
    const key = normalized.includes('counsel') ? 'SRV-COUNSELING' : 'new_visit';
    return { canonicalKey: key, category: 'consultation' };
  }

  // General or custom unrecognized code
  return { canonicalKey: rawCodeOrName!.trim(), category: 'general' };
}

/**
 * Formats a raw unmapped string cleanly for display (replaces hyphens/underscores and title cases).
 */
function cleanFormatFallback(raw: string): string {
  // If string contains Arabic characters, preserve as-is
  if (/[\u0600-\u06FF]/.test(raw)) {
    return raw.trim();
  }
  return raw
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Primary presentation resolver.
 * Resolves a service code or appointment type into a localized, styled ServicePresentation object.
 */
export function resolveServicePresentation(
  rawCodeOrName?: string | null,
  rawFallbackType?: string | null,
  locale: string = 'ar'
): ServicePresentation {
  const isEn = locale.toLowerCase().startsWith('en');
  const copy = isEn ? SERVICES_COPY.en : SERVICES_COPY.ar;

  const targetRaw = (rawCodeOrName && rawCodeOrName.trim()) || (rawFallbackType && rawFallbackType.trim()) || 'new_visit';
  const { canonicalKey, category } = resolveServiceCategory(targetRaw);

  const token = SERVICE_CATEGORY_TOKENS[category] || SERVICE_CATEGORY_TOKENS.general;

  // Resolve display name:
  // 1. Direct copy lookup by canonical key
  let displayName = copy.services[canonicalKey];

  // 2. Direct copy lookup by raw input
  if (!displayName && targetRaw) {
    displayName = copy.services[targetRaw];
  }

  // 3. Category fallback if package or specific
  if (!displayName) {
    if (category === 'package') {
      displayName = copy.fallbacks.unnamedPackage;
    } else if (category === 'general') {
      displayName = cleanFormatFallback(targetRaw) || copy.fallbacks.defaultServiceName;
      if (process.env.NODE_ENV !== 'production' && !process.env.SUPPRESS_CATALOG_WARNINGS) {
        console.warn(`[ServicePresentation] Unrecognized service code: "${targetRaw}". Using fallback: "${displayName}".`);
      }
    } else {
      displayName = copy.categories[category] || cleanFormatFallback(targetRaw) || copy.fallbacks.defaultServiceName;
    }
  }

  return {
    key: canonicalKey,
    category,
    name: displayName,
    badgeClass: token.badge,
    dotClass: token.dot,
    borderClass: token.border,
    subtleBg: token.subtleBg,
    iconName: token.iconName,
  };
}
