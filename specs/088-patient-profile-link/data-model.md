# Phase 1: Data Model & Contracts

**Feature**: Centralized Patient Profile Link Component  
**Branch**: `088-patient-profile-link`  
**Date**: 2026-11-22  

---

## 1. Component Interface Data Model

```typescript
export interface PatientProfileLinkProps {
  /**
   * The canonical patient identifier (e.g. "PAT-2026-00008").
   * Used to generate the profile route URL via PATIENT_PROFILE_CONFIG.routes.profile().
   */
  patientId: string;

  /**
   * Optional human-readable display name for the patient.
   * If omitted or empty, falls back to `children` or `patientId`.
   */
  patientName?: string | null;

  /**
   * Optional child elements if the caller wants custom inner markup.
   * Takes precedence over `patientName` if provided.
   */
  children?: React.ReactNode;

  /**
   * Optional CSS classes to append or override default link typography.
   */
  className?: string;

  /**
   * Whether to display a subtle external link icon (Lucide ExternalLink).
   * Default: false
   */
  showIcon?: boolean;

  /**
   * Target attribute for window opening.
   * Default: '_blank'
   */
  target?: string;

  /**
   * Rel attribute for security when opening new tabs.
   * Default: 'noopener noreferrer'
   */
  rel?: string;

  /**
   * Whether to stop click event propagation to parent elements.
   * Essential for table rows, cards, or drawers with parent onClick handlers.
   * Default: true
   */
  stopRowPropagation?: boolean;

  /**
   * Optional custom click handler to execute alongside navigation.
   */
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;

  /**
   * Accessible tooltip / title attribute.
   * Defaults to: `عرض الملف الطبي للمريض: ${patientName || patientId}`
   */
  title?: string;
}
```

---

## 2. Route Configuration Model Addition

In `src/config/patient-profile.ts`:

```typescript
export const PATIENT_PROFILE_CONFIG = {
  // ... existing configuration
  routes: {
    patientsDirectory: '/admin/patients',
    bookAppointment: '/admin/appointments',
    uploadDocument: '/admin/documents',
    /**
     * Constructs the canonical URL to a patient's full profile.
     * Encodes the identifier to support non-alphanumeric formats safely.
     */
    profile: (patientId: string): string =>
      `/admin/patients/${encodeURIComponent(patientId.trim())}`,
  },
} as const;
```

---

## 3. Entity Linkage Matrix

| Feature Domain | Existing File | Existing Prop / Data Field | Integration Mode |
|---|---|---|---|
| **Appointments Directory** | `AppointmentsDirectory.tsx` | `appt.patientId`, `appt.patientName` | Wrap table cell name |
| **Appointments Calendar** | `AppointmentsCalendarView.tsx` | `apt.patientId`, `apt.patientName` | Wrap popover title |
| **Payment Proof Review** | `PaymentProofReviewDialog.tsx` | `proof.patientId`, `proof.patientName` | Wrap dialog review patient label |
| **Dashboard Appointments** | `admin/dashboard/page.tsx` | `appt.patientId`, `appt.patientName` | Wrap upcoming appointments name |
| **Clinic Plans Table** | `ClinicPlansTable.tsx` | `plan.patientId`, `plan.patientName` | Wrap table row name |
| **Assessments Queue** | `AssessmentsQueueView.tsx` | `item.patient`, `item.patientName` | Wrap queue row name |
| **Care Session Cards** | `CareSessionCard.tsx` | `session.patientId`, `session.patientName` | Replace existing internal `<Link>` |
| **Vitals Ledger Cards** | `VitalsMetricsCard.tsx` | `record.patientId`, `record.patientName` | Replace existing internal `<Link>` |
| **Online Care Task Card** | `CareTaskCard.tsx` | `task.patientId`, `task.patientName` | Wrap task card patient name |
| **Sales Invoices Table** | `SalesInvoicesTable.tsx` | `inv.patient`, `inv.patient_name` | Wrap invoice row customer/patient |
| **Active Subscriptions** | `ActiveSubscriptionsLedgerView.tsx` | `sub.patientId`, `sub.patientName` | Wrap subscriber row name |
| **Pending Payments** | `PendingPaymentsQueueView.tsx` | `req.patientId`, `req.patientName` | Wrap request row name |
| **Inbound Referrals** | `InboundTriageWorkbenchView.tsx` | `ref.patientId`, `ref.patientName` | Wrap referral card name |
| **Outbound Referrals** | `OutboundReferralsLedgerView.tsx` | `ref.patientId`, `ref.patientName` | Wrap referral card name |
| **Patient Directory** | `PatientDirectoryTable.tsx` | `patient.name`, `patient.patient_name` | Wrap table row name |
