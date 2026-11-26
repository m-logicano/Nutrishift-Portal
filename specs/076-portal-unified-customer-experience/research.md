# Research: Unified Customer Experience in Main Portal Shell

## 1. Architectural Dilemma & Root Cause Analysis

### Problem
Previously, in feature 049/068, customer registration was decoupled from patient registration. While backend decoupling was successful (creating ERPNext Customer/Lead without creating an empty Patient), the frontend implementation took an architectural shortcut:
- It introduced `CustomerWelcomeHub.tsx` with a bespoke dark-mode Tailwind layout (`bg-slate-950`).
- It rendered via an early return in `src/app/page.tsx`, completely bypassing `UnifiedPortalApp`.
- As a result, newly registered customers lost the Portal Header (branding, language switch, auth dropdown), the Portal Sidebar and Dock (navigation between Hub, Measurements, Packages, Books, Topics), and the Nutrishift design system.

### Decision
Integrate the Customer state directly into `UnifiedPortalApp.tsx` as a first-class persona (`isCustomer: boolean`). 

- **Rationale**: The Nutrishift portal shell is the unified digital front door for all authenticated members. Prospective and free-tier customers should navigate the exact same app shell (Header, Sidebar, Dock, Footer) as enrolled patients, with only the domain content within the tabs adapting contextually to their activation status.
- **Alternatives Considered**:
  - *Retain standalone `CustomerWelcomeHub.tsx` and just tweak colors*: Rejected because it maintains two competing navigation and layout shells in violation of our constitution and user requirements.
  - *Create an ERPNext Patient record immediately on signup*: Rejected because it violates the customer/patient decoupling model (pollutes the clinical registry with leads who haven't committed to care).

---

## 2. Tab Behavior for Customer Persona

| Tab | Patient Persona | Customer Persona |
|---|---|---|
| **Hub (`hub`)** | Clinical Hero Card (Weight, BMI, Vitals delta) + Upcoming Appointment / Assessment Actions | Customer Welcome Hero + 3 Portal Action Cards (Medical File Activation, Free Library SSO, Book Consultation) + Store Products |
| **Profile (`profile`)** | Vital signs logs, weight graphs, diet plans, clinical history | Onboarding callout explaining clinical tracking requires medical file activation + CTA to open `ApplyAsPatientDialog` |
| **Packages (`packages`)** | Available clinical packages + Upgrade/Renew CTA | Available clinical packages + Book/Subscribe CTA |
| **Products (`products`)** | Digital products store + Purchased downloads | Digital products store + Purchased downloads |
| **Topics (`topics`)** | Educational articles | Educational articles |
| **Contact (`contact`)** | Clinic contact modal | Clinic contact modal |

---

## 3. Component Architecture & Design Token Alignment

### Portal Card System vs Bespoke Tailwind
- **Old (Bespoke)**: `<div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-12 font-sans" dir="rtl">` with custom dark slate cards (`bg-blue-950/60`, `bg-emerald-950/60`, `bg-purple-950/60`).
- **New (Portal Standard)**: Render inside `.gh-portal-canvas` using `.gh-portal-hero-card` and standard portal card elements (`.stat-mini-card`, `.gh-btn-accent`, `.gh-btn-light`, Nutrishift gold `#c59b48` and emerald `#10b981` accents).

### Dialog Reusability
- `ApplyAsPatientDialog` is already a well-structured Radix UI Dialog component that calls `applyAsPatientAction`. It accepts `customerId`, `defaultName`, `defaultEmail`, and triggers session reload upon creation.
- We will wire `ApplyAsPatientDialog` directly into `UnifiedPortalApp` so it can be triggered from either the Hub action cards or the Profile tab callout.
