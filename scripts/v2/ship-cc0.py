"""SHIP-1a: fetch the two CC0 comparison ships into the cache (renders/cache/ships/cc0/, never tracked): Kenney Pirate Kit (CC0, kenney.nl) and
GalleonOGA (CC0, opengameart.org). Page-scrape for the zip link (tolerant: a miss is reported, not fatal). Writes cc0.json (source + licence).
    python3 scripts/v2/ship-cc0.py renders/cache/ships/cc0"""
import json, os, re, sys, urllib.request, urllib.parse, zipfile, io, glob

out = sys.argv[1] if len(sys.argv) > 1 else 'renders/cache/ships/cc0'
os.makedirs(out, exist_ok=True)
UA = {'User-Agent': 'blox-story-farm'}


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()


SRC = [
    dict(id='cc0-kenney', name='Kenney Pirate Kit: ship', page='https://kenney.nl/assets/pirate-kit', licence='CC0 1.0', author='Kenney', want=r'ship[-_ ]?pirate[-_ ]?large|ship[-_ ]?large|ship'),
    dict(id='cc0-oga', name='GalleonOGA', page='https://opengameart.org/content/galleon-oga', licence='CC0 1.0', author='OpenGameArt', want=r'galleon'),
]
res = []
for s in SRC:
    r = dict(id=s['id'], name=s['name'], source=s['page'], licence=s['licence'], author=s['author'], ok=False)
    try:
        html = get(s['page']).decode('utf8', 'ignore')
        links = re.findall(r'(?:href|src|data-url)="([^"]+\.(?:zip|glb|gltf|obj|dae|fbx))"', html, re.I)
        links = [l if l.startswith('http') else urllib.parse.urljoin(s['page'], l) for l in links] if links else []
        r['links'] = links[:6]
        d = os.path.join(out, s['id']); os.makedirs(d, exist_ok=True)
        for l in links:
            b = get(l)
            if l.lower().endswith('.zip'):
                zipfile.ZipFile(io.BytesIO(b)).extractall(d)
            else:
                open(os.path.join(d, os.path.basename(l)), 'wb').write(b)
        files = [f for f in glob.glob(d + '/**/*', recursive=True) if os.path.isfile(f)]
        pick = [f for f in files if re.search(s['want'], os.path.basename(f), re.I) and f.lower().endswith(('.glb', '.gltf', '.obj', '.dae'))]
        pick.sort(key=lambda f: (not f.lower().endswith('.glb'), -os.path.getsize(f)))
        if not pick:
            pick = sorted([f for f in files if f.lower().endswith(('.glb', '.gltf', '.obj', '.dae'))], key=lambda f: -os.path.getsize(f))
        if pick:
            r.update(ok=True, file=os.path.relpath(pick[0]), files=len(files))
        else:
            r['why'] = 'no model file found (%d files)' % len(files)
    except Exception as e:
        r['why'] = str(e)[:160]
    res.append(r)
    print(r['id'], 'OK ' + r['file'] if r['ok'] else 'MISS ' + r.get('why', ''))
json.dump(res, open(os.path.join(out, 'cc0.json'), 'w'), indent=1)
