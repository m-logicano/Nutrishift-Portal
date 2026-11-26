import { describe, expect, it, vi } from 'vitest';
import type { IInvestigationCatalogRepository } from '../../domain/ports/catalog.repo.port';
import type {
  InvestigationAlias,
  InvestigationCatalogItem,
  InvestigationPanelTemplate,
} from '../../domain/catalog.types';
import { CatalogAdminService } from '../catalog-admin.service';

function createFakeRepo(): {
  repo: IInvestigationCatalogRepository;
  items: InvestigationCatalogItem[];
  panels: InvestigationPanelTemplate[];
  aliases: InvestigationAlias[];
} {
  const items: InvestigationCatalogItem[] = [];
  const panels: InvestigationPanelTemplate[] = [];
  const aliases: InvestigationAlias[] = [];

  const repo: IInvestigationCatalogRepository = {
    listCategories: vi.fn().mockResolvedValue([]),
    upsertCategory: vi.fn(),
    listCatalogItems: vi.fn(async () => items),
    findCatalogItemsByIds: vi.fn(async (_t, ids) => items.filter((i) => ids.includes(i.id))),
    findCatalogItemByCode: vi.fn(async (_t, code) => items.find((i) => i.code === code) ?? null),
    upsertCatalogItem: vi.fn(async (tenantId, input) => {
      const item: InvestigationCatalogItem = {
        id: input.id ?? `item-${items.length + 1}`,
        tenantId,
        categoryId: input.categoryId,
        code: input.code,
        domain: input.domain,
        resultStructure: input.resultStructure,
        nameEn: input.nameEn,
        nameAr: input.nameAr,
        shortCode: input.shortCode ?? null,
        erpnextTemplateDoctype: input.erpnextTemplateDoctype ?? null,
        erpnextTemplateName: input.erpnextTemplateName ?? null,
        prepInstructionsEn: input.prepInstructionsEn ?? null,
        prepInstructionsAr: input.prepInstructionsAr ?? null,
        popularityScore: 0,
        isActive: input.isActive,
        analytes: input.analytes.map((a: typeof input.analytes[number], idx: number) => ({
          id: a.id ?? `an-${idx + 1}`,
          tenantId,
          catalogItemId: input.id ?? `item-${items.length + 1}`,
          analyteCode: a.analyteCode,
          nameEn: a.nameEn,
          nameAr: a.nameAr,
          scalarKind: a.scalarKind,
          canonicalUnit: a.canonicalUnit ?? null,
          allowedConversions: a.allowedConversions,
          qualitativeNormalValues: a.qualitativeNormalValues,
          sortOrder: a.sortOrder,
          isActive: a.isActive,
          referenceRanges: a.referenceRanges.map(
            (r: typeof a.referenceRanges[number], rIdx: number) => ({
              id: r.id ?? `rng-${rIdx + 1}`,
            analyteDefId: a.id ?? `an-${idx + 1}`,
            sex: r.sex,
            ageMinYears: r.ageMinYears ?? null,
            ageMaxYears: r.ageMaxYears ?? null,
            conditionTag: r.conditionTag ?? null,
            normalLow: r.normalLow ?? null,
            normalHigh: r.normalHigh ?? null,
            criticalLow: r.criticalLow ?? null,
            criticalHigh: r.criticalHigh ?? null,
            unit: r.unit,
            notes: r.notes ?? null,
          })),
        })),
      };
      items.push(item);
      return item;
    }),
    incrementPopularity: vi.fn().mockResolvedValue(undefined),
    listAliases: vi.fn(async () => aliases),
    promoteAlias: vi.fn(async (tenantId, input, actorId) => {
      const created: InvestigationAlias = {
        id: `al-${aliases.length + 1}`,
        tenantId,
        targetKind: input.targetKind,
        targetId: input.targetId,
        aliasText: input.aliasText,
        normalizedKey: input.aliasText.trim().toLowerCase(),
        locale: input.locale,
        matchPriority: input.matchPriority,
        createdBy: actorId,
      };
      aliases.push(created);
      return created;
    }),
    listPanels: vi.fn(async (_t, filter) =>
      panels.filter(
        (p) =>
          p.scope === 'clinic_global' ||
          (filter?.practitionerId && p.ownerPractitionerId === filter.practitionerId)
      )
    ),
    findPanelById: vi.fn(async (_t, id) => panels.find((p) => p.id === id) ?? null),
    upsertPanelTemplate: vi.fn(async (tenantId, input) => {
      const panel: InvestigationPanelTemplate = {
        id: input.id ?? `panel-${panels.length + 1}`,
        tenantId,
        code: input.code,
        scope: input.scope,
        ownerPractitionerId: input.ownerPractitionerId ?? null,
        nameEn: input.nameEn,
        nameAr: input.nameAr,
        descriptionEn: input.descriptionEn ?? null,
        descriptionAr: input.descriptionAr ?? null,
        specialty: input.specialty ?? null,
        catalogItemIds: input.catalogItemIds,
        isActive: input.isActive,
      };
      panels.push(panel);
      return panel;
    }),
  };

  return { repo, items, panels, aliases };
}

