# ERPNext Financial Architecture Review & Setup Blueprint (v2.0)
**Company**: Nutrishift (`Nutrishift` / suffix `- NS`)  
**Operating Bank**: Banque Misr (`1210 - Banque Misr Operating Account - NS`)  
**Base Currency**: Egyptian Pound (`EGP`)  
**Backend**: ERPNext v15 / Frappe Framework (`https://erpn.nutri-shift.com`)  
**Target Domain**: Clinical Nutrition, Multi-Clinic Reception, Packages & Digital Products  

---

## 1. POS (Point of Sale) in Healthcare & Clinic Operations

Yes, **POS is central to this entire financial design**. In ERPNext, POS covers two distinct layers:

### A. The ERPNext Software POS Layer (`POS Profile` & `POS Invoice`)
- **Fast Walk-in Checkout**: Receptionists cannot wait 10 seconds to fill a standard 20-field Sales Invoice form. The POS interface provides a streamlined screen: select patient, select consultation/service item, pick payment method, and complete the transaction in 2 clicks.
- **Atomic Double-Entry**: A POS transaction creates the invoice and settles the payment simultaneously without requiring separate steps.
- **Shift Opening & Closing Reconciliation (Cash Drawer Audit)**:
  - **POS Opening Entry**: Receptionist starts shift at 9:00 AM, enters the opening cash float in the drawer (e.g. 500 EGP for making change).
  - **POS Closing Entry**: At 10:00 PM shift end, receptionist counts physical cash in the drawer, prints the POS terminal batch slip, and checks InstaPay/Vodafone logs. ERPNext compares system transactions with physical money and immediately flags any surplus or shortage to `5212 - Round Off / Cash Shortage - NS`.

### B. The Physical POS Hardware Terminal (Card Machine)
- The physical card terminal provided by **Banque Misr** at your clinic desk.
- Swiping a card at this terminal does **not** deposit money immediately into your bank account. It takes 24 hours (T+1).
- Therefore, swiping a card debits **`1220 - POS Card Clearing Account - NS`**. When Banque Misr deposits the batch into **`1210 - Banque Misr Operating Account - NS`** the next morning, the clearing account balances out to zero.

---

## 2. Clinic Owner Economics: Doctor Revenue vs. Clinic Overhead

### The Core Problem
You own the clinic and you are also the treating physician. Patients pay 500 EGP per consultation. If you treat all 500 EGP as your personal income, you have no formal accounting for:
- Clinic Rent (`5209 - Office Rent - NS`)
- Medical & InBody diagnostic tools, maintenance, and supplies (`5110 - COGS` / `1710 - Equipment`)
- Receptionist and assistant salaries (`5213 - Staff Salary - NS`)
- Electricity, internet, and marketing (`5217 - Utilities`, `5207 - Marketing`)

### The Solution: Entity Separation & The "Professional Fee" Model

```mermaid
graph TD
    P["Patient Pays 500 EGP at Reception"] --> REV["4115 - In-Clinic Consultation Fees: +500 EGP (Clinic Revenue)"]
    
    subgraph Clinic Operating Model
        REV --> EXP_DOC["Doctor Professional Fee: 300 EGP (60%)
        5120 - Doctor Professional Fees Expense"]
        REV --> MARGIN["Clinic Operating Margin: 200 EGP (40%)
        Remains in Clinic Treasury"]
    end
    
    subgraph How Clinic Margin Covers Overhead
        MARGIN --> RENT["5209 - Clinic Rent & Maintenance"]
        MARGIN --> STAFF["5213 - Receptionist Salaries"]
        MARGIN --> TOOLS["InBody Sheets, Devices, Supplies"]
        MARGIN --> PROFIT["Clinic Net Retained Profit"]
    end
    
    subgraph Doctor / Owner Cash Inflow
        EXP_DOC -->|Payable to You as Doctor| DOC_WALLET["Your Personal Doctor Income"]
        PROFIT -->|Year-End / Periodic Dividend| DOC_WALLET
    end
```

