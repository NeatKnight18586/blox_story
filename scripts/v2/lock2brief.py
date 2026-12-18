#!/usr/bin/env python3
"""scripts/v2/lock2brief.py — the shared PICTURE_LOCK.md reader + format 8 lock gate (L3, owner 2026-12-02; stories/fearbell/lock2brief.py stays
the fearbell-local Brief writer). Reads the lock table by its HEADER names (any order): `#`, a time column (`≈t` / `t` / `VO (start)` / `time`,
seconds or m:ss; else the row's Line words aligned to stories/<slug>/cues.json), `Line`, `MUST SEE`, `Sync word`, `Camera`, `Location`, `Notes`
and the format 8 `clue` column (the odd-one-out clue the ending explains; empty / `-` = none). Writes stories/<slug>/build/lock2brief.json
(rows with start, clue, the rest verbatim). FAILS (exit 1) when no row starting in the first 10 s has a clue (format 8 hook ladder).
  python3 scripts/v2/lock2brief.py --story <slug> [--format 8] [--clue-by 10]
  python3 scripts/v2/lock2brief.py --story <slug> --brief      (flight-table locks, e.g. sea-rope) writes stories/<slug>/BRIEF.md: ONE ROW PER lock row (rows of the `Row → MUST SEE index`),
      Line = script.txt line n, VO words anchored to cues.json (the SYNC word is the emphasis word, its onset is the row's stop time), flight / sizes from the flight table,
      camera staging from stories/<slug>/staging.json (data, hand-authored). The BRIEF is generated: edit the lock / staging, never the BRIEF.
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


SZ = {'XW': 'wide', 'CU': 'close', 'ECU': 'ecu'}
MOOD = {'F1': 'awe', 'F2': 'fun', 'F3a': 'comedy', 'F3b': 'comedy', 'F4': 'emotion', 'F5': 'emotion', 'F6': 'tension', 'F7': 'emotion', 'F8': 'emotion', 'F9a': 'tension', 'F9b': 'tension', 'F10': 'awe', 'F11': 'awe', 'F12a': 'tension', 'F12b': 'tension', 'F12c': 'tension', 'F12d': 'tension',
        'F13': 'awe', 'F14a': 'tension', 'F14b': 'tension', 'F14c': 'tension', 'F14d': 'tension', 'F15': 'comedy', 'F16': 'payoff'}


def must_see_index(md):
    """`## Row → MUST SEE index (SYNC word in caps)` → {n: (text, SYNC word)} (pure): items `n text, WORD` separated by ` · `; the sync word is the LAST all-caps token."""
    m = re.search(r'## Row .*?MUST SEE index[^\n]*\n(.*?)(?:\n## |\Z)', md, re.S); out = {}
    if not m: return out
    for it in re.split(r'\s+·\s+', ' '.join(m.group(1).split())):
        g = re.match(r'^(\d+)\s+(.*?)\.?$', it.strip())
        if not g: continue
        caps = re.findall(r"[A-Z][A-Z'’-]+", g.group(2)); out[int(g.group(1))] = (g.group(2), caps[-1] if caps else None)
    return out


def flight_table(md):
    """The lock's flight table → [{id, a, b, into, path, sizes}] (pure)."""
    out = []
    for ln in md.splitlines():
        g = re.match(r'^\|\s*(F\d+)\s+[A-Z ()a-z]*?\s*\|\s*(\d+)[–-](\d+)\s*\|\s*([^|]*?)\s*\|\s*(.*?)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|\s*$', ln)
        if g: out.append({'id': g.group(1), 'a': int(g.group(2)), 'b': int(g.group(3)), 'into': g.group(4), 'path': g.group(5), 'sizes': g.group(6)})
    return out


