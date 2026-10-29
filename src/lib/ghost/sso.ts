import 'server-only';
import { findOrCreateGhostMember, getGhostAdminToken, getGhostApiUrl, getGhostPublicUrl } from './admin';

/**
 * Builds an authenticated Ghost SSO sign-in URL using Ghost's official Member Signin URLs Admin API.
 * Ghost native member integration accepts this token and establishes a member session
 * directly on the Ghost domain without sending physical emails.
 */
export async function buildGhostSSOUrl(
  email: string,
  name?: string,
  redirectPath?: string
): Promise<string> {
  const ghostApiUrl = getGhostApiUrl();
  const ghostPublicUrl = getGhostPublicUrl();
  const cleanEmail = email.toLowerCase().trim();
  const cleanName = name?.trim() || cleanEmail.split('@')[0];

  try {
    // 1. Ensure Ghost member exists
    const member = await findOrCreateGhostMember({
      email: cleanEmail,
      name: cleanName,
      labels: ['Portal-User', 'SSO'],
    });

    if (!member || !member.id) {
      console.warn('[Ghost SSO] Member could not be resolved or created. Falling back to public URL.');
      return getDestinationUrl(ghostPublicUrl, redirectPath);
    }

    // 2. Request official magic signin URL from Ghost Admin API
    const token = await getGhostAdminToken();
    const res = await fetch(`${ghostApiUrl}/ghost/api/admin/members/${member.id}/signin_urls/`, {
      headers: {
        Authorization: `Ghost ${token}`,
        'Accept-Version': 'v5.0',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      console.warn(`[Ghost SSO] Ghost Admin API signin_urls returned ${res.status}`);
      return getDestinationUrl(ghostPublicUrl, redirectPath);
    }

    const data = await res.json();
    const signinList = data?.member_signin_urls || data?.signin_urls || [];
    if (!signinList || signinList.length === 0 || !signinList[0].url) {
      console.warn('[Ghost SSO] No signin URL in response from Ghost');
      return getDestinationUrl(ghostPublicUrl, redirectPath);
    }

    let signinUrl = signinList[0].url as string;

    // 3. Map URL domain appropriately for current environment
    const isLocalDev = ghostApiUrl.includes('localhost') || ghostApiUrl.includes('127.0.0.1');
    if (isLocalDev) {
      const publicOrigin = new URL(ghostPublicUrl).origin;
      signinUrl = signinUrl.replace(/https?:\/\/[^/]+/, publicOrigin);
    }

    // 4. Attach destination redirect if provided
    if (redirectPath && redirectPath !== '/') {
      const cleanPath = redirectPath.startsWith('/') ? redirectPath : `/${redirectPath}`;
      const urlObj = new URL(signinUrl);
      urlObj.searchParams.set('r', cleanPath);
      signinUrl = urlObj.toString();
    }

    return signinUrl;
  } catch (err) {
    console.error('[Ghost SSO] Failed to generate SSO URL:', err);
    return getDestinationUrl(ghostPublicUrl, redirectPath);
  }
}

function getDestinationUrl(baseUrl: string, redirectPath?: string): string {
  if (!redirectPath || redirectPath === '/') return baseUrl;
  const cleanPath = redirectPath.startsWith('/') ? redirectPath : `/${redirectPath}`;
  return `${baseUrl}${cleanPath}`;
}
