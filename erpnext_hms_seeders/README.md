# ERPNext Healthcare (HMS) Master Seeders Package

This package contains extracted, standardized, and ready-to-import clinical and operational seed data from `mdiprove-local` structured for **ERPNext Healthcare (HMS)**.

---

## 📁 Package Contents

| # | File | Target ERPNext DocType | Records | Description |
|---|---|---|---|---|
| 1 | `data/01_medical_departments.csv` | **Medical Department** | 37 | Bilingual (English & Arabic) medical specialty departments |
| 2 | `data/02_service_item_groups.csv`<br>`data/02_service_items.csv` | **Item Group**<br>**Item** | 12 Groups<br>18 Services | Outpatient consultation visit types (New, Revisit, VIP), consultation fees, and duration |
| 3 | `data/03_healthcare_packages.json`<br>`data/03_healthcare_packages.csv` | **Healthcare Package** | 10 Packages | Bundled checkups (Basic, Premium, Diabetic, Maternity, Dental) with bundled items |
| 4 | `data/04_egyptian_insurance_and_tpa.json`<br>`data/04_egyptian_insurance_and_tpa.csv` | **Customer** *(Group: Healthcare Insurance Payer)* | 19 Companies | Top Egyptian TPAs (MedNet, Nextcare, GlobeMed, MedRight...) and licensed insurers with `country_of_business` |
| 5 | `data/05_radiology_procedure_templates.csv` | **Clinical Procedure Template** | 156 Procedures | Diagnostic radiology tests (CT, MRI, Ultrasound, Mammography...) with instructions & precautions |
| 6 | `data/06_lab_test_template_categories.csv`<br>`data/06_lab_test_templates.json` | **Lab Test Template Category**<br>**Lab Test Template** | 14 Categories<br>390 Tests | Single and compound lab tests with sub-parameters (CBC, Lipid, Liver enzymes) in child tables |
| 7 | `data/07_common_diagnoses.csv` | **Medical Code** / **Diagnosis** | 343 Diagnoses | Curated high-frequency clinical conditions by body system and specialty for quick doctor encounter selection |

---

## 🚀 How to Run the Automated Seeder in ERPNext

### Method 1: Via Bench CLI (Recommended)

1. Copy the `erpnext_hms_seeders` folder to your frappe-bench environment (or custom app root).
2. Run the command:
```bash
bench --site <your-site-name> execute erpnext_hms_seeders.seed_erpnext.run
```
*(The script is **100% idempotent** — safe to re-run anytime; it checks for existing records before inserting).*

---

### Method 2: Via Frappe Console / Python Script

```bash
bench --site <your-site-name> console
```
Then paste:
```python
import erpnext_hms_seeders.seed_erpnext as seeder
seeder.run()
```

---

### Method 3: Via ERPNext Web UI (Data Import Tool)

You can also import each CSV file individually using the ERPNext web interface:
1. Open ERPNext $\rightarrow$ Search for **Data Import**.
2. Select the **DocType** (e.g. `Medical Department`, `Item`, `Clinical Procedure Template`, `Medical Code`).
3. Click **Attach File** and upload the matching CSV file from `erpnext_hms_seeders/data/`.
4. Click **Start Import**.


---

## 👩‍⚕️ Doctor & Clinic Onboarding CLI Tool (`seed_doctor_onboarding.py`)

A zero-dependency CLI tool to idempotently onboard doctors into ERPNext Healthcare with full operational readiness:
- Creates Consultation Rooms (`Healthcare Service Unit`).
- Creates Doctor User accounts (`Physician` role) and `Healthcare Practitioner` profiles.
- Creates weekly schedules (`Practitioner Schedule`) with configurable slot durations (e.g. 30 mins) linked to consultation rooms.
- Configures consultation pricing (`op_consulting_charge` and `new_visit` item mapping).
- Creates a clean sample test patient (`Mariam Hassan`) ready for fresh booking tests.
- Synchronizes the Next.js portal preselection defaults (`nutrishift_clinic_defaults` Note).

### Usage Examples

```bash
# 1. Preview changes (Dry Run)
python erpnext_hms_seeders/seed_doctor_onboarding.py --dry-run

# 2. Run with default preset (Dr. Nada Ahmed - Clinical Nutrition, 500 EGP, 30 min slots)
python erpnext_hms_seeders/seed_doctor_onboarding.py

# 3. Onboard a custom doctor with CLI flags
python erpnext_hms_seeders/seed_doctor_onboarding.py \
  --name "Dr. Sara Mahmoud" \
  --first-name "Sara" \
  --last-name "Mahmoud" \
  --email "dr.sara@nutri-shift.com" \
  --dept "Internal Medicine" \
  --fee 600 \
  --duration 30

# 4. Onboard using a custom JSON template
python erpnext_hms_seeders/seed_doctor_onboarding.py --config path/to/template.json
```
