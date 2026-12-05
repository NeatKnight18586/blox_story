#!/usr/bin/env python3
"""SHIP-3e reference gate: fetch Poly Haven's own preview image of ship_pinnace (farm only; the cloud session has no Poly Haven access).
  python3 scripts/v2/fleet-ref-thumb.py --out renders/s/REF_polyhaven.png [--id ship_pinnace]
Tries the asset listing's thumbnail_url first, then the CDN thumbnail at 1024 px. Never fails the shard: prints what it got (or why not). Stdlib only."""
import argparse, json, sys, urllib.request

UA = {'User-Agent': 'blox-story-asset-fetch/1.0'}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--id', default='ship_pinnace'); a = ap.parse_args()
    urls = []
    try:
        info = json.loads(get(f'https://api.polyhaven.com/assets?t=models'))[a.id]
        t = info.get('thumbnail_url')
        if t: urls.append(t.split('?')[0] + '?width=1024&height=1024'); urls.append(t)
    except Exception as e:
        print('listing failed:', e, file=sys.stderr)
    urls.append(f'https://cdn.polyhaven.com/asset_img/thumbs/{a.id}.png?width=1024&height=1024')
    for u in urls:
        try:
            b = get(u)
            if len(b) > 2000:
                open(a.out, 'wb').write(b); print('thumbnail', u, len(b), 'bytes ->', a.out); return
        except Exception as e:
            print('failed', u, e, file=sys.stderr)
    print('NO Poly Haven thumbnail fetched', file=sys.stderr)


main()
