# Feature Specification: Comprehensive Egyptian Medical Insurance Companies and TPAs Expansion (Feature 041)

**Feature Branch**: `041-egypt-insurance-providers`  
**Created**: 2026-11-08  
**Status**: Ready for Planning  
**Input**: User request: "data of mutlipel insurabce copamien s in egypt still msisign like globemed and unicare - medright i need to search for them and add full detaisl of them /speckit-plan"

---

## Executive Summary
The Nutrishift Clinic Portal requires full support for Egyptian medical insurance networks. Currently, `SYSTEM_INSURANCE_PAYORS` provides a baseline list of insurers and TPAs, but major market players frequently used by patients across Egyptian clinics—notably **GlobeMed Egypt**, **Unicare Egypt**, and **MedRight for Medical Claims**, along with **Care Plus Egypt**, **Inaya Egypt**, **Medmark TPA**, **Mohandes Insurance**, **Delta Insurance**, **Royal Insurance**, **Suez Canal Insurance**, **Watania Insurance**, **Universal Health Insurance Authority (UHIA - التأمين الصحي الشامل)**, and professional syndicates—are missing or incomplete.

This feature expands and standardizes the insurance payor catalog in `Nutrishift-Portal`, providing:
1. Complete, bilingual (Arabic & English) profiles for all missing major Third-Party Administrators (TPAs) and licensed medical insurers.
2. Verified tiered networks / insurance plan definitions (e.g. Elite, VIP, Gold, Silver, Tier 1/2/3/4, Network A/B/C) with standard categories.
3. Operational customer service metadata (official hotlines, claims contacts, and TPA codes) to streamline receptionist workflows when verifying eligibility and obtaining approvals.
4. Seamless integration with intake dialogs (`QuickPatientCreateDialog`), financial controls (`FinancialPaymentControl`), financial billing ledgers (`/admin/financial/insurance`), and ERPNext `Insurance Payor` syncing.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fast Patient Intake with GlobeMed, Unicare, and MedRight (Priority: P1)
As a clinic receptionist, when an insured patient arrives with a GlobeMed, Unicare, or MedRight card, I need to select their insurance company from the payor dropdown, choose their card tier/network, and input their policy/card number, so that the patient is immediately registered with validated insurance details.

**Why this priority**:
Front-desk intake is the core point of entry for patient appointments. Missing companies force receptionists into awkward workarounds or entering unstructured "Other" data, disrupting downstream billing.

**Independent Test**:
Can be tested directly in `QuickPatientCreateDialog` and intake unit tests by selecting `GlobeMed Egypt`, `Unicare Egypt`, or `MedRight for Medical Claims`, verifying the plan dropdown populates with their respective tiers (e.g., Tier 1, Network A, Elite), and submitting without errors.

**Acceptance Scenarios**:
1. **Given** a receptionist is registering a patient in `QuickPatientCreateDialog`, **When** they select "جلوب ميد مصر (GlobeMed Egypt)", **Then** the plan options display GlobeMed network tiers (`Tier 1 / 001 (VIP)`, `Tier 2 / 002 (Gold)`, `Tier 3 / 003 (Silver)`, `Tier 4 / 004 (Standard)`, `Executive Plan`).
2. **Given** a receptionist is registering a patient with a Unicare card, **When** they select "يوني كير مصر (Unicare Egypt)", **Then** the plan options display Unicare network tiers (`Network A+ (VIP / Elite)`, `Network A (Gold)`, `Network B (Silver)`, `Network C (Standard)`).
3. **Given** a receptionist is registering a patient with a MedRight card, **When** they select "ميدرايت لإدارة الخدمات الطبية (MedRight for Medical Claims)", **Then** the plan options display MedRight network tiers (`Elite Network (VIP)`, `Premium Network (Gold)`, `Classic Network (Silver)`, `Regular Network (Standard)`, `Basic Network (Basic)`).

---

### User Story 2 - Comprehensive Coverage of Major Egyptian Insurers & TPAs (Priority: P1)
As a clinic manager and medical billing specialist, I need the clinic portal to natively recognize all recognized Egyptian healthcare claim administrators (TPAs), direct insurers, governmental universal coverage, and syndicates, so that no patient insurance card in Egypt is rejected or categorized as unknown.

**Why this priority**:
Ensures complete market coverage across private, corporate, syndicate, and public health schemes in Egypt.

**Independent Test**:
Query `getInsurancePayorNames()` and `SYSTEM_INSURANCE_PAYORS`, verifying the presence of all expanded payors across TPAs, direct insurers, government, and syndicates with valid categories and IDs.

**Acceptance Scenarios**:
1. **Given** the system insurance catalog is loaded, **When** listing all payors, **Then** all major Egyptian TPAs (GlobeMed, Unicare, MedRight, MedNet, NextCare, Prime Health, Care Plus, Inaya, Medmark) and direct insurers (AXA, Bupa, MetLife, Misr Insurance, GIG, Allianz, Mohandes, Delta, Royal, Suez Canal, Watania) and UHIA are available.
2. **Given** an administrator searches for a payor in Arabic or English, **When** typing "ميدرايت" or "MedRight", **Then** the exact payor is matched and returned.

---

### User Story 3 - Financial Billing & Ledger Compatibility (Priority: P2)
As a billing clerk, when reviewing the Insurance Ledger (`/admin/financial/insurance`) or billing snapshots, I need transactions tied to GlobeMed, Unicare, MedRight, and other payors to display properly, group correctly by insurance company, and store policy numbers without truncation or data loss.

