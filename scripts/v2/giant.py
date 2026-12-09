# scripts/v2/giant.py — RIG-1 CLOUD GIANT (THE LAST FLOOR): generated ONCE on the farm (assets.yml request word `rig1`) with MPFB 2 (MakeHuman for Blender,
# Blender ≥ 4.2 LTS) from CC0 MakeHuman assets only, exported as ONE GLB: the elderly giant + the MakeHuman default skeleton (163 bones: fingers + face
# rig: jaw, eyes, lids/levators, orbicularis, tongue) + 3 face variants as morph targets (faceA / faceB / faceC) + a soft grey beard (shell layers).
#   blender -b --python scripts/v2/giant.py -- <out.glb> <report.json> --pack <makehuman_system_assets_cc0.zip> [--module bl_ext.user_default.mpfb] [--mpfb-license <LICENSE.ASSETS.md of that MPFB release tag>]
# LICENCES (owner rule, hard FAIL): every asset file used (skin, eyes, eyebrows, eyelashes, hair, targets, rig) is checked: its own `license` line if it has
# one (MakeHuman .mhclo / .mhmat carry one), else the licence of the pack / MPFB data it came from. Anything that is not CC0 FAILS naming the file; the report
# lists every asset + licence (copied into assets/LICENSES.md by the workflow). MPFB's own data (base mesh, targets, rigs) = LICENSE.ASSETS.md = CC0 1.0.
# DESIGN (owner guardrail, PITCH §3 / RIG_SCOUT B): our own calm, elderly, cloud-pale giant, soft grey beard + brows, tired patient eyes. No film / TV giant,
# no warts, armour, crown, two heads or snarl. The skin is paled toward cloud white HERE (the image itself, so the GLB is the look); soft subsurface,
# sheen and the mist cards at the silhouette are the three.js kit's material (parts/giant.js), one code path for every shot.
import sys, os, json, re, math, glob, importlib, traceback, zipfile
import bpy, bmesh
from mathutils import Vector, kdtree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT, REPORT = argv[0], argv[1]
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
PACK, MODULE, MPFB_LICFILE = opt('--pack'), opt('--module', 'bl_ext.user_default.mpfb'), opt('--mpfb-license')
V2 = '--v2' in argv   # GIANT DESIGN v2 (RIG_SCOUT.md, owner 2026-12-09): muscular stooped labourer, weathered farmer face, no shell beard / hair / paling (the kit dresses him)
R = {'blender': bpy.app.version_string, 'module': MODULE, 'pack': PACK and os.path.basename(PACK), 'assets': [], 'fails': [], 'steps': []}

def save():
    os.makedirs(os.path.dirname(REPORT) or '.', exist_ok=True); json.dump(R, open(REPORT, 'w'), indent=1)
def fail(msg): R['fails'].append(msg); print('GIANT FAIL', msg)
def step(s): R['steps'].append(s); print('GIANT', s); save()

# ---- design data (owner guardrail) ----------------------------------------------------------------------------------------------------------------------------
MACROS = {'gender': 1.0, 'age': 1.0, 'muscle': .42, 'weight': .55, 'height': .55, 'proportions': .62, 'race': {'caucasian': .5, 'asian': .25, 'african': .25}}
# face variants = MPFB detail targets (globbed by name under data/targets; the matched file names go to the report). Soft, kind shapes only.
VARIANTS = {
    'faceA': {'note': 'kind: fuller cheeks, brows a touch lower, soft round nose tip', 'targets': {'cheek/*l-cheek-volume-incr*': .5, 'cheek/*r-cheek-volume-incr*': .5, 'eyebrows/*eyebrows-trans-down*': .35, 'nose/*nose-point-width-incr*': .4}},
    'faceB': {'note': 'tired, patient: longer face, eyes set a little deeper, longer nose, lower mouth corners', 'targets': {'head/*head-scale-vert-incr*': .3, 'eyebrows/*eyebrows-angle-down*': .45, 'nose/*nose-scale-vert-incr*': .45, 'chin/*chin-height-incr*': .35, 'mouth/*mouth-angles-down*': .25}},
    'faceC': {'note': 'gentle grandfather: broader face, wider nose, wider calm mouth, round chin', 'targets': {'head/*head-scale-horiz-incr*': .3, 'nose/*nose-scale-horiz-incr*': .45, 'mouth/*mouth-scale-horiz-incr*': .35, 'chin/*chin-width-incr*': .4, 'cheek/*cheek-bones-decr*': .3}},
}
PICK = {'skin': [r'^old_(caucasian|lightskinned|light)_male\b', r'^old_[a-z]+_male\b', r'^middleage_(caucasian|light)_male\b'],   # '_male' never matches 'female'
        'eyes': [r'high.?poly', r'low.?poly'], 'eyes_mat': [r'(grey|gray|lightblue|blue|brown)'],
        'eyebrows': [r'eyebrow0(10|01|04|05)', r'eyebrow'], 'eyelashes': [r'eyelashes0?2', r'eyelashes'],
        'hair': [r'^short02', r'^short04', r'^short01', r'^short03', r'^short'],   # ordered: a short, thinning-friendly cut for an old man; never a bob / braid
        'clothes': [r'^male_casualsuit0?[1-6]\b', r'^male_worksuit', r'^male_[a-z]*suit']}   # a plain everyday outfit (never 'female_*', never armour)   # ordered: a short, thinning-friendly cut for an old man; never a bob / braid
