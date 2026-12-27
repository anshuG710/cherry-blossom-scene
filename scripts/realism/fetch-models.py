"""Download the photoscanned models listed in models.json from Poly Haven (CC0), one folder each.

  python scripts/realism/fetch-models.py <empty folder>

A model that came from somewhere else (a Rodin export, for example) goes in <folder>/<slot>/ as a .glb; build-props.py prefers it.
"""
import concurrent.futures as cf, json, pathlib, sys, urllib.request
OUT = pathlib.Path(sys.argv[1]).resolve(); SLOTS = json.loads((pathlib.Path(__file__).parent / 'models.json').read_text())
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-build/1.0'}), timeout=60).read()
def fetch(item):
    slot, spec = item; name = spec['from']; at = OUT / name
    if any((OUT / slot).glob('*.glb')) or (at / 'done').exists(): return slot, 0
    files = json.loads(get(f'https://api.polyhaven.com/files/{name}'))['gltf']['1k']['gltf']; todo = {f'{name}.gltf': files['url'], **{k: v['url'] for k, v in files['include'].items()}}; size = 0
    for rel, url in todo.items():
        path = (at / rel).resolve(); assert path.is_relative_to(at) and url.startswith('https://dl.polyhaven.org/'), (rel, url)
        path.parent.mkdir(parents=True, exist_ok=True); data = get(url); path.write_bytes(data); size += len(data)
    (at / 'done').touch(); return slot, size
with cf.ThreadPoolExecutor(8) as pool:
    jobs = {pool.submit(fetch, i): i[0] for i in SLOTS.items()}; total = 0
    for j in cf.as_completed(jobs):
        try: total += j.result()[1]
        except Exception as e: print('FAILED', jobs[j], repr(e)[:200])
print(len(SLOTS), 'slots,', total // 2**20, 'MB')
