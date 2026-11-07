# Data Model: Reception Booking UI Refinement

**Feature**: `027-reception-booking-ui-refinement`  
**Date**: 2026-11-06  

---

## 1. UI Component State Models

### 1.1 Add-ons Accordion & Discovery State (`QuickBookingForm`)

```typescript
export interface AddonsAccordionState {
  /**
   * Whether the Add-ons accordion panel is expanded or collapsed.
   * Default: false (closed)
   */
  isOpen: boolean;

  /**
   * Real-time search query for filtering add-on catalog items by name.
   * Default: ''
   */
  searchQuery: string;

  /**
   * Category filter for available add-on catalog items.
   * Default: 'all'
   */
  categoryFilter: 'all' | 'consultation' | 'follow_up' | 'package_session';

  /**
   * Array of catalog item IDs currently selected as add-ons.
   */
  selectedAddonIds: string[];
}
```

### 1.2 Financial Quick Preset Models (`FinancialPaymentControl`)

```typescript
export interface PaymentPresetOption {
  id: 'full' | 'p75' | 'p50' | 'p25' | 'zero';
  label: string;
  fraction: number;
  calculateAmount: (netAmount: number) => number;
}

export const PAYMENT_PRESET_OPTIONS: readonly PaymentPresetOption[] = [
  {
    id: 'full',
    label: 'كامل المبلغ',
    fraction: 1.0,
    calculateAmount: (net) => net,
  },
  {
    id: 'p75',
    label: '75%',
    fraction: 0.75,
    calculateAmount: (net) => Math.round(net * 0.75),
  },
  {
    id: 'p50',
    label: 'النصف',
    fraction: 0.5,
    calculateAmount: (net) => Math.round(net / 2),
  },
  {
    id: 'p25',
    label: '25%',
    fraction: 0.25,
    calculateAmount: (net) => Math.round(net * 0.25),
  },
  {
    id: 'zero',
    label: 'تصفير (0 ج.م)',
    fraction: 0,
    calculateAmount: () => 0,
  },
] as const;
```

---

## 2. Invariant Rules & Validation

1. **Non-Duplication of Primary Service**:
   An add-on cannot be the same item as `selectedCatalogItemId`. The list of available add-ons is strictly:
   ```typescript
   catalogItems.filter((i) => i.id !== selectedCatalogItemId && i.is_active);
   ```

2. **Non-Negative Monetary Bounds**:
   Preset calculations must always produce integers $\ge 0$ and $\le netAmount$.
   ```typescript
   Math.min(netAmount, Math.max(0, preset.calculateAmount(netAmount)));
   ```

3. **Additive Duration & Pricing**:
   Aggregate duration and gross fee calculation:
   ```typescript
   const totalDurationMinutes = primaryDuration + selectedAddonItems.reduce((acc, i) => acc + i.duration_minutes, 0);
   const effectiveFee = primaryFee + selectedAddonItems.reduce((acc, i) => acc + i.standard_rate_egp, 0);
   ```
