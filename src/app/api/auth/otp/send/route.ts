import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { OTP_PURPOSES } from '@/config/auth';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { checkOtpSendEligibility } from '@/modules/auth/application/otp-account-flows.service';
import { sendWhatsAppOtpChallenge } from '@/modules/auth/application/whatsapp-otp.service';

const SendOtpSchema = z.object({
  phone: z.string().trim().min(8),
  phoneCountry: z.string().trim().min(2).max(2).optional().default('eg'),
  purpose: z.enum(OTP_PURPOSES),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});

export async function POST(request: NextRequest) {
  let locale: AuthCopyLocale = 'ar';
  try {
    const rawBody: unknown = await request.json();
    if (
      rawBody &&
      typeof rawBody === 'object' &&
      'locale' in rawBody &&
      (rawBody as { locale?: unknown }).locale === 'en'
    ) {
      locale = 'en';
    }

    const parsed = SendOtpSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: getAuthCopy(locale).errors.invalidPhone },
        { status: 400 }
      );
    }

    const { phone, phoneCountry, purpose } = parsed.data;
    locale = parsed.data.locale;
    const copy = getAuthCopy(locale);

    const phoneCheck = validatePhoneNumber(phone, undefined, phoneCountry.toLowerCase());
    if (!phoneCheck.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: locale === 'en' ? copy.errors.invalidPhone : phoneCheck.error || copy.errors.invalidPhone,
        },
        { status: 400 }
      );
    }
    const normalizedPhone = phoneCheck.formatted || phone.trim();

    let sessionEmail: string | null = null;
    if (purpose === 'claim_medical_file') {
      const session = await auth();
      sessionEmail = session?.user?.email?.trim().toLowerCase() || null;
      if (!sessionEmail) {
        return NextResponse.json(
          { success: false, error: copy.otp.errors.notClaimableGeneric },
          { status: 401 }
        );
      }
    }

    const eligibility = await checkOtpSendEligibility({
      phone: normalizedPhone,
      purpose,
      locale,
      sessionEmail,
    });
    if (!eligibility.ok) {
      return NextResponse.json(
        { success: false, error: eligibility.error },
        { status: eligibility.statusCode }
      );
    }

    const sendRes = await sendWhatsAppOtpChallenge({
      phone: normalizedPhone,
      purpose,
      locale,
      actorBinding: sessionEmail,
    });
    if (!sendRes.ok) {
      return NextResponse.json(
        {
          success: false,
          code: sendRes.code,
          error: sendRes.error,
          retryAfterSeconds: sendRes.retryAfterSeconds,
        },
        { status: sendRes.statusCode }
      );
    }

    return NextResponse.json({
      success: true,
      expiresInSeconds: sendRes.expiresInSeconds,
      cooldownSeconds: sendRes.cooldownSeconds,
    });
  } catch (err) {
    console.error('[POST /api/auth/otp/send] Error:', err);
    return NextResponse.json(
      { success: false, error: getAuthCopy(locale).errors.networkError },
      { status: 500 }
    );
  }
}
