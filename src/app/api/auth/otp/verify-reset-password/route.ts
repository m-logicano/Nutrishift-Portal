import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AUTH_CONFIG } from '@/config/auth';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { resetPasswordWithWhatsAppOtp } from '@/modules/auth/application/otp-account-flows.service';

const VerifyResetSchema = z.object({
  phone: z.string().trim().min(8),
  phoneCountry: z.string().trim().min(2).max(2).optional().default('eg'),
  code: z.string().trim().min(4).max(10),
  newPassword: z.string().min(AUTH_CONFIG.password.minLength),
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

    const parsed = VerifyResetSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: getAuthCopy(locale).otp.errors.invalidCodeFormat },
        { status: 400 }
      );
    }

    const { phone, phoneCountry, code, newPassword } = parsed.data;
    locale = parsed.data.locale;
    const phoneCheck = validatePhoneNumber(phone, undefined, phoneCountry.toLowerCase());
    const normalizedPhone = phoneCheck.formatted || phone.trim();

    const result = await resetPasswordWithWhatsAppOtp({
      phone: normalizedPhone,
      code,
      newPassword,
      locale,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({
      success: true,
      message: getAuthCopy(locale).otp.resetSuccess,
      loginEmail: result.loginEmail,
    });
  } catch (err) {
    console.error('[POST /api/auth/otp/verify-reset-password] Error:', err);
    return NextResponse.json(
      { success: false, error: getAuthCopy(locale).errors.networkError },
      { status: 500 }
    );
  }
}
