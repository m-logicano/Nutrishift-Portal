import { describe, it, expect } from 'vitest';
import {
  StoreProductItemSchema,
  PublicStoreProductSchema,
  PurchasedDigitalProductSchema,
} from '@/lib/erpnext/types';

describe('Store Products Schemas', () => {
  const mockERPProduct = {
    name: 'prod_ideal-weight-secrets',
    item_code: 'prod_ideal-weight-secrets',
    item_name: 'Ideal Weight Secrets',
    item_group: 'Products',
    marketing_title_ar: 'كتيب 49 سراً للوزن المثالي',
    marketing_subtitle_ar: '49 سراً وحيلة عملية للوصول لوزنك المثالي بدون حرمان',
    highlights_ar: 'قواعد التثبيت\nبدائل وجبات المطاعم\nحلول ثبات الوزن',
    description: 'دليل عملي شامل',
    cover_image_url: 'https://erpn.nutri-shift.com/files/cover.jpg',
    digital_file_url: 'https://erpn.nutri-shift.com/files/secrets-egyptian-male.html',
    digital_files: JSON.stringify({
      base: 'secrets-baseVersion.html',
      'egyptian-male': 'secrets-egyptian-male.html',
      'egyptian-female': 'secrets-egyptian-female.html',
      'saudi-male': 'secrets-saudi-male.html',
      'saudi-female': 'secrets-saudi-female.html',
      pdf: 'secrets-guide.pdf',
    }),
    item_slug: 'ideal-weight-secrets-no-diet',
    standard_rate_egp: 199,
    standard_rate_sar: 15,
    standard_rate_usd: 4,
  };

  it('validates a complete ERPNext product doc', () => {
    const parsed = StoreProductItemSchema.parse(mockERPProduct);
    expect(parsed.item_code).toBe('prod_ideal-weight-secrets');
    expect(parsed.digital_file_url).toBe('https://erpn.nutri-shift.com/files/secrets-egyptian-male.html');
  });

  it('validates a public store product schema and ensures no private file URLs are exposed', () => {
    const publicProd = PublicStoreProductSchema.parse({
      id: mockERPProduct.name,
      itemCode: mockERPProduct.item_code,
      itemSlug: mockERPProduct.item_slug,
      title: mockERPProduct.marketing_title_ar,
      sub: mockERPProduct.marketing_subtitle_ar,
      type: 'دليل رقمي تفاعلي',
      bestseller: true,
      coverImageUrl: mockERPProduct.cover_image_url,
      highlights: ['قواعد التثبيت', 'بدائل وجبات المطاعم'],
      prices: {
        EGP: { current: '199 ج.م', original: '1,000 ج.م', save: 'وفر 80%' },
        SAR: { current: '15 ر.س', original: '75 ر.س', save: 'وفر 80%' },
        AED: { current: '15 د.إ', original: '75 د.إ', save: 'وفر 80%' },
        USD: { current: '$4', original: '$20', save: 'Save 80%' },
      },
      officialUrl: `https://nutri-shift.com/products/${mockERPProduct.item_slug}`,
      waText: `مرحباً نيوتري شيفت، أريد طلب ${mockERPProduct.marketing_title_ar}`,
    });

    expect(publicProd.itemCode).toBe('prod_ideal-weight-secrets');
    // Ensure public store product has NO digital_file_url property
    expect((publicProd as Record<string, unknown>).digital_file_url).toBeUndefined();
    expect((publicProd as Record<string, unknown>).digital_files).toBeUndefined();
  });

  it('validates purchased digital product schema with secure action metadata', () => {
    const purchased = PurchasedDigitalProductSchema.parse({
      id: mockERPProduct.name,
      itemCode: mockERPProduct.item_code,
      itemSlug: mockERPProduct.item_slug,
      title: mockERPProduct.marketing_title_ar,
      sub: mockERPProduct.marketing_subtitle_ar,
      coverImageUrl: mockERPProduct.cover_image_url,
      purchaseDate: '2026-10-25',
      accessType: 'purchased',
      format: 'html_interactive',
    });

    expect(purchased.itemCode).toBe('prod_ideal-weight-secrets');
    expect(purchased.accessType).toBe('purchased');
  });
});
