import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import type {
  InternalFormSchemaDefinition,
  InternalFormSection,
  InternalFormField,
  InternalFormFieldType,
  PrefillSourceKey,
} from '../domain/assessment.types';

const ERPNEXT_PARAMETER_PREFILL_MAP: ReadonlyArray<{
  pattern: RegExp;
  source: PrefillSourceKey;
  urlParamKey: string;
}> = [
  { pattern: /^weight$/i, source: 'weightKg', urlParamKey: 'weight' },
  { pattern: /^height$/i, source: 'heightCm', urlParamKey: 'height' },
  { pattern: /^bmi$/i, source: 'bmi', urlParamKey: 'bmi' },
  { pattern: /^age$/i, source: 'age', urlParamKey: 'age' },
  { pattern: /^(gender|sex)$/i, source: 'gender', urlParamKey: 'gender' },
  { pattern: /systolic/i, source: 'bpSystolic', urlParamKey: 'bp_systolic' },
  { pattern: /diastolic/i, source: 'bpDiastolic', urlParamKey: 'bp_diastolic' },
  { pattern: /^(pulse|heart\s*rate|hr)$/i, source: 'pulse', urlParamKey: 'pulse' },
  { pattern: /^(spo2|o2\s*sat(uration)?|oxygen\s*sat(uration)?)$/i, source: 'spo2', urlParamKey: 'spo2' },
  { pattern: /respiratory\s*rate/i, source: 'respiratoryRate', urlParamKey: 'respiratory_rate' },
  { pattern: /^temp(erature)?$/i, source: 'temperature', urlParamKey: 'temperature' },
  { pattern: /^(rbs|blood\s*sugar)$/i, source: 'rbs', urlParamKey: 'rbs' },
  { pattern: /upper\s*waist/i, source: 'upperWaistCm', urlParamKey: 'upper_waist' },
  { pattern: /lower\s*waist/i, source: 'lowerWaistCm', urlParamKey: 'lower_waist' },
  { pattern: /mid\s*waist/i, source: 'midWaistCm', urlParamKey: 'mid_waist' },
];

function inferPrefillMapping(parameter: string): {
  prefillSource?: PrefillSourceKey;
  urlParamKey?: string;
} {
  const match = ERPNEXT_PARAMETER_PREFILL_MAP.find((entry) => entry.pattern.test(parameter.trim()));
  return match ? { prefillSource: match.source, urlParamKey: match.urlParamKey } : {};
}

export interface ErpNextTemplateItem {
  name: string;
  templateName: string;
  description?: string;
}

const ErpNextTemplateItemSchema = z.object({
  name: z.string(),
  template_name: z.string().optional(),
  description: z.string().optional(),
});

const ErpNextTemplateListResponseSchema = z.object({
  data: z.array(ErpNextTemplateItemSchema),
});

const ErpNextTemplateChildRowSchema = z.object({
  parameter: z.string(),
  parameter_group: z.string().optional(),
  minimum_value: z.number().nullable().optional(),
  maximum_value: z.number().nullable().optional(),
  mandatory: z.union([z.number(), z.boolean()]).optional(),
  description: z.string().optional(),
});

const ErpNextTemplateResponseSchema = z.object({
  data: z.object({
    name: z.string(),
    template_name: z.string().optional(),
    description: z.string().optional(),
    patient_assessment_sheet: z.array(ErpNextTemplateChildRowSchema).optional(),
  }),
});

export interface IErpNextAssessmentTemplateGateway {
  listTemplates(): Promise<ErpNextTemplateItem[]>;
  getTemplateSchema(templateName: string): Promise<InternalFormSchemaDefinition>;
}

export class ErpNextAssessmentTemplateGateway implements IErpNextAssessmentTemplateGateway {
  /**
   * Lists available assessment templates from ERPNext.
   */
  async listTemplates(): Promise<ErpNextTemplateItem[]> {
    const fields = JSON.stringify(['name', 'template_name', 'description']);
    const endpoint = `/api/resource/Patient Assessment Template?fields=${encodeURIComponent(fields)}&limit_page_length=100`;

    const res = await erpnext.get(endpoint, ErpNextTemplateListResponseSchema);

    const items = res.data || [];
    return items.map((t) => ({
      name: t.name,
      templateName: t.template_name || t.name,
      description: t.description,
    }));
  }

  /**
   * Fetches an assessment template and converts its parameters into an InternalFormSchemaDefinition.
   */
  async getTemplateSchema(templateName: string): Promise<InternalFormSchemaDefinition> {
    const endpoint = `/api/resource/Patient Assessment Template/${encodeURIComponent(templateName)}`;
    const res = await erpnext.get(endpoint, ErpNextTemplateResponseSchema);

    const doc = res.data;
    const rows = doc.patient_assessment_sheet || [];

    const groupMap = new Map<string, InternalFormField[]>();

    for (const row of rows) {
      const groupName = row.parameter_group?.trim() || 'General';
      if (!groupMap.has(groupName)) {
        groupMap.set(groupName, []);
      }

      const fieldSlug = row.parameter
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

      const isScale =
        row.parameter.toLowerCase().includes('scale') ||
        (row.minimum_value === 1 && typeof row.maximum_value === 'number' && row.maximum_value <= 10);

      const isNumber =
        !isScale &&
        (row.minimum_value != null ||
          row.maximum_value != null ||
          /weight|height|pressure|pulse|rate|age|bmi|calories/i.test(row.parameter));

      const fieldType: InternalFormFieldType = isScale ? 'scale' : isNumber ? 'number' : 'text';

      const prefill = inferPrefillMapping(row.parameter);
      const field: InternalFormField = {
        id: fieldSlug || `field_${Math.random().toString(36).substring(2, 7)}`,
        labelAr: row.parameter,
        labelEn: row.parameter,
        descriptionAr: row.description,
        descriptionEn: row.description,
        type: fieldType,
        required: Boolean(row.mandatory),
        min: typeof row.minimum_value === 'number' ? row.minimum_value : undefined,
        max: typeof row.maximum_value === 'number' ? row.maximum_value : undefined,
        erpnextParameter: row.parameter,
        ...(prefill.prefillSource ? { prefillSource: prefill.prefillSource } : {}),
        ...(prefill.urlParamKey ? { urlParamKey: prefill.urlParamKey } : {}),
      };

      groupMap.get(groupName)!.push(field);
    }

    const sections: InternalFormSection[] = [];
    for (const [groupName, fields] of groupMap.entries()) {
      const sectionId = `sec_${groupName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
      sections.push({
        id: sectionId,
        titleAr: groupName,
        titleEn: groupName,
        fields,
      });
    }

    // Fallback if template has no child rows
    if (sections.length === 0) {
      sections.push({
        id: 'sec_general',
        titleAr: 'البيانات الأساسية',
        titleEn: 'General Assessment',
        fields: [
          {
            id: 'assessment_notes',
            labelAr: 'ملاحظات التقييم',
            labelEn: 'Assessment Notes',
            type: 'textarea',
            required: false,
          },
        ],
      });
    }

    return { sections };
  }
}

export const erpNextAssessmentTemplateGateway = new ErpNextAssessmentTemplateGateway();