def write_brief(slug, root='.'):
    r = f'{root}/stories/{slug}'; md = open(f'{r}/PICTURE_LOCK.md').read(); cues = json.load(open(f'{r}/cues.json')); st = json.load(open(f'{r}/staging.json'))
    idx, flights = must_see_index(md), flight_table(md); lines = {l['line']: l for l in cues['lines']}; errors = []
    title = re.search(r'"([^"]+)"', md.splitlines()[0]); title = title.group(1) if title else slug
    rows = []
    for n in sorted(idx):
        L = lines.get(n); S = st['rows'].get(str(n)); text, sync = idx[n]
        if not L: errors.append(f'row {n}: no script line {n} in cues.json'); continue
        if not S: errors.append(f'row {n}: no staging in staging.json'); continue
        W = L['words']; hit = next((w for w in W if sync and norm(w['w']) == norm(sync)), None)
        if not hit: errors.append(f'row {n}: SYNC word "{sync}" is not in line {n}: {L["text"]}'); continue
        toks = L['text'].replace('*', '').split(); emph = lambda t: re.sub(r"^([^\w]*)(.+?)([^\w]*)$", lambda m: f'{m.group(1)}*{m.group(2)}*{m.group(3)}', t) if norm(t) == norm(sync) else t
        vo = ' '.join(emph(t) for t in toks)
        rows.append({'n': n, 'line': L, 'sync': sync, 'sync_t': hit['start'], 'must': text, 'S': S, 'vo': vo})
    fl_of = {n: f['id'] for f in flights for n in range(f['a'], f['b'] + 1)}
    out = [f'# BRIEF — {slug} "{title}" (GENERATED by scripts/v2/lock2brief.py --brief from PICTURE_LOCK.md + staging.json + cues.json: edit those, never this file)', '',
           '## META', f'- slug: {slug}', f'- title: {title}', '', '## PREMISE', f'- rule line: {lines[1]["text"].replace("*", "")}', '',
           '## WORLD', '- setting: the open sea, a spiral fleet (parts/ocean.js + engine/fixtures/fleet, Poly Haven CC0 hulls, R6 crew)', '- palette: muted sea + dusk / night / morning light; the lanterns and the hero\'s red top carry the colour',
           '- colour script: dusk hook, night ritual, midnight crisis, lantern bloom', '- world module: stories/sea-rope/world.js', '- locations:', '- props:', '',
           '## CAST', '- hero: sea stand-in (R6 crew 0, red top)', '- minnow: sea stand-in (the neighbour ship, crew 0)', '- knotmaster: sea stand-in (crew 4)', '',
           '## BEATS', '| # | cue | vo | mood | size | move | subject | verb | expression | effect | notes |', '|---|---|---|---|---|---|---|---|---|---|---|']
    for q in rows:
        S, L = q['S'], q['line']; stage = json.dumps(S['stop'], separators=(',', ':'), ensure_ascii=False)
        who = S['stop'].get('who') or S['stop'].get('k')
        notes = f"flight {S['flight']} · join {S['join']} · light {S['light']} · sync {q['sync']} · must: {q['must']} · stage:{stage}"
        out.append(f"| {q['n']} | {L['start']:.2f}–{L['end']:.2f} | {q['vo']} | {MOOD.get(S['flight'], 'awe') if not (q['n'] >= 69) else 'payoff'} | {SZ[S['stop']['size']]} | static-drift | sea:{who} | - | - | none | {notes} |")
    out += ['', '## PAYOFF SHOT', '- the lantern spiral blooms outward like a flower, then the hero holds the empty rope', '', 'SPEC FLAGS: `format: 8` `sea: true`', '']
    open(f'{r}/BRIEF.md', 'w').write('\n'.join(out)); return rows, errors


def main():
    a = argparse.ArgumentParser(); a.add_argument('--brief', action='store_true'); a.add_argument('--story', required=True); a.add_argument('--format', type=int, default=8); a.add_argument('--clue-by', type=float, default=10.0); o = a.parse_args()
    if o.brief:
        rows, errs = write_brief(o.story)
        for e in errs: print('ERROR', e)
        print(('FAIL' if errs else 'PASS') + f' BRIEF.md: {len(rows)} rows (one per lock row)'); sys.exit(1 if errs else 0)
    root = f'stories/{o.story}'; cp = f'{root}/cues.json'
    rows = row_starts(lock_rows(open(f'{root}/PICTURE_LOCK.md').read()), json.load(open(cp)) if os.path.exists(cp) else None)
    ok, msg = check_clue(rows, o.clue_by) if o.format >= 8 else (True, 'format < 8: no clue gate')
    os.makedirs(f'{root}/build', exist_ok=True); json.dump({'rows': rows, 'clueGate': {'ok': ok, 'msg': msg}}, open(f'{root}/build/lock2brief.json', 'w'), indent=1, ensure_ascii=False)
    print(('PASS ' if ok else 'FAIL ') + msg + f' · {len(rows)} rows'); sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
