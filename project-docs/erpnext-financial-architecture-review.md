# ERPNext Financial Architecture Review & Setup Blueprint
**Company**: Nutrishift (`Nutrishift` / suffix `- NS`)  
**Base Currency**: Egyptian Pound (`EGP`)  
**Backend**: ERPNext v15 / Frappe Framework (`https://erpn.nutri-shift.com`)  
**Status**: Architecture Review & Configuration Plan  
**Target Domain**: Clinical Nutrition, Healthcare Appointments, Packages & Digital Products  

---

## Executive Summary & Direct Answer to Your Questions

### 1. "Shouldn't I have a system of accounts (Chart of Accounts)?"
**Yes, absolutely.** You cannot run a scalable, audit-proof clinic and digital nutrition business without a properly structured **Chart of Accounts (COA)**. 

Without a tailored Chart of Accounts:
- **Your P&L is blind**: You cannot distinguish revenue from in-clinic consultations vs. recurring nutrition packages vs. digital book sales vs. lab diagnostics.
- **Your Cash is unverified**: You cannot reconcile what physical cash is sitting in the reception drawer, what is pending in the POS card terminal, what arrived via InstaPay, or what sits in Vodafone Cash wallets.
- **Doctor splits are inaccurate**: You cannot accurately calculate and pay doctor/dietitian revenue splits and commissions.
- **Liabilities are hidden**: When a patient pays 3,000 EGP for a 3-month package upfront, treating all 3,000 EGP as immediate revenue inflates your profits today and blinds you to the unrendered sessions owed to patients tomorrow.

### 2. "How to record payments and invoices to have correct finance?"
In standard double-entry accounting and ERPNext:
1. **The Sales Invoice (`Sales Invoice`)** records **Revenue Recognition** (the service rendered or package contracted) and creates an enforceable debt on the patient/customer.
   $$\text{Debit: Accounts Receivable (1310 - Debtors)} \quad \longleftrightarrow \quad \text{Credit: Specific Revenue Account (4100s)}$$
2. **The Payment Entry (`Payment Entry`)** records **Cash Settlement** (the actual transfer of funds) against that specific invoice.
   $$\text{Debit: Cash Drawer / Bank / InstaPay / POS Clearing (1100s/1200s)} \quad \longleftrightarrow \quad \text{Credit: Accounts Receivable (1310 - Debtors)}$$

> [!IMPORTANT]
> **Cardinal Accounting Rule**: Never record standalone payments without an invoice, and never mark an invoice paid without a payment entry. Invoicing recognizes income; payment settles accounts receivable.

---

## 1. Live Audit Findings: Current State of Nutrishift ERPNext

We ran an automated inspection directly against the live production instance (`https://erpn.nutri-shift.com`). Here is the reality of the system:

```mermaid
flowchart TD
    subgraph Live ERPNext Status
        A["Company: Nutrishift (EGP)"] --> B["Chart of Accounts: Standard with Numbers (100 Accounts)"]
        A --> C["Healthcare DocTypes: Patient, Appointment, Practitioner (Installed)"]
        A --> D["Default Accounts: Cash (1110), Debtors (1310), Creditors (2110)"]
    end
    
    subgraph Critical Gaps Found
        E["Default Bank Account: NULL / UNDEFINED"] -.-> G["Payment Entry Failures"]
        F["Mode of Payment Mappings:
        - Cash: 1110 - Cash - NS (OK)
        - Stripe: Stripe Clearing - NS (OK)
        - InstaPay: EMPTY (No Account!)
        - Vodafone Cash: EMPTY (No Account!)
        - Credit Card POS: EMPTY (No Account!)
        - Wire Transfer: EMPTY (No Account!)"] -.-> G
        H["Income Accounts: Only Generic Sales (4110) & Digital Store"] -.-> I["No Clinic/Doctor/Package breakdown"]
        J["Transactions: 0 Sales Invoices, 0 Payment Entries"] -.-> K["Clean Slate (Perfect time to set up right)"]
    end
```

### Key Findings Breakdown

