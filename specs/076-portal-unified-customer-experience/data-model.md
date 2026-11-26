# Data Model: Unified Customer Experience in Main Portal Shell

## 1. Entities & Prop Schemas

### Portal View Persona State

```typescript
export interface UnifiedPortalAppProps {
  sessionUser?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    patientId?: string;
    customerId?: string;
    kind?: 'customer' | 'patient' | 'staff';
  } | null;
  isCustomer?: boolean;
  customerId?: string;
  profile?: PatientProfileData | null;
  vitalSigns?: VitalSignRecord[];
  patientFiles?: PatientFileData[];
  invoices?: InvoiceRecord[];
  appointments?: Appointment[];
  encounters?: Encounter[];
  purchasedProducts?: PurchasedDigitalProduct[];
  storeProducts?: PublicStoreProduct[];
  carePackages?: unknown;
  pendingAssessment?: PendingPortalAssessment | null;
  clinicWhatsapp?: string;
  clinicEmail?: string;
}
```

### Customer Action Card Model

```typescript
export interface CustomerActionCard {
  id: 'activate-medical-file' | 'free-library' | 'book-consultation';
  title: string;
  badge: string;
  description: string;
  ctaText: string;
  icon: string;
  actionType: 'dialog' | 'link' | 'navigate';
  actionTarget: string;
}
```

## 2. State Transitions

```mermaid
stateDiagram-v2
    [*] --> CustomerPersona : Register via Credentials / Google
    
    state CustomerPersona {
        [*] --> HubView
        HubView --> ProfilePrompt : Click Profile Tab
        ProfilePrompt --> IntakeDialog : Click Activate File
        HubView --> IntakeDialog : Click Activate File
        HubView --> GhostLibrary : Click Free Books
        HubView --> BookingPage : Click Book Consultation
    }
    
    IntakeDialog --> PatientProvisioning : Submit Form (applyAsPatientAction)
    PatientProvisioning --> PatientPersona : Reload Session (PAT-XXXX assigned)
    
    state PatientPersona {
        [*] --> ClinicalHubView
        ClinicalHubView --> FullVitalsTracking : Update Measurements
        ClinicalHubView --> MedicalFiles : View Diet Plans
        ClinicalHubView --> SubscriptionsReceipts : View Invoices
    }
```
