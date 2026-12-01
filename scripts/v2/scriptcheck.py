#!/usr/bin/env python3
"""scripts/v2/scriptcheck.py — the Season 1 script checker (Amendment A4 §I). Exit 1 on any failure.

  python3 scripts/v2/scriptcheck.py --story <slug> [--card-file docs/season1/SEASON_1.md] [--json] [--variant short|long] [--format 8]
  --format 8 adds WARNINGS: a line of the first 3 without a concrete noun; the first stakes word after 10 s (cues.json times, else 2.6 words/s).

Checks `stories/<slug>/script.txt` (FORMAT v6, docs/season1/FORMAT_V6.md) against its card in SEASON_1.md §6:
  1. 300–400 words target: > 400 FAILS, < 300 is a WARNING (owner Decision 1, 2026-11-20);  2. no sentence over 12 words;  3. first line ≤ 9 words;  4. the last line does NOT repeat or paraphrase
  the first line (FAIL when the normalized lines are equal or share ≥ 60 % of the words of the shorter line);
  5. Flesch–Kincaid grade ≤ 6;  6. every key noun of the card's Rule, Hero, Expansion and Crisis fields appears.
First-person narration is the format (decision D1): no cap. The card's first/last lines are not required word for word.
Key nouns (6) are the content words of those four fields: words of 3+ letters minus function words, numbers, common verbs,
adjectives and adverbs (STOP), and minus generic person / place words that a script names another way (GENERIC: "person",
"kid", "edge", "square", …). A key noun counts as present when any inflection matches (eggs/egg, whispering/whispers,
sleepwalks/sleepwalking, handshakes/handshake, snaps/snapped). Clues, Frame 0, Money shot and World are pictures, not words.
"""
import argparse, os, json, re, sys

WORDS = (300, 400)   # FORMAT_V6.md rule 1
VARIANT_WORDS = {'short': (200, 250), 'long': (280, 330)}   # format 7 (--variant): > max FAIL, < min WARN
MAX_SENTENCE, FIRST_LINE, MAX_GRADE, MAX_OVERLAP = 12, 9, 6.0, .60
FIRST_PERSON = {'i', 'me', 'my', 'mine', 'myself', 'we', 'us', 'our', 'ours', 'ourselves', "i'm", "i'll", "i've", "i'd", "we're", "we'll", "we've", "we'd", "let's"}
STOP = set('''a an the and or but if then so to of in on at by for with from into onto up down out over under about as is are was were be been being has
have had do does did not no nor never ever only just too very one two three four five six seven eight nine ten eleven twelve hundred thousand first
last every each all some any this that these those his her its their our my your he she it they them him who whom whose which what when where while
how why than there here also still even again once yet more most less least other another same such own off back away can could would should will
may might must shall cannot along toward towards across around through instead unless half plainly perfectly gently finally anyway
everybody everyone nobody somebody someone anyone anything nothing something everything
plays play holds hold steals steal returns return lifts lift stands stand wakes wake screams scream fail fails gives give puts put sees see shows show
turns turn runs run walks walk sits sit fires fire takes take makes make done gone get gets got says said tells tell keeps keep finds find knows know
wants want lives live comes come goes go pushes push checks check enters enter waves wave yells yell steps step reads read ends end carries carry
loud loudest alive honest giant tiny huge big small whole perfect missing hatched sleeping buried reflected floppy stiff straight steep black glowing
green white sized stuffed wrapped'''.split())
GENERIC = {'person', 'people', 'kid', 'kids', 'boy', 'girl', 'man', 'woman', 'thing', 'things', 'edge', 'middle', 'side', 'top', 'bottom', 'centre',
           'center', 'square', 'corner', 'front', 'way', 'time', 'day'}
KEY_FIELDS = ('Rule', 'Hero', 'Expansion', 'Crisis')


# ---------------- pure helpers ----------------
def norm(s):
    return re.sub(r'\s+', ' ', re.sub(r"[^a-z0-9' ]", ' ', s.lower().replace('’', "'"))).strip()


def tokens(s):
    return [w.lower().replace('’', "'").strip("'") for w in re.findall(r"[A-Za-z0-9][A-Za-z0-9'’]*", s.replace('-', ' '))]


def lines(text):
    return [l.strip() for l in text.splitlines() if l.strip()]


def sentences(text):
    """Sentences: split on . ! ? … (runs) and at line ends."""
    out = []
    for l in lines(text):
        out += [s.strip(' "“”') for s in re.split(r'(?<=[.!?…])["”]?\s+', l) if s.strip(' "“”')]
    return out


