/**
 * Fast Test Script: Fill All 3 Assigned Assessment Forms for an Appointment
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/test-fill-appointment-forms.ts \
 *     --appointment HLC-APP-2026-00086 \
 *     --variant weight-loss
 *
 *   (Or provide --patient PAT-2026-00009 to auto-resolve the latest appointment)
 *
 * Variants:
 *   weight-loss | insulin-resistance | gut-ibs | athlete | pcos-hormonal | all
 */

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import {
  ASSESSMENT_VARIANTS,
  VARIANT_KEYS,
  type PatientContext,
  type VariantKey,
} from './fixtures/assessment-variants';

const ErpAppointmentSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional().nullable(),
});

const ErpAppointmentListSchema = z.array(ErpAppointmentSchema);

const ErpPatientSchema = z.object({
  name: z.string(),
  patient_name: z.string().optional().nullable(),
  mobile: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
});

interface CliOptions {
  appointmentId?: string;
  patientCode?: string;
  patientName?: string;
  patientPhone?: string;
  variant: VariantKey | 'all';
  baseUrl: string;
  dryRun: boolean;
}

const USAGE_MESSAGE =
  'Usage: npx tsx --env-file=.env.local scripts/test-fill-appointment-forms.ts (--appointment <ID> | --patient <CODE>) [--variant weight-loss|insulin-resistance|gut-ibs|athlete|pcos-hormonal|all] [--name "..."] [--phone "..."] [--base-url "..."] [--dry-run]';

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    variant: 'weight-loss',
    baseUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3001',
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--appointment') opts.appointmentId = argv[++i];
    else if (arg === '--patient') opts.patientCode = argv[++i];
    else if (arg === '--name') opts.patientName = argv[++i];
    else if (arg === '--phone') opts.patientPhone = argv[++i];
    else if (arg === '--variant') opts.variant = argv[++i] as VariantKey | 'all';
    else if (arg === '--base-url') opts.baseUrl = argv[++i];
    else if (arg === '--dry-run') opts.dryRun = true;
  }

  if (!opts.appointmentId && !opts.patientCode) {
    throw new Error(USAGE_MESSAGE);
  }

  return opts;
}

async function fetchLatestAppointmentForPatient(patientCode: string) {
  const filters = JSON.stringify([['patient', '=', patientCode]]);
  const fields = JSON.stringify(['name', 'patient', 'patient_name']);
  const endpoint = `/api/resource/Patient Appointment?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}&order_by=creation%20desc&limit_page_length=1`;
  const list = await erpnext.get(endpoint, ErpAppointmentListSchema, { revalidate: false });
  if (list.length === 0) {
    throw new Error(`No Patient Appointment found in ERPNext for patient "${patientCode}"`);
  }
  return list[0];
}

async function resolvePatientContext(opts: CliOptions): Promise<PatientContext> {
  let appointmentId = opts.appointmentId;
  let patientCode = opts.patientCode;
  let resolvedName = opts.patientName;

  if (appointmentId && !patientCode) {
    const appt = await erpnext.get(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      ErpAppointmentSchema,
      { revalidate: false }
    );
    patientCode = appt.patient;
    resolvedName = resolvedName || appt.patient_name || undefined;
  } else if (!appointmentId && patientCode) {
    const latest = await fetchLatestAppointmentForPatient(patientCode);
    appointmentId = latest.name;
    resolvedName = resolvedName || latest.patient_name || undefined;
  }

  if (!appointmentId || !patientCode) {
    throw new Error('Failed to resolve both appointmentId and patientCode.');
  }

  const patient = await erpnext.get(
    `/api/resource/Patient/${encodeURIComponent(patientCode)}`,
    ErpPatientSchema,
    { revalidate: false }
  );

  return {
    appointmentId,
    patientCode,
    patientName: resolvedName || patient.patient_name || 'مريض تجريبي',
    patientPhone: opts.patientPhone || patient.mobile || patient.phone || '+201000000000',
    patientEmail: patient.email || undefined,
  };
}

