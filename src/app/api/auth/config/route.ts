import { NextResponse } from 'next/server';
import { AUTH_CONFIG } from '@/config/auth';

export async function GET() {
  const googleClientId =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    process.env.GOOGLE_CLIENT_ID ||
    AUTH_CONFIG.google.fallbackClientId;

  return NextResponse.json({
    googleClientId,
    googleEnabled: Boolean(googleClientId),
    passwordAuthEnabled: true,
  });
}
