import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
  isVitestRuntime,
  type SqlParam,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  AssessmentFormDefinition,
  FormKind,
} from '../../domain/assessment.types';
import { parseJsonColumn } from './repo-helpers';

interface FormRow extends RowDataPacket {
  form_id: string;
  form_kind: FormKind;
  title_ar: string;
  title_en: string;
  description_ar: string | null;
  description_en: string | null;
  dispatch_message_ar: string | null;
  dispatch_message_en: string | null;
  default_template_id?: string | null;
  platform: AssessmentFormDefinition['platform'];
  base_url: string;
  url_params_json: string | AssessmentFormDefinition['urlParams'];
  erpnext_template_name: string | null;
  form_schema_json: string | AssessmentFormDefinition['formSchema'] | null;
  schema_adapter_key: string;
  allow_multiple_per_appointment: number | boolean;
  is_default_fallback: number | boolean;
  is_active: number | boolean;
  sort_order: number;
  updated_by: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapFormRow(row: FormRow): AssessmentFormDefinition {
  return {
    formId: row.form_id,
    formKind: row.form_kind,
    titleAr: row.title_ar,
    titleEn: row.title_en,
    descriptionAr: row.description_ar,
    descriptionEn: row.description_en,
    dispatchMessageAr: row.dispatch_message_ar ?? null,
    dispatchMessageEn: row.dispatch_message_en ?? null,
    defaultTemplateId: row.default_template_id ?? null,
    platform: row.platform,
    baseUrl: row.base_url,
    urlParams: parseJsonColumn(row.url_params_json, {
      codeKey: 'code',
      appointmentKey: 'appointment',
      phoneKey: 'phone',
      nameKey: 'name',
    }),
    erpnextTemplateName: row.erpnext_template_name,
    formSchema: row.form_schema_json
      ? parseJsonColumn(row.form_schema_json, null)
      : null,
    schemaAdapterKey: row.schema_adapter_key || 'generic_qa_v1',
    allowMultiplePerAppointment: Boolean(row.allow_multiple_per_appointment),
    isDefaultFallback: Boolean(row.is_default_fallback),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 100),
    updatedBy: row.updated_by,
    createdAt: formatMariaDbDateTime(row.created_at),
    updatedAt: formatMariaDbDateTime(row.updated_at),
  };
}

