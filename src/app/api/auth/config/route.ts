import { NextResponse } from 'next/server';

export async function GET() {
  const googleClientId =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    process.env.GOOGLE_CLIENT_ID ||
    '158202073572-24n7s5aop2631u7jh2eas3qmqsv80s15.apps.googleusercontent.com';

  return NextResponse.json({
    googleClientId,
    googleEnabled: Boolean(googleClientId),
    passwordAuthEnabled: true,
  });
}
