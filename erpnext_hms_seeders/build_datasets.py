import os
import sys
import json
import csv
import re

sys.stdout.reconfigure(encoding='utf-8')

# Reference source (Read-only)
source_dir = r'c:\wamp64\www\mdiprove-local'
# Target workspace (Nutrishift-Portal)
out_dir = os.path.dirname(os.path.abspath(__file__))
data_dir = os.path.join(out_dir, 'data')
os.makedirs(data_dir, exist_ok=True)

def clean_val(val):
    return (val or '').strip()

print("=" * 60)
print(f"📦 Extracting & Building ERPNext HMS Seeders in Nutrishift-Portal")
print(f"   Source (Read-Only): {source_dir}")
print(f"   Destination:        {out_dir}")
print("=" * 60)

# -------------------------------------------------------------
# 1. Medical Departments
# -------------------------------------------------------------
dept_file = os.path.join(source_dir, r'database\seeders\DoctorDepartmentTableSeeder.php')
with open(dept_file, 'r', encoding='utf-8') as f:
    text = f.read()

dept_pattern = re.findall(
    r"'title'\s*=>\s*\[\s*'en'\s*=>\s*'([^']*)',\s*'ar'\s*=>\s*'([^']*)'\s*\],\s*'slug'\s*=>\s*'([^']*)',\s*'description'\s*=>\s*\[\s*'en'\s*=>\s*'([^']*)',\s*'ar'\s*=>\s*'([^']*)'\s*\]",
    text
)

departments = []
for en_title, ar_title, slug, en_desc, ar_desc in dept_pattern:
    departments.append({
        'name': clean_val(en_title),
        'department_name_arabic': clean_val(ar_title),
        'department_code': clean_val(slug),
        'description_en': clean_val(en_desc),
        'description_ar': clean_val(ar_desc),
    })

dept_csv_path = os.path.join(data_dir, '01_medical_departments.csv')
with open(dept_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['name', 'department_name_arabic', 'department_code', 'description_en', 'description_ar'])
    writer.writeheader()
    writer.writerows(departments)

print(f"✓ [1/7] Generated 01_medical_departments.csv ({len(departments)} departments)")

# -------------------------------------------------------------
# 2. Service Categories & Items
# -------------------------------------------------------------
cat_file = os.path.join(source_dir, r'database\seeders\ServiceCategorySeeder.php')
with open(cat_file, 'r', encoding='utf-8') as f:
    text_cat = f.read()

srv_categories = {}
for cid, name, desc in re.findall(r"'id'\s*=>\s*(\d+),\s*'name'\s*=>\s*'([^']*)',\s*'description'\s*=>\s*'([^']*)'", text_cat):
    srv_categories[int(cid)] = {'name': clean_val(name), 'description': clean_val(desc)}

srv_file = os.path.join(source_dir, r'database\seeders\ServicesSeeder.php')
with open(srv_file, 'r', encoding='utf-8') as f:
    text_srv = f.read()

services = []
service_blocks = re.findall(
    r"\[\s*'id'\s*=>\s*(\d+).*?'code'\s*=>\s*'([^']*)'.*?'name'\s*=>\s*'([^']*)'.*?'description'\s*=>\s*'([^']*)'.*?'default_price'\s*=>\s*([0-9.]+).*?'duration'\s*=>\s*(\d+).*?'service_category_id'\s*=>\s*(\d+)",
    text_srv,
    re.DOTALL
)

for sid, code, name, desc, price, dur, cat_id in service_blocks:
    cat_info = srv_categories.get(int(cat_id), {'name': 'General Healthcare Services', 'description': ''})
    services.append({
        'item_code': clean_val(code),
        'item_name': clean_val(name),
        'item_group': cat_info['name'],
        'standard_rate': float(price),
        'duration_minutes': int(dur),
        'is_stock_item': 0,
        'is_sales_item': 1,
        'is_service_item': 1,
        'stock_uom': 'Nos',
        'description': clean_val(desc)
    })

srv_csv_path = os.path.join(data_dir, '02_service_items.csv')
with open(srv_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['item_code', 'item_name', 'item_group', 'standard_rate', 'duration_minutes', 'is_stock_item', 'is_sales_item', 'is_service_item', 'stock_uom', 'description'])
    writer.writeheader()
    writer.writerows(services)