| Component | Current Live Status | Verdict / Risk | Action Required |
|:---|:---|:---|:---|
| **Company Defaults** | `default_bank_account` is **NULL** | ⚠️ High: Automated bank payment entries will throw validation errors | Set default operating bank account |
| **Modes of Payment** | `InstaPay`, `Vodafone Cash`, `Credit Card` have **empty accounts** | 🚨 Critical: Staff cannot record electronic or card payments | Create dedicated clearing accounts and map them in Mode of Payment |
| **Accounts Receivable** | `1310 - Debtors - NS` active | ✅ Healthy: Linked to Patient Customer profiles | Ready for use |
| **Income Accounts** | Only generic `4110 - Sales` and digital store `Product Revenue` | ⚠️ Moderate: Clinical consultations, revisits, and packages will mix together | Add granular clinical revenue accounts |
| **Deferred Revenue** | `2160 - Customer Advances` exists, but no unearned subscription account | ⚠️ Moderate: Multi-month package pre-payments distort monthly P&L | Add `2170 - Deferred Package Revenue` |
| **Doctor Expenses** | No practitioner commission accounts | ⚠️ Moderate: Doctor fee payouts will be miscategorized as generic expenses | Add `2115 - Accrued Doctor Fees` & `5120 - Doctor Commission Expense` |
| **Existing Data** | 0 Sales Invoices, 0 Payment Entries | 🌟 Excellent: No dirty legacy accounting records to migrate or clean up | Implement the architecture immediately |

---

## 2. Recommended Chart of Accounts (COA) Structure for Nutrishift

Below is the production-grade Chart of Accounts tailored for Nutrishift's dual model: **In-Clinic Medical Nutrition Therapy** + **Online Digital Subscriptions & Books**.

```
1000 - Application of Funds (Assets)
│
├── 1100 - Cash In Hand (Group)
│   ├── 1110 - Main Reception Cash Drawer - NS [Cash]
│   └── 1120 - Petty Cash Box - NS [Cash]
│
├── 1200 - Bank & Digital Clearing Accounts (Group)
│   ├── 1210 - CIB / QNB Operating Account - NS [Bank]
│   ├── 1220 - POS Card Clearing Account (Merchant Terminal) - NS [Bank]
│   ├── 1230 - InstaPay Clearing Account - NS [Bank]
│   ├── 1240 - Vodafone Cash Smart Wallet - NS [Bank]
│   └── 1250 - Stripe Clearing Account - NS [Bank] (Existing)
│
├── 1300 - Accounts Receivable (Group)
│   ├── 1310 - Debtors (Patients & Individual Clients) - NS [Receivable]
│   └── 1320 - Medical Insurance & Corporate Debtors - NS [Receivable]
│
└── 1400 - Stock & Inventory Assets (Group)
    ├── 1410 - Nutrition Supplements & Products In Hand - NS [Stock]
    └── 1420 - Printed Guides & Clinical Diagnostic Material - NS [Stock]

2000 - Source of Funds (Liabilities)
│
├── 2100 - Current Liabilities (Group)
│   ├── 2110 - Creditors (Suppliers & Vendors) - NS [Payable]
│   ├── 2115 - Doctor & Dietitian Accrued Fees Payable - NS [Payable]
│   ├── 2160 - Customer Advances (Unallocated Patient Deposits) - NS
│   └── 2170 - Deferred Nutrition Package Revenue (Unearned Revenue) - NS
│
└── 2300 - Duties and Taxes (Group)
    └── 2310 - VAT & Sales Tax Payable - NS [Tax]

3000 - Equity
│
├── 3100 - Capital Stock - NS [Equity]
└── 3400 - Retained Earnings - NS [Equity]

4000 - Income (Revenue)
│
├── 4100 - Clinical Healthcare Revenue (Group)
│   ├── 4110 - In-Clinic Consultation Fees - NS
│   ├── 4120 - Patient Revisit & Follow-up Fees - NS
│   ├── 4130 - InBody Body Composition Analysis Fees - NS
│   └── 4140 - Clinical Nutrition Package Subscriptions - NS
│
└── 4200 - Digital & Product Revenue (Group)
    ├── 4210 - Digital Nutrition Guides & E-Books (Store) - NS
    └── 4220 - Web Portal Online Subscriptions - NS

5000 - Expenses
│
├── 5100 - Direct Cost of Clinical Services (Group)
│   ├── 5110 - Cost of Goods Sold (Supplements / Materials) - NS
│   ├── 5120 - Doctor & Dietitian Professional Fee Splits - NS
│   └── 5130 - Payment Gateway & POS Transaction Fees - NS
│
└── 5200 - Indirect / Operating Expenses (Group)
    ├── 5201 - Administrative & Reception Salaries - NS
    ├── 5207 - Marketing, Meta Ads & Social Media - NS
    ├── 5209 - Clinic Rent & Facility Maintenance - NS
    ├── 5217 - Utilities & Internet - NS
    └── 5221 - Bank Charges & Merchant Terminal Service Fees - NS
```

