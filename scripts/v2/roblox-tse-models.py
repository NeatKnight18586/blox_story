"""R1 ROBLOX: a Town Story Engine prop bundle (assets/models/<id>/model.json + model.npz, Blender axes x, -z, y, base on z = 0)
-> one baked item JSON for engine/roblox.js (Roblox axes: +Y up), written into the gitignored cache only.
    python3 -I scripts/v2/roblox-tse-models.py <tse>/assets/models/<id> <cache>/items/<id>.tse.json
Groups: solid (flat face colours), neon (emissive). Faces keep their own colour (one colour per triangle)."""
import json
import sys

import numpy as np

src, out = sys.argv[1], sys.argv[2]
meta = json.load(open(src + '/model.json'))
d = np.load(src + '/model.npz')
meshes, tris = [], 0
for g in ('solid', 'neon', 'glass'):
    if g + '_v' not in d.files:
        continue
    v, f, c = d[g + '_v'], d[g + '_f'], d[g + '_c']
    # blender (x, y, z) = roblox (x, -z, y)  ->  roblox (x, y, z) = (x, z_b, -y_b)
    p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    tri = p[f]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    pos = tri.reshape(-1, 3)
    nrm = np.repeat(n, 3, 0)
    col = np.repeat(np.clip(c, 0, 1), 3, 0)
    meshes.append({'name': g, 'neon': g == 'neon', 'glass': g == 'glass', 'pos': np.round(pos, 4).ravel().tolist(), 'nrm': np.round(nrm, 4).ravel().tolist(),
                   'vrgb': np.round(col, 3).ravel().tolist(), 'idx': list(range(len(pos))), 'uv': None, 'tex': None, 'color': [1, 1, 1]})
    tris += len(f)
json.dump({'id': meta['id'], 'kind': 'model', 'ok': tris > 0, 'name': meta['name'], 'tris': tris, 'meshes': meshes, 'sizeStuds': meta.get('size_studs')}, open(out, 'w'))
