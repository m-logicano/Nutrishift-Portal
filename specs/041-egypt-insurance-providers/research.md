# Research: Comprehensive Egyptian Medical Insurance Companies and TPAs Expansion

**Feature**: `041-egypt-insurance-providers`  
**Date**: 2026-11-08  
**Status**: Completed

---

## 1. Context & Problem Statement
In Egypt's private healthcare system, patients pay either out-of-pocket, via direct corporate agreements, professional syndicates, or through medical insurance cards. Most private medical insurance in Egypt is administered either by **Direct Medical Insurers** licensed by the Financial Regulatory Authority (FRA) or by **Third Party Administrators (TPAs)** who manage claims, medical networks, and pre-authorizations on behalf of self-funded corporate schemes or primary insurance carriers.

The Nutrishift Portal currently features a limited set of payors in `src/lib/insurance/system-insurances.ts`. Key major TPAs—specifically **GlobeMed Egypt**, **Unicare Egypt**, and **MedRight for Medical Claims**—along with other widely contracted entities (**Care Plus**, **Inaya**, **Medmark**, **Mohandes Insurance**, **Delta Insurance**, **Royal Insurance**, **Suez Canal Insurance**, **Watania Insurance**, the **Universal Health Insurance Authority - UHIA**, and key professional syndicates) are missing.

When receptionists register patients or finance staff reconcile claims, the absence of these standard options results in manual text entry, misclassified payor types, missing policy tiers, and inability to automate copays or ERPNext syncing.

---

## 2. Research Findings: Egyptian Medical Insurance Landscape

### A. Third Party Administrators (TPAs)

TPAs manage provider networks, issue membership cards with specific network tiers, and issue approvals (via hotlines, web portals, or mobile apps).

#### 1. GlobeMed Egypt (جلوب ميد مصر)
- **Official Name**: GlobeMed Egypt for Healthcare Services / جلوب ميد مصر
- **Identifier**: `GLOBEMED` (Code: `TPA-GLOBEMED`)
- **Customer Care / Approvals Hotline**: `19575`
- **Network Structure**:
  - GlobeMed uses numeric and tier codes on patient cards (e.g., 001, 002, 003, 004).
  - **Tier 1 / 001 (VIP / Elite)**: Top-tier tertiary hospitals (Dar Al Fouad, As-Salam International, Cleopatra Group, Air Force Hospital, etc.), senior professors.
  - **Tier 2 / 002 (Gold)**: Comprehensive private hospitals, specialized centers, consultants.
  - **Tier 3 / 003 (Silver)**: Wide network of community hospitals, diagnostic centers, specialists.
  - **Tier 4 / 004 (Standard)**: Primary clinics, selected polyclinics, standard pharmacies.
  - **Executive Plan (الخطة التنفيذية)**: C-level / corporate VIP coverage.

#### 2. Unicare Egypt (يوني كير مصر)
- **Official Name**: Unicare Egypt / شركة يوني كير للرعاية الطبية
- **Identifier**: `UNICARE` (Code: `TPA-UNICARE`)
- **Customer Care / Approvals Hotline**: `19389`
- **Email**: info@unicare-egypt.com
- **Network Structure**:
  - **Network A+ (Diamond / Elite VIP)**: Unrestricted network access, premier private hospital suites, top academic consultants.
  - **Network A (Gold / الدرجة الأولى)**: Leading private hospitals, specialized medical clinics, primary lab & radiology chains.
  - **Network B (Silver / الدرجة الثانية)**: Broad commercial medical network, standard consultations.
  - **Network C (Standard / Bronze)**: Basic outpatient and inpatient provider network.
  - **Corporate Customized (عقود الشركات المخصصة)**: Specific client-tailored benefit schedules.

#### 3. MedRight for Medical Claims (ميدرايت لإدارة الخدمات الطبية)
- **Official Name**: MedRight for Medical Claims / شركة ميدرايت لإدارة الخدمات الطبية
- **Identifier**: `MEDRIGHT` (Code: `TPA-MEDRIGHT`)
- **Customer Care / Approvals Hotline**: `19897`
- **Network Structure**:
  - **Elite Network (إليت - VIP)**: Premier network with unrestricted hospital and top consultant coverage.
  - **Premium Network (بريميوم - Gold)**: Comprehensive private healthcare network.
  - **Classic Network (كلاسيك - Silver)**: Standard private providers and clinics.
  - **Regular Network (ريجولار - Standard)**: Value / cost-optimized provider network.
  - **Basic Network (بيزك - Basic)**: Essential healthcare services network.

#### 4. Care Plus Egypt (كير بلس مصر)
- **Official Name**: Care Plus Egypt / كير بلس للخدمات الطبية
- **Identifier**: `CAREPLUS` (Code: `TPA-CAREPLUS`)
- **Hotline**: `17144`
- **Network Structure**: VIP / Executive, First Class (Gold), Second Class (Silver), Standard.

#### 5. Inaya Egypt (عناية مصر)
- **Official Name**: Inaya Egypt for Medical Care Programs Management / عناية مصر
- **Identifier**: `INAYA` (Code: `TPA-INAYA`)
- **Hotline**: `19659`
- **Network Structure**: Premium Class (VIP), First Class (Gold), Standard Class (Silver).

#### 6. Medmark Health & TPA (ميدمارك للرعاية الطبية)
- **Official Name**: Medmark TPA / ميدمارك لإدارة الرعاية الطبية
- **Identifier**: `MEDMARK` (Code: `TPA-MEDMARK`)
- **Hotline**: `19274`
- **Network Structure**: Comprehensive VIP Network, Extended Gold Network, Core Silver Network.