srv_cat_csv_path = os.path.join(data_dir, '02_service_item_groups.csv')
with open(srv_cat_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['item_group_name', 'parent_item_group', 'is_group', 'description'])
    writer.writeheader()
    for cid, cdata in srv_categories.items():
        writer.writerow({
            'item_group_name': cdata['name'],
            'parent_item_group': 'Healthcare Services',
            'is_group': 0,
            'description': cdata['description']
        })

print(f"✓ [2/7] Generated 02_service_items.csv ({len(services)} services, {len(srv_categories)} categories)")

# -------------------------------------------------------------
# 3. Packages & Package Categories
# -------------------------------------------------------------
pkg_cat_file = os.path.join(source_dir, r'database\seeders\PackageCategorySeeder.php')
with open(pkg_cat_file, 'r', encoding='utf-8') as f:
    text_pkg_cat = f.read()

pkg_categories = {}
for cid, name, desc in re.findall(r"'id'\s*=>\s*(\d+),\s*'name'\s*=>\s*'([^']*)',\s*'description'\s*=>\s*'([^']*)'", text_pkg_cat):
    pkg_categories[int(cid)] = {'name': clean_val(name), 'description': clean_val(desc)}

pkg_file = os.path.join(source_dir, r'database\seeders\PackagesSeeder.php')
with open(pkg_file, 'r', encoding='utf-8') as f:
    text_pkg = f.read()

packages = []
pkg_blocks = re.findall(
    r"\[\s*'id'\s*=>\s*(\d+).*?'code'\s*=>\s*'([^']*)'.*?'name'\s*=>\s*'([^']*)'.*?'description'\s*=>\s*'([^']*)'.*?'discount'\s*=>\s*([0-9.]+).*?'package_category_id'\s*=>\s*(\d+).*?'services'\s*=>\s*\[(.*?)\]\s*,",
    text_pkg,
    re.DOTALL
)

for pid, code, name, desc, disc, cat_id, srv_block in pkg_blocks:
    items = []
    for s_id, qty in re.findall(r"\['service_id'\s*=>\s*(\d+),\s*'quantity'\s*=>\s*(\d+)\]", srv_block):
        items.append({'service_id': int(s_id), 'quantity': int(qty)})
    
    cat_name = pkg_categories.get(int(cat_id), {}).get('name', 'Healthcare Packages')
    packages.append({
        'package_code': clean_val(code),
        'package_name': clean_val(name),
        'category_name': cat_name,
        'discount_percentage': float(disc),
        'description': clean_val(desc),
        'items': items
    })

pkg_json_path = os.path.join(data_dir, '03_healthcare_packages.json')
with open(pkg_json_path, 'w', encoding='utf-8') as f:
    json.dump(packages, f, ensure_ascii=False, indent=2)

pkg_csv_path = os.path.join(data_dir, '03_healthcare_packages.csv')
with open(pkg_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['package_code', 'package_name', 'category_name', 'discount_percentage', 'description', 'items_summary'])
    writer.writeheader()
    for p in packages:
        items_summary = "; ".join([f"Service {i['service_id']} x {i['quantity']}" for i in p['items']])
        writer.writerow({
            'package_code': p['package_code'],
            'package_name': p['package_name'],
            'category_name': p['category_name'],
            'discount_percentage': p['discount_percentage'],
            'description': p['description'],
            'items_summary': items_summary
        })

print(f"✓ [3/7] Generated 03_healthcare_packages.json/.csv ({len(packages)} packages)")