def syllables(w):
    w = re.sub(r'[^a-z]', '', w.lower())
    if not w: return 0
    if len(w) <= 3: return 1
    w = re.sub(r'(?:[^laeiouy]es|ed|[^laeiouy]e)$', '', w); w = re.sub(r'^y', '', w)
    return max(1, len(re.findall(r'[aeiouy]{1,2}', w)))


def fk_grade(text):
    ss = sentences(text); ws = [w for s in ss for w in tokens(s)]
    if not ss or not ws: return 0.0
    return 0.39 * len(ws) / len(ss) + 11.8 * sum(syllables(w) for w in ws) / len(ws) - 15.59


def forms(w):
    """Inflection variants of a word (plural/verb endings, doubled consonants)."""
    w = re.sub(r"'s$", '', w); f = {w}
    for suf, rep in (('ies', 'y'), ('es', ''), ('s', ''), ('ied', 'y'), ('ed', ''), ('ed', 'e'), ('ing', ''), ('ing', 'e')):
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            b = w[:-len(suf)] + rep; f.add(b)
            if len(b) > 3 and b[-1] == b[-2] and b[-1] not in 'aeiouls': f.add(b[:-1])
    return f


def key_nouns(card):
    out = []
    for k, v in card.items():
        if k.split()[0].rstrip(':') not in KEY_FIELDS: continue
        for w in tokens(v):
            if len(w) < 3 or w.isdigit() or w in STOP or w in GENERIC: continue
            if not any(forms(w) & forms(x) for x in out): out.append(w)
    return out


def missing_nouns(card, script):
    have = set().union(*(forms(w) for w in tokens(script)))
    return [w for w in key_nouns(card) if not forms(w) & have]


def card_last_line(card):
    f = next((v for k, v in card.items() if k.startswith('Second surprise')), '')
    m = re.search(r'/\s*["“](.+?)["”]\s*$', f)
    return m.group(1) if m else ''


def rule_opening(card):
    r = card.get('Rule', ''); m = re.match(r'(.+?[.!?])(\s|$)', r)
    return m.group(1) if m else r


def overlap(a, b):
    """Share of the shorter line's distinct words that the other line also has (0–1, pure)."""
    A, B = set(tokens(a)), set(tokens(b))
    return len(A & B) / min(len(A), len(B)) if A and B else 0.0


def repeats_first(first, last):
    """FORMAT_V6 rule 3 (pure): the last line repeats/paraphrases the first: equal after normalizing, or ≥ 60 % word overlap."""
    return bool(first and last) and (norm(first) == norm(last) or overlap(first, last) >= MAX_OVERLAP)


def check(script, card, variant=None):
    """→ {'pass', 'failures': [...], 'warnings': [...], 'numbers': {...}} (pure)."""
    F, ls, ss = [], lines(script), sentences(script)
    nw = len(tokens(script)); long = [s for s in ss if len(tokens(s)) > MAX_SENTENCE]
    grade = fk_grade(script)
    first, last = ls[0] if ls else '', ls[-1] if ls else ''
    W = []
    lo, hi = VARIANT_WORDS[variant] if variant else WORDS
    if nw > hi: F.append(f'{nw} words (> {hi}; target {lo}–{hi})')
    elif nw < lo: W.append(f'{nw} words (< {lo}; target {lo}–{hi}, never padded)')
    for s in long: F.append(f'sentence of {len(tokens(s))} words (> {MAX_SENTENCE}): "{s}"')
    if len(tokens(first)) > FIRST_LINE: F.append(f'first line has {len(tokens(first))} words (> {FIRST_LINE})')
    if len(ls) > 1 and repeats_first(first, last): F.append(f'last line "{last}" repeats the first line "{first}" ({overlap(first, last) * 100:.0f} % word overlap; twist the rule or land the laugh instead)')
    if grade > MAX_GRADE: F.append(f'Flesch–Kincaid grade {grade:.2f} (> {MAX_GRADE})')
    miss = missing_nouns(card, script)
    if miss: F.append('key nouns missing: ' + ', '.join(miss))
    return {'pass': not F, 'failures': F, 'warnings': W, 'numbers': {'words': nw, 'sentences': len(ss), 'longest': max((len(tokens(s)) for s in ss), default=0),
            'firstLineWords': len(tokens(first)), 'lastLineOverlap': round(overlap(first, last), 2), 'grade': round(grade, 2), 'keyNouns': len(key_nouns(card)), 'missing': miss}}


