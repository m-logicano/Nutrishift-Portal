import 'server-only';
import { z } from 'zod';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { CatalogError, ConflictError } from '@/lib/errors';
import { CATALOG_CACHE_TAGS } from '@/config/cache-tags';
import { CATALOG_CONFIG } from '@/config/catalog';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import {
  ServiceDiscountRuleSchema,
  type SaveServiceDiscountInput,
  type ServiceDiscountRule,
} from '../domain/discount.types';
import type { ServiceDiscountPort } from '../domain/service-discount.port';

const ERPPricingRuleJoinRowSchema = z.object({
  name: z.string().min(1),
  title: z.string().optional().nullable(),
  selling: z.union([z.number(), z.boolean()]).optional().nullable(),
  apply_on: z.string().optional().nullable(),
  price_or_product_discount: z.string().optional().nullable(),
  rate_or_discount: z.string().optional().nullable(),
  discount_percentage: z.number().optional().nullable(),
  discount_amount: z.number().optional().nullable(),
  valid_from: z.string().optional().nullable(),
  valid_upto: z.string().optional().nullable(),
  priority: z.union([z.string(), z.number()]).optional().nullable(),
  disable: z.union([z.number(), z.boolean()]).optional().nullable(),
  currency: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  modified: z.string().optional().nullable(),
  item_code: z.string().optional().nullable(),
});

type ERPPricingRuleJoinRow = z.infer<typeof ERPPricingRuleJoinRowSchema>;

const ERPPricingRuleDocSchema = ERPPricingRuleJoinRowSchema.extend({
  items: z
    .array(
      z.object({
        item_code: z.string().optional().nullable(),
      })
    )
    .optional()
    .nullable(),
});

type ERPPricingRuleDoc = z.infer<typeof ERPPricingRuleDocSchema>;

const PRICING_RULE_LIST_FIELDS = [
  'name',
  'title',
  'selling',
  'apply_on',
  'price_or_product_discount',
  'rate_or_discount',
  'discount_percentage',
  'discount_amount',
  'valid_from',
  'valid_upto',
  'priority',
  'disable',
  'currency',
  'company',
  'modified',
  '`tabPricing Rule Item Code`.item_code',
] as const;

function parsePriority(raw: string | number | null | undefined): number {
  const num = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? '').trim(), 10);
  if (!Number.isInteger(num)) {
    return CATALOG_CONFIG.discounts.defaultPriority;
  }
  return Math.min(
    CATALOG_CONFIG.discounts.maxPriority,
    Math.max(CATALOG_CONFIG.discounts.minPriority, num)
  );
}

function isSupportedCurrency(currency: string | null | undefined): currency is 'EGP' | 'USD' {
  if (!currency) return false;
  return (CATALOG_CONFIG.discounts.supportedCurrencies as readonly string[]).includes(currency);
}

function isRuleMatchingCompany(
  ruleCompany: string | null | undefined,
  activeCompany: string
): boolean {
  const trimmed = ruleCompany?.trim();
  if (!trimmed) return true;
  return trimmed === activeCompany;
}

function mapDiscountValue(
  row: Pick<ERPPricingRuleJoinRow, 'rate_or_discount' | 'discount_percentage' | 'discount_amount'>
): { kind: 'percent' | 'fixed'; value: number } | null {
  if (row.rate_or_discount === 'Discount Percentage') {
    const pct = Number(row.discount_percentage ?? 0);
    return pct > 0 && pct <= CATALOG_CONFIG.discounts.maxPercent
      ? { kind: 'percent', value: pct }
      : null;
  }
  if (row.rate_or_discount === 'Discount Amount') {
    const amt = Number(row.discount_amount ?? 0);
    return amt > 0 ? { kind: 'fixed', value: amt } : null;
  }
  return null;
}

