# Data Model: Dynamic ERPNext Care Packages & Multi-Duration Pricing

**Branch**: `069-care-packages-erpnext-matrix` | **Date**: 2026-11-15

---

## 1. Domain Entities & Schemas

### 1.1 Supported Currencies and Durations
```typescript
export const SUPPORTED_CURRENCIES = ['EGP', 'SAR', 'AED', 'USD'] as const;
export type SupportedCurrency = typeof SUPPORTED_CURRENCIES[number];

export const PACKAGE_DURATIONS = [1, 3, 6, 12] as const;
export type PackageDuration = typeof PACKAGE_DURATIONS[number];

export const PACKAGE_KEYS = ['basic', 'comprehensive', 'intensive', 'vip'] as const;
export type PackageKey = typeof PACKAGE_KEYS[number];
```

### 1.2 ERPNext `page_content` Pricing Matrix Schema
The structure stored inside `Item.page_content` on each package item in ERPNext:
```typescript
import { z } from 'zod';

export const DurationPricingRateSchema = z.object({
  EGP: z.number().positive(),
  SAR: z.number().positive(),
  AED: z.number().positive(),
  USD: z.number().positive(),
  badge_ar: z.string().optional(),
  badge_en: z.string().optional(),
});

export const ERPNextItemPageContentPricingSchema = z.object({
  pricing_matrix: z.record(
    z.enum(['1', '3', '6', '12']),
    DurationPricingRateSchema
  ),
  original_monthly_rate_usd: z.number().positive(),
  clinical_features_ar: z.array(z.string()).default([]),
  clinical_features_en: z.array(z.string()).default([]),
});

export type ERPNextItemPageContentPricing = z.infer<typeof ERPNextItemPageContentPricingSchema>;
```

### 1.3 Normalized Portal Package Entity
The domain model consumed by `UnifiedPortalApp`:
```typescript
export interface DurationPriceBreakdown {
  totalFormatted: string;      // e.g. "1,699 ج.م"
  totalRaw: number;            // e.g. 1699
  monthlyFormatted: string;    // e.g. "566 ج.م"
  monthlyRaw: number;          // e.g. 566
  originalFormatted?: string;  // e.g. "3,396 ج.م"
  originalRaw?: number;        // e.g. 3396
  discountPercent?: number;    // e.g. 50
  badge?: string;              // e.g. "توفير إضافي" or "أفضل قيمة"
}

export interface PortalCarePackage {
  id: string;                  // ERPNext Item Code: "prod_VGuLgXBRxzwktA"
  key: PackageKey;             // "basic" | "comprehensive" | "intensive" | "vip"
  title: string;               // e.g. "باقة الأساس" / "Basic Care Plan"
  subtitle: string;            // e.g. "لحياة صحية وتنسيق القوام"
  badge: string;               // e.g. "خطة شهرية مرنة" or "الأكثر طلباً 🌟"
  popular: boolean;            // true for Comprehensive Care
  features: string[];          // Clinical highlights
  durations: Record<PackageDuration, Record<SupportedCurrency, DurationPriceBreakdown>>;
}
```

---

## 2. Validation & Calculation Rules

1. **Undiscounted Baseline (Original Price)**:
   $$\text{Original Raw} = (\text{1-Month Rate}) \times \text{Duration}$$
2. **Discount Percentage**:
   $$\text{Discount \%} = \text{Round}\left(\frac{\text{Original Raw} - \text{Total Raw}}{\text{Original Raw}} \times 100\right)$$
   Only displayed if `Duration > 1` and `Discount % > 0`.
3. **Monthly Equivalent**:
   $$\text{Monthly Raw} = \text{Round}\left(\frac{\text{Total Raw}}{\text{Duration}}\right)$$
4. **Currency Formats**:
   - `EGP`: `${total.toLocaleString()} ج.م`
   - `SAR`: `${total.toLocaleString()} ر.س`
   - `AED`: `${total.toLocaleString()} د.إ`
   - `USD`: `$${total.toLocaleString()}`

---

## 3. State Transitions & UI State Machine

```
   ┌───────────────────────────────────────────────────────────────┐
   │ Initial State: Duration = 1 Month, Currency = Detected / User │
   └───────────────────────────────┬───────────────────────────────┘
                                   │
              ┌────────────────────┴───────────────────┐
              ▼                                        ▼
   ┌───────────────────────┐              ┌──────────────────────────┐
   │ Patient Changes       │              │ Patient Changes          │
   │ Duration (1/3/6/12)   │              │ Currency (EGP/SAR/AED/$) │
   └──────────┬────────────┘              └────────────┬─────────────┘
              │                                        │
              └────────────────────┬───────────────────┘
                                   │
                                   ▼
   ┌───────────────────────────────────────────────────────────────┐
   │ Recalculate Card UI:                                          │
   │ - Total price                                                 │
   │ - Strike-through original (if duration > 1)                   │
   │ - Discount % pill (if duration > 1)                           │
   │ - Monthly equivalent pill (if duration > 1)                   │
   │ - WhatsApp message template text                              │
   └───────────────────────────────┬───────────────────────────────┘
                                   │
                                   ▼
                     ┌───────────────────────────┐
                     │ Click "اشترك في الباقة"   │
                     └─────────────┬─────────────┘
                                   │
                   ┌───────────────┴───────────────┐
                   ▼                               ▼
       [Currency == 'EGP']              [Currency != 'EGP']
       Open Manual Payment Modal        Trigger Online Stripe Checkout
       (InstaPay/Vodafone + WhatsApp)   or Concierge WhatsApp Booking
```