# -------------------------------------------------------------
# 4. Enriched Egyptian Insurance & TPAs
# -------------------------------------------------------------
companies = [
    {
        'customer_name': 'MedNet Egypt',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'TPA-MEDNET',
        'insurance_no': 'EG-MEDNET-01',
        'insurance_type': 'TPA',
        'country_of_business': ['Egypt', 'United Arab Emirates', 'Saudi Arabia', 'Jordan', 'Bahrain', 'Oman'],
        'remark': 'Munich Re Group - Healthcare TPA across MENA'
    },
    {
        'customer_name': 'Nextcare Egypt',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'TPA-NEXTCARE',
        'insurance_no': 'EG-NEXT-02',
        'insurance_type': 'TPA',
        'country_of_business': ['Egypt', 'United Arab Emirates', 'Saudi Arabia', 'Lebanon', 'Bahrain', 'Qatar', 'Oman'],
        'remark': 'Allianz Partners TPA - Regional leader in claims management'
    },
    {
        'customer_name': 'GlobeMed Egypt',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'TPA-GLOBEMED',
        'insurance_no': 'EG-GLOBE-03',
        'insurance_type': 'TPA',
        'country_of_business': ['Egypt', 'Saudi Arabia', 'United Arab Emirates', 'Lebanon', 'Kuwait', 'Qatar', 'Jordan'],
        'remark': 'GlobeMed Group - Healthcare Benefits Management'
    },
    {
        'customer_name': 'MedRight for Medical Claims',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'TPA-MEDRIGHT',
        'insurance_no': 'EG-MR-04',
        'insurance_type': 'TPA',
        'country_of_business': ['Egypt', 'United Arab Emirates'],
        'remark': 'Leading Egyptian domestic TPA & medical claim administrator'
    },
    {
        'customer_name': 'Prime Health',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'TPA-PRIME',
        'insurance_no': 'EG-PRIME-05',
        'insurance_type': 'TPA',
        'country_of_business': ['Egypt'],
        'remark': 'Major domestic health claims manager & MedNet partner'
    },
    {
        'customer_name': 'Care Plus Egypt',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'TPA-CAREPLUS',
        'insurance_no': 'EG-CAREP-06',
        'insurance_type': 'TPA',
        'country_of_business': ['Egypt'],
        'remark': 'Specialized TPA for corporate healthcare schemes'
    },
    {
        'customer_name': 'Inaya Egypt',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'TPA-INAYA',
        'insurance_no': 'EG-INAYA-07',
        'insurance_type': 'TPA',
        'country_of_business': ['Egypt', 'Saudi Arabia', 'United Arab Emirates'],
        'remark': 'Regional TPA healthcare services'
    },
    {
        'customer_name': 'AXA Egypt (AXA OneHealth)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-AXA',
        'insurance_no': 'EG-AXA-10',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt', 'United Arab Emirates', 'Saudi Arabia', 'France', 'United Kingdom'],
        'remark': 'Comprehensive corporate and individual health plans'
    },
    {
        'customer_name': 'Bupa Egypt Insurance',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-BUPA',
        'insurance_no': 'EG-BUPA-11',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt', 'Saudi Arabia', 'United Arab Emirates', 'United Kingdom'],
        'remark': 'Premium international and local private medical insurance'
    },
    {
        'customer_name': 'MetLife Egypt',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-METLIFE',
        'insurance_no': 'EG-MET-12',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt', 'United Arab Emirates', 'Saudi Arabia', 'Kuwait', 'Jordan', 'United States'],
        'remark': 'American Life Insurance Company (MetLife Alico)'
    },
    {
        'customer_name': 'Allianz Egypt',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-ALLIANZ',
        'insurance_no': 'EG-ALLZ-13',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt', 'Saudi Arabia', 'United Arab Emirates', 'Germany'],
        'remark': 'Allianz Life Assurance and Property & Casualty'
    },
    {
        'customer_name': 'Misr Insurance (مصر للتأمين)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-MISR',
        'insurance_no': 'EG-MISR-14',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt'],
        'remark': 'Largest state-owned insurance entity in Egypt'
    },
    {
        'customer_name': 'GIG Egypt (المصرية للتأمين التكافلي)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-GIG',
        'insurance_no': 'EG-GIG-15',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt', 'Kuwait', 'Bahrain', 'Jordan', 'United Arab Emirates'],
        'remark': 'Gulf Insurance Group - Takaful medical coverage'
    },
    {
        'customer_name': 'Mohandes Insurance (المهندس للتأمين)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-MOHANDES',
        'insurance_no': 'EG-MOH-16',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt'],
        'remark': 'Licensed general medical and syndicate insurer'
    },
    {
        'customer_name': 'Delta Insurance (الدلتا للتأمين)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-DELTA',
        'insurance_no': 'EG-DLT-17',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt'],
        'remark': 'Longstanding private Egyptian medical insurance provider'
    },
    {
        'customer_name': 'Royal Insurance Egypt (رويال للتأمين)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-ROYAL',
        'insurance_no': 'EG-ROYAL-18',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt'],
        'remark': 'Corporate group healthcare schemes'
    },
    {
        'customer_name': 'Suez Canal Insurance (قناة السويس للتأمين)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-SCI',
        'insurance_no': 'EG-SCI-19',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt'],
        'remark': 'General and institutional medical coverage'
    },
    {
        'customer_name': 'Watania Insurance (الشركة الوطنية للتأمين)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'INS-WATANIA',
        'insurance_no': 'EG-WAT-20',
        'insurance_type': 'Direct Insurer',
        'country_of_business': ['Egypt'],
        'remark': 'Specialized healthcare and employee benefit programs'
    },
    {
        'customer_name': 'Universal Health Insurance Authority (الهيئة العامة للتأمين الصحي الشامل)',
        'customer_group': 'Healthcare Insurance Payer',
        'insurance_code': 'GOV-UHIA',
        'insurance_no': 'EG-UHIA-21',
        'insurance_type': 'Government Authority',
        'country_of_business': ['Egypt'],
        'remark': 'Egyptian government mandatory universal health coverage scheme'
    }
]