---

## 3. Payment Methods & Financial Clearing Accounts Setup

Each `Mode of Payment` in ERPNext must map to a specific Asset account. When receptionists or online patients pay, ERPNext automatically debits the correct account:

```mermaid
graph LR
    subgraph Payment Methods at Clinic & Web
        M1["Cash at Desk"] -->|Mode: Cash| A1["1110 - Main Reception Cash Drawer"]
        M2["POS Card Machine"] -->|Mode: Credit Card| A2["1220 - POS Card Clearing Account"]
        M3["InstaPay Transfer"] -->|Mode: InstaPay| A3["1230 - InstaPay Clearing Account"]
        M4["Vodafone Cash"] -->|Mode: Vodafone Cash| A4["1240 - Vodafone Cash Wallet"]
        M5["Stripe Online"] -->|Mode: Stripe| A5["1250 - Stripe Clearing Account"]
    end

    subgraph Nightly / Periodic Settlement
        A2 -->|Terminal Batch Settlement| BANK["1210 - CIB Operating Bank Account"]
        A3 -->|Bank Account Direct / Transfer| BANK
        A4 -->|Cash-out to Bank| BANK
        A5 -->|Stripe Payout minus 2.9% fee| BANK
        A1 -->|Cash Deposit to Bank Branch| BANK
    end
```

### Mode of Payment Configuration Table

| Mode of Payment in ERPNext | Type | Linked Account for Company `Nutrishift` | Reconciliation Method |
|:---|:---|:---|:---|
| **Cash** | Cash | `1110 - Main Reception Cash Drawer - NS` | Daily cash count at reception desk end-of-shift |
| **Credit Card / POS** | Bank | `1220 - POS Card Clearing Account - NS` | Match POS terminal daily batch slip with bank credit |
| **InstaPay** | Bank | `1230 - InstaPay Clearing Account - NS` | Match InstaPay transaction reference numbers against online banking app |
| **Vodafone Cash** | Bank | `1240 - Vodafone Cash Smart Wallet - NS` | Match SMS wallet notifications against recorded payments |
| **Stripe** | Bank | `1250 - Stripe Clearing Account - NS` | Automated via Stripe Payout sync webhook |
| **Wire Transfer** | Bank | `1210 - CIB / QNB Operating Account - NS` | Bank statement reconciliation |

---

## 4. The 6 End-to-End Clinical Financial Workflows

### Flow 1: Walk-In / Immediate Consultation Payment (Reception Desk)

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    actor Receptionist
    participant Portal as Next.js Reception Desk
    participant ERPNext as ERPNext Ledger

    Patient->>Receptionist: Arrives for Consultation (500 EGP)
    Receptionist->>Portal: Enters appointment & collects 500 EGP Cash
    Portal->>ERPNext: 1. POST /api/resource/Sales Invoice (docstatus=1)
    Note over ERPNext: Dr: 1310 - Debtors 500 EGP<br/>Cr: 4110 - Consultation Fees 500 EGP
    Portal->>ERPNext: 2. POST /api/resource/Payment Entry (docstatus=1, against Invoice)
    Note over ERPNext: Dr: 1110 - Reception Cash Drawer 500 EGP<br/>Cr: 1310 - Debtors 500 EGP
    ERPNext-->>Portal: Returns Invoice ID & Payment Entry ID (Balance = 0 EGP)
    Portal-->>Receptionist: Prints Receipt Voucher with QR & Financial Badge (Green: Paid)