async function postJson(url: string, body: unknown, dryRun: boolean): Promise<{ ok: boolean; status: number; data: unknown }> {
  if (dryRun) {
    return { ok: true, status: 200, data: { dryRun: true, url, body } };
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function submitVariantForAppointment(
  ctx: PatientContext,
  variantKey: VariantKey,
  baseUrl: string,
  dryRun: boolean
): Promise<void> {
  const profile = ASSESSMENT_VARIANTS[variantKey];
  if (!profile) {
    throw new Error(`Unknown variant: ${variantKey}`);
  }

  const filloutSecret = process.env.FILLOUT_WEBHOOK_SECRET?.trim() || '';
  const googleSecret = process.env.GOOGLE_FORMS_WEBHOOK_SECRET?.trim() || '';
  const ts = Date.now();
  const cleanBase = baseUrl.replace(/\/+$/, '');

  console.log(`\n=== Submitting variant: ${profile.label} (${ctx.appointmentId}) ===`);

  // 1. Primary Nutritional Assessment (Fillout: evu5SnvQzaus)
  const filloutUrl1 = `${cleanBase}/api/webhooks/assessments${filloutSecret ? `?secret=${encodeURIComponent(filloutSecret)}` : ''}`;
  const payload1 = {
    submissionId: `test-evu5-${variantKey}-${ts}`,
    formId: 'evu5SnvQzaus',
    formName: 'تقييم حالة التغذية الأساسي',
    submittedAt: new Date().toISOString(),
    urlParameters: {
      code: ctx.patientCode,
      appointment: ctx.appointmentId,
      phone: ctx.patientPhone,
      name: ctx.patientName,
    },
    questions: profile.primaryFormQuestions(ctx),
  };
  const res1 = await postJson(filloutUrl1, payload1, dryRun);
  console.log(`[1/3] Primary Assessment (evu5SnvQzaus): HTTP ${res1.status} -> ${res1.ok ? 'OK' : 'FAILED'}`);
  if (!res1.ok) console.error(res1.data);

  // 2. 72-Hour Food Recall (Google Forms: nutrishift-food-recall-72h)
  const googleUrl = `${cleanBase}/api/webhooks/assessments/google-forms`;
  const payload2 = {
    secret: googleSecret || undefined,
    submissionId: `test-gforms-${variantKey}-${ts}`,
    formId: 'nutrishift-food-recall-72h',
    formName: 'جدول تذكر الاكل في 3 ايام ماضية',
    submittedAt: new Date().toISOString(),
    patientCode: ctx.patientCode,
    patientPhone: ctx.patientPhone,
    patientName: ctx.patientName,
    appointmentId: ctx.appointmentId,
    answers: profile.foodRecallAnswers(),
  };
  const res2 = await postJson(googleUrl, payload2, dryRun);
  console.log(`[2/3] 72h Food Recall (nutrishift-food-recall-72h): HTTP ${res2.status} -> ${res2.ok ? 'OK' : 'FAILED'}`);
  if (!res2.ok) console.error(res2.data);

  // 3. Primary Symptoms & Complaints (Fillout: aevNFNY2Gcus)
  const payload3 = {
    submissionId: `test-aevN-${variantKey}-${ts}`,
    formId: 'aevNFNY2Gcus',
    formName: 'استمارة الأعراض والشكاوى الرئيسية (3 أعراض)',
    submittedAt: new Date().toISOString(),
    urlParameters: {
      code: ctx.patientCode,
      appointment: ctx.appointmentId,
      phone: ctx.patientPhone,
      name: ctx.patientName,
    },
    questions: profile.symptomsFormQuestions(ctx),
  };
  const res3 = await postJson(filloutUrl1, payload3, dryRun);
  console.log(`[3/3] Symptoms Form (aevNFNY2Gcus): HTTP ${res3.status} -> ${res3.ok ? 'OK' : 'FAILED'}`);
  if (!res3.ok) console.error(res3.data);
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const ctx = await resolvePatientContext(opts);
  console.log(
    `Resolved Context -> Appointment: ${ctx.appointmentId}, Patient: ${ctx.patientCode} (${ctx.patientName}, ${ctx.patientPhone})`
  );

  const keys: VariantKey[] = opts.variant === 'all' ? VARIANT_KEYS : [opts.variant];

  for (const key of keys) {
    await submitVariantForAppointment(ctx, key, opts.baseUrl, opts.dryRun);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
