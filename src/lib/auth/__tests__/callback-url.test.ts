import { describe, expect, it } from 'vitest';
import { buildLoginRedirectUrl, resolveSafeCallbackPath } from '../callback-url';

describe('auth callbackUrl routing helpers', () => {
  describe('resolveSafeCallbackPath', () => {
    it('preserves relative paths and query parameters such as /admin/appointments?tab=directory', () => {
      expect(resolveSafeCallbackPath('/admin/appointments?tab=directory')).toBe(
        '/admin/appointments?tab=directory'
      );
    });

    it('normalizes same-origin absolute URLs to relative path + query', () => {
      expect(
        resolveSafeCallbackPath(
          'http://localhost:3001/admin/appointments?tab=directory',
          'http://localhost:3001'
        )
      ).toBe('/admin/appointments?tab=directory');
    });

    it('blocks cross-origin, protocol-relative, backslash, and javascript open redirects', () => {
      expect(resolveSafeCallbackPath('https://evil.example/admin', 'http://localhost:3001')).toBeNull();
      expect(resolveSafeCallbackPath('//evil.example/admin', 'http://localhost:3001')).toBeNull();
      expect(resolveSafeCallbackPath('/\\evil.example/admin', 'http://localhost:3001')).toBeNull();
      expect(resolveSafeCallbackPath('javascript:alert(1)', 'http://localhost:3001')).toBeNull();
    });

    it('rejects /login and /register callback targets to prevent redirect loops', () => {
      expect(resolveSafeCallbackPath('/login')).toBeNull();
      expect(resolveSafeCallbackPath('/login?callbackUrl=/admin')).toBeNull();
      expect(resolveSafeCallbackPath('/register')).toBeNull();
    });
  });

  describe('buildLoginRedirectUrl', () => {
    it('builds /login with relative callbackUrl and without leaking target query params onto /login', () => {
      const target = new URL('http://localhost:3001/admin/appointments?tab=directory');
      const loginUrl = buildLoginRedirectUrl(target);

      expect(loginUrl.pathname).toBe('/login');
      expect(loginUrl.searchParams.get('tab')).toBeNull();
      expect(loginUrl.searchParams.get('callbackUrl')).toBe(
        '/admin/appointments?tab=directory'
      );
    });
  });
});
