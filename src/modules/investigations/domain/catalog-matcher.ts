import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import type {
  InvestigationAlias,
  InvestigationAnalyteDefinition,
  InvestigationCatalogItem,
} from './catalog.types';
import type { MappingConfidenceStatus } from './investigation.enums';

export interface CatalogCandidateMatch {
  readonly catalogItemId: string;
  readonly analyteCode: string;
  readonly displayName: string;
  readonly score: number;
  readonly strategy: string;
}

export interface CatalogMatchResolution {
  readonly mappingStatus: MappingConfidenceStatus;
  readonly matchedCatalogItemId: string | null;
  readonly matchedAnalyteCode: string | null;
  readonly confidenceScore: number;
  readonly candidateCatalogIds: readonly string[];
  readonly candidates: readonly CatalogCandidateMatch[];
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'or',
  'in',
  'of',
  'for',
  'with',
  'test',
  'level',
  'count',
  'total',
  'serum',
  'plasma',
  'blood',
]);

/**
 * Normalizes English/Arabic diagnostic label text for deterministic matching.
 */
export function normalizeMatchKey(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F]/g, '') // Strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{Nd}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips unmeasured decorative profile/panel container headers (mdiprove-local rule).
 */
export function isContainerHeading(
  label: string | null | undefined,
  rawValue: string | null | undefined
): boolean {
  if (rawValue && rawValue.trim().length > 0) return false;
  const normalized = normalizeMatchKey(label);
  if (!normalized) return false;
  return INVESTIGATIONS_CONFIG.matching.containerHeaderKeywords.some((kw) =>
    normalized.includes(kw)
  );
}

function shouldAllowContainsMatch(left: string, right: string): boolean {
  const minLen = INVESTIGATIONS_CONFIG.matching.minContainsTokenLength;
  if (left.length < minLen || right.length < minLen) return false;
  const hasShortToken = (s: string) => s.split(' ').some((t) => t.length > 0 && t.length < minLen);
  return !hasShortToken(left) && !hasShortToken(right);
}