**Why this priority**:
Ensures accurate claim tracking, copay calculation, and reconciliation between clinic invoices and TPA reimbursements.

**Independent Test**:
Create a financial snapshot with `paymentMode: 'Insurance'`, `insuranceCompany: 'جلوب ميد مصر (GlobeMed Egypt)'`, and verify `financial-calculator` and ledger views process the claim status and expected insurance amount.

**Acceptance Scenarios**:
1. **Given** an appointment with payment mode "Insurance" and company "يوني كير مصر (Unicare Egypt)", **When** the financial calculator runs, **Then** `insuranceCompany` and `insurancePolicyNo` are preserved in the financial snapshot and payment status is marked as 'Insurance' (or 'Paid' if copay is zero).

---

### User Story 4 - ERPNext Seamless Sync Non-Destructive Extension (Priority: P2)
As a backend engineer, when an appointment or patient policy is saved with a newly added payor, `ensurePatientInsurancePolicy` must automatically ensure the `Insurance Payor` exists in ERPNext without mutating any ERPNext core DocTypes or throwing unhandled errors.

**Why this priority**:
Upholds Constitution Principle IV (Non-Destructive External Integration) and Principle I (Fail Loud).

**Independent Test**:
Call `ensurePatientInsurancePolicy` with a new payor name, verifying ERPNext check-and-create executes safely.

**Acceptance Scenarios**:
1. **Given** a patient intake payload with `insurancePayor: 'جلوب ميد مصر (GlobeMed Egypt)'`, **When** `ensurePatientInsurancePolicy` is called, **Then** ERPNext validates the payor existence and attaches the policy number and plan.

---

## Edge Cases

- **Payor Name Variant Mismatches**: If a user enters or selects a payor name with subtle whitespace or case differences (e.g. "globemed egypt" vs "GlobeMed Egypt"), `getPlansForPayor` must match case-insensitively and trim input.
- **Legacy Payors in Existing Records**: Existing patient records with previously entered company strings must remain intact and backward-compatible.
- **Payor Without Specific Plan Selected**: Patients who only know their company name but not the exact tier must be permitted to save with an empty or unassigned plan.
- **Syndicate & Corporate Tiers**: Ensure syndicates (Doctors, Engineers, Pharmacists, Commercial Professions, Lawyers) have appropriate syndicate category tags.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `SYSTEM_INSURANCE_PAYORS` MUST be expanded to include all missing Egyptian TPAs: GlobeMed Egypt, Unicare Egypt, MedRight for Medical Claims, Care Plus Egypt, Inaya Egypt, and Medmark TPA.
- **FR-002**: `SYSTEM_INSURANCE_PAYORS` MUST include additional licensed Egyptian direct insurers: Mohandes Insurance, Delta Insurance, Royal Insurance Egypt, Suez Canal Insurance, and Watania Insurance.
- **FR-003**: `SYSTEM_INSURANCE_PAYORS` MUST include the Universal Health Insurance Authority (الهيئة العامة للتأمين الصحي الشامل - UHIA) and expanded syndicates (Pharmacists, Commercial Professions, Lawyers).
- **FR-004**: Each payor definition MUST include an immutable unique `id`, bilingual display `name` (Arabic & English), operational `type` (`'Insurance' | 'TPA' | 'Syndicate' | 'Corporate' | 'Government'`), and an array of `plans`.
- **FR-005**: Each plan definition MUST include `id`, bilingual `name`, and standard `category` (`'VIP' | 'Gold' | 'Silver' | 'Standard' | 'Syndicate'`).
- **FR-006**: Payor definitions SHOULD include operational contact metadata where available (official hotline and TPA identifier code).
- **FR-007**: `getInsurancePayorNames()` and `getPlansForPayor(payorName)` MUST support the newly added payors and plans seamlessly.
- **FR-008**: UI forms (`QuickPatientCreateDialog`, `FinancialPaymentControl`) MUST display the updated list with grouped or cleanly sorted options.
- **FR-009**: All existing unit tests and integration tests for insurance payors, financial calculations, and intake dialogs MUST continue to pass with 100% green status.

### Key Entities

- **InsurancePayorDefinition**:
  - `id`: Unique identifier (e.g. `'GLOBEMED'`, `'UNICARE'`, `'MEDRIGHT'`)
  - `name`: Full bilingual name (e.g. `'جلوب ميد مصر (GlobeMed Egypt)'`)
  - `type`: Category (`'Insurance' | 'TPA' | 'Syndicate' | 'Corporate' | 'Government'`)
  - `hotline`: Customer service / approval hotline (e.g. `'19575'`)
  - `code`: Standard TPA/Insur code (e.g. `'TPA-GLOBEMED'`)
  - `plans`: Array of `InsurancePlanDefinition`
- **InsurancePlanDefinition**:
  - `id`: Plan identifier (e.g. `'GLOBE-TIER1'`, `'UNI-A-PLUS'`)
  - `name`: Display name with tier description
  - `category`: Standard classification (`'VIP' | 'Gold' | 'Silver' | 'Standard' | 'Syndicate'`)

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Receptionists can select GlobeMed, Unicare, MedRight, and 15+ additional Egyptian payors directly from the UI dropdown in under 3 seconds.
- **SC-002**: 100% of major Egyptian private and corporate health plans can be assigned a recognized tier rather than fallback plain text.
- **SC-003**: 0 regressions across existing intake dialogs, billing calculators, or ERPNext policy sync actions.
- **SC-004**: Full test suite pass (`pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`) with zero errors.
