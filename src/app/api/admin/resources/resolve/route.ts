import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { RESOURCE_PROVIDER_KEYS } from '@/config/resources';
import { requireStaff } from '@/lib/auth/guards';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { getPatientProfile } from '@/lib/erpnext/services';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resourceCatalogService } from '@/modules/resources/application/resource-catalog.service';
import { ResourceNotFoundError } from '@/modules/resources/domain/resource.errors';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ResolveQuerySchema = z.object({
  providerKey: z.enum(RESOURCE_PROVIDER_KEYS),
  resourceId: z.string().trim().min(1).max(128),
  patientId: z.string().trim().min(1).max(64),
  appointmentId: z.string().trim().max(64).optional(),
  locale: z.enum(['ar', 'en']).default('ar'),
});

/**
 * Resolves a ResourceRef for a specific patient using opaque IDs only (zero PII in query string).
 * Loads canonical patient sex/name/phone/email server-side.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:read');
    ensureResourceProvidersBootstrapped();

    const { searchParams } = new URL(request.url);
    const parsed = ResolveQuerySchema.safeParse({
      providerKey: searchParams.get('providerKey'),
      resourceId: searchParams.get('resourceId'),
      patientId: searchParams.get('patientId'),
      appointmentId: searchParams.get('appointmentId') || undefined,
      locale: searchParams.get('locale') || 'ar',
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') },
        { status: 400 }
      );
    }

    const { providerKey, resourceId, patientId, appointmentId, locale } = parsed.data;
    const patient = await getPatientProfile(patientId);
    if (!patient) {
      return NextResponse.json({ error: `Patient "${patientId}" not found.` }, { status: 404 });
    }

    const tenantId = getRequiredDefaultTenantId();
    const resolved = await resourceCatalogService.resolveResourceForPatient(
      { providerKey, resourceId },
      {
        tenantId,
        patientId: patient.name,
        customerId: patient.customer ?? null,
        patientName: patient.patient_name || patient.name,
        patientPhone: patient.mobile ?? null,
        patientEmail: patient.email ?? null,
        patientSex: patient.sex ?? null,
        primaryGoal:
          typeof (patient as Record<string, unknown>).custom_primary_goal === 'string'
            ? String((patient as Record<string, unknown>).custom_primary_goal)
            : null,
        appointmentId: appointmentId ?? null,
        locale,
        actorId: staff.email || staff.userId,
      }
    );

    return NextResponse.json(resolved);
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err) {
      throw err;
    }
    if (err instanceof ResourceNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    const message = err instanceof Error ? err.message : 'Failed to resolve resource';
    const status = message.toLowerCase().includes('forbidden') ? 403 : 500;
    console.error('[GET /api/admin/resources/resolve] Error:', err);
    return NextResponse.json({ error: message }, { status });
  }
}