function normalizeRuleRows(
  rows: ERPPricingRuleJoinRow[],
  activeCompany: string
): ServiceDiscountRule[] {
  const grouped = new Map<string, { meta: ERPPricingRuleJoinRow; itemCodes: Set<string> }>();

  for (const row of rows) {
    if (!isRuleMatchingCompany(row.company, activeCompany)) continue;
    if (!row.valid_from || !row.valid_upto) continue;
    if (!isSupportedCurrency(row.currency)) continue;
    if (!mapDiscountValue(row)) continue;

    let entry = grouped.get(row.name);
    if (!entry) {
      entry = { meta: row, itemCodes: new Set<string>() };
      grouped.set(row.name, entry);
    }
    const code = row.item_code?.trim();
    if (code) entry.itemCodes.add(code);
  }

  const rules: ServiceDiscountRule[] = [];
  for (const { meta, itemCodes } of grouped.values()) {
    const discount = mapDiscountValue(meta);
    if (!discount || itemCodes.size === 0 || !meta.valid_from || !meta.valid_upto) continue;
    if (!isSupportedCurrency(meta.currency)) continue;

    rules.push(
      ServiceDiscountRuleSchema.parse({
        id: meta.name,
        title: (meta.title || meta.name).trim(),
        service_codes: Array.from(itemCodes),
        discount,
        currency: meta.currency,
        valid_from: meta.valid_from.slice(0, 10),
        valid_upto: meta.valid_upto.slice(0, 10),
        priority: parsePriority(meta.priority),
        is_active: !meta.disable,
        modified: meta.modified || undefined,
      })
    );
  }

  return rules;
}

function normalizeRuleDoc(doc: ERPPricingRuleDoc): ServiceDiscountRule | null {
  if (!doc.valid_from || !doc.valid_upto || !isSupportedCurrency(doc.currency)) return null;
  const discount = mapDiscountValue(doc);
  if (!discount) return null;

  const itemCodes = Array.from(
    new Set((doc.items || []).map((i) => i.item_code?.trim() || '').filter(Boolean))
  );
  if (itemCodes.length === 0) return null;

  return ServiceDiscountRuleSchema.parse({
    id: doc.name,
    title: (doc.title || doc.name).trim(),
    service_codes: itemCodes,
    discount,
    currency: doc.currency,
    valid_from: doc.valid_from.slice(0, 10),
    valid_upto: doc.valid_upto.slice(0, 10),
    priority: parsePriority(doc.priority),
    is_active: !doc.disable,
    modified: doc.modified || undefined,
  });
}

function buildERPNextPayload(
  input: SaveServiceDiscountInput,
  companyName: string
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    title: input.title,
    selling: 1,
    buying: 0,
    apply_on: 'Item Code',
    price_or_product_discount: 'Price',
    rate_or_discount:
      input.discount.kind === 'percent' ? 'Discount Percentage' : 'Discount Amount',
    discount_percentage: input.discount.kind === 'percent' ? input.discount.value : 0,
    discount_amount: input.discount.kind === 'fixed' ? input.discount.value : 0,
    valid_from: input.valid_from,
    valid_upto: input.valid_upto,
    priority: String(input.priority),
    disable: input.is_active ? 0 : 1,
    currency: input.currency,
    company: companyName,
    items: input.service_codes.map((item_code) => ({ item_code })),
  };

  if (input.modified) {
    payload.modified = input.modified;
  }

  return payload;
}

function isTimestampMismatch(err: unknown): boolean {
  if (!(err instanceof ERPNextApiError)) return false;
  if (err.status === 409) return true;
  if (err.status === 417 && /TimestampMismatch|modified after you have opened/i.test(err.message)) {
    return true;
  }
  return false;
}

function wrapGatewayError(operation: string, targetId: string, err: unknown): never {
  if (err instanceof ConflictError || err instanceof CatalogError) {
    throw err;
  }
  if (isTimestampMismatch(err)) {
    throw new ConflictError(
      `[PricingRule] Concurrent modification detected during ${operation} on '${targetId}'.`
    );
  }
  const msg = err instanceof Error ? err.message : String(err);
  throw new CatalogError(targetId, `[PricingRule:${operation}] ${msg}`);
}

