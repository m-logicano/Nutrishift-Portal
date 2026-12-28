/**
 * Centralized authentication configuration, endpoints, password policy rules,
 * and ERPNext territory mappings.
 */

export interface AuthCountryOption {
  readonly value: string;
  readonly erpTerritory: string;
  readonly flag: string;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly phonePlaceholder: string;
}

export const OTP_PURPOSES = [
  'claim_medical_file',
  'activate_clinic_phone',
  'reset_password_phone',
] as const;

export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const AUTH_CONFIG = {
  endpoints: {
    register: '/api/auth/register',
    forgotPassword: '/api/auth/forgot-password',
    authConfig: '/api/auth/config',
    googleGsiScript: 'https://accounts.google.com/gsi/client',
    otpSend: '/api/auth/otp/send',
    otpVerifyClaim: '/api/auth/otp/verify-claim',
    otpVerifyActivate: '/api/auth/otp/verify-activate',
    otpVerifyResetPassword: '/api/auth/otp/verify-reset-password',
  },
  otp: {
    codeLength: 6,
    ttlSeconds: 300, // 5 minutes
    resendCooldownSeconds: 60,
    maxVerifyAttempts: 5,
    maxSendsPerHourPerPhone: 5,
    hourlyWindowSeconds: 3600,
    redisKeyPrefix: 'nutrishift:auth:otp',
    cooldownKeyPrefix: 'nutrishift:auth:otp-cooldown',
    channel: 'whatsapp' as const,
  },
  routes: {
    home: '/',
    dashboard: '/dashboard',
    login: '/login',
    register: '/register',
  },
  google: {
    scriptElementId: 'google-gsi-client',
    scope: 'openid email profile',
    fallbackClientId:
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
      '158202073572-24n7s5aop2631u7jh2eas3qmqsv80s15.apps.googleusercontent.com',
  },
  password: {
    minLength: 8,
    minNameLength: 2,
    weakSequences: [
      '012', '123', '234', '345', '456', '567', '678', '789',
      '987', '876', '765', '654', '543', '432', '321', '210',
      'abc', 'bcd', 'cde', 'def', 'qwe', 'wer', 'ert', 'asd', 'zxc',
    ],
    commonBannedTokens: ['password', 'pass', 'nutrishift', 'admin', 'qwerty', 'welcome'],
  },
  timing: {
    postAuthRedirectDelayMs: 650,
  },
  erpnext: {
    defaultUserRole: 'Customer',
    defaultTerritory: 'Rest Of The World',
  },
  countries: [
    {
      value: 'مصر',
      erpTerritory: 'Egypt',
      flag: '🇪🇬',
      labelAr: 'جمهورية مصر العربية',
      labelEn: 'Egypt',
      phonePlaceholder: '+20 1x xxxx xxxx',
    },
    {
      value: 'السعودية',
      erpTerritory: 'Saudi Arabia',
      flag: '🇸🇦',
      labelAr: 'المملكة العربية السعودية',
      labelEn: 'Saudi Arabia',
      phonePlaceholder: '+966 5x xxx xxxx',
    },
    {
      value: 'الإمارات',
      erpTerritory: 'UAE',
      flag: '🇦🇪',
      labelAr: 'الإمارات العربية المتحدة',
      labelEn: 'United Arab Emirates',
      phonePlaceholder: '+971 5x xxx xxxx',
    },
    {
      value: 'الكويت',
      erpTerritory: 'Rest Of The World',
      flag: '🇰🇼',
      labelAr: 'دولة الكويت',
      labelEn: 'Kuwait',
      phonePlaceholder: '+965 xxxx xxxx',
    },
    {
      value: 'قطر',
      erpTerritory: 'Rest Of The World',
      flag: '🇶🇦',
      labelAr: 'دولة قطر',
      labelEn: 'Qatar',
      phonePlaceholder: '+974 xxxx xxxx',
    },
    {
      value: 'عمان',
      erpTerritory: 'Rest Of The World',
      flag: '🇴🇲',
      labelAr: 'سلطنة عمان',
      labelEn: 'Oman',
      phonePlaceholder: '+968 xxxx xxxx',
    },
    {
      value: 'البحرين',
      erpTerritory: 'Rest Of The World',
      flag: '🇧🇭',
      labelAr: 'مملكة البحرين',
      labelEn: 'Bahrain',
      phonePlaceholder: '+973 xxxx xxxx',
    },
    {
      value: 'أخرى',
      erpTerritory: 'Rest Of The World',
      flag: '🌐',
      labelAr: 'دول أخرى',
      labelEn: 'Other Countries',
      phonePlaceholder: '+xxx xxxx xxxx',
    },
  ] as readonly AuthCountryOption[],
} as const;

/**
 * Resolves a country display value or locale code to a valid ERPNext Territory name.
 */
export function resolveCustomerTerritory(countryInput?: string): string {
  if (!countryInput) return AUTH_CONFIG.erpnext.defaultTerritory;
  const normalized = countryInput.trim().toLowerCase();

  const directMatch = AUTH_CONFIG.countries.find(
    (c) => c.value.toLowerCase() === normalized || c.labelEn.toLowerCase() === normalized
  );
  if (directMatch) return directMatch.erpTerritory;

  const aliasMap: Record<string, string> = {
    eg: 'Egypt',
    egypt: 'Egypt',
    sa: 'Saudi Arabia',
    ksa: 'Saudi Arabia',
    'saudi arabia': 'Saudi Arabia',
    ae: 'UAE',
    uae: 'UAE',
    'united arab emirates': 'UAE',
  };

  return aliasMap[normalized] || AUTH_CONFIG.erpnext.defaultTerritory;
}

/**
 * Resolves the default country option value from an active portal locale.
 */
export function resolveDefaultCountryForLocale(locale: string): string {
  const map: Record<string, string> = {
    sa: 'السعودية',
    ae: 'الإمارات',
    eg: 'مصر',
    ar: 'مصر',
    en: 'مصر',
  };
  return map[locale] || 'مصر';
}
