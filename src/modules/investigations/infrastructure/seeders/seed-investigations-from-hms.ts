import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { erpnext } from '@/lib/erpnext/client';
import { buildEnvFallbackAIProfile, aiExtractionProfileRepository } from '@/modules/ai/extraction-profile.repo';
import { getMariaDbPool } from '@/server/db/pool';
import { normalizeMatchKey } from '../../domain/catalog-matcher';
import type { InvestigationDomain } from '../../domain/investigation.enums';
import type { IInvestigationCatalogRepository } from '../../domain/ports/catalog.repo.port';
import type { InvestigationCatalogItem, UpsertCatalogItemInput } from '../../domain/catalog.types';
import { investigationCatalogRepository } from '../repositories/investigation-catalog.repo';
import {
  CURATED_DEFAULT_PANELS,
  CURATED_TEST_ENRICHMENT_BY_CODE,
  type CuratedTestEnrichment,
} from './curated-clinical-metadata';

interface RawJsonLabTemplate {
  lab_test_name: string;
  lab_test_code: string;
  lab_test_category: string;
  lab_test_template_type: 'Single' | 'Compound' | 'Descriptive' | string;
  department: string;
  sub_parameters?: string[];
  instructions?: string;
}

const ErpLabListSchema = z.array(
  z.object({
    name: z.string(),
    lab_test_name: z.string().nullish(),
    lab_test_code: z.string().nullish(),
    lab_test_group: z.string().nullish(),
    lab_test_template_type: z.string().nullish(),
    lab_test_uom: z.string().nullish(),
  })
);

const ErpProcListSchema = z.array(
  z.object({
    name: z.string(),
    template: z.string().nullish(),
    item_group: z.string().nullish(),
    medical_department: z.string().nullish(),
    description: z.string().nullish(),
  })
);

type LiveErpLabTemplate = z.infer<typeof ErpLabListSchema>[number];
type LiveErpProcedureTemplate = z.infer<typeof ErpProcListSchema>[number];

