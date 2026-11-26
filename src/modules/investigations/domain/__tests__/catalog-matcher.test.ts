import { describe, expect, it } from 'vitest';
import {
  isContainerHeading,
  normalizeMatchKey,
  resolveCatalogCandidates,
} from '../catalog-matcher';
import type { InvestigationAlias, InvestigationCatalogItem } from '../catalog.types';

const catalog: InvestigationCatalogItem[] = [
  {
    id: 'cat-cbc',
    tenantId: 't-1',
    categoryId: 'grp-heme',
    code: 'cbc',
    domain: 'laboratory',
    resultStructure: 'compound',
    nameEn: 'Complete Blood Count',
    nameAr: 'صورة دم كاملة',
    shortCode: 'CBC',
    erpnextTemplateDoctype: 'Lab Test Template',
    erpnextTemplateName: 'CBC',
    prepInstructionsEn: null,
    prepInstructionsAr: null,
    popularityScore: 100,
    isActive: true,
    analytes: [
      {
        id: 'an-hb',
        tenantId: 't-1',
        catalogItemId: 'cat-cbc',
        analyteCode: 'hemoglobin',
        nameEn: 'Hemoglobin',
        nameAr: 'الهيموجلوبين',
        scalarKind: 'decimal',
        canonicalUnit: 'g/dL',
        allowedConversions: [],
        qualitativeNormalValues: [],
        referenceRanges: [],
        sortOrder: 0,
        isActive: true,
      },
    ],
  },
  {
    id: 'cat-pt',
    tenantId: 't-1',
    categoryId: 'grp-coag',
    code: 'pt',
    domain: 'laboratory',
    resultStructure: 'single',
    nameEn: 'Prothrombin Time',
    nameAr: 'زمن البروثرومبين',
    shortCode: 'PT',
    erpnextTemplateDoctype: 'Lab Test Template',
    erpnextTemplateName: 'PT',
    prepInstructionsEn: null,
    prepInstructionsAr: null,
    popularityScore: 20,
    isActive: true,
    analytes: [
      {
        id: 'an-pt',
        tenantId: 't-1',
        catalogItemId: 'cat-pt',
        analyteCode: 'pt_sec',
        nameEn: 'Prothrombin Time',
        nameAr: 'زمن البروثرومبين',
        scalarKind: 'decimal',
        canonicalUnit: 'sec',
        allowedConversions: [],
        qualitativeNormalValues: [],
        referenceRanges: [],
        sortOrder: 0,
        isActive: true,
      },
    ],
  },
  {
    id: 'cat-ptt',
    tenantId: 't-1',
    categoryId: 'grp-coag',
    code: 'ptt',
    domain: 'laboratory',
    resultStructure: 'single',
    nameEn: 'Partial Thromboplastin Time',
    nameAr: 'زمن الثرومبوبلاستين الجزئي',
    shortCode: 'PTT',
    erpnextTemplateDoctype: 'Lab Test Template',
    erpnextTemplateName: 'PTT',
    prepInstructionsEn: null,
    prepInstructionsAr: null,
    popularityScore: 15,
    isActive: true,
    analytes: [
      {
        id: 'an-ptt',
        tenantId: 't-1',
        catalogItemId: 'cat-ptt',
        analyteCode: 'ptt_sec',
        nameEn: 'Partial Thromboplastin Time',
        nameAr: 'زمن الثرومبوبلاستين الجزئي',
        scalarKind: 'decimal',
        canonicalUnit: 'sec',
        allowedConversions: [],
        qualitativeNormalValues: [],
        referenceRanges: [],
        sortOrder: 0,
        isActive: true,
      },
    ],
  },
  {
    id: 'cat-sgpt',
    tenantId: 't-1',
    categoryId: 'grp-liver',
    code: 'alt',
    domain: 'laboratory',
    resultStructure: 'single',
    nameEn: 'Alanine Aminotransferase',
    nameAr: 'إنزيم الكبد ALT',
    shortCode: 'ALT',
    erpnextTemplateDoctype: 'Lab Test Template',
    erpnextTemplateName: 'ALT',
    prepInstructionsEn: null,
    prepInstructionsAr: null,
    popularityScore: 80,
    isActive: true,
    analytes: [
      {
        id: 'an-alt',
        tenantId: 't-1',
        catalogItemId: 'cat-sgpt',
        analyteCode: 'alt',
        nameEn: 'ALT',
        nameAr: 'ALT',
        scalarKind: 'decimal',
        canonicalUnit: 'U/L',
        allowedConversions: [],
        qualitativeNormalValues: [],
        referenceRanges: [],
        sortOrder: 0,
        isActive: true,
      },
    ],
  },
];

