import urllib.request
import urllib.parse
import json
import ssl
import sys

sys.stdout.reconfigure(encoding='utf-8')

ctx = ssl.create_default_context()

env = {}
with open('.env.local', 'r', encoding='utf-8') as f:
    for line in f:
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            k, v = line.split('=', 1)
            env[k.strip()] = v.strip()

base_url = env['ERPNEXT_URL'].rstrip('/')
auth = f"token {env['ERPNEXT_ADMIN_API_KEY']}:{env['ERPNEXT_ADMIN_API_SECRET']}"

def get(path):
    encoded_path = urllib.parse.quote(path, safe="/?=&")
    req = urllib.request.Request(f"{base_url}{encoded_path}", headers={'Authorization': auth})
    try:
        with urllib.request.urlopen(req, context=ctx) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return {'status': e.code, 'error': e.read().decode()}

doctypes_to_check = [
    'Medical Department',
    'Item Group',
    'Item',
    'Customer Group',
    'Customer',
    'Healthcare Package',
    'Clinical Procedure Template',
    'Lab Test Template Category',
    'Lab Test Template',
    'Medical Code Standard',
    'Medical Code',
    'Diagnosis'
]

print("\n--- DocType Availability & Required Fields ---")
for dt in doctypes_to_check:
    res = get(f'/api/resource/DocType/{dt}')
    if 'error' in res:
        print(f"❌ {dt}: Not Available ({res.get('status')})")
    else:
        req_fields = [f['fieldname'] for f in res.get('data', {}).get('fields', []) if f.get('reqd')]
        print(f"✓ {dt}: Available. Required fields: {req_fields}")


