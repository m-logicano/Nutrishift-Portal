# Feature Specification: Dynamic ERPNext Care Packages Pricing Matrix, Multi-Duration & Checkout

**Feature Branch**: `069-care-packages-erpnext-matrix`  
**Created**: 2026-11-15  
**Status**: Ready for Planning  
**Input**: Store multi-duration package pricing and discount matrix in ERPNext Item doctype (`page_content`), eliminate hardcoded package prices in Portal, implement the 1/3/6/12 month duration selector with discount badges matching Nutrishift-Business-Website, and unify the payment flow (Manual Payment Modal for EGP + Online/WhatsApp for SAR/AED/USD).

---

## User Scenarios & Testing

### User Story 1 - Dynamic ERPNext Packages Master Data & SSOT (Priority: P1)

The clinical care packages and their multi-duration pricing must not be hardcoded in frontend code. The system dynamically queries ERPNext master records (`Item` and `Item Price`) for the 4 official clinical care packages:
1. `prod_VGuLgXBRxzwktA`: باقة الأساس (Basic Care Plan)
2. `prod_VGuLgsySQx2YWO`: باقة الرعاية الشاملة 🌟 (Comprehensive Care Plan - Most Popular)
3. `prod_VGuLKzWMT9TVVE`: باقة المتابعة المكثفة (Intensive Care Plan)
4. `prod_VGuLP2wWqCwfU4`: باقة VIP النخبة (VIP Elite Concierge)

The 1-month baseline prices are verified against ERPNext `Item Price` records (`Standard Selling` [EGP], `Standard Selling SAR`, `Standard Selling AED`, `Standard Selling USD`), and the multi-month pricing matrix (1, 3, 6, 12 months) and promotional metadata are stored in and parsed from ERPNext `Item.page_content`.

- **Why this priority**: Solves the core architectural bug: hardcoded and incorrect prices in Portal, restoring ERPNext as the Single Source of Truth (SSOT) shared with `Nutrishift-Business-Website`.
- **Independent Test**: Query `getPortalCarePackages()` on the server; verify all 4 packages return verified live prices from ERPNext without any hardcoded fallback rates.

#### Acceptance Scenarios:
1. **Given** the Portal home page loads, **When** server-side fetching executes, **Then** all 4 packages are loaded from ERPNext with correct rates (Basic: 598 EGP / 198 SAR / 132 AED / $33 USD; Comprehensive: 1,132 EGP / 332 SAR / 266 AED / $66 USD; Intensive: 1,798 EGP / 398 SAR / 398 AED / $100 USD; VIP: 4,132 EGP / 998 SAR / 998 AED / $266 USD).
2. **Given** an Item doc in ERPNext has its pricing matrix updated, **When** cache revalidation occurs, **Then** the Portal reflects the updated pricing automatically without code changes.

---

### User Story 2 - Multi-Duration Selector with Savings Badges (Priority: P1)

Above the package cards in `UnifiedPortalApp.tsx`, a pill selector allows patients to switch between 4 subscription durations with the exact design used in `Nutrishift-Business-Website`:
- **شهر واحد** (1 Month)
- **3 شهور** (3 Months)
- **6 شهور** with red badge **توفير إضافي** (6 Months – Extra Savings)
- **12 شهر** with gold badge **أفضل قيمة** (12 Months – Best Value)

When a duration is clicked:
1. The cards smoothly update to display the total package price for that duration in the active currency.
2. If duration > 1 month, an original strike-through baseline price and a discount pill (`خصم X%`) are displayed.
3. An ochre badge displays the monthly equivalent rate (`حوالي X ج.م / شهر`).

- **Why this priority**: Matches user expectations and provides feature parity with the official NutriShift business website.
- **Independent Test**: Toggle between 1m, 3m, 6m, and 12m; verify price totals, strike-through amounts, and discount pills update accurately across all cards.

