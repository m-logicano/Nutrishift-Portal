'use client';

import { getCsrfToken } from 'next-auth/react';

const SESSION_ENDPOINT = '/api/auth/session';

/**
 * Triggers a server-verified NextAuth JWT refresh via POST /api/auth/session
 * so the browser receives a rotated Set-Cookie header without requiring <SessionProvider>.
 */
export async function refreshPortalSession(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return false;
  }

  try {
    const csrfToken = await getCsrfToken();
    const res = await fetch(SESSION_ENDPOINT, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        csrfToken,
        data: { refreshIdentity: true },
      }),
    });

    if (!res.ok) {
      console.error('[refreshPortalSession] Session refresh returned non-OK status:', res.status);
      return false;
    }

    return true;
  } catch (err) {
    console.error('[refreshPortalSession] Failed to refresh NextAuth session cookie:', err);
    return false;
  }
}
