#!/usr/bin/env python3
"""scripts/v2/lock2brief.py — the shared PICTURE_LOCK.md reader + format 8 lock gate (L3, owner 2026-12-02; stories/fearbell/lock2brief.py stays
the fearbell-local Brief writer). Reads the lock table by its HEADER names (any order): `#`, a time column (`≈t` / `t` / `VO (start)` / `time`,
seconds or m:ss; else the row's Line words aligned to stories/<slug>/cues.json), `Line`, `MUST SEE`, `Sync word`, `Camera`, `Location`, `Notes`
and the format 8 `clue` column (the odd-one-out clue the ending explains; empty / `-` = none). Writes stories/<slug>/build/lock2brief.json
(rows with start, clue, the rest verbatim). FAILS (exit 1) when no row starting in the first 10 s has a clue (format 8 hook ladder).
  python3 scripts/v2/lock2brief.py --story <slug> [--format 8] [--clue-by 10]
"""
import argparse, json, os, re, sys

TIME_COLS = ('≈t', 't', 'vo (start)', 'time', 'start')
norm = lambda w: re.sub(r"[^\w']", '', w.replace('’', "'")).lower().strip("'")


def parse_time(v):
    """'7.2' / '0:07' / '1:02.5' / '≈7 s' → seconds, or None (pure)."""
    v = (v or '').replace('≈', '').replace('s', '').strip()
    m = re.match(r'^(\d+):(\d+(?:\.\d+)?)$', v)
    if m: return int(m.group(1)) * 60 + float(m.group(2))
    try: return float(v)
    except ValueError: return None


def lock_rows(md):
    """The lock table → [{col: value}] keyed by lower-case header names, plus `n` (pure)."""
    rows, head = [], None
    for ln in md.splitlines():
        if not ln.startswith('|'): head = None if not ln.strip() else head; continue
        c = [x.strip() for x in ln.strip().strip('|').split('|')]
        if head is None:
            if c and c[0] == '#': head = [x.lower() for x in c]
            continue
        if not re.match(r'^\d+$', c[0]): continue
        r = dict(zip(head, c + [''] * (len(head) - len(c)))); r['n'] = int(c[0]); rows.append(r)
    return rows


def row_starts(rows, cues=None):
    """Start time of every row: its time column, else its Line words aligned in order to the cue words (pure)."""
    tc = next((k for k in TIME_COLS if rows and k in rows[0]), None); W = [w for l in (cues or {}).get('lines', []) for w in l['words']]; i = 0
    for r in rows:
        r['start'] = parse_time(r.get(tc)) if tc else None
        toks = [norm(x) for x in r.get('line', '').split() if norm(x)]
        if r['start'] is None and toks and [norm(w['w']) for w in W[i:i + len(toks)]] == toks: r['start'] = W[i]['start']
        if toks and [norm(w['w']) for w in W[i:i + len(toks)]] == toks: i += len(toks)
    return rows


def clue_of(r):
    v = (r.get('clue') or '').strip(); return '' if v in ('', '-', '—', 'none') else v


def check_clue(rows, by=10.0):
    """→ (ok, message) (pure): a row starting before `by` s carries a clue."""
    if not rows or 'clue' not in rows[0]: return False, 'PICTURE_LOCK has no `clue` column (format 8)'
    hit = [r for r in rows if r.get('start') is not None and r['start'] < by and clue_of(r)]
    return (True, f"clue in the first {by:.0f} s: row {hit[0]['n']} ({clue_of(hit[0])})") if hit else (False, f'no row in the first {by:.0f} s has a clue (format 8 hook ladder: the odd-one-out the ending explains)')


def main():
    a = argparse.ArgumentParser(); a.add_argument('--story', required=True); a.add_argument('--format', type=int, default=8); a.add_argument('--clue-by', type=float, default=10.0); o = a.parse_args()
    root = f'stories/{o.story}'; cp = f'{root}/cues.json'
    rows = row_starts(lock_rows(open(f'{root}/PICTURE_LOCK.md').read()), json.load(open(cp)) if os.path.exists(cp) else None)
    ok, msg = check_clue(rows, o.clue_by) if o.format >= 8 else (True, 'format < 8: no clue gate')
    os.makedirs(f'{root}/build', exist_ok=True); json.dump({'rows': rows, 'clueGate': {'ok': ok, 'msg': msg}}, open(f'{root}/build/lock2brief.json', 'w'), indent=1, ensure_ascii=False)
    print(('PASS ' if ok else 'FAIL ') + msg + f' · {len(rows)} rows'); sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
