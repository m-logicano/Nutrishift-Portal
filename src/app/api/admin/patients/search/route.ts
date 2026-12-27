import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { PATIENT_SEARCH_CONFIG } from '@/config/patient-search';
import { searchPatients } from '@/modules/admin/patient-directory';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SearchQueryParamsSchema = z.object({
  q: z
    .string()
    .transform((value) => value.trim())
    .refine(
      (value) => value.length <= PATIENT_SEARCH_CONFIG.maxQueryLength,
      `Query must not exceed ${PATIENT_SEARCH_CONFIG.maxQueryLength} characters`
    ),
  limit: z
    .string()
    .optional()
    .transform((raw) => {
      if (raw === undefined || raw.trim() === '') {
        return PATIENT_SEARCH_CONFIG.defaultSearchLimit;
      }
      if (!/^\d+$/.test(raw.trim())) {
        return Number.NaN;
      }
      return Number.parseInt(raw.trim(), 10);
    })
    .refine(
      (value) =>
        Number.isInteger(value) &&
        value >= 1 &&
        value <= PATIENT_SEARCH_CONFIG.maxLimit,
      `Limit must be an integer between 1 and ${PATIENT_SEARCH_CONFIG.maxLimit}`
    ),
  includeDisabled: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

function resolveRedirectAuthResponse(err: unknown): NextResponse | null {
  if (typeof err !== 'object' || err === null || !('digest' in err)) {
    return null;
  }
  const digest = (err as { digest?: unknown }).digest;
  if (typeof digest !== 'string' || !digest.startsWith('NEXT_REDIRECT;')) {
    return null;
  }

  const destination = digest.split(';')[2] ?? '';
  if (
    destination.includes('reason=insufficient_role') ||
    destination.includes('reason=staff_only')
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

/**
 * Staff Patient Search Read API (Rule 15).
 * Replaces Server Action read calls in PatientSearchCombobox and CommandPalette
 * so client reads never trigger App Router mutation revalidation.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
  } catch (err: unknown) {
    const authResponse = resolveRedirectAuthResponse(err);
    if (authResponse) {
      return authResponse;
    }
    console.error('[Admin Patient Search API Auth Error]:', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = SearchQueryParamsSchema.safeParse({
    q: searchParams.get('q') ?? '',
    limit: searchParams.get('limit') ?? undefined,
    includeDisabled: searchParams.get(PATIENT_SEARCH_CONFIG.includeDisabledParam) ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Invalid query parameters',
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  try {
    const patients = await searchPatients(parsed.data.q, parsed.data.limit, {
      includeDisabled: parsed.data.includeDisabled,
    });
    return NextResponse.json(
      { patients },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    console.error('[Admin Patient Search API Error]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to search patients' },
      { status: 500 }
    );
  }
}
