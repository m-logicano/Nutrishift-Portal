import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { ClientFormView } from './ClientFormView';
import type { InternalFormSchemaDefinition } from '@/modules/assessments/domain/assessment.types';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ formId: string }>;
  searchParams: Promise<{
    appointment?: string;
    code?: string;
    phone?: string;
    name?: string;
  }>;
}

export default async function PatientAssessmentFormPage({
  params,
  searchParams,
}: PageProps) {
  const { formId } = await params;
  const { appointment, code, phone, name } = await searchParams;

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

  const defaultFallbackSchema: InternalFormSchemaDefinition = {
    sections: [
      {
        id: 'sec_general',
        titleAr: form.titleAr,
        titleEn: form.titleEn,
        descriptionAr: form.descriptionAr || undefined,
        fields: [
          {
            id: 'full_name',
            labelAr: 'الاسم الكامل',
            labelEn: 'Full Name',
            type: 'text',
            required: true,
          },
          {
            id: 'weight_kg',
            labelAr: 'الوزن الحالي (كجم)',
            labelEn: 'Current Weight (kg)',
            type: 'number',
            min: 30,
            max: 250,
            required: true,
          },
          {
            id: 'height_cm',
            labelAr: 'الطول (سم)',
            labelEn: 'Height (cm)',
            type: 'number',
            min: 100,
            max: 220,
            required: true,
          },
          {
            id: 'notes',
            labelAr: 'ملاحظات إضافية أو أهداف صحية',
            labelEn: 'Additional Notes or Health Goals',
            type: 'textarea',
            required: false,
          },
        ],
      },
    ],
  };

  const schemaToUse = form.formSchema || defaultFallbackSchema;

  return (
    <ClientFormView
      formId={form.formId}
      title={form.titleAr}
      description={form.descriptionAr || undefined}
      schema={schemaToUse}
      appointmentId={appointment}
      patientCode={code}
      phone={phone}
      name={name}
    />
  );
}