---

### B. Direct Medical & Life Insurers

Licensed insurers underwriting private group and individual healthcare plans in Egypt:

1. **Mohandes Insurance (المهندس للتأمين)** (`MOHANDES` / `INS-MOHANDES`):
   - Plans: VIP Comprehensive, First Class (Gold), Standard (Silver).
2. **Delta Insurance (الدلتا للتأمين)** (`DELTA_INS` / `INS-DELTA`):
   - Plans: Delta Elite (VIP), Delta Prime (Gold), Delta Standard (Silver).
3. **Royal Insurance Egypt (رويال للتأمين)** (`ROYAL_INS` / `INS-ROYAL`):
   - Plans: Royal Executive (VIP), Royal Gold (Gold), Royal Silver (Silver).
4. **Suez Canal Insurance (قناة السويس للتأمين)** (`SUEZ_CANAL_INS` / `INS-SCI`):
   - Plans: Special Care (VIP), Class A (Gold), Class B (Silver).
5. **Watania Insurance (الشركة الوطنية للتأمين)** (`WATANIA_INS` / `INS-WATANIA`):
   - Plans: Executive Care (VIP), Gold Care (Gold), Silver Care (Silver).

---

### C. Government & Universal Coverage

1. **Universal Health Insurance Authority (الهيئة العامة للتأمين الصحي الشامل - UHIA)** (`UHIA` / `GOV-UHIA`):
   - The Egyptian government's mandatory national health insurance system rolling out across governorates.
   - Plans:
     - Comprehensive Mandatory Coverage (تغطية التأمين الصحي الشامل الأساسية)
     - Supplementary Hotel Services Tier (تغطية تكميلية / خدمات فندقية)

---

### D. Professional Syndicates (النقابات المهنية)

Egyptian professionals receive significant medical benefits via syndicate healthcare projects:
1. **Medical Syndicate (نقابة الأطباء)** (`SYNDICATE_DOCTORS`): Existing.
2. **Engineers Syndicate (نقابة المهندسين)** (`SYNDICATE_ENGINEERS`): Existing.
3. **Pharmacists Syndicate (نقابة الصيادلة)** (`SYNDICATE_PHARMACISTS`):
   - Standard Healthcare Project (مشروع علاج الصيادلة وأسرهم)
   - Takaful & Enhanced Care (الرعاية التكافلية التكميلية)
4. **Commercial Professions Syndicate (نقابة التجاريين)** (`SYNDICATE_COMMERCIAL`):
   - Standard Healthcare Project (مشروع علاج التجاريين)
5. **Lawyers Syndicate (نقابة المحامين)** (`SYNDICATE_LAWYERS`):
   - Healthcare Project (مشروع علاج المحامين وأسرهم)

---

## 3. Architectural Decisions & Rationale

### Decision 1: Backward-Compatible Data Model Extension
- **Choice**: Extend `InsurancePayorDefinition` with optional fields:
  ```typescript
  export interface InsurancePayorDefinition {
    id: string;
    name: string;
    type: 'Insurance' | 'TPA' | 'Syndicate' | 'Corporate' | 'Government';
    plans: InsurancePlanDefinition[];
    hotline?: string;
    code?: string;
    notes?: string;
  }
  ```
- **Rationale**: Adding optional fields `hotline`, `code`, and `notes` and allowing `'Government'` in `type` does not break any existing code. It provides rich context for receptionists (e.g., displaying the hotline to call for instant authorizations).

### Decision 2: Bilingual Names Matching Existing Pattern
- **Choice**: Follow the established pattern `'Arabic Name (English Name)'` for all payor names (e.g., `'جلوب ميد مصر (GlobeMed Egypt)'`, `'يوني كير مصر (Unicare Egypt)'`).
- **Rationale**:
  - Consistent with existing entries like `'أكسا للتأمين (AXA)'` and `'مصر للتأمين (Misr Insurance)'`.
  - Ensures robust case-insensitive substring searching whether the receptionist searches in Arabic or English.
  - Matches the seeders and conventions in reference system `mdiprove-local`.

### Decision 3: Categorized Plan Tiers
- **Choice**: Map every plan to standard categories (`VIP`, `Gold`, `Silver`, `Standard`, `Syndicate`).
- **Rationale**:
  - Enables UI badges and visual classification in patient modals and billing summaries.
  - Facilitates future rule-based copay percentages (e.g. VIP = 0% copay, Gold = 10% copay, Silver = 20% copay).

### Decision 4: Non-Destructive ERPNext Sync
- **Choice**: `ensurePatientInsurancePolicy` dynamically creates or references the payor name in ERPNext `Insurance Payor` DocType.
- **Rationale**:
  - Complies with Constitution Principle IV (Non-Destructive External Integration).
  - No database migration or ERPNext schema modification required.

---

## 4. Verification Strategy

1. **Unit Tests**:
   - Verify `SYSTEM_INSURANCE_PAYORS` contains all required payors (GlobeMed, Unicare, MedRight, Care Plus, Inaya, Medmark, Mohandes, Delta, Royal, Suez Canal, Watania, UHIA, syndicates).
   - Verify `getInsurancePayorNames()` returns the full list.
   - Verify `getPlansForPayor(name)` correctly retrieves plans for each new payor, with whitespace and case tolerance.
2. **Integration & UI Tests**:
   - Verify `QuickPatientCreateDialog` and `FinancialPaymentControl` render and select the new payors without React key collisions or runtime errors.
3. **Verification Gate**:
   - `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero errors.
