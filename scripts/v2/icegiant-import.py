# scripts/v2/icegiant-import.py — Sunset Giant look-dev STEP 1: golem.blend ("Fire/Ice/Stone Golem" by umask007, CC-BY 3.0,
# base "GOLEM" by hendori-sama CC-BY 4.0, textures Yughues; credit in assets/LICENSES.md + docs/LIBRARY.md) → glTF for parts/icegiant.js.
# Keeps ONLY the ice material (packed iceDiffuse + iceNormal.001, the baked UV-layout pair), drops fire / stone, applies the mirror
# modifier, keeps the armature + skin and ONLY the idle / walk / flinch actions (never attack / attack2 / die). Camera + lamps dropped.
#   python3 -I scripts/v2/icegiant-import.py <golem.blend> <out dir = assets/creatures/ice_giant>   (needs `pip install bpy`, or blender -b -P … --)
import sys, os
import bpy

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SRC, OUT = argv[0], (argv[1] if len(argv) > 1 else 'assets/creatures/ice_giant')
KEEP_ACTIONS = ('idle', 'walk', 'flinch')
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(SRC))

for o in list(bpy.data.objects):
    if o.type not in ('MESH', 'ARMATURE'): bpy.data.objects.remove(o, do_unlink=True)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); body = next(o for o in bpy.data.objects if o.type == 'MESH')
arm.name = 'giantRig'; body.name = 'giantBody'

# ice material: principled, base colour = iceDiffuse, normal = iceNormal.001 (the baked pair; iceNormal is a tiling source pattern)
img = {i.name: i for i in bpy.data.images}
dif, nrm = img['iceDiffuse'], img['iceNormal.001']
for i, n in ((dif, 'ice_diffuse'), (nrm, 'ice_normal')): i.name = n
mat = bpy.data.materials.new('ice'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
td = nt.nodes.new('ShaderNodeTexImage'); td.image = dif; nt.links.new(td.outputs['Color'], bsdf.inputs['Base Color'])
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm; nrm.colorspace_settings.name = 'Non-Color'
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
bsdf.inputs['Roughness'].default_value = .35
body.data.materials.clear(); body.data.materials.append(mat)
for p in body.data.polygons: p.material_index = 0
for m in list(bpy.data.materials):
    if m.name != 'ice': bpy.data.materials.remove(m)

# apply the mirror modifier (keep the armature modifier for skinning)
bpy.context.view_layer.objects.active = body
for md in list(body.modifiers):
    if md.type == 'MIRROR': bpy.ops.object.modifier_apply(modifier=md.name)

# actions: idle / walk / flinch only, each on its own NLA track so the exporter writes three named clips
for a in list(bpy.data.actions):
    if a.name not in KEEP_ACTIONS: bpy.data.actions.remove(a)
arm.animation_data_create(); arm.animation_data.action = None
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
for name in KEEP_ACTIONS:
    a = bpy.data.actions[name]; a.use_fake_user = True; tr = arm.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, int(a.frame_range[0]), a)
for i in list(bpy.data.images):
    if i.name not in ('ice_diffuse', 'ice_normal'): bpy.data.images.remove(i)

bpy.ops.export_scene.gltf(filepath=os.path.join(os.path.abspath(OUT), 'golem.gltf'), export_format='GLTF_SEPARATE', export_texture_dir='textures',
                          export_image_format='JPEG', export_animation_mode='NLA_TRACKS', export_apply=True, export_skins=True, export_yup=True)
print('ok', OUT, [a.name for a in bpy.data.actions], len(body.data.polygons), 'faces')