const aliases: InvestigationAlias[] = [
  {
    id: 'al-1',
    tenantId: 't-1',
    targetKind: 'analyte',
    targetId: 'hemoglobin',
    aliasText: 'Hgb',
    normalizedKey: normalizeMatchKey('Hgb'),
    locale: 'en',
    matchPriority: 95,
    createdBy: 'seed',
  },
  {
    id: 'al-2',
    tenantId: 't-1',
    targetKind: 'catalog_item',
    targetId: 'cat-cbc',
    aliasText: 'صورة دم كاملة',
    normalizedKey: normalizeMatchKey('صورة دم كاملة'),
    locale: 'ar',
    matchPriority: 95,
    createdBy: 'seed',
  },
  {
    id: 'al-3',
    tenantId: 't-1',
    targetKind: 'catalog_item',
    targetId: 'cat-sgpt',
    aliasText: 'SGPT',
    normalizedKey: normalizeMatchKey('SGPT'),
    locale: 'en',
    matchPriority: 95,
    createdBy: 'seed',
  },
];

describe('catalog-matcher', () => {
  it('strips unmeasured container headings cleanly', () => {
    expect(isContainerHeading('Liver Function Profile', null)).toBe(true);
    expect(isContainerHeading('Liver Function Profile', '45')).toBe(false);
    expect(isContainerHeading('Complete Blood Count', null)).toBe(false);
  });

  it('prefers exact slug match (PTT vs PT) and blocks short-token substring collisions', () => {
    const pttRes = resolveCatalogCandidates({
      rawTestGroupName: null,
      rawAnalyteName: 'PTT',
      catalog,
      aliases,
    });
    expect(pttRes.mappingStatus).toBe('mapped_auto');
    expect(pttRes.matchedCatalogItemId).toBe('cat-ptt');

    const sgptRes = resolveCatalogCandidates({
      rawTestGroupName: null,
      rawAnalyteName: 'SGPT',
      catalog,
      aliases,
    });
    expect(sgptRes.matchedCatalogItemId).toBe('cat-sgpt');
  });

  it('resolves Arabic and English DB aliases directly', () => {
    const arRes = resolveCatalogCandidates({
      rawTestGroupName: 'صورة دم كاملة',
      rawAnalyteName: 'Hgb',
      catalog,
      aliases,
    });
    expect(arRes.mappingStatus).toBe('mapped_auto');
    expect(arRes.matchedCatalogItemId).toBe('cat-cbc');
    expect(arRes.matchedAnalyteCode).toBe('hemoglobin');
  });

  it('preserves ambiguity instead of blindly picking between nearly tied candidates', () => {
    const tiedCatalog: InvestigationCatalogItem[] = [
      { ...catalog[1], id: 'cat-t1', nameEn: 'Thyroid Antibody A', shortCode: 'TAA' },
      { ...catalog[2], id: 'cat-t2', nameEn: 'Thyroid Antibody B', shortCode: 'TAB' },
    ];
    const res = resolveCatalogCandidates({
      rawTestGroupName: null,
      rawAnalyteName: 'Thyroid Antibody X',
      catalog: tiedCatalog,
      aliases: [],
    });
    expect(res.mappingStatus).toBe('ambiguous');
    expect(res.matchedCatalogItemId).toBeNull();
    expect(res.candidateCatalogIds.length).toBe(2);
  });
});
