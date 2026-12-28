import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createERPNextUserWithPassword } from '@/lib/erpnext/services';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import { AUTH_CONFIG } from '@/config/auth';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { buildSyntheticPortalEmail } from '@/modules/patients/domain/synthetic-email';
import { checkRegistrationConflicts } from '@/modules/auth/application/check-registration-conflicts.service';

const RegisterSchema = z.object({
  name: z.string().trim().min(AUTH_CONFIG.password.minNameLength),
  phone: z.string().trim().min(8),
  phoneCountry: z.string().trim().min(2).max(2).optional().default('eg'),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(AUTH_CONFIG.password.minLength),
  country: z.string().optional().default('مصر'),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});

function resolveSchemaErrorMessage(
  issuePath: PropertyKey | undefined,
  locale: AuthCopyLocale
): string {
  const copy = getAuthCopy(locale);
  if (issuePath === 'name') return copy.errors.invalidName;
  if (issuePath === 'phone') return copy.errors.invalidPhone;
  if (issuePath === 'email') return copy.errors.invalidEmail;
  if (issuePath === 'password') return copy.errors.invalidPasswordLength;
  return copy.errors.signupGeneric;
}

export async function POST(request: NextRequest) {
  let requestedLocale: AuthCopyLocale = 'ar';
  try {
    const rawBody: unknown = await request.json();
    if (
      rawBody &&
      typeof rawBody === 'object' &&
      'locale' in rawBody &&
      (rawBody as { locale?: unknown }).locale === 'en'
    ) {
      requestedLocale = 'en';
    }

    const parsed = RegisterSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstPath = parsed.error.issues[0]?.path[0];
      return NextResponse.json(
        { success: false, error: resolveSchemaErrorMessage(firstPath, requestedLocale) },
        { status: 400 }
      );
    }

    const { name, phone, phoneCountry, email, password, country, locale } = parsed.data;
    const copy = getAuthCopy(locale);

    const phoneValidation = validatePhoneNumber(phone, undefined, phoneCountry.toLowerCase());
    if (!phoneValidation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: locale === 'en' ? copy.errors.invalidPhone : phoneValidation.error || copy.errors.invalidPhone,
        },
        { status: 400 }
      );
    }

    const normalizedPhone = phoneValidation.formatted || phone.trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const resolvedEmail = cleanEmail || buildSyntheticPortalEmail(normalizedPhone);
    if (!resolvedEmail) {
      return NextResponse.json(
        { success: false, error: copy.errors.invalidPhone },
        { status: 400 }
      );
    }

    // 1. Pre-registration security & duplicate guard (blocks takeover of existing clinic records)
    const conflict = await checkRegistrationConflicts({
      email: cleanEmail || undefined,
      phone: normalizedPhone,
      locale,
    });
    if (!conflict.ok) {
      return NextResponse.json(
        { success: false, code: conflict.code, error: conflict.error },
        { status: conflict.statusCode }
      );
    }

    // 2. Create Frappe User & Customer in ERPNext (Source of Truth — fail-loud)
    const erpResult = await createERPNextUserWithPassword({
      name,
      email: resolvedEmail,
      password,
      phone: normalizedPhone,
      country,
      locale,
    });

    if (!erpResult.success) {
      return NextResponse.json(
        { success: false, error: erpResult.error || copy.errors.frappeUserCreateFailed },
        { status: erpResult.statusCode || 400 }
      );
    }

    // 3. Provision or sync Member in Ghost CMS (Background non-blocking, only for real email)
    if (cleanEmail) {
      findOrCreateGhostMember({
        email: cleanEmail,
        name,
        note: `الهاتف: ${normalizedPhone} | الدولة: ${country} | عميل: ${erpResult.customer?.name || 'جديد'}`,
        labels: ['Portal-User', 'Website-Signup', 'Customer', country],
      }).catch((e) => console.warn('[Register Route] Ghost member provision notice:', e));
    }

    // 4. Publish domain event to Workflows Center
    publishDomainEvent('auth.user_registered', {
      customerId: erpResult.customer?.name || '',
      patientId: '',
      patientName: name,
      email: resolvedEmail,
      phone: normalizedPhone,
      country,
    }).catch((e) => console.error('[Register Route] Workflow dispatch notice:', e));

    return NextResponse.json({
      success: true,
      message: copy.messages.signupSuccessRedirecting,
      user: {
        email: resolvedEmail,
        phone: normalizedPhone,
        name,
        kind: 'customer',
        patient_id: '',
        customer_id: erpResult.customer?.name || '',
      },
    });
  } catch (err) {
    console.error('[Register API Error]:', err);
    return NextResponse.json(
      { success: false, error: getAuthCopy(requestedLocale).errors.networkError },
      { status: 500 }
    );
  }
}
