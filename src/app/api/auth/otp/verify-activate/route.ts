import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { AUTH_CONFIG } from '@/config/auth';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { activateWalkInPatientWithOtp } from '@/modules/auth/application/otp-account-flows.service';

const VerifyActivateSchema = z.object({
  phone: z.string().trim().min(8),
  phoneCountry: z.string().trim().min(2).max(2).optional().default('eg'),
  code: z.string().trim().min(4).max(10),
  password: z.string().min(AUTH_CONFIG.password.minLength),
  email: z.string().trim().email().optional().or(z.literal('')),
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

    const parsed = VerifyActivateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: getAuthCopy(locale).otp.errors.invalidCodeFormat },
        { status: 400 }
      );
    }

    const { phone, phoneCountry, code, password, email } = parsed.data;
    locale = parsed.data.locale;
    const phoneCheck = validatePhoneNumber(phone, undefined, phoneCountry.toLowerCase());
    const normalizedPhone = phoneCheck.formatted || phone.trim();

    const result = await activateWalkInPatientWithOtp({
      phone: normalizedPhone,
      code,
      password,
      email: email || undefined,
      locale,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.statusCode }
      );
    }

    revalidateTag(`patient-${result.patientId}`, { expire: 0 });
    revalidateTag(`customer-${result.loginEmail}`, { expire: 0 });
    revalidateTag(`patient-email-${result.loginEmail}`, { expire: 0 });
    if (result.customerId) {
      revalidateTag(`patient-cust-${result.customerId}`, { expire: 0 });
    }
    revalidatePath('/admin/settings/portal-users');

    return NextResponse.json({
      success: true,
      user: {
        email: result.loginEmail,
        patient_id: result.patientId,
        customer_id: result.customerId,
      },
    });
  } catch (err) {
    console.error('[POST /api/auth/otp/verify-activate] Error:', err);
    return NextResponse.json(
      { success: false, error: getAuthCopy(locale).errors.networkError },
      { status: 500 }
    );
  }
}
