import { describe, expect, it, vi, beforeEach } from 'vitest';

const cookieValues = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieValues.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  })),
}));

import { resolveAdminLocale, resolveLocaleFromRawValue } from '../server-locale';

describe('server-locale resolution', () => {
  beforeEach(() => {
    cookieValues.clear();
    vi.restoreAllMocks();
  });

  it('resolves English locale and LTR direction for en cookie', () => {
    expect(resolveLocaleFromRawValue('en')).toEqual({
      locale: 'en',
      dir: 'ltr',
      intlLocale: 'en-US',
    });
    expect(resolveLocaleFromRawValue('EN')).toEqual({
      locale: 'en',
      dir: 'ltr',
      intlLocale: 'en-US',
    });
  });

  it('resolves Arabic locale and RTL direction for regional Arabic codes and empty value', () => {
    for (const code of ['eg', 'sa', 'ae', 'ar', '', null, undefined]) {
      expect(resolveLocaleFromRawValue(code)).toEqual({
        locale: 'ar',
        dir: 'rtl',
        intlLocale: 'ar-EG',
      });
    }
  });

  it('logs a structured warning for unrecognized locale cookie values', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = resolveLocaleFromRawValue('fr-FR');
    expect(result).toEqual({ locale: 'ar', dir: 'rtl', intlLocale: 'ar-EG' });
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Unrecognized locale cookie value="fr-FR"')
    );
  });

  it('reads NEXT_LOCALE first and falls back to NS_LOCALE in resolveAdminLocale', async () => {
    cookieValues.set('NS_LOCALE', 'en');
    expect(await resolveAdminLocale()).toEqual({
      locale: 'en',
      dir: 'ltr',
      intlLocale: 'en-US',
    });

    cookieValues.set('NEXT_LOCALE', 'eg');
    expect(await resolveAdminLocale()).toEqual({
      locale: 'ar',
      dir: 'rtl',
      intlLocale: 'ar-EG',
    });
  });
});
