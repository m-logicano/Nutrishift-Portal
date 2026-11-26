# Phase 1 Data Model: Dynamic Categorized Schema-Driven Assessment Form Renderer

**Feature**: `091-schema-driven-assessment-rendering`  
**Date**: 2026-11-23  
**Status**: Completed

---

## 1. Domain Entities & Schemas

### 1.1 Internal Form Section & Field Hierarchy (Existing Canonical Schema)

From [`src/modules/assessments/domain/assessment.types.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/assessments/domain/assessment.types.ts):

```mermaid
erDiagram
    AssessmentFormDefinition ||--|{ InternalFormSection : "contains sections"
    InternalFormSection ||--|{ InternalFormField : "contains fields"
    InternalFormField ||--o{ InternalFormFieldOption : "has options"

    AssessmentFormDefinition {
        string formId PK
        string formKind "external | internal"
        string titleAr
        string titleEn
        string platform "fillout | google_forms | tally | internal"
        string schemaAdapterKey
        json formSchema "InternalFormSchemaDefinition"
    }

    InternalFormSection {
        string id PK
        string titleAr
        string titleEn
        string descriptionAr
        string descriptionEn
        string icon
    }

    InternalFormField {
        string id PK
        string labelAr
        string labelEn
        string type "text | number | textarea | select | radio | checkbox | date | scale"
        boolean required
        string icon
        string erpnextParameter
    }

    InternalFormFieldOption {
        string value PK
        string labelAr
        string labelEn
        number score
    }
```

### 1.2 Presentation View State Model

```typescript
export interface DynamicFormSectionRenderModel {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  fields: Array<{
    id: string;
    label: string;
    type: InternalFormFieldType;
    icon?: string;
    value: unknown;
    formattedDisplay: string;
  }>;
}

export interface AssessmentDetailViewModel {
  assessmentId: string;
  displayTitle: string;
  formTitle: string;
  assessmentType: AssessmentType;
  recallScope?: FoodRecallScope | null;
  docStatus: AssessmentStatus;
  dateLabel: string;
  patientId: string | null;
  patientName: string | null;
  patientPhone: string | null;
  version: number;
  conflictReason: string | null;
  staffNotes: string | null;
  syncStatus: AssessmentSyncState | null;
  vitals: AssessmentVitals;
  
  // Categorized Schema Sections
  schemaSections: DynamicFormSectionRenderModel[];
  
  // Specialized Clinical Overlays
  foodRecallAnalysis?: UnifiedFoodRecallAnalysis | null;
  chiefComplaints?: SymptomsComplaintSections['chiefComplaints'] | null;
  
  // Fallbacks
  rawUnmappedQuestions: readonly RawUnmappedQuestion[];
  locale: AdminUiLocale;
}
```

---

## 2. Value Resolution Matrix

| Assessment Type | Primary Data Location | Fallback Location |
|---|---|---|
| **`intake`** (`evu5SnvQzaus`) | `sections[sectionId][fieldId]` | `sections[fieldId]` &rarr; `rawUnmappedQuestions` |
| **`food_recall`** (`nutrishift-food-recall-72h`) | `sections.foodRecallAnalysis.recallDays[dayIdx].meals` | `rawUnmappedQuestions` (matching Q title/ID) |
| **`symptoms`** (`3-symptoms-complain-form`) | `sections.chiefComplaints.items` | `rawUnmappedQuestions` |
| **Custom / External Forms** | `sections[sectionId][fieldId]` | `sections.genericQA[fieldId]` &rarr; `rawUnmappedQuestions` |

---

## 3. State Invariants & Failure Modes

1. **Non-Null Section Invariant**: If a form definition has `formSchema.sections`, every section in the schema MUST be rendered, even if all fields are empty (displaying `—`). Sections MUST NOT be dropped silently.
2. **Type Formatting Integrity**: Numeric fields must display numeric formatting; scale fields must display a numeric pill (1-10); textarea fields must preserve whitespace.
3. **No Unmapped Data Loss**: Any submitted question from the webhook payload that does NOT map to any `formSchema` field MUST be included in `rawUnmappedQuestions` and rendered in the unmapped answers card.
