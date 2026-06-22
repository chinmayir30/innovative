import json
from collections import Counter

def get_names(p):
    n = [p.get('name', 'UNKNOWN')]
    if 'products' in p and p['products']:
        for sp in p['products']:
            if sp:
                n.extend(get_names(sp))
    return n

with open('/mnt/GameSpace/prth.old.files/codebase/innovate_electronics/backend/rfnmcOG copy.json', 'r') as f:
    data = json.load(f)

all_names = []
for item in data[0]['items']:
    all_names.extend(get_names(item))

counts = Counter(all_names)
dups = [(name, count) for name, count in counts.items() if count > 1]
dups.sort(key=lambda x: x[1], reverse=True)

print(f"Total products: {len(all_names)}")
print(f"Unique names: {len(counts)}")
print("\nTop Duplicates:")
for name, count in dups[:30]:
    print(f"- {name}: {count}")
