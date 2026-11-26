const AUTH_LOOP_PATHS = ['/login', '/register'] as const;

function isAuthLoopPath(pathname: string): boolean {
  return AUTH_LOOP_PATHS.some(
    (authPath) => pathname === authPath || pathname.startsWith(`${authPath}/`)
  );
}

/**
 * Validates and normalizes a `callbackUrl` query parameter to a safe same-origin
 * relative path (`pathname + search + hash`).
 *
 * Blocks open redirects (`//evil.com`, `https://evil.com`, `/\evil.com`, `javascript:...`)
 * and prevents redirect loops back onto `/login` or `/register`.
 */
export function resolveSafeCallbackPath(
  rawCallbackUrl: string | null | undefined,
  currentOrigin?: string
): string | null {
  if (!rawCallbackUrl) return null;
  const trimmed = rawCallbackUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return null;
    }
    try {
      const parsed = new URL(trimmed, 'http://localhost');
      if (parsed.origin !== 'http://localhost' || isAuthLoopPath(parsed.pathname)) {
        return null;
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return null;
    }
  }

  if (currentOrigin && (trimmed.startsWith('http://') || trimmed.startsWith('https://'))) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin !== currentOrigin || isAuthLoopPath(parsed.pathname)) {
        return null;
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Builds a clean login redirect URL without leaking the protected route's query params
 * onto `/login` (only sets `callbackUrl` to the relative path + query string).
 */
export function buildLoginRedirectUrl(nextUrl: URL, loginPath = '/login'): URL {
  const loginUrl = new URL(loginPath, nextUrl.origin);
  const destination = `${nextUrl.pathname}${nextUrl.search}`;
  const safeCallback = resolveSafeCallbackPath(destination, nextUrl.origin);
  if (safeCallback) {
    loginUrl.searchParams.set('callbackUrl', safeCallback);
  }
  return loginUrl;
}