# v2: a muscular labourer (macros), the weathered face on EVERY variant (BASE2: a big crooked nose broken long ago, deep-set eyes, one lid lower), 3 variants
# that differ at a glance in silhouette (nose + brow; the beard shape is the kit's hair cards), and a second body take (bodyB morph: broader, leaner)
MACROS2 = {'gender': 1.0, 'age': .92, 'muscle': .92, 'weight': .62, 'height': .5, 'proportions': .42, 'race': {'caucasian': .55, 'asian': .2, 'african': .25}}
MACROS2B = {**MACROS2, 'muscle': .7, 'weight': 1.0, 'proportions': .25}
# RIG-3: the macro change alone moves take B by only ~2.6 cm (1.5 % of the height: RIG-3 farm run 48309011917), so B also stacks body DETAIL targets
# (globbed under data/targets like the face variants): barrel chest, deep torso, belly, broad hips, thick neck
BODYB = {'torso/*torso-scale-horiz-incr*': 1.0, 'torso/*torso-scale-depth-incr*': .9, 'stomach/*stomach-pregnant-incr*': .6, 'hip/*hip-scale-horiz-incr*': .6, 'neck/*neck-scale-horiz-incr*': .7}   # take B: stocky + heavy (barrel chest, thick waist); take A: the lean muscular labourer
BASE2 = {'nose/*nose-hump-incr*': 1.0, 'nose/*nose-trans-in*|nose/*nose-trans-out*': .6, 'nose/*nose-septumangle-decr*|nose/*nose-septumangle-incr*': .9, 'nose/*nose-scale-vert-incr*': .5,
         'nose/*nose-volume-incr*|nose/*nose-scale-depth-incr*': .7, 'eyes/*r-eye-height1-decr*|eyes/*r-eye-height2-decr*': .9, 'eyes/*l-eye-push1-in*|eyes/*eye-push1-in*': .7,
         'eyes/*r-eye-push1-in*': .7, 'eyebrows/*eyebrows-trans-forward*|forehead/*forehead-trans-forward*': .7, 'cheek/*cheek-bones-incr*': .3, 'chin/*chin-prominent-incr*|chin/*chin-jutting*': .25}
VARIANTS2 = {
    'faceA': {'note': 'boxer: big broken nose bent to his left, heavy low straight brow, broad jaw', 'targets': {'nose/*nose-scale-horiz-incr*': 1.0, 'nose/*nose-compression-compress*|nose/*nose-flaring-incr*': 1.0, 'eyebrows/*eyebrows-trans-down*': 1.0, 'head/*head-scale-horiz-incr*': 1.0, 'chin/*chin-width-incr*': 1.0}},
    'faceB': {'note': 'hawk: long hooked nose (point down), high arched brow, long narrow face', 'targets': {'nose/*nose-curve-convex*|nose/*nose-greek-moregreek*': 1.0, 'nose/*nose-point-down*|nose/*nose-base-down*': 1.0, 'nose/*nose-scale-vert-incr*': 1.0, 'eyebrows/*eyebrows-angle-up*|eyebrows/*eyebrows-trans-up*': 1.0, 'head/*head-scale-vert-incr*': 1.0, 'chin/*chin-height-incr*': 1.0}},
    'faceC': {'note': 'bulldog: short wide flat nose, bushy jutting brow, wide square jaw, heavy cheeks', 'targets': {'nose/*nose-scale-vert-decr*': 1.0, 'nose/*nose-width1-incr*|nose/*nose-nostrils-width-incr*': 1.0, 'eyebrows/*eyebrows-trans-forward*': 1.0, 'cheek/*cheek-volume-incr*': 1.0, 'chin/*chin-width-incr*': 1.0, 'mouth/*mouth-scale-horiz-incr*': 1.0}},
}
if V2: MACROS, VARIANTS = MACROS2, VARIANTS2
GREY_HAIR = (.80, .80, .78)     # soft grey-white (beard, brows, hair)
PALE = (.94, .93, .95)          # cloud-pale skin target
BEARD = {'layers': 6, 'step': .0016, 'firstOff': .0005}   # shell offsets in Blender units (MPFB scale .1: 1 unit ≈ 1 m)

def first(paths, pats):
    for p in pats:
        r = re.compile(p, re.I)
        for x in sorted(map(str, paths)):
            if r.search(os.path.basename(x)) or r.search(os.path.basename(os.path.dirname(x))): return x
    return None

def lic_of(path, default):
    # MakeHuman asset files carry a `license <id>` line near the top; else the containing pack's licence applies
    try:
        with open(path, 'r', errors='ignore') as f:
            for i, line in enumerate(f):
                if i > 60: break
                m = re.match(r'\s*#?\s*license\s+(.+)$', line, re.I)
                if m: return m.group(1).strip()
    except Exception: pass
    return default

def record(kind, path, default):
    l = lic_of(path, default); ok = bool(re.search(r'\bCC0\b|public\s*domain', l, re.I))
    R['assets'].append({'kind': kind, 'file': os.path.relpath(path, USER) if path.startswith(USER) else os.path.basename(path), 'license': l, 'cc0': ok})
    if not ok: fail(f'non-CC0 asset: {kind} {path} (license: {l})')
    return ok

