import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import geoip from 'geoip-lite';

export const dynamic = 'force-dynamic';

function isLocalIP(ip: string): boolean {
  if (!ip) return true;
  return (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip === 'localhost' ||
    ip.startsWith('192.168.') ||
    ip.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip) ||
    ip.startsWith('fc00:') ||
    ip.startsWith('fe80:')
  );
}

export async function GET(request: NextRequest) {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const cfCountry = request.headers.get('cf-ipcountry');

  const clientIp = forwardedFor
    ? forwardedFor.split(',')[0].trim()
    : realIp?.trim() || '';

  // Cloudflare header priority
  if (cfCountry && cfCountry.length === 2 && cfCountry !== 'XX') {
    const code = cfCountry.toUpperCase();
    return NextResponse.json({
      ip: clientIp || '127.0.0.1',
      country: code,
      city: '',
      region: '',
      dialCode: code === 'EG' ? '20' : code === 'SA' ? '966' : code === 'AE' ? '971' : '',
      isDevFallback: false,
    });
  }

  // Local / private IP fallback
  if (!clientIp || isLocalIP(clientIp)) {
    return NextResponse.json({
      ip: clientIp || '127.0.0.1',
      country: 'EG',
      city: 'Cairo',
      region: 'C',
      dialCode: '20',
      isDevFallback: true,
      devFallbackLabel: 'Egypt (Dev Fallback)',
    });
  }

  // Real IP lookup with geoip-lite
  try {
    const geo = geoip.lookup(clientIp);
    const country = geo?.country ? geo.country.toUpperCase() : 'EG';
    const dialCode = country === 'EG' ? '20' : country === 'SA' ? '966' : country === 'AE' ? '971' : '';

    return NextResponse.json({
      ip: clientIp,
      country,
      city: geo?.city || '',
      region: geo?.region || '',
      dialCode,
      isDevFallback: false,
    });
  } catch {
    return NextResponse.json({
      ip: clientIp,
      country: 'EG',
      city: 'Cairo',
      region: 'C',
      dialCode: '20',
      isDevFallback: true,
    });
  }
}
