import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth/guards';
import { inBodyCollectiveCsvParser } from '@/modules/service-reports/infrastructure/parsers/inbody-collective-csv.parser';
import { inBodyAssessmentRepository } from '@/modules/service-reports/infrastructure/inbody-assessment.repo';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    await requireStaff();

    let csvContent = '';
    let currentPatientId: string | null = null;

    const contentType = request.headers.get('content-type') || '';
    const { searchParams } = new URL(request.url);
    currentPatientId = searchParams.get('patientId') || null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (file && typeof file === 'object' && 'text' in file) {
        csvContent = await (file as File).text();
      } else {
        const rawContent = formData.get('csvContent');
        if (typeof rawContent === 'string') {
          csvContent = rawContent;
        }
      }
      const formPatientId = formData.get('patientId');
      if (typeof formPatientId === 'string' && formPatientId.trim().length > 0) {
        currentPatientId = formPatientId.trim();
      }
    } else {
      // JSON payload
      const body = await request.json().catch(() => ({}));
      csvContent = typeof body.csvContent === 'string' ? body.csvContent : '';
      if (typeof body.patientId === 'string' && body.patientId.trim().length > 0) {
        currentPatientId = body.patientId.trim();
      }
    }

    if (!csvContent || csvContent.trim().length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing CSV content. Please provide a valid InBody export file.',
        },
        { status: 400 }
      );
    }

    // 1. Parse CSV & detect device model
    const parseResult = inBodyCollectiveCsvParser.parse(csvContent);
    const { deviceSpec, scans: rawScans } = parseResult;

    // 2. Query ownership for all parsed scan IDs to detect duplicates (Option A)
    const scanIds = rawScans.map((s) => s.externalScanId);
    const ownershipMap = await inBodyAssessmentRepository.checkExistingScanOwnership(scanIds);

    let newScansCount = 0;
    let duplicateCount = 0;

    const candidates = rawScans.map((scan) => {
      const existing = ownershipMap[scan.externalScanId];
      let duplicateStatus:
        | 'available'
        | 'already_imported_same_patient'
        | 'already_imported_other_patient' = 'available';
      let assignedPatientId: string | null = null;

      if (existing) {
        duplicateCount++;
        assignedPatientId = existing.patientId;
        if (currentPatientId && existing.patientId === currentPatientId) {
          duplicateStatus = 'already_imported_same_patient';
        } else {
          duplicateStatus = 'already_imported_other_patient';
        }
      } else {
        newScansCount++;
      }

      return {
        externalScanId: scan.externalScanId,
        rawTimestamp: scan.rawTimestamp,
        assessedAt: scan.assessedAt,
        deviceModel: scan.deviceModel,
        metrics: scan.metrics,
        extendedMetrics: scan.extendedMetrics,
        duplicateStatus,
        assignedPatientId,
      };
    });

    return NextResponse.json({
      success: true,
      deviceModel: deviceSpec.model,
      totalRows: candidates.length,
      newScansCount,
      duplicateCount,
      scans: candidates,
    });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err) {
      throw err;
    }
    const message = err instanceof Error ? err.message : 'Failed to parse InBody collective CSV file.';
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 400 }
    );
  }
}