### Why This Architecture Protects You
1. **Accurate Clinic Profitability**: You know exactly if the clinic facility itself is profitable after covering rent and overhead.
2. **Seamless Multi-Doctor Expansion**: When you hire another clinical nutritionist or doctor, they simply slot into the same rule: they receive their fixed fee (e.g. 250 EGP), and the clinic retains its 200 EGP operating margin. No architectural changes needed!
3. **Tax & Legal Cleanliness**: Keeps your personal earnings distinct from the clinic's operating expenses.

---

## 3. Multi-Session Nutrition Packages & Deferred Revenue

As decided, all multi-session packages will use **Deferred (Unearned) Revenue**:

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    actor Receptionist
    participant Ledger as ERPNext General Ledger

    Patient->>Receptionist: Buys 3-Month Package (6 Sessions) for 3,000 EGP
    Receptionist->>Ledger: POST Sales Invoice (3,000 EGP) + Payment Entry
    Note over Ledger: Dr. 1210 - Banque Misr: +3,000 EGP (Asset)<br/>Cr. 2170 - Deferred Nutrition Package Revenue: +3,000 EGP (Liability)
    Note right of Ledger: P&L shows 0 EGP income today.<br/>Balance Sheet shows clinic owes 6 visits to patient.

    loop For each completed visit (Visits 1 to 6)
        Patient->>Receptionist: Completes Visit
        Receptionist->>Ledger: Automatic Journal Entry (500 EGP)
        Note over Ledger: Dr. 2170 - Deferred Revenue: -500 EGP<br/>Cr. 4140 - Clinical Nutrition Package Revenue: +500 EGP (Earned)
    end
    Note over Ledger: After 6 visits, Deferred Revenue is 0.00 EGP.<br/>All 3,000 EGP is now fully earned revenue!
```

---

## 4. Master Chart of Accounts (COA) for Nutrishift

```
1000 - Assets
├── 1100 - Cash In Hand (Group)
│   ├── 1110 - Main Reception Cash Drawer - NS [Cash]
│   └── 1111 - Cash Drawer (Branch X) - NS [Cash] (Per Clinic)
├── 1200 - Bank Accounts (Group)
│   ├── 1210 - Banque Misr Operating Account - NS [Bank] (Company Default)
│   ├── 1220 - POS Card Clearing Account - NS [Bank] (Card Terminal)
│   ├── 1230 - InstaPay Clearing Account - NS [Bank] (Instant Network)
│   ├── 1240 - Vodafone Cash Smart Wallet - NS [Bank] (Mobile Wallets)
│   └── 1250 - Stripe Clearing - NS [Bank] (Online Store / Global)
└── 1300 - Accounts Receivable (Group)
    └── 1310 - Debtors - NS [Receivable] (Linked to Patients)

2000 - Liabilities
├── 2100 - Current Liabilities (Group)
│   ├── 2110 - Creditors - NS [Payable] (Suppliers & Vendors)
│   ├── 2115 - Doctor & Dietitian Accrued Fees Payable - NS [Payable]
│   ├── 2160 - Customer Advances - NS (Patient Deposits)
│   └── 2170 - Deferred Nutrition Package Revenue - NS (Unearned Packages)
└── 2300 - Duties and Taxes (Group)
    └── 2310 - VAT & Taxes Payable - NS [Tax]

3000 - Equity
├── 3100 - Capital Stock - NS
└── 3200 - Owner Drawings - NS (Your Profit Distributions)

4000 - Income (Revenue)
├── 4100 - Direct Clinical Income (Group)
│   ├── 4115 - In-Clinic Consultation Fees - NS
│   ├── 4125 - Patient Revisit & Follow-up Fees - NS
│   ├── 4130 - InBody Body Composition Analysis Fees - NS
│   └── 4140 - Clinical Nutrition Package Subscriptions - NS (Earned)
└── 4200 - Digital & Store Income (Group)
    ├── Product Revenue - NS (Digital Books & Guides)
    └── Subscription Revenue - NS (Web Portal Tiers)