# ---------------- format 8 (L3, owner 2026-12-02: hook ladder; WARNINGS only, reported to the owner) ----------------
ABSTRACT = set('''rule rules fear fears love idea ideas reason truth luck magic life secret secrets problem problems chance trouble moment
moments world nobody anybody everybody minute minutes second seconds hour hours year years night today tonight tomorrow yesterday name names way'''.split())
STAKES = set('''lose lost losing taken take takes gone forever vanish vanished vanishes disappear disappeared disappears missing mom mum dad sister
brother grandma grandpa baby puppy dog home family friend best only last never again'''.split())
WPS = 2.6   # words per second when no cues.json (≈ 156 wpm narration)


def concrete_nouns(line):
    """Candidate concrete nouns of a line (pure heuristic): 3+ letter content words minus function words, generic, abstract, -ly."""
    return [w for w in tokens(line) if len(w) >= 3 and not w.isdigit() and w not in STOP and w not in GENERIC and w not in ABSTRACT
            and w not in FIRST_PERSON and not w.endswith('ly') and not w.endswith("n't")]


def word_times(script, cues=None):
    """[(token, start s)] for the script: the cues' words when given (same order), else WPS pacing (pure)."""
    toks = tokens(script)
    if cues:
        W = [w for l in cues.get('lines', []) for w in l.get('words', [])]
        if len(W) >= len(toks): return [(t, W[i]['start']) for i, t in enumerate(toks)]
    return [(t, i / WPS) for i, t in enumerate(toks)]


def format8_warnings(script, cues=None, stakes_by=10.0):
    """→ [warning] (pure): each of the first 3 lines needs a concrete noun; personal stakes words by 10 s."""
    W = []
    for i, l in enumerate(lines(script)[:3]):
        if not concrete_nouns(l): W.append(f'format 8 hook: line {i + 1} has no concrete noun ("{l}"); the hook ladder wants a strange concrete object early')
    hit = next(((t, ts) for t, ts in word_times(script, cues) if t in STAKES), None)
    if not hit: W.append('format 8 hook: no personal stakes word (lose / taken / mom / sister / forever …) anywhere; stakes due by 10 s')
    elif hit[1] > stakes_by: W.append(f'format 8 hook: first stakes word "{hit[0]}" at {hit[1]:.1f} s (> {stakes_by:.0f} s); personal stakes due by 10 s')
    return W


# ---------------- card file ----------------
def is_format7(brief_md):
    """fearbell pass 2 (owner A5): the Brief's SPEC FLAGS say format 7 (pure)."""
    m = re.search(r'spec flags\s*:.*?format\s*[:=]\s*`?(\d+)', brief_md or '', re.I)
    return bool(m) and int(m.group(1)) >= 7


def card_for(slug, md, optional=False):
    m = re.search(r'^### \d+ · \S+ · `' + re.escape(slug) + r'` · .*?$(.*?)(?=^### |^## |\Z)', md, re.S | re.M)
    if not m and optional: return {}   # format 7 (owner A5): no SEASON_1.md card required; key-noun check skipped
    if not m: raise SystemExit(f'no card for `{slug}` in SEASON_1.md §6')
    out = {}
    for l in m.group(1).splitlines():
        mm = re.match(r'- \*\*(.+?):\*\*\s*(.*)', l)
        if mm: out[mm.group(1)] = mm.group(2)
    return out


def main():
    a = argparse.ArgumentParser(); a.add_argument('--story', required=True); a.add_argument('--card-file', default='docs/season1/SEASON_1.md'); a.add_argument('--json', action='store_true')
    a.add_argument('--variant', choices=sorted(VARIANT_WORDS), help='format 7: short 200–250 words, long 280–330 (default: 300–400)')
    a.add_argument('--format', type=int, default=None, help='8: also the hook-ladder warnings (concrete noun in lines 1–3, stakes by 10 s)'); o = a.parse_args()
    bp = f'stories/{o.story}/BRIEF.md'; f7 = (o.format or 0) >= 7 or (is_format7(open(bp).read()) if os.path.exists(bp) else False)
    text = open(f'stories/{o.story}/script.txt').read()
    r = check(text, card_for(o.story, open(o.card_file).read(), optional=f7), o.variant)
    if (o.format or 0) >= 8:
        cp = f'stories/{o.story}/cues.json'; r['warnings'] += format8_warnings(text, json.load(open(cp)) if os.path.exists(cp) else None)
    if o.json: print(json.dumps(r, ensure_ascii=False))
    else:
        print(json.dumps(r['numbers'], ensure_ascii=False))
        for w in r['warnings']: print('WARN', w)
        for f in r['failures']: print('FAIL', f)
        print(('PASS' if r['pass'] else 'FAIL') + f' scriptcheck {o.story}')
    sys.exit(0 if r['pass'] else 1)


if __name__ == '__main__':
    main()
