'use client';

import React from 'react';
import type { UseFormRegister, FieldError, UseFormSetValue, UseFormWatch } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { InternalFormField } from '@/modules/assessments/domain/assessment.types';

interface Props {
  field: InternalFormField;
  register: UseFormRegister<Record<string, unknown>>;
  setValue: UseFormSetValue<Record<string, unknown>>;
  watch: UseFormWatch<Record<string, unknown>>;
  error?: FieldError;
  locale?: 'ar' | 'en';
}

export function FormFieldRenderer({
  field,
  register,
  setValue,
  watch,
  error,
  locale = 'ar',
}: Props) {
  const isAr = locale === 'ar';
  const label = isAr ? field.labelAr : field.labelEn;
  const description = isAr ? field.descriptionAr : field.descriptionEn;
  const placeholder = isAr ? field.placeholderAr : field.placeholderEn;
  const currentValue = watch(field.id);

  return (
    <div className="space-y-1.5" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Field Label & Required Badge */}
      <div className="flex items-center justify-between">
        <label htmlFor={field.id} className="text-xs font-bold text-slate-800">
          {label}
          {field.required ? (
            <span className="text-rose-500 mr-1">*</span>
          ) : (
            <span className="text-[10px] text-slate-400 font-normal mr-1.5">(اختياري)</span>
          )}
        </label>
      </div>

      {description && (
        <p className="text-[11px] text-slate-500">{description}</p>
      )}

      {/* Input control by field type */}
      {field.type === 'textarea' ? (
        <Textarea
          id={field.id}
          {...register(field.id)}
          placeholder={placeholder || (isAr ? 'اكتب إجابتك هنا...' : 'Type your answer here...')}
          rows={3}
          className={cn(
            'text-xs resize-none',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
          )}
        />
      ) : field.type === 'number' ? (
        <Input
          id={field.id}
          type="number"
          step="any"
          min={field.min}
          max={field.max}
          {...register(field.id, { valueAsNumber: true })}
          placeholder={placeholder || (field.min != null && field.max != null ? `${field.min} - ${field.max}` : '')}
          className={cn(
            'text-xs font-mono',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
          )}
        />
      ) : field.type === 'scale' ? (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {Array.from({ length: (field.max ?? 10) - (field.min ?? 1) + 1 }, (_, i) => {
              const val = (field.min ?? 1) + i;
              const isSelected = Number(currentValue) === val;

              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setValue(field.id, val, { shouldValidate: true })}
                  className={cn(
                    'h-9 rounded-xl font-bold text-xs transition-all border flex items-center justify-center',
                    isSelected
                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm ring-2 ring-purple-600/20'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-purple-300 hover:bg-purple-50/50'
                  )}
                >
                  {val}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
            <span>{isAr ? 'الأقل / منعدم' : 'Lowest'} ({field.min ?? 1})</span>
            <span>{isAr ? 'الأعلى / شديد' : 'Highest'} ({field.max ?? 10})</span>
          </div>
        </div>
      ) : field.type === 'select' ? (
        <select
          id={field.id}
          {...register(field.id)}
          className={cn(
            'w-full text-xs h-10 rounded-xl border border-slate-300 bg-white px-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 shadow-xs',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
          )}
        >
          <option value="">{isAr ? 'اختر إجابتك...' : 'Select an option...'}</option>
          {field.options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {isAr ? opt.labelAr : opt.labelEn}
            </option>
          ))}
        </select>
      ) : field.type === 'radio' ? (
        <div className="space-y-2 pt-1">
          {field.options?.map((opt) => {
            const isSelected = currentValue === opt.value;
            return (
              <label
                key={opt.value}
                className={cn(
                  'flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all text-xs',
                  isSelected
                    ? 'border-purple-600 bg-purple-50/60 font-semibold text-purple-900 shadow-2xs'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                )}
              >
                <input
                  type="radio"
                  value={opt.value}
                  {...register(field.id)}
                  className="w-4 h-4 text-purple-600 border-slate-300 focus:ring-purple-500"
                />
                <span>{isAr ? opt.labelAr : opt.labelEn}</span>
              </label>
            );
          })}
        </div>
      ) : field.type === 'checkbox' ? (
        <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white shadow-2xs">
          <span className="text-xs text-slate-700 font-medium">{label}</span>
          <Switch
            checked={Boolean(currentValue)}
            onCheckedChange={(checked) => setValue(field.id, checked, { shouldValidate: true })}
          />
        </div>
      ) : field.type === 'date' ? (
        <Input
          id={field.id}
          type="date"
          {...register(field.id)}
          className={cn(
            'text-xs',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
          )}
        />
      ) : (
        <Input
          id={field.id}
          type="text"
          {...register(field.id)}
          placeholder={placeholder || (isAr ? 'اكتب إجابتك...' : 'Type your answer...')}
          className={cn(
            'text-xs',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
          )}
        />
      )}

      {/* Error validation message */}
      {error && (
        <p className="text-[11px] text-rose-600 font-medium pt-0.5">
          {error.message || (isAr ? 'هذا الحقل غير صالح' : 'Invalid field value')}
        </p>
      )}
    </div>
  );
}
