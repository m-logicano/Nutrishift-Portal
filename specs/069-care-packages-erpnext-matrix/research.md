# Research & Technical Decisions: Dynamic ERPNext Care Packages Pricing Matrix

**Branch**: `069-care-packages-erpnext-matrix` | **Date**: 2026-11-15

---

## 1. Storage Location of Multi-Duration Pricing Matrix in ERPNext

### Decision
Store the multi-duration pricing and promotional matrix in the existing `Item.page_content` JSON custom field on each of the 4 clinical care package items in ERPNext:
- `prod_VGuLgXBRxzwktA`: باقة الأساس (Basic Care Plan)
- `prod_VGuLgsySQx2YWO`: باقة الرعاية الشاملة 🌟 (Comprehensive Care Plan)
- `prod_VGuLKzWMT9TVVE`: باقة المتابعة المكثفة (Intensive Care Plan)
- `prod_VGuLP2wWqCwfU4`: باقة VIP النخبة (VIP Elite Concierge)

The schema stored in `page_content` includes:
```json
{
  "pricing_matrix": {
    "1":  { "EGP": 598,  "SAR": 198, "AED": 132, "USD": 33  },
    "3":  { "EGP": 899,  "SAR": 299, "AED": 199, "USD": 49  },
    "6":  { "EGP": 1599, "SAR": 599, "AED": 349, "USD": 89,  "badge_ar": "توفير إضافي", "badge_en": "Extra Savings" },
    "12": { "EGP": 2699, "SAR": 999, "AED": 599, "USD": 159, "badge_ar": "أفضل قيمة",  "badge_en": "Best Value" }
  },
  "original_monthly_rate_usd": 33,
  "clinical_features_ar": [ ... ],
  "clinical_features_en": [ ... ]
}
```

### Rationale
- `page_content` is an official custom field of type `JSON` already active in our ERPNext instance on the `Item` DocType.
- It is the exact Single Source of Truth (SSOT) pattern established in NutriShift for digital products and website synchronization.
- When pricing or duration offers change in ERPNext, both `Nutrishift-Portal` and `Nutrishift-Business-Website` automatically receive the updates via API with zero code deployment or schema migrations.

### Alternatives Considered
- **Standard `Item Price` records with UOM**: Creating UOMs for `3 Months`, `6 Months`, `12 Months` requires 64 separate `Item Price` rows in MariaDB (4 items × 4 durations × 4 currencies) and clutters standard billing selectors.
- **Dedicated Custom DocType**: Creating a new Frappe DocType requires Frappe bench access and structural migrations, violating the non-destructive vendor integration principle (Constitution Principle IV).
- **Hardcoding in TypeScript config**: Violates Constitution Principle II (No Hardcoded Values) and prevents ERPNext from acting as the live SSOT.

---

## 2. 1-Month Base Rates Validation & Financial Integrity

### Decision
The service layer (`getPortalCarePackages`) fetches both the `Item` documents (with `page_content`) AND the official `Item Price` records from ERPNext. It cross-validates that the 1-month rates in the pricing matrix match ERPNext `Item Price` (`Standard Selling` [EGP], `Standard Selling SAR`, `Standard Selling AED`, `Standard Selling USD`).

### Rationale
- Guarantees financial reconciliation: any invoice generated in ERPNext against `prod_VGuL...` at 1-month matches the standard rate in the ERPNext ledger.
- Fails loud with actionable error messages if ERPNext master data has drifted or if rates are missing.

### Alternatives Considered
- Relying exclusively on `page_content` without querying `Item Price`: Leaves accounting ledger disconnected from marketing display.

---

## 3. Duration Selector UI Design Parity

### Decision
Implement the duration selector using the exact design language from `Nutrishift-Business-Website`:
- Container: `bg-gray-100 p-1.5 rounded-full inline-flex relative shadow-inner border border-gray-200 min-w-max`.
- Active Pill: Dark forest green `bg-[#1C3B2B] text-white shadow-sm`.
- 6-Month Badge: `bg-red-100 text-red-600 px-2 py-0.5 rounded-full text-[10px] font-extrabold mr-1` (`توفير إضافي`).
- 12-Month Badge: `bg-[#C59B48] text-white px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-sm mr-1` (`أفضل قيمة`).
- Card Prices: For duration > 1, show total bundle price, strike-through original rate, discount pill (`خصم X%`), and monthly equivalent (`حوالي X ج.م / شهر`).

### Rationale
- Meets user requirement: *"same design used in Nutrishift-Business-Website"*.
- Clearly communicates value proposition and savings to patients.

---

## 4. Payment Flow & Concierge Routing ("Same Payment")

### Decision
Unify the "اشترك في الباقة" button action based on currency:
1. **Currency == EGP (Egypt)**:
   - Opens `ManualPaymentModal` configured with the selected package, duration, and total EGP amount.
   - Provides account numbers for InstaPay (`nutrishift@instapay`) and Vodafone Cash (`01000000000`) with one-click copy.
   - Provides "تأكيد عبر واتساب" button with a pre-filled WhatsApp message containing:
     `الباقة: [اسم الباقة] | مدة الاشتراك: [المدة] | التكلفة: [المبلغ] ج.م | طريقة الدفع: [إنستاباي/فودافون كاش]`
2. **Currency != EGP (SAR, AED, USD - GCC & Global)**:
   - Initiates online checkout (Stripe) or opens direct concierge WhatsApp subscription link with the exact pre-filled order details in the active currency.

### Rationale
- Accommodates Egyptian banking and payment habits while providing smooth automated checkouts for Gulf and international clients.
