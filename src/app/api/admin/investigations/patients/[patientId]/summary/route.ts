import { NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { buildApprovedClinicalInvestigationExport } from '@/modules/investigations/application/export-clinical-report.service';
import { getPatientInvestigationsDossierBundle } from '@/modules/investigations/application/patient-dossier.service';

/**
 * HTTP GET Route Handler hydrating the patient dossier `?section=investigations` workspace
 * and on-demand clinician-approved report exports.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ patientId: string }> }
): Promise<NextResponse> {
  const ctx = await requirePermission('clinical:investigations:read');
  const { patientId } = await context.params;
  const decodedPatientId = decodeURIComponent(patientId).trim();
  if (!decodedPatientId) {
    return NextResponse.json({ error: 'Valid patientId is required.' }, { status: 400 });
  }

  const tenantId = getRequiredDefaultTenantId();
  const { searchParams } = new URL(request.url);
  if (searchParams.get('mode') === 'approved_export') {
    const approvedReport = await buildApprovedClinicalInvestigationExport({
      tenantId,
      patientId: decodedPatientId,
      fromDate: searchParams.get('fromDate')?.trim() || undefined,
      toDate: searchParams.get('toDate')?.trim() || undefined,
    });
    return NextResponse.json(approvedReport);
  }

  const bundle = await getPatientInvestigationsDossierBundle({
    tenantId,
    patientId: decodedPatientId,
    practitionerId: ctx.userId,
  });

  return NextResponse.json(bundle);
}