export class MariaDbAssessmentFormCatalogRepository {
  async listAll(options?: { activeOnly?: boolean; kind?: FormKind }): Promise<AssessmentFormDefinition[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentFormCatalogRepository');
    if (!pool && isVitestRuntime()) return [];

    const conditions: string[] = [];
    const params: SqlParam[] = [];

    if (options?.activeOnly) {
      conditions.push('is_active = 1');
    }
    if (options?.kind) {
      conditions.push('form_kind = ?');
      params.push(options.kind);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT * FROM assessment_forms ${whereClause} ORDER BY sort_order ASC, created_at ASC`;
    const rows = await executeQuery<FormRow[]>(sql, params);
    return rows.map(mapFormRow);
  }

  async findByFormId(formId: string): Promise<AssessmentFormDefinition | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentFormCatalogRepository');
    if (!pool && isVitestRuntime()) return null;

    const rows = await executeQuery<FormRow[]>(
      'SELECT * FROM assessment_forms WHERE form_id = ? LIMIT 1',
      [formId]
    );
    return rows[0] ? mapFormRow(rows[0]) : null;
  }

  async upsert(
    input: Omit<AssessmentFormDefinition, 'createdAt' | 'updatedAt' | 'updatedBy'> & {
      updatedBy: string;
    }
  ): Promise<AssessmentFormDefinition> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentFormCatalogRepository');
    const now = formatMariaDbDateTime(new Date());

    await executeQuery(
      `INSERT INTO assessment_forms (
        form_id, form_kind, title_ar, title_en, description_ar, description_en,
        dispatch_message_ar, dispatch_message_en, default_template_id,
        platform, base_url, url_params_json, erpnext_template_name, form_schema_json,
        schema_adapter_key, allow_multiple_per_appointment, is_default_fallback,
        is_active, sort_order, updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        form_kind = VALUES(form_kind),
        title_ar = VALUES(title_ar),
        title_en = VALUES(title_en),
        description_ar = VALUES(description_ar),
        description_en = VALUES(description_en),
        dispatch_message_ar = VALUES(dispatch_message_ar),
        dispatch_message_en = VALUES(dispatch_message_en),
        default_template_id = VALUES(default_template_id),
        platform = VALUES(platform),
        base_url = VALUES(base_url),
        url_params_json = VALUES(url_params_json),
        erpnext_template_name = VALUES(erpnext_template_name),
        form_schema_json = VALUES(form_schema_json),
        schema_adapter_key = VALUES(schema_adapter_key),
        allow_multiple_per_appointment = VALUES(allow_multiple_per_appointment),
        is_default_fallback = VALUES(is_default_fallback),
        is_active = VALUES(is_active),
        sort_order = VALUES(sort_order),
        updated_by = VALUES(updated_by),
        updated_at = VALUES(updated_at)`,
      [
        input.formId,
        input.formKind,
        input.titleAr,
        input.titleEn,
        input.descriptionAr ?? null,
        input.descriptionEn ?? null,
        input.dispatchMessageAr ?? null,
        input.dispatchMessageEn ?? null,
        input.defaultTemplateId ?? null,
        input.platform,
        input.baseUrl,
        JSON.stringify(input.urlParams),
        input.erpnextTemplateName ?? null,
        input.formSchema ? JSON.stringify(input.formSchema) : null,
        input.schemaAdapterKey || 'generic_qa_v1',
        input.allowMultiplePerAppointment ? 1 : 0,
        input.isDefaultFallback ? 1 : 0,
        input.isActive ? 1 : 0,
        input.sortOrder ?? 100,
        input.updatedBy,
        now,
        now,
      ]
    );

    const record = await this.findByFormId(input.formId);
    if (!record) {
      throw new Error(`AssessmentFormCatalogRepo: failed to load form after upsert for ${input.formId}`);
    }
    return record;
  }

  async setActive(formId: string, isActive: boolean, updatedBy: string): Promise<AssessmentFormDefinition> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentFormCatalogRepository');
    const now = formatMariaDbDateTime(new Date());

    await executeQuery(
      `UPDATE assessment_forms
       SET is_active = ?, updated_by = ?, updated_at = ?
       WHERE form_id = ?`,
      [isActive ? 1 : 0, updatedBy, now, formId]
    );

    const record = await this.findByFormId(formId);
    if (!record) {
      throw new Error(`AssessmentFormCatalogRepo: form ${formId} not found`);
    }
    return record;
  }

  async seedIgnore(forms: Array<Omit<AssessmentFormDefinition, 'createdAt' | 'updatedAt'>>): Promise<number> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentFormCatalogRepository');
    if (!pool && isVitestRuntime()) return forms.length;
    const now = formatMariaDbDateTime(new Date());
    let seeded = 0;

    for (const f of forms) {
      const res = await executeQuery<ResultSetHeader>(
        `INSERT INTO assessment_forms (
          form_id, form_kind, title_ar, title_en, description_ar, description_en,
          dispatch_message_ar, dispatch_message_en,
          platform, base_url, url_params_json, erpnext_template_name, form_schema_json,
          schema_adapter_key, allow_multiple_per_appointment, is_default_fallback,
          is_active, sort_order, updated_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          title_ar = VALUES(title_ar),
          title_en = VALUES(title_en),
          description_ar = VALUES(description_ar),
          description_en = VALUES(description_en),
          dispatch_message_ar = COALESCE(dispatch_message_ar, VALUES(dispatch_message_ar)),
          dispatch_message_en = COALESCE(dispatch_message_en, VALUES(dispatch_message_en)),
          platform = VALUES(platform),
          base_url = VALUES(base_url),
          url_params_json = VALUES(url_params_json),
          form_schema_json = COALESCE(form_schema_json, VALUES(form_schema_json)),
          schema_adapter_key = VALUES(schema_adapter_key),
          allow_multiple_per_appointment = VALUES(allow_multiple_per_appointment),
          updated_at = VALUES(updated_at)`,
        [
          f.formId,
          f.formKind,
          f.titleAr,
          f.titleEn,
          f.descriptionAr ?? null,
          f.descriptionEn ?? null,
          f.dispatchMessageAr ?? null,
          f.dispatchMessageEn ?? null,
          f.platform,
          f.baseUrl,
          JSON.stringify(f.urlParams),
          f.erpnextTemplateName ?? null,
          f.formSchema ? JSON.stringify(f.formSchema) : null,
          f.schemaAdapterKey || 'generic_qa_v1',
          f.allowMultiplePerAppointment ? 1 : 0,
          f.isDefaultFallback ? 1 : 0,
          f.isActive ? 1 : 0,
          f.sortOrder ?? 100,
          f.updatedBy ?? 'system_seed',
          now,
          now,
        ]
      );
      if (res && typeof res === 'object' && 'affectedRows' in res && res.affectedRows) {
        seeded += res.affectedRows;
      }
    }
    return seeded;
  }
}

export const assessmentFormCatalogRepository = new MariaDbAssessmentFormCatalogRepository();
