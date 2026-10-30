"""
ERPNext Healthcare (HMS) Master Seeder Script
---------------------------------------------
Idempotent bench script to seed healthcare masters into ERPNext HMS.
Safe to run multiple times without duplicating records.

Usage inside Frappe / Bench:
    bench --site <your-site-name> execute erpnext_hms_seeders.seed_erpnext.run
Or via python in bench console:
    import erpnext_hms_seeders.seed_erpnext as seeder
    seeder.run()
"""

import os
import json
import csv
import frappe

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")


def run():
    print("=" * 65)
    print("🚀 Starting ERPNext Healthcare (HMS) Seeders Pipeline")
    print("=" * 65)
    
    frappe.set_user("Administrator")
    
    seed_medical_departments()
    seed_service_items()
    seed_healthcare_packages()
    seed_insurance_companies()
    seed_radiology_templates()
    seed_lab_test_templates()
    seed_common_diagnoses()
    
    frappe.db.commit()
    print("=" * 65)
    print("✅ ERPNext Healthcare (HMS) Seeding Completed Successfully!")
    print("=" * 65)


def seed_medical_departments():
    print("\n[1/7] Seeding Medical Departments...")
    csv_path = os.path.join(DATA_DIR, "01_medical_departments.csv")
    if not os.path.exists(csv_path):
        print(f"  ❌ File not found: {csv_path}")
        return

    count = 0
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            dept_name = row["name"].strip()
            if not dept_name:
                continue

            if not frappe.db.exists("Medical Department", dept_name):
                doc = frappe.new_doc("Medical Department")
                doc.department = dept_name
                # If custom field exists for arabic title
                if hasattr(doc, "department_name_arabic"):
                    doc.department_name_arabic = row.get("department_name_arabic", "")
                doc.insert(ignore_permissions=True)
                count += 1
            else:
                # Update existing if needed
                doc = frappe.get_doc("Medical Department", dept_name)
                if hasattr(doc, "department_name_arabic"):
                    doc.department_name_arabic = row.get("department_name_arabic", "")
                    doc.save(ignore_permissions=True)

    print(f"  ✓ Processed Medical Departments. Newly created: {count}")


