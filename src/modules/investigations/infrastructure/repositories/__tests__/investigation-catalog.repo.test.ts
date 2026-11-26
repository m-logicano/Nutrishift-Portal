import { describe, expect, it, vi } from 'vitest';
import type { Pool, PoolConnection } from 'mysql2/promise';
import { InvestigationCatalogRepository } from '../investigation-catalog.repo';

function createMockPool(): {
  pool: Pool;
  conn: PoolConnection;
  executedSql: string[];
} {
  const executedSql: string[] = [];
  const conn = {
    beginTransaction: vi.fn().mockResolvedValue(undefined),
    commit: vi.fn().mockResolvedValue(undefined),
    rollback: vi.fn().mockResolvedValue(undefined),
    release: vi.fn(),
    execute: vi.fn(async (sql: string) => {
      executedSql.push(sql);
      if (sql.includes('FROM investigation_catalog_items WHERE tenant_id = ? AND (id = ? OR code = ?)')) {
        return [[], []];
      }
      if (sql.includes('FROM investigation_analyte_definitions WHERE tenant_id = ? AND catalog_item_id = ?')) {
        return [[], []];
      }
      if (sql.includes('FROM investigation_catalog_items WHERE id = ? LIMIT 1')) {
        return [
          [
            {
              id: 'item-1',
              tenant_id: 'default',
              category_id: 'cat-1',
              code: 'vitamin_d',
              domain: 'laboratory',
              result_structure: 'single',
              name_en: 'Vitamin D',
              name_ar: 'فيتامين د',
              short_code: 'VITD',
              erpnext_template_doctype: 'Lab Test Template',
              erpnext_template_name: 'Vitamin D',
              prep_instructions_en: null,
              prep_instructions_ar: null,
              popularity_score: 0,
              is_active: 1,
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM investigation_analyte_definitions')) {
        return [
          [
            {
              id: 'an-1',
              tenant_id: 'default',
              catalog_item_id: 'item-1',
              analyte_code: 'vit_d_25oh',
              name_en: '25-OH Vitamin D',
              name_ar: 'فيتامين د 25',
              scalar_kind: 'decimal',
              canonical_unit: 'ng/mL',
              allowed_conversions_json: JSON.stringify([
                { fromUnit: 'nmol/L', toCanonicalMultiplier: 0.40064, offset: 0 },
              ]),
              qualitative_normal_values_json: '[]',
              sort_order: 0,
              is_active: 1,
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM investigation_reference_ranges')) {
        return [
          [
            {
              id: 'rng-1',
              tenant_id: 'default',
              analyte_def_id: 'an-1',
              sex: 'any',
              age_min_years: null,
              age_max_years: null,
              condition_tag: null,
              normal_low: '30.0000',
              normal_high: '100.0000',
              critical_low: '10.0000',
              critical_high: '150.0000',
              unit: 'ng/mL',
              notes: null,
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM investigation_aliases')) {
        return [
          [
            {
              id: 'al-1',
              tenant_id: 'default',
              target_kind: 'analyte',
              target_id: 'an-1',
              alias_text: 'فيتامين د',
              normalized_key: 'فيتامين د',
              locale: 'ar',
              match_priority: 85,
              created_by: 'doc-1',
            },
          ],
          [],
        ];
      }
      return [{ affectedRows: 1 }, []];
    }),
  } as unknown as PoolConnection;

  const pool = {
    getConnection: vi.fn().mockResolvedValue(conn),
    execute: conn.execute,
  } as unknown as Pool;

  return { pool, conn, executedSql };
}

describe('InvestigationCatalogRepository', () => {
  it('upserts a catalog item with analyte conversions and demographic ranges inside a transaction', async () => {
    const { pool, conn, executedSql } = createMockPool();
    const repo = new InvestigationCatalogRepository({ pool });

    const saved = await repo.upsertCatalogItem('default', {
      id: 'item-1',
      categoryId: 'cat-1',
      code: 'vitamin_d',
      domain: 'laboratory',
      resultStructure: 'single',
      nameEn: 'Vitamin D',
      nameAr: 'فيتامين د',
      shortCode: 'VITD',
      erpnextTemplateDoctype: 'Lab Test Template',
      erpnextTemplateName: 'Vitamin D',
      isActive: true,
      analytes: [
        {
          id: 'an-1',
          analyteCode: 'vit_d_25oh',
          nameEn: '25-OH Vitamin D',
          nameAr: 'فيتامين د 25',
          scalarKind: 'decimal',
          canonicalUnit: 'ng/mL',
          allowedConversions: [{ fromUnit: 'nmol/L', toCanonicalMultiplier: 0.40064, offset: 0 }],
          qualitativeNormalValues: [],
          sortOrder: 0,
          isActive: true,
          referenceRanges: [
            {
              id: 'rng-1',
              sex: 'any',
              normalLow: 30,
              normalHigh: 100,
              criticalLow: 10,
              criticalHigh: 150,
              unit: 'ng/mL',
            },
          ],
        },
      ],
    });

    expect(conn.beginTransaction).toHaveBeenCalledTimes(1);
    expect(conn.commit).toHaveBeenCalledTimes(1);
    expect(saved.analytes).toHaveLength(1);
    expect(saved.analytes[0]?.referenceRanges[0]?.normalLow).toBe(30);
    expect(saved.analytes[0]?.allowedConversions[0]?.fromUnit).toBe('nmol/L');
    expect(executedSql.some((s) => s.includes('INSERT INTO investigation_reference_ranges'))).toBe(true);
  });

  it('normalizes Arabic/English alias keys via normalizeMatchKey when promoting', async () => {
    const { pool, conn } = createMockPool();
    const repo = new InvestigationCatalogRepository({ pool });

    const alias = await repo.promoteAlias(
      'default',
      {
        targetKind: 'analyte',
        targetId: 'an-1',
        aliasText: 'فيتامين د',
        locale: 'ar',
        matchPriority: 85,
      },
      'doc-1'
    );

    expect(alias.normalizedKey).toBe('فيتامين د');
    expect(conn.execute).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO investigation_aliases'),
      expect.arrayContaining(['فيتامين د'])
    );
  });
});