function computeWordOverlapScore(left: string, right: string): number {
  const extract = (s: string) =>
    s.split(' ').filter((w) => w.length > 1 && !STOP_WORDS.has(w));
  const lWords = extract(left);
  const rWords = extract(right);
  if (lWords.length === 0 || rWords.length === 0) return 0;

  const rSet = new Set(rWords);
  const common = lWords.filter((w) => rSet.has(w)).length;
  const ratio = common / Math.max(lWords.length, rWords.length);
  return ratio > 0.3 ? Number((0.5 + ratio * 0.35).toFixed(3)) : 0;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function scoreNameSimilarity(queryNorm: string, targetNorm: string, shortCodeNorm: string): {
  score: number;
  strategy: string;
} {
  if (!queryNorm) return { score: 0, strategy: 'none' };
  if (shortCodeNorm && queryNorm === shortCodeNorm) return { score: 0.99, strategy: 'exact_slug' };
  if (queryNorm === targetNorm) return { score: 1.0, strategy: 'exact_name' };

  if (
    shouldAllowContainsMatch(queryNorm, targetNorm) &&
    (targetNorm.includes(queryNorm) || queryNorm.includes(targetNorm))
  ) {
    const ratio = Math.min(queryNorm.length, targetNorm.length) / Math.max(queryNorm.length, targetNorm.length);
    return { score: Number((0.72 + ratio * 0.18).toFixed(3)), strategy: 'contains' };
  }

  const overlap = computeWordOverlapScore(queryNorm, targetNorm);
  if (overlap > 0) return { score: overlap, strategy: 'word_overlap' };

  if (queryNorm.length <= 18 && targetNorm.length <= 18) {
    const dist = levenshteinDistance(queryNorm, targetNorm);
    const sim = 1 - dist / Math.max(queryNorm.length, targetNorm.length);
    if (sim > 0.72) return { score: Number((sim * 0.65).toFixed(3)), strategy: 'fuzzy' };
  }

  return { score: 0, strategy: 'none' };
}

function resolveDefaultAnalyteCode(item: InvestigationCatalogItem): string {
  return item.analytes[0]?.analyteCode ?? item.code;
}

function findAliasCandidate(
  normName: string,
  catalog: readonly InvestigationCatalogItem[],
  aliases: readonly InvestigationAlias[]
): CatalogCandidateMatch | null {
  const hit = aliases.find((a) => a.normalizedKey === normName);
  if (!hit) return null;

  if (hit.targetKind === 'catalog_item') {
    const item = catalog.find((c) => c.id === hit.targetId);
    if (!item) return null;
    return {
      catalogItemId: item.id,
      analyteCode: resolveDefaultAnalyteCode(item),
      displayName: item.nameEn,
      score: Math.max(0.92, hit.matchPriority / 100),
      strategy: 'alias_dictionary',
    };
  }

  for (const item of catalog) {
    const analyte = item.analytes.find((an) => an.analyteCode === hit.targetId || an.id === hit.targetId);
    if (analyte) {
      return {
        catalogItemId: item.id,
        analyteCode: analyte.analyteCode,
        displayName: analyte.nameEn,
        score: Math.max(0.92, hit.matchPriority / 100),
        strategy: 'alias_dictionary',
      };
    }
  }
  return null;
}

function scoreCatalogItem(
  normAnalyte: string,
  normGroup: string,
  item: InvestigationCatalogItem
): CatalogCandidateMatch | null {
  let bestScore = 0;
  let bestStrategy = 'none';
  let bestAnalyteCode = resolveDefaultAnalyteCode(item);
  let bestDisplay = item.nameEn;

  for (const target of [item.nameEn, item.nameAr]) {
    const res = scoreNameSimilarity(normAnalyte, normalizeMatchKey(target), normalizeMatchKey(item.shortCode));
    if (res.score > bestScore) {
      bestScore = res.score;
      bestStrategy = res.strategy;
    }
  }

  for (const analyte of item.analytes) {
    const analyteRes = scoreAnalyteLabel(normAnalyte, normGroup, item, analyte);
    if (analyteRes.score > bestScore) {
      bestScore = analyteRes.score;
      bestStrategy = analyteRes.strategy;
      bestAnalyteCode = analyte.analyteCode;
      bestDisplay = analyte.nameEn;
    }
  }

  if (bestScore < 0.45) return null;
  return {
    catalogItemId: item.id,
    analyteCode: bestAnalyteCode,
    displayName: bestDisplay,
    score: bestScore,
    strategy: bestStrategy,
  };
}

function scoreAnalyteLabel(
  normAnalyte: string,
  normGroup: string,
  item: InvestigationCatalogItem,
  analyte: InvestigationAnalyteDefinition
): { score: number; strategy: string } {
  const enScore = scoreNameSimilarity(normAnalyte, normalizeMatchKey(analyte.nameEn), '');
  const arScore = scoreNameSimilarity(normAnalyte, normalizeMatchKey(analyte.nameAr), '');
  const codeScore = scoreNameSimilarity(normAnalyte, normalizeMatchKey(analyte.analyteCode), '');
  const best = [enScore, arScore, codeScore].sort((a, b) => b.score - a.score)[0];

  if (best.score > 0 && normGroup) {
    const groupBoost = scoreNameSimilarity(
      normGroup,
      normalizeMatchKey(item.nameEn),
      normalizeMatchKey(item.shortCode)
    );
    if (groupBoost.score >= 0.85) {
      return { score: Math.min(1, Number((best.score + 0.05).toFixed(3))), strategy: best.strategy };
    }
  }
  return best;
}

/**
 * Resolves extracted commercial lab labels against dynamic MariaDB catalog items & aliases.
 * Preserves explicit ambiguity when top candidates tie within the ambiguity margin.
 */
export function resolveCatalogCandidates(params: {
  readonly rawTestGroupName: string | null | undefined;
  readonly rawAnalyteName: string;
  readonly catalog: readonly InvestigationCatalogItem[];
  readonly aliases: readonly InvestigationAlias[];
}): CatalogMatchResolution {
  const normAnalyte = normalizeMatchKey(params.rawAnalyteName);
  const normGroup = normalizeMatchKey(params.rawTestGroupName);
  const candidatesMap = new Map<string, CatalogCandidateMatch>();

  const aliasHit = findAliasCandidate(normAnalyte, params.catalog, params.aliases);
  if (aliasHit) {
    candidatesMap.set(`${aliasHit.catalogItemId}:${aliasHit.analyteCode}`, aliasHit);
  }

  for (const item of params.catalog) {
    if (!item.isActive) continue;
    const match = scoreCatalogItem(normAnalyte, normGroup, item);
    if (!match) continue;
    const key = `${match.catalogItemId}:${match.analyteCode}`;
    const existing = candidatesMap.get(key);
    if (!existing || match.score > existing.score) {
      candidatesMap.set(key, match);
    }
  }

  const sorted = Array.from(candidatesMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, INVESTIGATIONS_CONFIG.matching.maxCandidateMatches);

  if (sorted.length === 0) {
    return {
      mappingStatus: 'unmapped',
      matchedCatalogItemId: null,
      matchedAnalyteCode: null,
      confidenceScore: 0,
      candidateCatalogIds: [],
      candidates: [],
    };
  }

  const top = sorted[0];
  const second = sorted[1];
  const isAmbiguousTie =
    second !== undefined &&
    top.score - second.score <= INVESTIGATIONS_CONFIG.matching.ambiguityGapThreshold &&
    top.catalogItemId !== second.catalogItemId;

  if (isAmbiguousTie || top.score < INVESTIGATIONS_CONFIG.matching.autoMatchConfidenceThreshold) {
    return {
      mappingStatus: isAmbiguousTie ? 'ambiguous' : 'unmapped',
      matchedCatalogItemId: null,
      matchedAnalyteCode: null,
      confidenceScore: top.score,
      candidateCatalogIds: sorted.map((c) => c.catalogItemId),
      candidates: sorted,
    };
  }

  return {
    mappingStatus: 'mapped_auto',
    matchedCatalogItemId: top.catalogItemId,
    matchedAnalyteCode: top.analyteCode,
    confidenceScore: top.score,
    candidateCatalogIds: sorted.map((c) => c.catalogItemId),
    candidates: sorted,
  };
}