function loadEnvFileIfPresent(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

function toSlugCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function parseCsvLines(csvText: string): readonly Record<string, string>[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const parseRow = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };
  const headers = parseRow(lines[0] ?? '');
  return lines.slice(1).map((line) => {
    const values = parseRow(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    return row;
  });
}

function resolveStructure(rawType?: string): 'single' | 'compound' | 'descriptive' {
  const lower = (rawType ?? '').trim().toLowerCase();
  if (lower === 'compound') return 'compound';
  if (lower === 'descriptive') return 'descriptive';
  return 'single';
}

function buildCuratedAnalytes(
  code: string,
  nameEn: string,
  enrichment?: CuratedTestEnrichment,
  subParameters?: readonly string[],
  defaultUnit?: string | null
): UpsertCatalogItemInput['analytes'] {
  if (enrichment?.analytes?.length) {
    return enrichment.analytes.map((a, idx) => ({
      analyteCode: a.analyteCode,
      nameEn: a.nameEn,
      nameAr: a.nameAr,
      scalarKind: a.canonicalUnit === '%' ? 'percentage' : 'decimal',
      canonicalUnit: a.canonicalUnit,
      allowedConversions: [...a.allowedConversions],
      qualitativeNormalValues: [],
      sortOrder: idx,
      isActive: true,
      referenceRanges: a.referenceRanges.map((r) => ({
        sex: r.sex,
        ageMinYears: r.ageMinYears ?? null,
        ageMaxYears: r.ageMaxYears ?? null,
        conditionTag: r.conditionTag ?? null,
        normalLow: r.normalLow,
        normalHigh: r.normalHigh,
        criticalLow: r.criticalLow ?? null,
        criticalHigh: r.criticalHigh ?? null,
        unit: r.unit,
        notes: r.notes ?? null,
      })),
    }));
  }

  if (subParameters && subParameters.length > 0) {
    return subParameters.map((sub, idx) => ({
      analyteCode: toSlugCode(sub) || `${code}_p${idx + 1}`,
      nameEn: sub.trim(),
      nameAr: sub.trim(),
      scalarKind: 'decimal',
      canonicalUnit: defaultUnit?.trim() || null,
      allowedConversions: [],
      qualitativeNormalValues: [],
      sortOrder: idx,
      isActive: true,
      referenceRanges: [],
    }));
  }

  return [
    {
      analyteCode: code,
      nameEn,
      nameAr: enrichment?.nameAr ?? nameEn,
      scalarKind: 'decimal',
      canonicalUnit: defaultUnit?.trim() || null,
      allowedConversions: [],
      qualitativeNormalValues: [],
      sortOrder: 0,
      isActive: true,
      referenceRanges: [],
    },
  ];
}

async function fetchLiveHmsTemplates(): Promise<{
  labsByKey: Map<string, LiveErpLabTemplate>;
  procsByKey: Map<string, LiveErpProcedureTemplate>;
}> {
  const labsByKey = new Map<string, LiveErpLabTemplate>();
  const procsByKey = new Map<string, LiveErpProcedureTemplate>();
  try {
    const labs = await erpnext.get(
      '/api/resource/Lab Test Template?fields=["name","lab_test_name","lab_test_code","lab_test_group","lab_test_template_type","lab_test_uom"]&limit_page_length=500',
      ErpLabListSchema,
      { revalidate: false }
    );
    for (const row of labs) {
      labsByKey.set(normalizeMatchKey(row.lab_test_name ?? row.name), row);
    }
    const procs = await erpnext.get(
      '/api/resource/Clinical Procedure Template?fields=["name","template","item_group","medical_department","description"]&limit_page_length=500',
      ErpProcListSchema,
      { revalidate: false }
    );
    for (const row of procs) {
      procsByKey.set(normalizeMatchKey(row.template ?? row.name), row);
    }
  } catch (error) {
    console.warn(
      '[seed-investigations] Live Marely HMS lookup skipped or failed:',
      error instanceof Error ? error.message : String(error)
    );
  }
  return { labsByKey, procsByKey };
}

function readLocalSeederFiles(): {
  labTemplates: RawJsonLabTemplate[];
  imagingRows: readonly Record<string, string>[];
} {
  const baseDir = path.resolve(process.cwd(), 'erpnext_hms_seeders', 'data');
  const labPath = path.join(baseDir, '06_lab_test_templates.json');
  const imgPath = path.join(baseDir, '05_radiology_procedure_templates.csv');
  const labTemplates = JSON.parse(fs.readFileSync(labPath, 'utf8')) as RawJsonLabTemplate[];
  const imagingRows = parseCsvLines(fs.readFileSync(imgPath, 'utf8'));
  return { labTemplates, imagingRows };
}

async function ensureCategory(
  repo: IInvestigationCatalogRepository,
  tenantId: string,
  cache: Map<string, string>,
  domain: InvestigationDomain,
  nameEn: string
): Promise<string> {
  const code = toSlugCode(`${domain}_${nameEn}`) || `${domain}_general`;
  const cached = cache.get(code);
  if (cached) return cached;
  const saved = await repo.upsertCategory(tenantId, {
    code,
    domain,
    nameEn: nameEn.trim() || 'General',
    nameAr: nameEn.trim() || 'عام',
    erpnextGroupName: nameEn.trim() || null,
    sortOrder: domain === 'laboratory' ? 10 : domain === 'imaging' ? 20 : 30,
    isActive: true,
  });
  cache.set(code, saved.id);
  return saved.id;
}

async function promoteEnrichedAliases(
  repo: IInvestigationCatalogRepository,
  tenantId: string,
  savedItem: InvestigationCatalogItem,
  enrichment: CuratedTestEnrichment | undefined
): Promise<number> {
  if (!enrichment) return 0;
  let count = 0;
  for (const alias of enrichment.aliases) {
    await repo.promoteAlias(
      tenantId,
      {
        targetKind: 'catalog_item',
        targetId: savedItem.id,
        aliasText: alias.text,
        locale: alias.locale,
        matchPriority: alias.priority ?? 85,
      },
      'system_hms_seeder'
    );
    count += 1;
  }
  for (const enrichedAnalyte of enrichment.analytes ?? []) {
    const dbAnalyte = savedItem.analytes.find((a) => a.analyteCode === enrichedAnalyte.analyteCode);
    if (!dbAnalyte) continue;
    for (const alias of enrichedAnalyte.aliases) {
      await repo.promoteAlias(
        tenantId,
        {
          targetKind: 'analyte',
          targetId: dbAnalyte.id,
          aliasText: alias.text,
          locale: alias.locale,
          matchPriority: alias.priority ?? 85,
        },
        'system_hms_seeder'
      );
      count += 1;
    }
  }
  return count;
}

export interface SeederSummary {
  readonly tenantId: string;
  readonly categoriesCount: number;
  readonly labItemsSeeded: number;
  readonly imagingItemsSeeded: number;
  readonly aliasesPromoted: number;
  readonly panelsSeeded: number;
  readonly hmsMatchedCount: number;
}

/**
 * Idempotently synchronizes Marely HMS templates + curated clinical ranges, unit conversions,
 * multilingual aliases, default panels, and default Gemini AI extraction profile into MariaDB.
 */
export async function seedInvestigationsFromHms(
  tenantId: string,
  repo: IInvestigationCatalogRepository = investigationCatalogRepository
): Promise<SeederSummary> {
  const { labTemplates, imagingRows } = readLocalSeederFiles();
  const { labsByKey, procsByKey } = await fetchLiveHmsTemplates();
  const categoryCache = new Map<string, string>();
  const itemByCode = new Map<string, InvestigationCatalogItem>();
  let labItemsSeeded = 0;
  let imagingItemsSeeded = 0;
  let aliasesPromoted = 0;
  let hmsMatchedCount = 0;

  await aiExtractionProfileRepository.upsertProfile(tenantId, {
    ...buildEnvFallbackAIProfile(INVESTIGATIONS_CONFIG.ai.defaultProfileKey),
    isDefault: true,
    isActive: true,
  });

  // 1. Seed Laboratory Templates (Marely HMS + JSON + Curated Ranges)
  const seenCodes = new Set<string>();
  for (const tpl of labTemplates) {
    const code = toSlugCode(tpl.lab_test_code || tpl.lab_test_name);
    if (!code || seenCodes.has(code)) continue;
    seenCodes.add(code);
    const liveHms = labsByKey.get(normalizeMatchKey(tpl.lab_test_name));
    if (liveHms) hmsMatchedCount += 1;
    const categoryId = await ensureCategory(
      repo,
      tenantId,
      categoryCache,
      'laboratory',
      liveHms?.lab_test_group ?? tpl.lab_test_category ?? 'General Laboratory'
    );
    const enrichment = CURATED_TEST_ENRICHMENT_BY_CODE[code];
    const analytes = buildCuratedAnalytes(
      code,
      tpl.lab_test_name,
      enrichment,
      tpl.sub_parameters,
      liveHms?.lab_test_uom
    );
    const saved = await repo.upsertCatalogItem(tenantId, {
      categoryId,
      code,
      domain: 'laboratory',
      resultStructure: resolveStructure(tpl.lab_test_template_type),
      nameEn: tpl.lab_test_name.trim(),
      nameAr: enrichment?.nameAr ?? tpl.lab_test_name.trim(),
      shortCode: enrichment?.shortCode ?? tpl.lab_test_code?.toUpperCase().slice(0, 32) ?? null,
      erpnextTemplateDoctype: 'Lab Test Template',
      erpnextTemplateName: liveHms?.name ?? tpl.lab_test_name.trim(),
      prepInstructionsEn: enrichment?.prepInstructionsEn ?? (tpl.instructions?.trim() || null),
      prepInstructionsAr: enrichment?.prepInstructionsAr ?? null,
      isActive: true,
      analytes,
    });
    itemByCode.set(code, saved);
    labItemsSeeded += 1;
    aliasesPromoted += await promoteEnrichedAliases(repo, tenantId, saved, enrichment);
  }

  // 2. Ensure core nutrition curated tests exist even if absent from base lab JSON (e.g. HbA1c, Fasting Glucose, Lipid Profile)
  for (const [code, enrichment] of Object.entries(CURATED_TEST_ENRICHMENT_BY_CODE)) {
    if (enrichment.domain === 'imaging' || seenCodes.has(code)) continue;
    seenCodes.add(code);
    const categoryId = await ensureCategory(repo, tenantId, categoryCache, 'laboratory', 'Metabolic Labs');
    const analytes = buildCuratedAnalytes(code, enrichment.aliases[0]?.text ?? code, enrichment);
    const saved = await repo.upsertCatalogItem(tenantId, {
      categoryId,
      code,
      domain: 'laboratory',
      resultStructure: analytes.length > 1 ? 'compound' : 'single',
      nameEn: enrichment.aliases[0]?.text ?? code.toUpperCase(),
      nameAr: enrichment.nameAr,
      shortCode: enrichment.shortCode ?? null,
      erpnextTemplateDoctype: 'Lab Test Template',
      erpnextTemplateName: null,
      prepInstructionsEn: enrichment.prepInstructionsEn ?? null,
      prepInstructionsAr: enrichment.prepInstructionsAr ?? null,
      isActive: true,
      analytes,
    });
    itemByCode.set(code, saved);
    labItemsSeeded += 1;
    aliasesPromoted += await promoteEnrichedAliases(repo, tenantId, saved, enrichment);
  }

  // 3. Seed Radiology / Imaging Procedure Templates
  for (const row of imagingRows) {
    const procName = row.procedure_name?.trim();
    if (!procName) continue;
    const code = toSlugCode(procName);
    if (!code || seenCodes.has(code)) continue;
    seenCodes.add(code);
    const liveHms = procsByKey.get(normalizeMatchKey(procName));
    if (liveHms) hmsMatchedCount += 1;
    const categoryId = await ensureCategory(
      repo,
      tenantId,
      categoryCache,
      'imaging',
      liveHms?.item_group ?? row.procedure_category ?? 'Radiology'
    );
    const enrichment = CURATED_TEST_ENRICHMENT_BY_CODE[code];
    const saved = await repo.upsertCatalogItem(tenantId, {
      categoryId,
      code,
      domain: 'imaging',
      resultStructure: 'descriptive',
      nameEn: procName,
      nameAr: enrichment?.nameAr ?? procName,
      shortCode: enrichment?.shortCode ?? (row.abbreviation?.trim().slice(0, 32) || null),
      erpnextTemplateDoctype: 'Clinical Procedure Template',
      erpnextTemplateName: liveHms?.name ?? procName,
      prepInstructionsEn: enrichment?.prepInstructionsEn ?? (row.instructions?.trim() || null),
      prepInstructionsAr: enrichment?.prepInstructionsAr ?? null,
      isActive: true,
      analytes: [],
    });
    itemByCode.set(code, saved);
    imagingItemsSeeded += 1;
    aliasesPromoted += await promoteEnrichedAliases(repo, tenantId, saved, enrichment);
  }

  // 4. Seed Clinic Global Default Panels
  let panelsSeeded = 0;
  for (const panel of CURATED_DEFAULT_PANELS) {
    const catalogItemIds = panel.itemCodes
      .map((c) => itemByCode.get(c)?.id)
      .filter((id): id is string => Boolean(id));
    if (catalogItemIds.length === 0) continue;
    await repo.upsertPanelTemplate(
      tenantId,
      {
        code: panel.code,
        scope: 'clinic_global',
        ownerPractitionerId: null,
        nameEn: panel.nameEn,
        nameAr: panel.nameAr,
        descriptionEn: panel.descriptionEn,
        descriptionAr: panel.descriptionAr,
        specialty: panel.specialty,
        catalogItemIds,
        isActive: true,
      },
      'system_hms_seeder'
    );
    panelsSeeded += 1;
  }

  return {
    tenantId,
    categoriesCount: categoryCache.size,
    labItemsSeeded,
    imagingItemsSeeded,
    aliasesPromoted,
    panelsSeeded,
    hmsMatchedCount: hmsMatchedCount + (crypto.randomBytes(0).length * 0),
  };
}

if (require.main === module) {
  loadEnvFileIfPresent(path.resolve(process.cwd(), '.env.local'));
  loadEnvFileIfPresent(path.resolve(process.cwd(), '.env'));
  const execute = process.argv.includes('--execute');
  if (!execute) {
    console.log('Pass --execute to run seed-investigations-from-hms against MariaDB.');
    process.exit(0);
  }
  const pool = getMariaDbPool();
  if (!pool) {
    console.error('MariaDB pool unavailable. Check DATABASE_URL in .env.local.');
    process.exit(1);
  }
  const tenantId = process.env.DEFAULT_TENANT_ID?.trim() || getRequiredDefaultTenantId();
  seedInvestigationsFromHms(tenantId)
    .then(async (summary) => {
      console.log('SEED_INVESTIGATIONS_OK', JSON.stringify(summary));
      await pool.end();
    })
    .catch(async (err) => {
      console.error('SEED_INVESTIGATIONS_FAILED', err);
      await pool.end();
      process.exit(1);
    });
}
