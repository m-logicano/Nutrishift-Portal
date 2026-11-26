import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { resolveAppointmentAssessmentPrefill } from '@/modules/assessments/application/resolve-appointment-prefill';
import { resolvePrefillValueMap } from '@/modules/assessments/domain/prefill-vitals';
import type { PrefillSourceKey } from '@/config/assessments';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { ClientFormView } from './ClientFormView';
import type {
  InternalFormField,
  InternalFormSchemaDefinition,
} from '@/modules/assessments/domain/assessment.types';

export const dynamic = 'force-dynamic';

type SearchParamsMap = Record<string, string | string[] | undefined>;

interface PageProps {
  params: Promise<{ formId: string }>;
  searchParams: Promise<SearchParamsMap>;
}

function getQueryParamString(search: SearchParamsMap, key?: string): string | undefined {
  if (!key) return undefined;
  const raw = search[key];
  if (typeof raw === 'string') return raw.trim() || undefined;
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim() || undefined;
  return undefined;
}

function coerceFieldValue(raw: unknown, fieldType: InternalFormField['type']): unknown {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (fieldType === 'number' || fieldType === 'scale') {
    const num = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(num) ? num : undefined;
  }
  return String(raw);
}

function buildSchemaDrivenInitialValues(
  schema: InternalFormSchemaDefinition,
  valueMap: Partial<Record<PrefillSourceKey, string | number>>,
  search: SearchParamsMap
): Record<string, unknown> {
  const bindingByFieldId = new Map<string, { source: PrefillSourceKey; urlParamKey?: string }>();
  for (const b of schema.prefillBindings ?? []) {
    if (b.fieldId) bindingByFieldId.set(b.fieldId, { source: b.source, urlParamKey: b.urlParamKey });
  }

  const initialValues: Record<string, unknown> = {};
  for (const section of schema.sections ?? []) {
    for (const field of section.fields) {
      const binding = bindingByFieldId.get(field.id);
      const source = field.prefillSource ?? binding?.source;
      const paramKey = field.urlParamKey ?? binding?.urlParamKey ?? field.id;
      const fromAppointmentOrProfile = source ? valueMap[source] : undefined;
      const fromQuery = getQueryParamString(search, paramKey) ?? getQueryParamString(search, field.id);
      const coerced = coerceFieldValue(fromAppointmentOrProfile ?? fromQuery, field.type);
      if (coerced !== undefined) {
        initialValues[field.id] = coerced;
      }
    }
  }
  return initialValues;
}

function buildDefaultFallbackSchema(
  titleAr: string,
  titleEn: string,
  descriptionAr?: string | null
): InternalFormSchemaDefinition {
  return {
    sections: [
      {
        id: 'sec_general',
        titleAr,
        titleEn,
        descriptionAr: descriptionAr || undefined,
        fields: [
          { id: 'full_name', labelAr: 'الاسم الكامل', labelEn: 'Full Name', type: 'text', required: true, prefillSource: 'patientName', urlParamKey: 'name' },
          { id: 'weight_kg', labelAr: 'الوزن الحالي (كجم)', labelEn: 'Current Weight (kg)', type: 'number', min: 30, max: 250, required: true, prefillSource: 'weightKg', urlParamKey: 'weight' },
          { id: 'height_cm', labelAr: 'الطول (سم)', labelEn: 'Height (cm)', type: 'number', min: 100, max: 220, required: true, prefillSource: 'heightCm', urlParamKey: 'height' },
          { id: 'notes', labelAr: 'ملاحظات إضافية أو أهداف صحية', labelEn: 'Additional Notes or Health Goals', type: 'textarea', required: false },
        ],
      },
    ],
  };
}

export default async function PatientAssessmentFormPage({
  params,
  searchParams,
}: PageProps) {
  const { formId } = await params;
  const search = await searchParams;
  const appointment = getQueryParamString(search, 'appointment');
  const code = getQueryParamString(search, 'code');
  const phone = getQueryParamString(search, 'phone');
  const name = getQueryParamString(search, 'name');
  const email = getQueryParamString(search, 'email');

  const form = await assessmentFormCatalogRepository.findByFormId(formId);

  if (!form || !form.isActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
        <Card className="max-w-md w-full border-rose-200 shadow-md">
          <CardContent className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-base font-bold text-slate-800">
              {assessmentsCopyAr.internalForm.loadError}
            </h1>
            <p className="text-xs text-slate-500">
              النموذج المطلوب غير متاح أو تم إيقافه. يرجى مراجعة إدارة العيادة للحصول على رابط نشط.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const schemaToUse =
    form.formSchema && (form.formSchema.sections?.length ?? 0) > 0
      ? form.formSchema
      : buildDefaultFallbackSchema(form.titleAr, form.titleEn, form.descriptionAr);

  const prefill =
    appointment || code
      ? await resolveAppointmentAssessmentPrefill({
          appointmentId: appointment,
          patientId: code,
        })
      : { vitals: null, patientEmail: null, patientName: null, patientPhone: null };

  const resolvedName = name || prefill.patientName;
  const resolvedPhone = phone || prefill.patientPhone;
  const resolvedEmail = email || prefill.patientEmail;

  const valueMap = resolvePrefillValueMap({
    patientCode: code,
    appointmentId: appointment,
    patientPhone: resolvedPhone,
    patientName: resolvedName,
    patientEmail: resolvedEmail,
    vitals: prefill.vitals,
  });
  const initialValues = buildSchemaDrivenInitialValues(schemaToUse, valueMap, search);

  return (
    <ClientFormView
      formId={form.formId}
      title={form.titleAr}
      description={form.descriptionAr || undefined}
      schema={schemaToUse}
      appointmentId={appointment}
      patientCode={code}
      phone={resolvedPhone || undefined}
      name={resolvedName || undefined}
      initialValues={initialValues}
    />
  );
}