ins_json_path = os.path.join(data_dir, '04_egyptian_insurance_and_tpa.json')
with open(ins_json_path, 'w', encoding='utf-8') as f:
    json.dump(companies, f, ensure_ascii=False, indent=2)

ins_csv_path = os.path.join(data_dir, '04_egyptian_insurance_and_tpa.csv')
with open(ins_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['customer_name', 'customer_group', 'insurance_code', 'insurance_no', 'insurance_type', 'country_of_business', 'remark'])
    writer.writeheader()
    for c in companies:
        row = dict(c)
        row['country_of_business'] = ", ".join(c['country_of_business'])
        writer.writerow(row)

print(f"✓ [4/7] Generated 04_egyptian_insurance_and_tpa.json/.csv ({len(companies)} insurers)")

# -------------------------------------------------------------
# 5. Radiology Procedure Templates
# -------------------------------------------------------------
radio_src = os.path.join(source_dir, r'database\seeders\data-sources\Radio-tests-cedars-sinai.org.csv')
radio_list = []
with open(radio_src, 'r', encoding='utf-8-sig') as f:
    reader = csv.DictReader(f)
    for row in reader:
        name = clean_val(row.get('test_name'))
        if not name:
            continue
        cat = clean_val(row.get('category_name')) or 'Radiology'
        apprev = clean_val(row.get('test_apprev'))
        instr = clean_val(row.get('instructions'))
        prec = clean_val(row.get('precausions'))
        notes = clean_val(row.get('notes'))
        
        radio_list.append({
            'procedure_name': name,
            'procedure_category': cat,
            'medical_department': 'Radiology',
            'abbreviation': apprev,
            'instructions': instr,
            'precautions': prec,
            'notes': notes,
            'is_billable': 1
        })

radio_csv_path = os.path.join(data_dir, '05_radiology_procedure_templates.csv')
with open(radio_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['procedure_name', 'procedure_category', 'medical_department', 'abbreviation', 'instructions', 'precautions', 'notes', 'is_billable'])
    writer.writeheader()
    writer.writerows(radio_list)

print(f"✓ [5/7] Generated 05_radiology_procedure_templates.csv ({len(radio_list)} procedures)")

# -------------------------------------------------------------
# 6. Lab Test Templates & Categories
# -------------------------------------------------------------
lab_src = os.path.join(source_dir, r'database\seeders\data-sources\Final-full-no-dup_Lab_Tests.csv')
lab_categories = set()
lab_templates = []