```

**Double-Entry Journal Summary**:
- **Dr.** `1110 - Main Reception Cash Drawer`: `+500 EGP` (Asset increased)
- **Cr.** `4110 - In-Clinic Consultation Fees`: `+500 EGP` (Revenue recognized)
- Net Outstanding on Patient: `0.00 EGP`

---

### Flow 2: Scheduled Visit (Pay Later / Settle at Desk)

When an appointment is booked via phone or portal for tomorrow, the patient hasn't paid yet:
1. **At Booking**:
   - Create `Sales Invoice` with status `Unpaid` (`docstatus = 1`).
   - Journal: **Dr.** `1310 - Debtors` `500 EGP` | **Cr.** `4110 - Consultation Fees` `500 EGP`.
   - Appointment snapshot: `status = "Unpaid"`, `balance = 500 EGP`.
   - On the Appointments Directory and Live Queue Board, the patient card displays an **Amber Badge: "مستحق سداد: 500 ج.م"**.
2. **At Arrival / Check-in**:
   - Receptionist clicks the 1-click **"تحصيل الرسوم" (Collect Payment)** button right on the Queue Board.
   - Selects `Credit Card / POS` or `InstaPay`.
   - System submits `Payment Entry` linked to the existing invoice.
   - Journal: **Dr.** `1220 - POS Clearing` `500 EGP` | **Cr.** `1310 - Debtors` `500 EGP`.
   - Invoice balance clears to `0.00 EGP`; Queue Board updates to **Green Badge: "مدفوع بالكامل"**.

---

### Flow 3: Free Follow-up / Revisit (Zero-Fee Consultation)

Nutrishift allows 1 free follow-up within 14 days of an initial consultation:
1. Receptionist selects service item `free_visit` or applies `100% Revisit Discount`.
2. Sales Invoice is generated for `0.00 EGP` (`grand_total = 0`).
3. No Payment Entry is generated (skips payment step).
4. Appointment snapshot: `status = "Free (إعادة كشف)"`, `balance = 0 EGP`.
5. Ledger remains clean; no fake debt or phantom cash entries are created.

---

### Flow 4: Multi-Session Nutrition Package (Advance Payment & Deferred Revenue)

A patient signs up for a **"3-Month Intensive Metabolic Package"** costing 3,000 EGP, covering 6 visits:

```mermaid
graph TD
    A["Patient Pays 3,000 EGP for Package"] --> B["Sales Invoice 3,000 EGP
    Dr: 1310 - Debtors 3,000
    Cr: 2170 - Deferred Nutrition Package Revenue 3,000"]
    B --> C["Payment Entry 3,000 EGP
    Dr: 1210 - Bank / Cash 3,000
    Cr: 1310 - Debtors 3,000"]
    C --> D["Liability Recorded: Clinic owes 6 sessions"]
    D -->|Visit 1 Completed| E["Journal Entry: 500 EGP
    Dr: 2170 - Deferred Revenue 500
    Cr: 4140 - Earned Package Revenue 500"]
    D -->|Visit 2 Completed| F["Journal Entry: 500 EGP
    Dr: 2170 - Deferred Revenue 500
    Cr: 4140 - Earned Package Revenue 500"]
```

> [!TIP]
> **Why Deferred Revenue Matters**: If 10 patients buy 3-month packages in November, recognizing 30,000 EGP as immediate revenue in November makes November look artificially inflated, while December and January show zero income despite doctors working the same clinical hours. Using `2170 - Deferred Revenue` guarantees true accrual accounting.

---

### Flow 5: Patient Cancellation & Refund (Double-Entry Return)

ERPNext strictly maintains financial audit integrity: **Submitted invoices and payments can never be deleted.**
1. To refund an appointment or package, call the portal's `issueRefund` service (`src/modules/billing/refund.ts`).
2. System creates an ERPNext **Credit Note** (`Sales Invoice` with `is_return = 1`, `return_against = Original Invoice`).
   - Journal: **Dr.** `4110 - Consultation Fees` (Revenue reversed) | **Cr.** `1310 - Debtors` (Debt reversed).
3. System creates a refund **Payment Entry** (`payment_type = 'Pay'`) against the Credit Note:
   - Journal: **Dr.** `1310 - Debtors` | **Cr.** `1110 - Cash Drawer / 1210 - Bank`.
4. Net result: Ledger balances to zero with complete cryptographic and audit traceability.

---

### Flow 6: Doctor & Dietitian Commission Accounting

When a specialist doctor conducts a consultation with a 50% revenue share:
- Fee collected: `500 EGP`.
- Doctor share: `250 EGP` (50%). Clinic share: `250 EGP` (50%).
- At the end of the month, ERPNext calculates total consultations completed by Doctor X.
- A **Journal Entry** or **Purchase Invoice** is generated:
  - **Dr.** `5120 - Doctor & Dietitian Professional Fee Splits`: `250 EGP` (Expense).
  - **Cr.** `2115 - Doctor Accrued Fees Payable`: `250 EGP` (Liability).
- When the clinic pays the doctor at month-end:
  - **Dr.** `2115 - Doctor Accrued Fees Payable`: `250 EGP`.
  - **Cr.** `1210 - CIB Operating Bank Account`: `250 EGP`.

---

## 5. Daily Front-Desk Cash Drawer Reconciliation Protocol

At the end of every reception shift (e.g. 10:00 PM), the receptionist must run the **End-of-Day Closeout**:

```mermaid
flowchart LR
    A["Reception Cash Drawer
    Count Physical Banknotes"] --> D["Compare with ERPNext POS Register / Cash Ledger"]
    B["POS Terminal Slip
    Print Daily Batch Total"] --> E["Compare with 1220 - POS Clearing"]
    C["InstaPay App
    Check Received Log"] --> F["Compare with 1230 - InstaPay Clearing"]
    
    D & E & F --> G{"Match Exact?"}
    G -->|Yes| H["Shift Closed: Green Audit Report"]
    G -->|Discrepancy| I["Generate Round Off / Cash Shortage Voucher (5212)"]
```

---

## 6. Actionable Implementation Checklist

### Phase 1: ERPNext Backend Configuration (Immediate)
- [ ] **1. Create Missing Asset Accounts in ERPNext**:
  - `1220 - POS Card Clearing Account - NS` (Type: Bank, Currency: EGP)
  - `1230 - InstaPay Clearing Account - NS` (Type: Bank, Currency: EGP)
  - `1240 - Vodafone Cash Smart Wallet - NS` (Type: Bank, Currency: EGP)
  - `1210 - CIB / QNB Operating Account - NS` (Type: Bank, Currency: EGP)
- [ ] **2. Link Mode of Payment to Accounts**:
  - In ERPNext > `Mode of Payment`:
    - `Credit Card`: Set Company `Nutrishift` -> `1220 - POS Card Clearing Account - NS`.
    - `InstaPay`: Set Company `Nutrishift` -> `1230 - InstaPay Clearing Account - NS`.
    - `Vodafone Cash`: Set Company `Nutrishift` -> `1240 - Vodafone Cash Smart Wallet - NS`.
- [ ] **3. Set Default Bank Account on Company**:
  - In ERPNext > `Company` > `Nutrishift`:
    - Set `default_bank_account` to `1210 - CIB / QNB Operating Account - NS` (or designated main operating account).
- [ ] **4. Create Clinical Revenue & Liability Accounts**:
  - `4110 - In-Clinic Consultation Fees - NS` (Direct Income)
  - `4120 - Patient Revisit & Follow-up Fees - NS` (Direct Income)
  - `4130 - InBody Body Composition Analysis Fees - NS` (Direct Income)
  - `4140 - Clinical Nutrition Package Subscriptions - NS` (Direct Income)
  - `2170 - Deferred Nutrition Package Revenue - NS` (Current Liability)
  - `2115 - Doctor & Dietitian Accrued Fees Payable - NS` (Current Liability)
  - `5120 - Doctor & Dietitian Professional Fee Splits - NS` (Direct Expense)
  - `5130 - Payment Gateway & POS Transaction Fees - NS` (Direct Expense)

### Phase 2: Next.js Portal Integration
- [ ] **1. Update Billing Types & Services** (`src/modules/billing/types.ts` & `service.ts`):
  - Ensure `recordPayment` passes `mode_of_payment` dynamically (`Cash`, `Credit Card`, `InstaPay`, `Vodafone Cash`, `Stripe`).
  - Link `Payment Entry` to the generated `Sales Invoice` using Frappe child table `references: [{ reference_doctype: 'Sales Invoice', reference_name: invoiceId, allocated_amount: amount }]`.
- [ ] **2. Verify Reception & Queue Board Actions**:
  - `QuickBookingForm` & `QuickAppointmentDialog`: create invoice + payment entry upon booking.
  - `AppointmentsDirectory`: 1-click collection updates invoice status to `Paid`.
  - `PatientQuickCardModal` on Queue Board: displays visit fee, lifetime balance, and 1-click collection.

---

## Conclusion
Your intuition was 100% correct: **without a structured Chart of Accounts and linked Invoicing/Payment entries, accounting reports become fictional.** 

By implementing this blueprint:
1. Every pound collected via Cash, POS, or InstaPay has an exact destination and reconciliation trail.
2. Clinical consultation revenue is cleanly isolated from digital store sales and pre-paid packages.
3. Reception staff can operate with complete confidence that double-entry books balance automatically in real-time.