#### Acceptance Scenarios:
1. **Given** duration is 1 month, **When** viewing Comprehensive package in EGP, **Then** total is `1,132 ج.م`, with no strike-through or monthly sub-badge.
2. **Given** duration is changed to 3 months, **When** viewing Comprehensive package in EGP, **Then** total is `1,699 ج.م`, strike-through displays undiscounted baseline, discount badge shows percentage savings, and pill displays `حوالي 566 ج.م / شهر`.
3. **Given** duration is 6 months, **Then** badge displays `توفير إضافي`. Given duration is 12 months, **Then** badge displays `أفضل قيمة`.

---

### User Story 3 - Multi-Currency Selector & Dynamic Price Display (Priority: P1)

The currency selector pills (`ج.م (EGP)`, `ر.س (SAR)`, `د.إ (AED)`, `$ (USD)`) instantly update package prices, strike-through amounts, and monthly equivalents without page reload or extra network latency.

- **Why this priority**: NutriShift serves patients across Egypt, Saudi Arabia, UAE, and international markets.
- **Independent Test**: Select SAR; verify prices update to 198, 332, 398, 998 SAR for 1m, and multi-month rates reflect SAR price matrix.

#### Acceptance Scenarios:
1. **Given** active currency is SAR, **When** viewing Basic package at 1 month, **Then** price displays `198 ر.س`.
2. **Given** active currency is USD, **When** viewing Comprehensive package at 12 months, **Then** price displays `$299` with `حوالي $24 / شهر`.

---

### User Story 4 - Unified Checkout & Payment Flow (Priority: P2)

Clicking "اشترك في الباقة" (Subscribe) initiates the appropriate payment journey depending on the selected currency:
1. **For EGP (Egypt)**:
   - Opens the `ManualPaymentModal` pre-populated with the chosen package, duration, and exact total amount.
   - Displays official InstaPay (`nutrishift@instapay`) and Vodafone Cash (`01000000000`) account numbers with one-click copy.
   - Provides a direct "تأكيد عبر واتساب" button with a pre-formatted message including package name, duration, cost in EGP, and customer phone/email.
2. **For SAR / AED / USD (GCC & Global)**:
   - Initiates online Stripe checkout or opens a concierge WhatsApp subscription link pre-filled with the exact package, duration, and converted currency amount.

- **Why this priority**: Guarantees seamless conversion for Egyptian local transfers and international online payments alike.
- **Independent Test**: Click "اشترك في الباقة" while EGP is active; verify Manual Payment Modal opens with correct duration and total price.

---

## Edge Cases

1. **ERPNext Rate Missing or Unreachable**:
   - `getPortalCarePackages` uses Next.js fetch caching (`tags: ['care-packages', 'doctype-item-price']`, revalidate: 300). If ERPNext fails completely, it fails loud with structured server logs rather than rendering broken zero prices.
2. **Custom / Invalid Currency**:
   - Safely defaults to `EGP` or `SAR` if an unrecognized currency string is encountered.
3. **Prorated Plan Upgrades**:
   - Existing patients with active subscriptions can use `PlanUpgradeDrawer` for prorated upgrades based on the canonical ERPNext rates.

---

## Functional Requirements

- **FR-001**: System MUST store the multi-duration pricing matrix (1, 3, 6, 12 months) and package metadata in ERPNext `Item.page_content` as the canonical SSOT.
- **FR-002**: System MUST fetch and validate the 4 care package items and their 1-month rates from ERPNext `Item` and `Item Price` DocTypes via `getPortalCarePackages()`.
- **FR-003**: System MUST NOT hardcode prices, fake package IDs (`pkg1`–`pkg4`), or fictitious names in `UnifiedPortalApp.tsx`.
- **FR-004**: System MUST render a 4-state duration selector (`1`, `3`, `6`, `12` months) with savings badges (`توفير إضافي`, `أفضل قيمة`).
- **FR-005**: System MUST compute and display strike-through original prices, percentage discounts, and monthly equivalents dynamically for multi-month durations.
- **FR-006**: System MUST support instant currency switching across `EGP`, `SAR`, `AED`, and `USD`.
- **FR-007**: System MUST provide the same payment mechanisms as `Nutrishift-Business-Website` (Manual Payment Modal for EGP; Stripe / WhatsApp for GCC & Global).