/**
 * ERPNext adapter implementing ServiceDiscountPort using native `Pricing Rule` DocType.
 * Uses a single child-table join query on list reads and optimistic locking on updates.
 */
export class ERPNextPricingRuleGateway implements ServiceDiscountPort {
  async listRules(): Promise<ServiceDiscountRule[]> {
    try {
      const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
      const filters = JSON.stringify([
        ['selling', '=', 1],
        ['apply_on', '=', 'Item Code'],
        ['price_or_product_discount', '=', 'Price'],
      ]);
      const fields = JSON.stringify(PRICING_RULE_LIST_FIELDS);
      const endpoint =
        `/api/resource/Pricing%20Rule?filters=${encodeURIComponent(filters)}` +
        `&fields=${encodeURIComponent(fields)}` +
        `&order_by=modified%20desc` +
        `&limit_page_length=${CATALOG_CONFIG.discounts.batchQueryLimit}`;

      const rows = await erpnext.get<ERPPricingRuleJoinRow[]>(
        endpoint,
        z.array(ERPPricingRuleJoinRowSchema),
        {
          revalidate: CATALOG_CONFIG.cacheTtlSeconds.discounts,
          tags: [CATALOG_CACHE_TAGS.discounts],
        }
      );

      return normalizeRuleRows(rows || [], companyProfile.companyName);
    } catch (err) {
      wrapGatewayError('listRules', 'all', err);
    }
  }

  async getRuleById(id: string): Promise<ServiceDiscountRule | null> {
    try {
      const doc = await erpnext.get<ERPPricingRuleDoc>(
        `/api/resource/Pricing%20Rule/${encodeURIComponent(id)}`,
        ERPPricingRuleDocSchema,
        { revalidate: 0 }
      );
      return normalizeRuleDoc(doc);
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        return null;
      }
      wrapGatewayError('getRuleById', id, err);
    }
  }

  async saveRule(input: SaveServiceDiscountInput): Promise<ServiceDiscountRule> {
    const targetId = input.id || 'new';
    try {
      const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
      const payload = buildERPNextPayload(input, companyProfile.companyName);

      const savedDoc = input.id
        ? await erpnext.put<ERPPricingRuleDoc>(
            `/api/resource/Pricing%20Rule/${encodeURIComponent(input.id)}`,
            ERPPricingRuleDocSchema,
            payload
          )
        : await erpnext.post<ERPPricingRuleDoc>(
            '/api/resource/Pricing%20Rule',
            ERPPricingRuleDocSchema,
            payload
          );

      const normalized = normalizeRuleDoc(savedDoc);
      if (!normalized) {
        throw new CatalogError(
          savedDoc.name,
          'Saved ERPNext Pricing Rule failed domain normalization.'
        );
      }
      return normalized;
    } catch (err) {
      wrapGatewayError('saveRule', targetId, err);
    }
  }

  async setRuleActive(
    id: string,
    isActive: boolean,
    expectedModified?: string
  ): Promise<ServiceDiscountRule> {
    try {
      const payload: Record<string, unknown> = { disable: isActive ? 0 : 1 };
      if (expectedModified) {
        payload.modified = expectedModified;
      }
      const savedDoc = await erpnext.put<ERPPricingRuleDoc>(
        `/api/resource/Pricing%20Rule/${encodeURIComponent(id)}`,
        ERPPricingRuleDocSchema,
        payload
      );
      const normalized = normalizeRuleDoc(savedDoc);
      if (!normalized) {
        throw new CatalogError(id, 'Updated Pricing Rule failed domain normalization.');
      }
      return normalized;
    } catch (err) {
      wrapGatewayError('setRuleActive', id, err);
    }
  }

  async deleteRule(id: string): Promise<void> {
    try {
      await erpnext.delete(`/api/resource/Pricing%20Rule/${encodeURIComponent(id)}`, z.unknown());
    } catch (err) {
      wrapGatewayError('deleteRule', id, err);
    }
  }
}

export const erpnextPricingRuleGateway: ServiceDiscountPort = new ERPNextPricingRuleGateway();