def seed_service_items():
    print("\n[2/7] Seeding Service Item Groups & Consultation Items...")
    
    # 1. Item Groups
    cat_path = os.path.join(DATA_DIR, "02_service_item_groups.csv")
    if os.path.exists(cat_path):
        # Ensure root Healthcare Services group exists
        if not frappe.db.exists("Item Group", "Healthcare Services"):
            root_grp = frappe.new_doc("Item Group")
            root_grp.item_group_name = "Healthcare Services"
            root_grp.parent_item_group = "All Item Groups"
            root_grp.is_group = 1
            root_grp.insert(ignore_permissions=True)

        with open(cat_path, "r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            for row in reader:
                grp_name = row["item_group_name"].strip()
                if not frappe.db.exists("Item Group", grp_name):
                    grp = frappe.new_doc("Item Group")
                    grp.item_group_name = grp_name
                    grp.parent_item_group = "Healthcare Services"
                    grp.is_group = 0
                    grp.insert(ignore_permissions=True)

    # 2. Items
    item_path = os.path.join(DATA_DIR, "02_service_items.csv")
    if not os.path.exists(item_path):
        print(f"  ❌ File not found: {item_path}")
        return

    count = 0
    with open(item_path, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            code = row["item_code"].strip()
            name = row["item_name"].strip()
            rate = float(row.get("standard_rate", 0))
            grp = row.get("item_group", "Healthcare Services")

            if not frappe.db.exists("Item", code):
                item = frappe.new_doc("Item")
                item.item_code = code
                item.item_name = name
                item.item_group = grp if frappe.db.exists("Item Group", grp) else "Healthcare Services"
                item.is_stock_item = 0
                item.is_sales_item = 1
                item.is_service_item = 1
                item.stock_uom = "Nos"
                item.standard_rate = rate
                item.description = row.get("description", "")
                item.insert(ignore_permissions=True)
                count += 1
            else:
                # Update standard selling rate if existing
                item = frappe.get_doc("Item", code)
                item.standard_rate = rate
                item.save(ignore_permissions=True)

    print(f"  ✓ Processed Service Items. Newly created: {count}")


def seed_healthcare_packages():
    print("\n[3/7] Seeding Healthcare Packages...")
    pkg_path = os.path.join(DATA_DIR, "03_healthcare_packages.json")
    if not os.path.exists(pkg_path):
        print(f"  ❌ File not found: {pkg_path}")
        return

    if not frappe.db.exists("DocType", "Healthcare Package"):
        print("  ⚠️ DocType 'Healthcare Package' is not installed in this ERPNext site. Skipping.")
        return

    with open(pkg_path, "r", encoding="utf-8") as f:
        packages = json.load(f)

    count = 0
    for pkg in packages:
        pname = pkg["package_name"].strip()
        pcode = pkg["package_code"].strip()

        if not frappe.db.exists("Healthcare Package", {"package_code": pcode}):
            pdoc = frappe.new_doc("Healthcare Package")
            pdoc.package_name = pname
            pdoc.package_code = pcode
            pdoc.description = pkg.get("description", "")
            if hasattr(pdoc, "discount_percentage"):
                pdoc.discount_percentage = pkg.get("discount_percentage", 0)
            pdoc.insert(ignore_permissions=True)
            count += 1

    print(f"  ✓ Processed Healthcare Packages. Newly created: {count}")


def seed_insurance_companies():
    print("\n[4/7] Seeding Egyptian Insurance Companies & TPAs...")
    ins_path = os.path.join(DATA_DIR, "04_egyptian_insurance_and_tpa.json")
    if not os.path.exists(ins_path):
        print(f"  ❌ File not found: {ins_path}")
        return

    # Ensure Customer Group 'Healthcare Insurance Payer' exists
    grp_name = "Healthcare Insurance Payer"
    if not frappe.db.exists("Customer Group", grp_name):
        cgrp = frappe.new_doc("Customer Group")
        cgrp.customer_group_name = grp_name
        cgrp.is_group = 0
        cgrp.insert(ignore_permissions=True)

    with open(ins_path, "r", encoding="utf-8") as f:
        companies = json.load(f)

    count = 0
    for comp in companies:
        cname = comp["customer_name"].strip()
        if not frappe.db.exists("Customer", cname):
            cust = frappe.new_doc("Customer")
            cust.customer_name = cname
            cust.customer_group = grp_name
            cust.customer_type = "Company"
            cust.territory = "Egypt"
            
            # Country of business list
            countries = ", ".join(comp.get("country_of_business", []))
            if hasattr(cust, "country_of_business"):
                cust.country_of_business = countries
            
            cust.insert(ignore_permissions=True)
            count += 1

    print(f"  ✓ Processed Egyptian Insurance & TPAs as Customers. Newly created: {count}")


def seed_radiology_templates():
    print("\n[5/7] Seeding Radiology Procedure Templates...")
    radio_path = os.path.join(DATA_DIR, "05_radiology_procedure_templates.csv")
    if not os.path.exists(radio_path):
        print(f"  ❌ File not found: {radio_path}")
        return

    if not frappe.db.exists("DocType", "Clinical Procedure Template"):
        print("  ⚠️ DocType 'Clinical Procedure Template' not found. Skipping.")
        return

    count = 0
    with open(radio_path, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            pname = row["procedure_name"].strip()
            if not pname:
                continue

            if not frappe.db.exists("Clinical Procedure Template", pname):
                proc = frappe.new_doc("Clinical Procedure Template")
                proc.template = pname
                proc.medical_department = "Radiology"
                proc.description = f"{row.get('instructions', '')} {row.get('precautions', '')}".strip()
                proc.insert(ignore_permissions=True)
                count += 1

    print(f"  ✓ Processed Radiology Procedure Templates. Newly created: {count}")


def seed_lab_test_templates():
    print("\n[6/7] Seeding Laboratory Categories & Lab Test Templates...")
    
    # 1. Categories
    cat_path = os.path.join(DATA_DIR, "06_lab_test_template_categories.csv")
    if os.path.exists(cat_path) and frappe.db.exists("DocType", "Lab Test Template Category"):
        with open(cat_path, "r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            for row in reader:
                cname = row["category_name"].strip()
                if cname and not frappe.db.exists("Lab Test Template Category", cname):
                    cat_doc = frappe.new_doc("Lab Test Template Category")
                    cat_doc.category_name = cname
                    cat_doc.insert(ignore_permissions=True)

    # 2. Templates
    lab_json_path = os.path.join(DATA_DIR, "06_lab_test_templates.json")
    if not os.path.exists(lab_json_path):
        print(f"  ❌ File not found: {lab_json_path}")
        return

    if not frappe.db.exists("DocType", "Lab Test Template"):
        print("  ⚠️ DocType 'Lab Test Template' not found. Skipping.")
        return

    with open(lab_json_path, "r", encoding="utf-8") as f:
        lab_tests = json.load(f)

    count = 0
    for t in lab_tests:
        tname = t["lab_test_name"].strip()
        tcode = t["lab_test_code"].strip()
        if not tname:
            continue

        if not frappe.db.exists("Lab Test Template", tname):
            doc = frappe.new_doc("Lab Test Template")
            doc.lab_test_name = tname
            doc.lab_test_code = tcode
            doc.lab_test_group = t.get("lab_test_category", "General Laboratory")
            doc.lab_test_template_type = t.get("lab_test_template_type", "Single")
            doc.department = "Laboratory"
            
            # If compound, add sub-parameters in normal test items child table
            if doc.lab_test_template_type == "Compound" and hasattr(doc, "normal_test_items"):
                for param in t.get("sub_parameters", []):
                    doc.append("normal_test_items", {
                        "lab_test_name": param,
                        "lab_test_event": param
                    })

            doc.insert(ignore_permissions=True)
            count += 1

    print(f"  ✓ Processed Lab Test Templates. Newly created: {count}")


def seed_common_diagnoses():
    print("\n[7/7] Seeding Curated Common Diagnoses (343 Diagnoses)...")
    diag_path = os.path.join(DATA_DIR, "07_common_diagnoses.csv")
    if not os.path.exists(diag_path):
        print(f"  ❌ File not found: {diag_path}")
        return

    # Ensure Medical Code Standard 'ICD-10' exists
    if frappe.db.exists("DocType", "Medical Code Standard"):
        if not frappe.db.exists("Medical Code Standard", "ICD-10"):
            std = frappe.new_doc("Medical Code Standard")
            std.medical_code_standard = "ICD-10"
            std.description = "International Classification of Diseases, 10th Revision"
            std.insert(ignore_permissions=True)

    target_doctype = "Medical Code" if frappe.db.exists("DocType", "Medical Code") else ("Diagnosis" if frappe.db.exists("DocType", "Diagnosis") else None)
    if not target_doctype:
        print("  ⚠️ Neither 'Medical Code' nor 'Diagnosis' DocType found. Skipping.")
        return

    count = 0
    with open(diag_path, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            dname = row["diagnosis_name"].strip()
            dcode = row["diagnosis_code"].strip()
            if not dname:
                continue

            if target_doctype == "Medical Code":
                if not frappe.db.exists("Medical Code", {"medical_code": dcode}):
                    mcode = frappe.new_doc("Medical Code")
                    mcode.medical_code = dcode
                    mcode.medical_code_standard = "ICD-10"
                    mcode.description = dname
                    if hasattr(mcode, "is_common_diagnosis"):
                        mcode.is_common_diagnosis = 1
                    mcode.insert(ignore_permissions=True)
                    count += 1
            else:
                if not frappe.db.exists("Diagnosis", dname):
                    diag = frappe.new_doc("Diagnosis")
                    diag.diagnosis_name = dname
                    diag.code = dcode
                    diag.insert(ignore_permissions=True)
                    count += 1

    print(f"  ✓ Processed Common Diagnoses into '{target_doctype}'. Newly created: {count}")


if __name__ == "__main__":
    run()
