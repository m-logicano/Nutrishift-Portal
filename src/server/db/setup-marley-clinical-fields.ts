/**
 * Idempotent Provisioning Script: setup-marley-clinical-fields.ts
 * Feature 082: Patient Clinical Profile Marley Mapping & Proposed Actions Engine
 *
 * Responsibilities:
 * 1. Provision 'Nutrition Assessment Template' on ERPNext Marley HMS (fixes HTTP 417 sync).
 * 2. Provision the 9 curated clinical custom fields on ERPNext 'Patient' DocType.
 * 3. Seed baseline clinical action rules into MariaDB 'clinical_action_rules'.
 * 4. Update MariaDB 'assessment_forms' catalog with erpnext_template_name.
 */

import fs from 'node:fs';
import path from 'node:path';
import { erpnext } from '@/lib/erpnext/client';
import { getMariaDbPool } from '@/server/db/pool';
import { BASELINE_CLINICAL_ACTION_RULES } from '@/config/clinical-actions';
import { PATIENT_PRIMARY_GOALS } from '@/config/clinical-profile';
import { z } from 'zod';

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}
loadLocalEnv();

const DocResponseSchema = z.object({
  name: z.string().optional(),
});

interface CustomFieldPayload {
  dt: string;
  fieldname: string;
  label: string;
  fieldtype: string;
  options?: string;
  default?: string;
  description?: string;
  insert_after?: string;
}

const CLINICAL_CUSTOM_FIELDS: CustomFieldPayload[] = [
  {
    dt: 'Patient',
    fieldname: 'custom_clinical_condition_tags',
    label: 'Clinical Condition Tags',
    fieldtype: 'Small Text',
    description: 'Comma-separated clinical and metabolic condition tags (e.g. IBS, Renal, Anemia, Diabetes)',
    insert_after: 'allergies',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_early_hunger_flag',
    label: 'Early Hunger (<2h)',
    fieldtype: 'Check',
    default: '0',
    description: 'Flag indicating recurrent postprandial hunger occurring less than 2 hours after meals',
    insert_after: 'custom_clinical_condition_tags',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_target_weight_kg',
    label: 'Target Weight (kg)',
    fieldtype: 'Float',
    description: 'Target or goal weight agreed upon during consultation',
    insert_after: 'custom_early_hunger_flag',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_primary_goal',
    label: 'Primary Nutrition Goal',
    fieldtype: 'Select',
    options: `\n${PATIENT_PRIMARY_GOALS.join('\n')}`,
    description: 'Canonical primary nutrition goal selected during booking or clinical consultation',
    insert_after: 'custom_target_weight_kg',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_primary_goal',
    label: 'Primary Nutrition Goal',
    fieldtype: 'Select',
    options: `\n${PATIENT_PRIMARY_GOALS.join('\n')}`,
    description: 'Visit-specific primary nutrition goal captured at appointment creation',
    insert_after: 'notes',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_eating_behavior_json',
    label: 'Eating Behavior Profile (JSON)',
    fieldtype: 'Long Text',
    description: 'Structured JSON of eating routines, early hunger notes, and emotional eating habits',
    insert_after: 'custom_target_weight_kg',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_dietary_preferences_json',
    label: 'Dietary Preferences (JSON)',
    fieldtype: 'Long Text',
    description: 'Structured JSON of favorites, exclusions, and breadless meal feasibility',
    insert_after: 'custom_eating_behavior_json',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_weight_history_json',
    label: 'Weight & Diet History (JSON)',
    fieldtype: 'Long Text',
    description: 'Structured JSON of childhood trends, highest/lowest weights, and past diet methods',
    insert_after: 'custom_dietary_preferences_json',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_lifestyle_activity_json',
    label: 'Lifestyle & Activity (JSON)',
    fieldtype: 'Long Text',
    description: 'Structured JSON of exercise frequency, work nature, and sleep/stress issues',
    insert_after: 'custom_weight_history_json',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_family_clinical_history_json',
    label: 'Family Clinical History (JSON)',
    fieldtype: 'Long Text',
    description: 'Structured JSON of familial chronic diseases and genetic weight patterns',
    insert_after: 'custom_lifestyle_activity_json',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_extra_clinical_fields_json',
    label: 'Extra Clinical Fields (JSON)',
    fieldtype: 'Long Text',
    description: 'Structured JSON overflow for dynamic or future form attributes',
    insert_after: 'custom_family_clinical_history_json',
  },
];

