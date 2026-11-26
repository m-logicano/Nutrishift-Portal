'use client';

import React from 'react';
import { DynamicFormRenderer } from '@/components/forms/dynamic/DynamicFormRenderer';
import { submitInternalAssessmentAction } from '@/modules/assessments/application/submit-internal-assessment.action';
import type { InternalFormSchemaDefinition } from '@/modules/assessments/domain/assessment.types';

interface Props {
  formId: string;
  title: string;
  description?: string;
  schema: InternalFormSchemaDefinition;
  appointmentId?: string;
  patientCode?: string;
  phone?: string;
  name?: string;
  initialValues?: Record<string, unknown>;
}

export function ClientFormView({
  formId,
  title,
  description,
  schema,
  appointmentId,
  patientCode,
  phone,
  name,
  initialValues,
}: Props) {
  const handleSubmit = async (answers: Record<string, unknown>) => {
    return submitInternalAssessmentAction({
      formId,
      answers,
      appointmentId: appointmentId || undefined,
      patientCode: patientCode || undefined,
      phone: phone || undefined,
      name: name || undefined,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50/80 py-8 px-4 sm:px-6" dir="rtl">
      <div className="max-w-2xl mx-auto space-y-6">
        <DynamicFormRenderer
          definition={schema}
          title={title}
          description={description}
          onSubmit={handleSubmit}
          initialValues={
            initialValues ?? {
              full_name: name || '',
              phone: phone || '',
            }
          }
          locale="ar"
        />
      </div>
    </div>
  );
}