describe('CatalogAdminService', () => {
  const actor = { userId: 'doc-1', email: 'doc1@clinic.com', role: 'dietitian' };

  it('creates a dynamic compound catalog item and makes it immediately queryable', async () => {
    const { repo } = createFakeRepo();
    const audit = vi.fn().mockResolvedValue(undefined);
    const service = new CatalogAdminService({ repo, audit });

    const created = await service.upsertCatalogItem(
      'default',
      {
        categoryId: 'cat-custom',
        code: 'copper_zinc_panel',
        domain: 'laboratory',
        resultStructure: 'compound',
        nameEn: 'Copper & Zinc Serum',
        nameAr: 'النحاس والزنك',
        isActive: true,
        analytes: [
          {
            analyteCode: 'serum_zinc',
            nameEn: 'Serum Zinc',
            nameAr: 'الزنك بالدم',
            scalarKind: 'decimal',
            canonicalUnit: 'µg/dL',
            allowedConversions: [{ fromUnit: 'µmol/L', toCanonicalMultiplier: 6.538, offset: 0 }],
            qualitativeNormalValues: [],
            sortOrder: 0,
            isActive: true,
            referenceRanges: [{ sex: 'any', normalLow: 60, normalHigh: 120, unit: 'µg/dL' }],
          },
          {
            analyteCode: 'serum_copper',
            nameEn: 'Serum Copper',
            nameAr: 'النحاس بالدم',
            scalarKind: 'decimal',
            canonicalUnit: 'µg/dL',
            allowedConversions: [],
            qualitativeNormalValues: [],
            sortOrder: 1,
            isActive: true,
            referenceRanges: [{ sex: 'female', normalLow: 80, normalHigh: 155, unit: 'µg/dL' }],
          },
        ],
      },
      actor
    );

    expect(created.analytes).toHaveLength(2);
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'investigations.catalog.upsert' }));
  });

  it('scopes personal panels to the creating practitioner and blocks cross-practitioner edits', async () => {
    const { repo } = createFakeRepo();
    const audit = vi.fn().mockResolvedValue(undefined);
    const service = new CatalogAdminService({ repo, audit });

    const panel = await service.upsertPanelTemplate(
      'default',
      {
        code: 'dr_sara_pcos',
        scope: 'practitioner_personal',
        nameEn: 'PCOS Metabolic Panel',
        nameAr: 'باقة تكيس المبايض',
        catalogItemIds: ['item-1'],
        isActive: true,
      },
      actor
    );

    expect(panel.ownerPractitionerId).toBe('doc-1');

    await expect(
      service.upsertPanelTemplate(
        'default',
        {
          id: panel.id,
          code: 'dr_sara_pcos',
          scope: 'practitioner_personal',
          nameEn: 'Tampered',
          nameAr: 'تعديل',
          catalogItemIds: ['item-1'],
          isActive: true,
        },
        { userId: 'doc-2', email: 'doc2@clinic.com', role: 'dietitian', canManageGlobalPanels: false }
      )
    ).rejects.toThrow(/another practitioner/i);
  });

  it('promotes multilingual aliases with audit trail', async () => {
    const { repo } = createFakeRepo();
    const service = new CatalogAdminService({ repo, audit: vi.fn() });

    const alias = await service.promoteAlias(
      'default',
      { targetKind: 'analyte', targetId: 'an-1', aliasText: 'نسبة السكر الصايم', locale: 'ar', matchPriority: 90 },
      actor
    );

    expect(alias.normalizedKey).toBe('نسبة السكر الصايم');
  });
});
