import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createERPNextUserWithPassword } from '@/lib/erpnext/services';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import { AUTH_CONFIG } from '@/config/auth';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';

const RegisterSchema = z.object({
  name: z.string().trim().min(AUTH_CONFIG.password.minNameLength),
  email: z.string().trim().email(),
  password: z.string().min(AUTH_CONFIG.password.minLength),
  phone: z.string().optional().default(''),
  country: z.string().optional().default('مصر'),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});

function resolveSchemaErrorMessage(issuePath: PropertyKey | undefined, locale: AuthCopyLocale): string {
  const copy = getAuthCopy(locale);
  if (issuePath === 'name') return copy.errors.invalidName;
  if (issuePath === 'email') return copy.errors.invalidEmail;
  if (issuePath === 'password') return copy.errors.invalidPasswordLength;
  return copy.errors.signupGeneric;
}

export async function POST(request: NextRequest) {
  let requestedLocale: AuthCopyLocale = 'ar';
  try {
    const rawBody: unknown = await request.json();
    if (rawBody && typeof rawBody === 'object' && 'locale' in rawBody && (rawBody as { locale?: unknown }).locale === 'en') {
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

    const { name, email, password, phone, country, locale } = parsed.data;
    const copy = getAuthCopy(locale);

    // 1. Create Frappe User & Customer in ERPNext (Source of Truth — fail-loud)
    const erpResult = await createERPNextUserWithPassword({
      name,
      email,
      password,
      phone,
      country,
      locale,
    });

    if (!erpResult.success) {
      return NextResponse.json(
        { success: false, error: erpResult.error || copy.errors.frappeUserCreateFailed },
        { status: erpResult.statusCode || 400 }
      );
    }

    // 2. Provision or sync Member in Ghost CMS (Background non-blocking)
    findOrCreateGhostMember({
      email,
      name,
      note: `الهاتف: ${phone || 'غير مسجل'} | الدولة: ${country} | عميل: ${erpResult.customer?.name || 'جديد'}`,
      labels: ['Portal-User', 'Website-Signup', 'Customer', country],
    }).catch((e) => console.warn('[Register Route] Ghost member provision notice:', e));

    // 3. Publish domain event to Workflows Center
    publishDomainEvent('auth.user_registered', {
      customerId: erpResult.customer?.name || '',
      patientId: '',
      patientName: name,
      email,
      phone,
      country,
    }).catch((e) => console.error('[Register Route] Workflow dispatch notice:', e));

    return NextResponse.json({
      success: true,
      message: copy.messages.signupSuccessRedirecting,
      user: {
        email,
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