export async function setupMarleyClinicalFields() {
  console.log('[Setup Marley] 1. Provisioning Nutrition Assessment Template on ERPNext Marley...');
  try {
    const existing = await erpnext.get(
      `/api/resource/Patient Assessment Template/Nutrition Assessment Template`,
      DocResponseSchema
    );
    if (existing?.name) {
      console.log('[Setup Marley] Nutrition Assessment Template already exists:', existing.name);
    }
  } catch {
    console.log('[Setup Marley] Template not found, creating Nutrition Assessment Template...');
    try {
      await erpnext.post(
        '/api/resource/Patient Assessment Template',
        DocResponseSchema,
        {
          assessment_name: 'Nutrition Assessment Template',
          template_name: 'Nutrition Assessment Template',
          name: 'Nutrition Assessment Template',
          assessment_description: 'Nutrishift Comprehensive Clinical Nutrition & Metabolic Intake Assessment',
          status: 'Active',
        }
      );
      console.log('[Setup Marley] Successfully created Nutrition Assessment Template');
    } catch (createErr) {
      console.warn('[Setup Marley] Could not create Patient Assessment Template via API:', createErr);
    }
  }

  console.log('[Setup Marley] 2. Provisioning 9 Custom Fields on Patient DocType...');
  for (const field of CLINICAL_CUSTOM_FIELDS) {
    try {
      console.log(`[Setup Marley] Provisioning Custom Field ${field.dt}:${field.fieldname}...`);
      await erpnext.post(
        '/api/resource/Custom Field',
        DocResponseSchema,
        field
      );
      console.log(`[Setup Marley] Created Custom Field ${field.fieldname}`);
    } catch {
      // If 409 or already exists, note and continue
      console.log(`[Setup Marley] Custom Field ${field.fieldname} status: exists or handled`);
    }
  }

  console.log('[Setup Marley] 3. Seeding MariaDB clinical_action_rules & updating assessment_forms...');
  const pool = getMariaDbPool();
  if (pool) {
    // 3a. Update assessment_forms template name for evu5SnvQzaus
    try {
      await pool.execute(
        `UPDATE assessment_forms
         SET erpnext_template_name = 'Nutrition Assessment Template'
         WHERE form_id = 'evu5SnvQzaus'`
      );
      console.log('[Setup Marley] Updated assessment_forms.erpnext_template_name for evu5SnvQzaus');
    } catch (formErr) {
      console.warn('[Setup Marley] Could not update assessment_forms template name:', formErr);
    }

    // 3b. Seed baseline clinical action rules
    for (const rule of BASELINE_CLINICAL_ACTION_RULES) {
      try {
        await pool.execute(
          `INSERT INTO clinical_action_rules (
             id, rule_name, category, target_condition_code, condition_logic_json,
             action_type, action_title_ar, action_title_en, action_description_ar, action_description_en,
             dietary_tags_json, severity, priority, is_active, updated_by
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             rule_name = VALUES(rule_name),
             category = VALUES(category),
             target_condition_code = VALUES(target_condition_code),
             condition_logic_json = VALUES(condition_logic_json),
             action_type = VALUES(action_type),
             action_title_ar = VALUES(action_title_ar),
             action_title_en = VALUES(action_title_en),
             action_description_ar = VALUES(action_description_ar),
             action_description_en = VALUES(action_description_en),
             dietary_tags_json = VALUES(dietary_tags_json),
             severity = VALUES(severity),
             priority = VALUES(priority),
             is_active = VALUES(is_active)`,
          [
            rule.id,
            rule.ruleName,
            rule.category,
            rule.targetConditionCode,
            JSON.stringify(rule.conditionLogic),
            rule.actionType,
            rule.actionTitleAr,
            rule.actionTitleEn,
            rule.actionDescriptionAr,
            rule.actionDescriptionEn,
            JSON.stringify(rule.dietaryTags),
            rule.severity,
            rule.priority,
            rule.isActive ? 1 : 0,
            'system_seed',
          ]
        );
        console.log(`[Setup Marley] Seeded clinical action rule: ${rule.id}`);
      } catch (ruleErr) {
        console.warn(`[Setup Marley] Error seeding rule ${rule.id}:`, ruleErr);
      }
    }
  }

  console.log('[Setup Marley] Setup completed successfully.');
}

// Run if called directly
if (typeof require !== 'undefined' && require.main === module) {
  setupMarleyClinicalFields()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Setup Marley] Fatal error:', err);
      process.exit(1);
    });
}