with open(lab_src, 'r', encoding='utf-8-sig') as f:
    reader = csv.DictReader(f)
    for row in reader:
        name = clean_val(row.get('test_name'))
        if not name:
            continue
        cat = clean_val(row.get('category_name')) or 'General Laboratory'
        lab_categories.add(cat)
        apprev = clean_val(row.get('test_apprev'))
        raw_labels = clean_val(row.get('json_labels'))
        
        sub_parameters = []
        if raw_labels:
            try:
                cleaned_labels = raw_labels.replace("'", '"')
                sub_parameters = json.loads(cleaned_labels)
            except Exception:
                sub_parameters = []
        
        template_type = 'Compound' if len(sub_parameters) > 0 else 'Single'
        
        lab_templates.append({
            'lab_test_name': name,
            'lab_test_code': apprev or re.sub(r'[^a-zA-Z0-9_]', '_', name)[:30],
            'lab_test_category': cat,
            'lab_test_template_type': template_type,
            'department': 'Laboratory',
            'sub_parameters': sub_parameters,
            'instructions': clean_val(row.get('instructions')),
            'indications': clean_val(row.get('indications')),
            'notes': clean_val(row.get('notes'))
        })

lab_cat_csv_path = os.path.join(data_dir, '06_lab_test_template_categories.csv')
with open(lab_cat_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['category_name', 'department'])
    writer.writeheader()
    for cat in sorted(lab_categories):
        writer.writerow({'category_name': cat, 'department': 'Laboratory'})

lab_json_path = os.path.join(data_dir, '06_lab_test_templates.json')
with open(lab_json_path, 'w', encoding='utf-8') as f:
    json.dump(lab_templates, f, ensure_ascii=False, indent=2)

lab_csv_path = os.path.join(data_dir, '06_lab_test_templates.csv')
with open(lab_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['lab_test_name', 'lab_test_code', 'lab_test_category', 'lab_test_template_type', 'department', 'sub_parameters_count', 'sub_parameters_list', 'instructions', 'indications', 'notes'])
    writer.writeheader()
    for t in lab_templates:
        writer.writerow({
            'lab_test_name': t['lab_test_name'],
            'lab_test_code': t['lab_test_code'],
            'lab_test_category': t['lab_test_category'],
            'lab_test_template_type': t['lab_test_template_type'],
            'department': t['department'],
            'sub_parameters_count': len(t['sub_parameters']),
            'sub_parameters_list': ", ".join(t['sub_parameters']),
            'instructions': t['instructions'],
            'indications': t['indications'],
            'notes': t['notes']
        })

print(f"✓ [6/7] Generated 06_lab_test_template_categories.csv ({len(lab_categories)} cats) & 06_lab_test_templates ({len(lab_templates)} tests)")

# -------------------------------------------------------------
# 7. Common Diagnoses (343 curated diagnoses)
# -------------------------------------------------------------
diag_src = os.path.join(source_dir, r'database\seeders\data-sources\diagnoses-nhsinform.scot-list-small.csv')
diagnoses = []
with open(diag_src, 'r', encoding='utf-8-sig') as f:
    reader = csv.DictReader(f)
    for row in reader:
        name = clean_val(row.get('diagnosis_name'))
        if not name:
            continue
        apprev = clean_val(row.get('diagnosis_apprev'))
        body_sys = clean_val(row.get('body_system')) or clean_val(row.get('history_section_name'))
        spec = clean_val(row.get('speciality'))
        pop = clean_val(row.get('popularity'))
        
        diagnoses.append({
            'diagnosis_name': name,
            'diagnosis_code': apprev or re.sub(r'[^a-zA-Z0-9_]', '_', name)[:30],
            'medical_code_standard': 'ICD-10',
            'body_system': body_sys,
            'speciality': spec,
            'popularity_rank': pop if pop else '0',
            'is_common_diagnosis': 1
        })

diag_csv_path = os.path.join(data_dir, '07_common_diagnoses.csv')
with open(diag_csv_path, 'w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=['diagnosis_name', 'diagnosis_code', 'medical_code_standard', 'body_system', 'speciality', 'popularity_rank', 'is_common_diagnosis'])
    writer.writeheader()
    writer.writerows(diagnoses)

print(f"✓ [7/7] Generated 07_common_diagnoses.csv ({len(diagnoses)} diagnoses)")
print("=" * 60)
print("🎉 All 7 ERPNext HMS seeders built successfully in Nutrishift-Portal!")
print("=" * 60)
