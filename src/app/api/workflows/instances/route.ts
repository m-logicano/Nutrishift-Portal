import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { requireStaff } from '@/lib/auth/guards';
import { listPatientWorkflowInstances } from '@/lib/workflows/patient-workflows.service';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';

export const dynamic = 'force-dynamic';

const QuerySchema = z.object({
  patientId: z.string().trim().min(1).max(64),
  appointmentId: z.string().trim().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);

    const parsed = QuerySchema.safeParse({
      patientId: request.nextUrl.searchParams.get('patientId') ?? '',
      appointmentId: request.nextUrl.searchParams.get('appointmentId') || undefined,
      limit: request.nextUrl.searchParams.get('limit') || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters.', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const instances = await listPatientWorkflowInstances({
      tenantId,
      patientId: parsed.data.patientId,
      appointmentId: parsed.data.appointmentId,
      limit: parsed.data.limit,
    });

    return NextResponse.json({ instances });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load patient workflows.';
    const status = message.toLowerCase().includes('unauthorized') || message.toLowerCase().includes('forbidden')
      ? 403
      : 500;
    console.error('[GET /api/workflows/instances] Error:', err);
    return NextResponse.json({ error: message }, { status });
  }
}
