import { NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getPatientBiomarkerTrends } from '@/modules/investigations/application/biomarker-trends.service';

/**
 * HTTP GET Route Handler returning verified longitudinal biomarker trends (`final` / `amended`).
 */
export async function GET(request: Request): Promise<NextResponse> {
  await requirePermission('clinical:investigations:read');
  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get('patientId')?.trim();
  if (!patientId) {
    return NextResponse.json({ error: 'patientId query parameter is required.' }, { status: 400 });
  }

  const analyteRaw = searchParams.get('analytes')?.trim();
  const analyteCodes = analyteRaw
    ? analyteRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const data = await getPatientBiomarkerTrends({
    tenantId: getRequiredDefaultTenantId(),
    patientId,
    analyteCodes,
    fromDate: searchParams.get('fromDate')?.trim() || undefined,
    toDate: searchParams.get('toDate')?.trim() || undefined,
  });

  return NextResponse.json(data);
}
