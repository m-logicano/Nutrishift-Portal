# Interface Contracts: Financial Hub Nested Routes

**Feature**: `005-financial-hub-nested-routes`  
**Date**: 2026-11-02  

---

## 1. Sub-Navigation Component Contract

```typescript
// src/components/admin/financial/FinancialSubNav.tsx
export interface SubNavItem {
  href: string;
  label: string;
  badge?: number | string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface FinancialSubNavProps {
  currentPath: string;
  items: SubNavItem[];
}
```

## 2. Shared Financial Layout Contract

```typescript
// src/app/admin/financial/layout.tsx
export interface FinancialLayoutProps {
  children: React.ReactNode;
}
```

The layout renders:
1. Executive Header (with clinic branch badge, quick-action trigger for new payments).
2. `FinancialSubNav` with Next.js standard `<Link href="...">` tags.
3. Active sub-route `{children}` wrapped in `<Suspense fallback={<FinancialRouteSkeleton />}>`.
4. Global modal dialogs (`RecordPaymentDialog`, `ReceiptPrintModal`, `IssueRefundDialog`) wired to route action query params or global modal handlers.

## 3. Sidebar Navigation Item Contract

In `src/components/admin/AdminSidebar.tsx`:
```typescript
{
  href: '/admin/financial',
  label: 'مركز الإيرادات والخزينة',
  icon: Receipt,
  color: 'text-purple-600',
  subItems: [
    { href: '/admin/financial/invoices', label: 'سجل الفواتير' },
    { href: '/admin/financial/payments', label: 'سجل المقبوضات' },
    { href: '/admin/financial/refunds', label: 'المرتجعات' },
    { href: '/admin/financial/closeout', label: 'تقفيل الوردية' },
    { href: '/admin/financial/insurance', label: 'التأمين الطبي' },
    { href: '/admin/financial/accruals', label: 'مستحقات الأطباء' },
  ],
}
```
No more `?tab=` query strings in sidebar navigation links.
