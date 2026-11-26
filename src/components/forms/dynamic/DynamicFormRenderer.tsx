'use client';

import React, { useState } from 'react';
import { useForm, type FieldError, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Send,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { compileDynamicFormZodSchema } from '@/lib/assessments/schema-compiler';
import { FormSectionStepper } from './FormSectionStepper';
import { FormFieldRenderer } from './FormFieldRenderer';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import type { InternalFormSchemaDefinition } from '@/modules/assessments/domain/assessment.types';

interface Props {
  definition: InternalFormSchemaDefinition;
  onSubmit: (answers: Record<string, unknown>) => Promise<{ success: boolean; error?: string }>;
  initialValues?: Record<string, unknown>;
  title?: string;
  description?: string;
  locale?: 'ar' | 'en';
}

export function DynamicFormRenderer({
  definition,
  onSubmit,
  initialValues = {},
  title,
  description,
  locale = 'ar',
}: Props) {
  const isAr = locale === 'ar';
  const copy = assessmentsCopyAr.internalForm;

  const [activeStep, setActiveStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const zodSchema = React.useMemo(
    () => compileDynamicFormZodSchema(definition),
    [definition]
  );

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useForm<Record<string, unknown>>({
    resolver: zodResolver(
      zodSchema as unknown as Parameters<typeof zodResolver>[0]
    ) as unknown as Resolver<Record<string, unknown>>,
    defaultValues: initialValues,
    mode: 'onTouched',
  });

  const sections = definition.sections;
  const currentSection = sections[activeStep] || sections[0];
  const isLastStep = activeStep === sections.length - 1;
  const isFirstStep = activeStep === 0;

  const handleNextStep = async () => {
    // Validate only fields in the current section
    const currentFieldIds = currentSection.fields.map((f) => f.id);
    const isValid = await trigger(currentFieldIds);

    if (isValid) {
      if (!completedSteps.includes(activeStep)) {
        setCompletedSteps((prev) => [...prev, activeStep]);
      }
      setActiveStep((prev) => Math.min(prev + 1, sections.length - 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevStep = () => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFormSubmit = async (data: Record<string, unknown>) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await onSubmit(data);
      if (res.success) {
        setIsSubmitted(true);
      } else {
        setSubmitError(res.error || 'حدث خطأ أثناء إرسال الاستمارة.');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <Card className="border-emerald-200 bg-white shadow-lg overflow-hidden max-w-xl mx-auto" dir="rtl">
        <CardContent className="p-8 sm:p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {copy.submitSuccessTitle}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
              {copy.submitSuccessMessage}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200/90 bg-white shadow-xl rounded-2xl overflow-hidden max-w-2xl mx-auto" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Form Header */}
      <div className="bg-gradient-to-r from-purple-50 via-white to-purple-50/40 p-6 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700 shadow-sm border border-purple-200 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {title || (isAr ? currentSection.titleAr : currentSection.titleEn)}
            </h1>
            {description && (
              <p className="text-xs text-slate-500 mt-0.5">{description}</p>
            )}
          </div>
        </div>
      </div>

      <CardContent className="p-6 sm:p-8 space-y-6">
        {/* Multi-step stepper */}
        <FormSectionStepper
          sections={sections}
          activeSectionIndex={activeStep}
          completedSectionIndices={completedSteps}
        />

        {submitError && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Form Fields for Active Section */}
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-800">
                {isAr ? currentSection.titleAr : currentSection.titleEn}
              </h2>
              {currentSection.descriptionAr && (
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAr ? currentSection.descriptionAr : currentSection.descriptionEn}
                </p>
              )}
            </div>

            <div className="space-y-4 pt-1">
              {currentSection.fields.map((field) => (
                <FormFieldRenderer
                  key={field.id}
                  field={field}
                  register={register}
                  setValue={setValue}
                  watch={watch}
                  error={errors[field.id] as FieldError | undefined}
                  locale={locale}
                />
              ))}
            </div>
          </div>

          {/* Stepper Navigation Actions */}
          <div className="flex items-center justify-between pt-6 border-t border-slate-100 gap-3">
            {!isFirstStep ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrevStep}
                disabled={isSubmitting}
                className="text-xs gap-1.5 h-9 px-4 rounded-xl"
              >
                {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>السابق</span>
              </Button>
            ) : (
              <div />
            )}

            {!isLastStep ? (
              <Button
                type="button"
                size="sm"
                onClick={handleNextStep}
                disabled={isSubmitting}
                className="text-xs gap-1.5 h-9 px-5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-sm"
              >
                <span>التالي</span>
                {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </Button>
            ) : (
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="text-xs gap-2 h-9 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md font-bold"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>{isSubmitting ? copy.submittingBtn : copy.submitBtn}</span>
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
