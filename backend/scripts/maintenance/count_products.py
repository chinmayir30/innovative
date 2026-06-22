import json

def count_products(p):
    c = 1
    if 'products' in p and p['products']:
        for sp in p['products']:
            c += count_products(sp)
    return c

with open('/mnt/GameSpace/prth.old.files/codebase/innovate_electronics/backend/rfnmcOG copy.json', 'r') as f:
    data = json.load(f)

for item in data[0]['items']:
    total = 0
    if 'products' in item:
        for p in item['products']:
            total += count_products(p)
    print(f"{item['name']}: {total}")