try:
    # ---- MPFB (an installed + enabled extension) ---------------------------------------------------------------------------------------------------------------
    import addon_utils
    try: bpy.ops.preferences.addon_enable(module=MODULE)
    except Exception as e: print('addon_enable', e)
    S = lambda n: importlib.import_module(MODULE + '.services.' + n)
    HumanService = S('humanservice').HumanService; TargetService = S('targetservice').TargetService; AssetService = S('assetservice').AssetService
    LocationService = S('locationservice').LocationService
    mf = os.path.join(os.path.dirname(importlib.import_module(MODULE).__file__), 'blender_manifest.toml')
    R['mpfb'] = re.search(r'^version\s*=\s*"([^"]+)"', open(mf).read(), re.M).group(1) if os.path.exists(mf) else '?'
    USER = LocationService.get_user_data(); DATA = LocationService.get_mpfb_data(); step(f'MPFB {R["mpfb"]} user data {USER}')
    # MPFB's own data (base mesh, targets, rigs) is licensed by LICENSE.ASSETS.md; the extension zip does not ship it, so the farm setup fetches it from the
    # repository at the SAME release tag (giant-setup.sh) and passes it here; either copy must say CC0
    cands = [os.path.join(os.path.dirname(DATA), 'LICENSE.ASSETS.md'), os.path.join(os.path.dirname(os.path.dirname(DATA)), 'LICENSE.ASSETS.md')] + ([MPFB_LICFILE] if MPFB_LICFILE else [])
    lic_assets = next((c for c in cands if c and os.path.exists(c)), None); R['mpfbLicenseFile'] = lic_assets
    MPFB_LIC = f'CC0 1.0 (MPFB {R["mpfb"]} LICENSE.ASSETS.md)' if lic_assets and 'CC0' in open(lic_assets).read(400) else None
    if not MPFB_LIC: fail('MPFB LICENSE.ASSETS.md (CC0) not found or not CC0: ' + ', '.join(str(c) for c in cands))
    MPFB_LIC = MPFB_LIC or 'unknown'

    # ---- the CC0 system asset pack (never the CC-BY one) -------------------------------------------------------------------------------------------------------
    if not PACK or not os.path.exists(PACK): fail('makehuman system assets CC0 pack zip missing: ' + str(PACK)); raise SystemExit
    if not re.search(r'cc0', os.path.basename(PACK), re.I): fail('pack is not the CC0 pack: ' + os.path.basename(PACK)); raise SystemExit
    zinfo = zipfile.ZipFile(PACK).namelist(); R['packFiles'] = len(zinfo)
    if hasattr(AssetService, 'install_asset_pack_zip'): ok, err, fixed = AssetService.install_asset_pack_zip(PACK, USER, 'FIX')
    else:   # MPFB 2.0.18: check, then extract like the UI's load-pack operator (or strip the one extra root dir)
        chk = AssetService.check_asset_pack_zip(PACK)
        if chk is None: zipfile.ZipFile(PACK).extractall(USER); err = None
        elif chk in ('STRUCTURE', 'MACOS'): err = AssetService.fix_and_extract_asset_pack_zip(PACK, USER)
        else: err = chk
        ok = err is None
    if hasattr(AssetService, 'rescan_pack_metadata'): AssetService.rescan_pack_metadata()
    AssetService.update_all_asset_lists(); step(f'pack installed ok={ok} err={err} files={len(zinfo)}')
    if not ok: fail(f'CC0 pack install failed: {err}'); raise SystemExit
    PACK_LIC = 'CC0 1.0 (makehuman_system_assets_cc0 pack)'
    for pj in glob.glob(os.path.join(USER, 'packs', '*.json')):
        try: meta = json.load(open(pj)); R.setdefault('packMeta', {})[os.path.basename(pj)] = {k: meta[k] for k in meta if k in ('name', 'license', 'author', 'version')}
        except Exception: pass

    # ---- the human ---------------------------------------------------------------------------------------------------------------------------------------------
    macro = TargetService.get_default_macro_info_dict()
    for k, v in MACROS.items():
        if k == 'race': macro['race'].update(v)
        else: macro[k] = v
    # RIG-3 finding (farm run 48309011917): create_human DOES apply the macro dict (MPFB 2.0.18 humanservice.create_human sets HumanObjectProperties +
    # reapply_macro_details); setting them again moved nothing (0.0 m). Take B ≈ A because the macro difference itself is small → BODYB detail targets below.
    body = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=.1, macro_detail_dict=macro)
    body.name = 'giant_body'; R['macros'] = MACROS; record('base mesh + macro targets', os.path.join(DATA, '3dobjs'), MPFB_LIC); step(f'human created: {len(body.data.vertices)} verts')

    skins = AssetService.list_mhmat_assets('skins'); R['skinsAvailable'] = sorted(os.path.basename(str(p)) for p in skins)[:60]
    skin = first(skins, PICK['skin'])
    if not skin: fail('no elderly / male skin .mhmat in the CC0 pack (skins: ' + ', '.join(R['skinsAvailable'][:20]) + ')'); raise SystemExit
    record('skin', skin, PACK_LIC); HumanService.set_character_skin(skin, body, skin_type='MAKESKIN', material_instances=False); step('skin ' + os.path.basename(skin))

    proxies = {}
    for kind, sub, atype in [('eyes', 'eyes', 'Eyes'), ('eyebrows', 'eyebrows', 'Eyebrows'), ('eyelashes', 'eyelashes', 'Eyelashes')] + ([] if V2 else [('hair', 'hair', 'Hair')]):
        lst = AssetService.list_mhclo_assets(sub); R.setdefault('available', {})[kind] = sorted(os.path.basename(str(p)) for p in lst)[:40]
        p = first(lst, PICK[kind])
        if not p: fail(f'no {kind} asset in the CC0 pack'); continue
        record(kind, p, PACK_LIC); mat = os.path.splitext(p)[0] + '.mhmat'
        if os.path.exists(mat): record(kind + ' material', mat, PACK_LIC)
        obj = HumanService.add_mhclo_asset(p, body, asset_type=atype, subdiv_levels=0, material_type='MAKESKIN')
        obj.name = 'giant_' + kind; proxies[kind] = obj; step(f'{kind} {os.path.basename(p)}')

    # clothes: a plain CC0 outfit from the same pack (a kids' episode: the giant is dressed); optional, but reported
    lst = AssetService.list_mhclo_assets('clothes'); R['available']['clothes'] = sorted(os.path.basename(str(p)) for p in lst)[:60]
    p = first(lst, [r'^male_worksuit01'] + PICK['clothes'] if V2 else PICK['clothes'])
    if p:
        record('clothes', p, PACK_LIC); mat = os.path.splitext(p)[0] + '.mhmat'
        if os.path.exists(mat): record('clothes material', mat, PACK_LIC)
        obj = HumanService.add_mhclo_asset(p, body, asset_type='Clothes', subdiv_levels=0, material_type='MAKESKIN'); obj.name = 'giant_clothes'; proxies['clothes'] = obj; step('clothes ' + os.path.basename(p))
    else: step('clothes: none matched ' + str(PICK['clothes']))

    # ---- the rig: MakeHuman default skeleton (fingers + face) --------------------------------------------------------------------------------------------------
    rig = HumanService.add_builtin_rig(body, 'default'); rig.name = 'giant_rig'
    rf = os.path.join(DATA, 'rigs', 'standard', 'rig.default.json'); record('rig', rf, MPFB_LIC)
    bones = [b.name for b in rig.data.bones]; R['bones'] = len(bones)
    need = {'fingers': [b for b in bones if re.match(r'finger[1-5]-[1-3]\.[LR]$', b)], 'jaw': [b for b in bones if b == 'jaw'], 'eyes': [b for b in bones if re.match(r'eye\.[LR]$', b)],
            'lids/face': [b for b in bones if re.match(r'(levator|orbicularis|oris|risorius|temporalis|special0[3-6])', b)]}
    R['rigCheck'] = {k: len(v) for k, v in need.items()}; R['faceBones'] = need['lids/face'][:40]
    if len(need['fingers']) < 30: fail(f'rig: {len(need["fingers"])} finger bones (< 30)')
    if not need['jaw'] or len(need['eyes']) < 2 or len(need['lids/face']) < 6: fail('rig: face bones missing ' + json.dumps(R['rigCheck']))
    step(f'rig default: {len(bones)} bones {R["rigCheck"]}')

    # ---- face variants: detail targets → mixed coordinates (the macros stay in every variant) -------------------------------------------------------------------
    def mix(o):
        k = o.shape_key_add(name='_mix', from_mix=True); co = [v.co.copy() for v in k.data]; o.shape_key_remove(k); return co
    tdir = os.path.join(DATA, 'targets'); vco = {}; R['variants'] = {}; BASE_DELTA = None
    if V2:   # the weathered face on every variant: BASE2 targets baked into the base; the fitted proxies (eyes, brows, lashes, clothes) take the delta of their nearest body vertex
        created = mix(body); used = []
        for pat, w in BASE2.items():
            hits = next((h for h in (sorted(glob.glob(os.path.join(tdir, alt + '.target*'))) for alt in pat.split('|')) if h), [])
            if not hits: R.setdefault('targetMisses', []).append(pat); continue
            record('target base', hits[0], MPFB_LIC); TargetService.load_target(body, hits[0], weight=w, name='b_' + str(len(used))); used.append(os.path.relpath(hits[0], tdir))
        R['base2'] = used
        if len(used) < 5: fail(f'v2 base face: only {len(used)} targets matched')
        b2 = mix(body); kd0 = kdtree.KDTree(len(created))
        for i, c in enumerate(created): kd0.insert(c, i)
        kd0.balance()
        BASE_DELTA = (created, b2, kd0); step('v2 base face ' + json.dumps(used))
    base_co = mix(body); bodyB_co = None
    if V2:   # the second body take: the same base mesh built with MACROS2B (broader, leaner), plus the same weathered-face delta → morph 'bodyB' (the rig is the first take's)
        mB = TargetService.get_default_macro_info_dict()
        for k, v in MACROS2B.items():
            if k == 'race': mB['race'].update(v)
            else: mB[k] = v
        hb = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=.1, macro_detail_dict=mB); usedB = []
        for pat, w in BODYB.items():
            hits = next((h for h in (sorted(glob.glob(os.path.join(tdir, alt + '.target*'))) for alt in pat.split('|')) if h), [])
            if not hits: R.setdefault('targetMisses', []).append(pat); continue
            record('target body B', hits[0], MPFB_LIC); TargetService.load_target(hb, hits[0], weight=w, name='bb_' + str(len(usedB))); usedB.append(os.path.relpath(hits[0], tdir))
        R['bodyBTargets'] = usedB
        if len(usedB) < 3: fail(f'bodyB: only {len(usedB)} body targets matched')
        bco = mix(hb)
        if len(bco) == len(base_co):
            bodyB_co = [bco[i] + (BASE_DELTA[1][i] - BASE_DELTA[0][i]) if BASE_DELTA else bco[i] for i in range(len(bco))]
            dB = max((bodyB_co[i] - base_co[i]).length for i in range(len(bco))); hgt = max(c.z for c in base_co) - min(c.z for c in base_co)
            R['bodyBDelta'] = {'max': round(dB, 4), 'height': round(hgt, 4), 'share': round(dB / max(1e-6, hgt), 4)}
            if dB < .03 * hgt: fail(f'bodyB: take B moves at most {dB:.4f} (< 3 % of the height {hgt:.3f}): the macros did not apply, B = A')
        else: fail(f'bodyB: vertex count {len(bco)} != {len(base_co)}')
        bpy.data.objects.remove(hb, do_unlink=True); R['macrosB'] = MACROS2B; step('body take B built')
    for name, V in VARIANTS.items():
        used, keys = [], []
        for pat, w in V['targets'].items():
            hits = next((h for h in (sorted(glob.glob(os.path.join(tdir, alt + '.target*'))) for alt in pat.split('|')) if h), [])
            if not hits: R.setdefault('targetMisses', []).append(pat); continue
            f = hits[0]; record('target ' + name, f, MPFB_LIC)
            keys.append(TargetService.load_target(body, f, weight=w, name='v_' + name + '_' + str(len(keys)))); used.append(os.path.relpath(f, tdir))
        vco[name] = mix(body); R['variants'][name] = {'note': V['note'], 'targets': used}
        for k in keys: body.shape_key_remove(k)
        if len(used) < 2: fail(f'face variant {name}: only {len(used)} targets matched ({list(V["targets"])})')
        dmax = max((vco[name][i] - base_co[i]).length for i in range(len(base_co))); R['variants'][name]['maxDelta'] = round(dmax, 5)
    if R.get('targetMisses'): R['targetDirs'] = {d: sorted(os.path.basename(x) for x in glob.glob(os.path.join(tdir, d, '*')))[:120] for d in ('cheek', 'eyebrows', 'nose', 'chin', 'mouth', 'head', 'eyes', 'forehead')}
    step('variants ' + json.dumps({k: v['targets'] for k, v in R['variants'].items()}))

    # ---- bake: base = the macro mix, helpers removed, variants = morph targets ---------------------------------------------------------------------------------
    bpy.context.view_layer.objects.active = body
    body.shape_key_clear()
    for i, v in enumerate(body.data.vertices): v.co = base_co[i]
    # every MASK modifier becomes real geometry: MPFB's helper mask SHOWS its group (keep it), a clothes mask is inverted (delete the skin under the outfit)
    masks = [(m.vertex_group, m.invert_vertex_group) for m in body.modifiers if m.type == 'MASK' and m.vertex_group]; R['masks'] = [[g, inv] for g, inv in masks]
    for m in list(body.modifiers):
        if m.type == 'MASK': body.modifiers.remove(m)
    vg = {g.index: g.name for g in body.vertex_groups}; R['vertexGroups'] = sorted(vg.values())[:60]
    hidden_under = set()
    for gname, inv in masks:
        if inv and gname in body.vertex_groups and gname != 'body':
            gi2 = body.vertex_groups[gname].index; hidden_under |= {v.index for v in body.data.vertices if any(g.group == gi2 and g.weight > .5 for g in v.groups)}
    if 'body' in body.vertex_groups:
        gi = body.vertex_groups['body'].index; keep = [v.index for v in body.data.vertices if any(g.group == gi and g.weight > .5 for g in v.groups)]
    else:   # no 'body' group: keep every vertex outside the helper / joint groups
        hl = {i for i, n in vg.items() if re.match(r'(helper|joint|HelperGeometry|JointCubes)', n, re.I)}
        keep = [v.index for v in body.data.vertices if not any(g.group in hl and g.weight > .5 for g in v.groups)]
    if V2:   # rolled sleeves: the forearm + hand skin stays (the kit cuts the sleeves at the elbow and grows bark plates on the bare forearms)
        fa = {g.index for g in body.vertex_groups if re.match(r'(lowerarm0[12]|wrist|hand|finger|metacarpal)', g.name)}
        bare = {v.index for v in body.data.vertices if sum(g.weight for g in v.groups if g.group in fa) > .3}; R['bareForearm'] = len(bare & hidden_under); hidden_under -= bare
    R['skinHiddenUnderClothes'] = len(hidden_under); keep = [i for i in keep if i not in hidden_under]
    if len(keep) < 5000: fail(f'bake: only {len(keep)} body vertices kept (groups: {R["vertexGroups"][:20]})'); raise SystemExit
    bm = bmesh.new(); bm.from_mesh(body.data); ks = set(keep); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in ks], context='VERTS'); bm.to_mesh(body.data); bm.free()
    for g in list(body.vertex_groups):
        if g.name.startswith(('helper', 'joint', 'HelperGeometry', 'JointCubes')): body.vertex_groups.remove(g)
    body.shape_key_add(name='Basis')
    for name in VARIANTS:
        k = body.shape_key_add(name=name, from_mix=False)
        for j, i in enumerate(keep): k.data[j].co = vco[name][i]
    if bodyB_co:
        k = body.shape_key_add(name='bodyB', from_mix=False)
        for j, i in enumerate(keep): k.data[j].co = bodyB_co[i]
    step(f'baked: {len(body.data.vertices)} body verts, morphs {list(VARIANTS)}')
    # proxies follow the variants: each proxy vertex takes the delta of its nearest body vertex (eyes excluded: no eye targets are used)
    kd = kdtree.KDTree(len(keep))
    for j, i in enumerate(keep): kd.insert(base_co[i], j)
    kd.balance()
    for kind, o in proxies.items():
        if BASE_DELTA:   # v2: the proxy follows the baked base face (its nearest body vertex's delta), shape keys cleared first so the edit is the basis
            o.shape_key_clear(); cr, b2, kd0 = BASE_DELTA; wm = o.matrix_world.copy(); wi = wm.inverted()
            for v in o.data.vertices: _, j, _ = kd0.find(wm @ v.co); v.co = wi @ ((wm @ v.co) + (b2[j] - cr[j]))
        if kind == 'eyes': continue
        o.shape_key_clear(); o.shape_key_add(name='Basis'); wm = o.matrix_world.copy()
        for name in VARIANTS:
            k = o.shape_key_add(name=name, from_mix=False)
            for v in o.data.vertices:
                _, j, _ = kd.find(wm @ v.co); d = vco[name][keep[j]] - base_co[keep[j]]; k.data[v.index].co = v.co + d
        if bodyB_co:
            k = o.shape_key_add(name='bodyB', from_mix=False)
            for v in o.data.vertices: _, j, _ = kd.find(wm @ v.co); k.data[v.index].co = v.co + (bodyB_co[keep[j]] - base_co[keep[j]])
    if V2: step('v2: no shell beard (the kit grows hair cards)')
    # ---- beard: shell layers cut from the lower face (same skin weights + morphs), planar strand UVs, grey strand alpha texture -------------------------------
    # the region is anchored on the RIG, not on height fractions: mouth = the lip-ring bones (oris*), eye level = eye.L / eye.R, chin = the jaw bone's tail
    # (all in the body's local space; MakeHuman faces -Y). F = eye-to-mouth height sets every other distance.
    if not V2:
        from mathutils import Vector
        BW = body.matrix_world.inverted() @ rig.matrix_world
        bh = lambda n: BW @ rig.data.bones[n].head_local; bt = lambda n: BW @ rig.data.bones[n].tail_local
        oris = [bh(b.name) for b in rig.data.bones if b.name.startswith('oris')]
        if len(oris) < 4: fail(f'beard: lip-ring bones (oris*) missing ({len(oris)})'); raise SystemExit
        M0 = sum(oris, Vector()) / len(oris); ze = (bh('eye.L').z + bh('eye.R').z) / 2; cx = (bh('eye.L').x + bh('eye.R').x) / 2
        mouthz, front = M0.z, min(o.y for o in oris); F = ze - mouthz
        jt = bt('jaw'); chinz = jt.z if .25 * F < mouthz - jt.z < 1.3 * F else mouthz - .75 * F
        H = max(v.co.z for v in body.data.vertices); W = 1.0; z0 = chinz
        def in_beard(p):
            dx, dz, dy = abs(p.x - cx), p.z - mouthz, p.y - front          # dy > 0 = behind the lips
            if dz > .24 * F or p.z < chinz - .6 * F: return False            # from just above the upper lip down to under the chin
            if dy > 1.45 * F: return False                                     # nothing behind the jaw hinge (no neck ring)
            if p.z < chinz - .05 * F and dy > .9 * F: return False             # under the chin: only the front part of the throat line
            if dz > .06 * F and dx > .55 * F: return False                     # the moustache stays narrow (no cheeks above the lip line)
            if dx > 1.05 * F: return False                                     # the jaw width
            lip = (dz / (.16 * F)) ** 2 + (dx / (.42 * F)) ** 2 < 1 and dy < .35 * F
            return not lip
        sel = [i for i, v in enumerate(body.data.vertices) if v.co.z > chinz - F and in_beard(v.co)]
        R['beard'] = {'verts': len(sel), 'F': round(F, 4), 'mouthz': round(mouthz, 4), 'chinz': round(chinz, 4), 'eyez': round(ze, 4), 'jawTailOk': bool(.25 * F < mouthz - jt.z < 1.3 * F)}
        if len(sel) < 80: fail(f'beard region too small ({len(sel)} verts)')
        img = bpy.data.images.new('beard_strands', 512, 512, alpha=True)
        try:
            import numpy as np
            rng = np.random.default_rng(7); A = np.zeros((512, 512)); xs = rng.uniform(0, 512, 900)
            for x0 in xs:
                l = rng.uniform(.4, 1.0); w = rng.uniform(.6, 1.6); y1 = int(512 * l); xx = (x0 + np.linspace(0, rng.uniform(-14, 14), y1)) % 512
                for y in range(0, y1, 2):
                    a = (1 - y / y1) ** .6 * rng.uniform(.6, 1); xi = int(xx[y]); A[511 - y:511 - y + 2 if y else 512, max(0, xi - 1):xi + 1] = np.maximum(A[511 - y:511 - y + 2 if y else 512, max(0, xi - 1):xi + 1], a)
            P = np.zeros((512, 512, 4)); P[..., 0], P[..., 1], P[..., 2] = GREY_HAIR; P[..., 3] = A; img.pixels.foreach_set(P.ravel().astype('float32'))
        except Exception as e: fail('beard texture: ' + repr(e))
        img.pack()
        bmat = bpy.data.materials.new('giant_beard'); bmat.use_nodes = True; nt = bmat.node_tree; pr = nt.nodes['Principled BSDF']; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
        nt.links.new(tx.outputs['Color'], pr.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], pr.inputs['Alpha']); pr.inputs['Roughness'].default_value = .85; bmat.blend_method = 'BLEND'
        for L in range(BEARD['layers']):
            sh = body.copy(); sh.data = body.data.copy(); sh.name = f'giant_beard_{L}'; bpy.context.collection.objects.link(sh)
            bm = bmesh.new(); bm.from_mesh(sh.data); ss = set(sel); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in ss], context='VERTS'); bm.to_mesh(sh.data); bm.free()
            sh.data.materials.clear(); sh.data.materials.append(bmat)
            off = BEARD['firstOff'] + L * BEARD['step']; sh.data.update(); N = [v.normal.copy() for v in sh.data.vertices]
            for kb in sh.data.shape_keys.key_blocks:
                for v in sh.data.vertices: kb.data[v.index].co = kb.data[v.index].co + N[v.index] * off * (1 + .5 * max(0, (mouthz - kb.data[v.index].co.z) / F * 1.2))
            for v in sh.data.vertices: v.co = sh.data.shape_keys.key_blocks['Basis'].data[v.index].co
            while sh.data.uv_layers: sh.data.uv_layers.remove(sh.data.uv_layers[0])
            uv = sh.data.uv_layers.new(name='UVMap')
            for poly in sh.data.polygons:
                for li in poly.loop_indices: p = sh.data.vertices[sh.data.loops[li].vertex_index].co; uv.data[li].uv = ((p.x - cx) / F * .9 + .5 + L * .13, (p.z - mouthz) / F * .55 + .85)
        step(f'beard {BEARD["layers"]} shells, {len(sel)} verts')

    # ---- look: hair, brows, lashes → soft grey-white (alpha kept); skin → cloud-pale (luma kept) --------------------------------------------------------------
    import numpy as np
    def imgs_of(o):
        out = []
        for m in o.data.materials:
            if m and m.use_nodes:
                for n in m.node_tree.nodes:
                    if n.type == 'TEX_IMAGE' and n.image: out.append(n.image)
        return out
    def remap(im, fn):
        if im.size[0] > 1024: im.scale(1024, max(1, int(im.size[1] * 1024 / im.size[0])))
        P = np.array(im.pixels[:], dtype='float32').reshape(-1, 4); P = fn(P); im.pixels.foreach_set(P.ravel()); im.pack()
    def grey(P): l = (P[:, 0] * .3 + P[:, 1] * .59 + P[:, 2] * .11)[:, None]; P[:, :3] = np.array(GREY_HAIR)[None] * (.78 + .3 * np.clip(l / max(1e-3, float(l.mean())), .5, 1.4)) * .9; return P
    def pale(P): l = (P[:, 0] * .3 + P[:, 1] * .59 + P[:, 2] * .11)[:, None]; t = np.array(PALE)[None] * np.clip(l / max(1e-3, float(l.mean())), .7, 1.15); P[:, :3] = P[:, :3] * .35 + t * .65; return P
    BROW = (.50, .50, .49)   # brows a darker grey than the hair: pale-on-pale vanishes
    def brow(P): l = (P[:, 0] * .3 + P[:, 1] * .59 + P[:, 2] * .11)[:, None]; P[:, :3] = np.array(BROW)[None] * (.8 + .3 * np.clip(l / max(1e-3, float(l.mean())), .5, 1.4)); return P
    def iris(P):   # tired, patient eyes: saturated (iris) pixels → a soft grey-blue at their own brightness (lifted a little); sclera and pupil stay
        P[:, :3] = np.clip(P[:, :3], 0, 1) ** 2.2   # Image.pixels of a byte PNG = the stored sRGB values: work in linear, write back sRGB
        mx, mn = P[:, :3].max(1), P[:, :3].min(1); sat = (mx - mn) / np.maximum(mx, 1e-4); l = P[:, :3] @ np.array([.3, .59, .11])
        k = np.clip((sat - .35) / .2, 0, 1) * np.clip((l - .003) / .006, 0, 1) * np.clip((.22 - l) / .06, 0, 1)   # linear pixels: the iris is dark + saturated
        t = np.array([.50, .62, .72])[None] * np.clip(l * 4 + .10, 0, .6)[:, None]
        P[:, :3] = (P[:, :3] * (1 - k[:, None]) + t * k[:, None]) ** (1 / 2.2); return P
    seen = set()
    if V2:   # v2: the skin keeps its own CC0 texture (the kit browns it + adds wrinkles / pores / dirt / the scar), eyes keep their brown, the work suit keeps its maps;
        # only the brows go grey-brown (bushy, darker than the beard cards)
        def brow2(P): l = (P[:, 0] * .3 + P[:, 1] * .59 + P[:, 2] * .11)[:, None]; P[:, :3] = np.array((.30, .27, .23))[None] * (.8 + .35 * np.clip(l / max(1e-3, float(l.mean())), .5, 1.4)); return P
        for im in imgs_of(proxies.get('eyebrows')) if 'eyebrows' in proxies else []:
            if im.name not in seen: seen.add(im.name); remap(im, brow2)
        proxies = {k: v for k, v in proxies.items()}; seen |= {im.name for o in [body, *proxies.values()] for im in imgs_of(o)}
    if 'eyes' in proxies:
        for im in imgs_of(proxies['eyes']):
            if im.name not in seen and not re.search(r'normal|nor_|bump|spec|rough', im.name, re.I): seen.add(im.name); remap(im, iris)
    WOOL = (.80, .78, .73)   # cloud-wool: the outfit keeps its own shading, toward one soft pale oatmeal
    def wool(P): l = (P[:, 0] * .3 + P[:, 1] * .59 + P[:, 2] * .11)[:, None]; P[:, :3] = np.array(WOOL)[None] * np.clip(.55 + .45 * l / max(1e-3, float(l.mean())), .35, 1.15); return P
    if 'clothes' in proxies:
        for im in imgs_of(proxies['clothes']):
            if im.name not in seen and not re.search(r'normal|nor_|bump|spec|rough', im.name, re.I): seen.add(im.name); remap(im, wool)
    if 'eyebrows' in proxies:
        for im in imgs_of(proxies['eyebrows']):
            if im.name not in seen: seen.add(im.name); remap(im, brow)
    for kind in ('hair', 'eyebrows', 'eyelashes'):
        if kind in proxies:
            for im in imgs_of(proxies[kind]):
                if im.name not in seen: seen.add(im.name); remap(im, grey)
    for im in imgs_of(body):
        if im.name not in seen and re.search(r'diffuse|albedo|color|skin|texture', im.name, re.I) and not re.search(r'normal|nor_|bump|spec|rough', im.name, re.I): seen.add(im.name); remap(im, pale)
    R['images'] = sorted(seen); step('look remapped ' + ', '.join(sorted(seen)))

    # ---- skin the proxies (RIG-1 exported clothes / brows / lashes / eyes as static children of the body: they could not follow a posed arm or the jaw):
    # every proxy vertex takes the bone weights of its nearest body vertex, an Armature modifier on the rig, parented to the rig (keep transform) → skinned in the GLB
    if V2:
        bones_set = {b.name for b in rig.data.bones}; bw = body.matrix_world.copy(); kdb = kdtree.KDTree(len(body.data.vertices))
        for v in body.data.vertices: kdb.insert(bw @ v.co, v.index)
        kdb.balance(); gname = {g.index: g.name for g in body.vertex_groups}; R['proxySkin'] = {}
        for kind, o in proxies.items():
            wm = o.matrix_world.copy(); groups = {}
            for g in list(o.vertex_groups): o.vertex_groups.remove(g)
            for v in o.data.vertices:
                _, j, _ = kdb.find(wm @ v.co)
                for g in body.data.vertices[j].groups:
                    n = gname.get(g.group)
                    if n in bones_set and g.weight > 1e-3: groups.setdefault(n, []).append((v.index, g.weight))
            for n, lst in groups.items():
                vg = o.vertex_groups.new(name=n)
                for vi, w in lst: vg.add([vi], w, 'REPLACE')
            for m in list(o.modifiers):
                if m.type == 'ARMATURE': o.modifiers.remove(m)
            am = o.modifiers.new('rig', 'ARMATURE'); am.object = rig
            mw = o.matrix_world.copy(); o.parent = rig; o.matrix_world = mw
            R['proxySkin'][kind] = len(groups)
        step('proxies skinned ' + json.dumps(R['proxySkin']))
        if V2 and any(v < 1 for v in R['proxySkin'].values()): fail('proxy skinning: a proxy got no bone weights ' + json.dumps(R['proxySkin']))
    H = max(v.co.z for v in body.data.vertices)   # (v1 sets it in the beard block)
    # ---- export: one GLB (skins + morphs, no animation) --------------------------------------------------------------------------------------------------------
    for o in bpy.data.objects: o.select_set(False)
    for o in [rig, body, *proxies.values(), *[o for o in bpy.data.objects if o.name.startswith('giant_beard_')]]: o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
    kw = dict(filepath=OUT, export_format='GLB', use_selection=True, export_skins=True, export_morph=True, export_morph_normal=False, export_animations=False, export_apply=False, export_yup=True, export_image_format='AUTO')
    bpy.ops.export_scene.gltf(**kw)
    R['glb'] = {'path': OUT, 'bytes': os.path.getsize(OUT)}; R['height_m'] = round(H, 4)
    R['triangles'] = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.selected_objects if o.type == 'MESH'}
    step(f'exported {OUT} {R["glb"]["bytes"]} bytes')
except SystemExit: pass
except Exception as e:
    fail('exception: ' + repr(e)); R['trace'] = traceback.format_exc(); print(R['trace'])
R['pass'] = not R['fails']; save(); print('GIANT', 'PASS' if R['pass'] else 'FAIL', json.dumps(R['fails']))
sys.exit(0 if R['pass'] else 1)
