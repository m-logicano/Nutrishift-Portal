import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { claimMedicalFileWithOtp } from '@/modules/auth/application/otp-account-flows.service';

const VerifyClaimSchema = z.object({
  phone: z.string().trim().min(8),
  phoneCountry: z.string().trim().min(2).max(2).optional().default('eg'),
  code: z.string().trim().min(4).max(10),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});

export async function POST(request: NextRequest) {
  let locale: AuthCopyLocale = 'ar';
  try {
    const session = await auth();
    const sessionEmail = session?.user?.email?.trim().toLowerCase();
    const sessionCustomerId =
      (session?.user as { customer_id?: string } | undefined)?.customer_id || null;

    if (!session || !sessionEmail) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody: unknown = await request.json();
    if (
      rawBody &&
      typeof rawBody === 'object' &&
      'locale' in rawBody &&
      (rawBody as { locale?: unknown }).locale === 'en'
    ) {
      locale = 'en';
    }

    const parsed = VerifyClaimSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: getAuthCopy(locale).otp.errors.invalidCodeFormat },
        { status: 400 }
      );
    }

    const { phone, phoneCountry, code } = parsed.data;
    locale = parsed.data.locale;
    const phoneCheck = validatePhoneNumber(phone, undefined, phoneCountry.toLowerCase());
    const normalizedPhone = phoneCheck.formatted || phone.trim();

    const result = await claimMedicalFileWithOtp({
      sessionEmail,
      sessionCustomerId,
      phone: normalizedPhone,
      code,
      locale,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.statusCode }
      );
    }

    revalidatePath('/');
    revalidatePath('/dashboard');
    revalidatePath('/book');
    revalidateTag(`patient-${result.patientId}`, { expire: 0 });
    revalidateTag('doctype-patient', { expire: 0 });
    revalidateTag(`customer-${result.linkedEmail}`, { expire: 0 });
    revalidateTag(`patient-email-${result.linkedEmail}`, { expire: 0 });
    if (result.previousEmail && result.previousEmail !== result.linkedEmail) {
      revalidateTag(`customer-${result.previousEmail}`, { expire: 0 });
      revalidateTag(`patient-email-${result.previousEmail}`, { expire: 0 });
    }
    if (result.customerId) {
      revalidateTag(`customer-id-${result.customerId}`, { expire: 0 });
      revalidateTag(`patient-cust-${result.customerId}`, { expire: 0 });
      revalidateTag(`patients-cust-${result.customerId}`, { expire: 0 });
    }
    revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });

    return NextResponse.json({
      success: true,
      patientId: result.patientId,
      customerId: result.customerId,
    });
  } catch (err) {
    console.error('[POST /api/auth/otp/verify-claim] Error:', err);
    return NextResponse.json(
      { success: false, error: getAuthCopy(locale).errors.networkError },
      { status: 500 }
    );
  }
}