5000 - Expenses
├── 5100 - Direct Clinical Costs (Group)
│   ├── 5110 - Cost of Goods Sold (Supplements / Materials) - NS
│   ├── 5120 - Doctor & Dietitian Professional Fee Splits - NS (Your fee & partner fees)
│   └── 5130 - Payment Gateway & POS Transaction Fees - NS
└── 5200 - Indirect Operating Overhead (Group)
    ├── 5201 - Administrative & Reception Salaries - NS
    ├── 5207 - Marketing, Meta Ads & Social Media - NS
    ├── 5209 - Office Rent & Clinic Lease - NS
    ├── 5212 - Round Off / Cash Shortage - NS (POS Drawer Variances)
    └── 5217 - Utilities & Clinic Internet - NS
```

---

## 5. Automated Automation Scripts Developed

Three production-ready, idempotent scripts have been added to the repository:

### Script 1: Initial Financial Foundation Setup
- **File**: [`scripts/erpnext-finance/01-initial-financial-setup.js`](file:///c:/wamp64/www/Nutrishift-Portal/scripts/erpnext-finance/01-initial-financial-setup.js)
- **What it does**:
  1. Creates `1210 - Banque Misr Operating Account - NS` and sets it as the Company default bank.
  2. Creates clearing accounts (`POS Card`, `InstaPay`, `Vodafone Cash`).
  3. Maps `Credit Card`, `InstaPay`, and `Vodafone Cash` in ERPNext's `Mode of Payment`.
  4. Creates clinical revenue accounts (`4115`, `4125`, `4130`, `4140`).
  5. Creates `2170 - Deferred Revenue` and `2115 - Doctor Accruals Payable`.
  6. Creates `Main Reception Desk - Nutrishift` POS Profile.
- **Review command**:
  ```bash
  node scripts/erpnext-finance/01-initial-financial-setup.js
  ```
- **Execute command**:
  ```bash
  node scripts/erpnext-finance/01-initial-financial-setup.js --execute
  ```

---

### Script 2: Setup New Clinic Branch
- **File**: [`scripts/erpnext-finance/02-setup-new-clinic.js`](file:///c:/wamp64/www/Nutrishift-Portal/scripts/erpnext-finance/02-setup-new-clinic.js)
- **What it does**:
  1. Creates a branch-specific Cost Center (e.g. `New Cairo Branch - NS`) under `Nutrishift - NS`.
  2. Creates a dedicated cash drawer account (e.g. `Cash Drawer (New Cairo) - NS`).
  3. Creates a dedicated clinic inventory warehouse (e.g. `Clinic Stores (New Cairo) - NS`).
  4. Configures a dedicated POS Profile for that clinic's reception desk.
- **Review command**:
  ```bash
  node scripts/erpnext-finance/02-setup-new-clinic.js --name "New Cairo"
  ```
- **Execute command**:
  ```bash
  node scripts/erpnext-finance/02-setup-new-clinic.js --name "New Cairo" --execute
  ```

---

### Script 3: Onboard New Doctor or Nutritionist
- **File**: [`scripts/erpnext-finance/03-setup-new-doctor.js`](file:///c:/wamp64/www/Nutrishift-Portal/scripts/erpnext-finance/03-setup-new-doctor.js)
- **What it does**:
  1. Creates an active `Healthcare Practitioner` profile with standard consultation rate.
  2. Creates a linked `Supplier` record (for paying out practitioner visit fees/commissions).
  3. Creates a distinct consultation service `Item` for reception desk billing.
  4. Creates a practitioner-specific `Cost Center` to track individual doctor profit & loss.
- **Review command**:
  ```bash
  node scripts/erpnext-finance/03-setup-new-doctor.js --name "Dr. Sara Mohamed" --type "Dietitian" --rate 400 --fixed-fee 200
  ```
- **Execute command**:
  ```bash
  node scripts/erpnext-finance/03-setup-new-doctor.js --name "Dr. Sara Mohamed" --type "Dietitian" --rate 400 --fixed-fee 200 --execute
  ```
