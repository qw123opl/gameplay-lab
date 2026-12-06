"""Bake Q at 240 Hz and append only its animation buffers to the approved v2 GLB.

blender -b -P tools/blender/build_xian_v3.py -- DESIGN_WORK V2_BLEND OUTPUT
The six approved design blends and the editable v2 source stay outside git.
"""
import bpy, json, math, struct, sys, hashlib
from pathlib import Path
from mathutils import Vector, Quaternion

DESIGN, SOURCE, OUT = map(lambda p: Path(p).resolve(), sys.argv[sys.argv.index('--')+1:])
OUT.mkdir(parents=True, exist_ok=False)
ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'game/styles/blender/assets/xian_x1_v2.glb'
snap = {}
sources = {}
for i in range(1, 7):
    path = DESIGN / f'q{i:02d}.blend'
    sources[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
    bpy.ops.wm.open_mainfile(filepath=str(path))
    rig = bpy.data.objects['X1_UAL1']; sword = bpy.data.objects['FlyingSword']
    snap[i] = ({b.name: (b.location.copy(), b.rotation_quaternion.copy(), b.scale.copy()) for b in rig.pose.bones},
               (sword.location.copy(), sword.rotation_quaternion.copy()))

bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
scene = bpy.context.scene; rig = bpy.data.objects['X1_UAL1']; sword = bpy.data.objects['FlyingSword']
for ob in (rig, sword):
    ob.animation_data.action = None
    for track in ob.animation_data.nla_tracks: track.mute = track.name != 'idle'
scene.frame_set(0); bpy.context.view_layer.update()
snap[0] = ({b.name: (b.location.copy(), b.rotation_quaternion.copy(), b.scale.copy()) for b in rig.pose.bones},
           (sword.location.copy(), sword.rotation_quaternion.copy()))
for ob in (rig, sword): ob.animation_data_clear()

keys = [(0.,0), (.10,1), (.16,2), (.22,3), (.30,4), (.42,5), (.92,6), (1.30,0), (1.60,0)]
cloth = [n for n in snap[0][0] if n.startswith(('Sleeve','Cape','Hair','Robe'))]
states = {n: snap[0][0][n][1].copy() for n in cloth}
velocity = {n: Vector((0,0,0)) for n in cloth}
def smooth(t):
    t = max(0., min(1., t)); return t*t*t*(t*(t*6-15)+10)
def target(t):
    j = next((j for j in range(len(keys)-1) if t <= keys[j+1][0]), len(keys)-2)
    ta, ia = keys[j]; tb, ib = keys[j+1]; u = smooth((t-ta)/(tb-ta))
    a, sa = snap[ia]; b, sb = snap[ib]
    return ({n: (a[n][0].lerp(b[n][0],u), a[n][1].slerp(b[n][1],u), a[n][2].lerp(b[n][2],u)) for n in a},
            (sa[0].lerp(sb[0],u), sa[1].slerp(sb[1],u)))

trace = []
for step in range(round(1.6*240)+1):
    t = step/240; bones, prop = target(t)
    for n in cloth:
        q = bones[n][1]; delta = states[n].inverted() @ q
        if delta.w < 0: delta.negate()
        robe = n.startswith('Robe'); omega = 14 if robe else 11 if n.startswith('Sleeve') else 8.5
        damping = .65 if robe else .38
        velocity[n] += (delta.to_exponential_map()*(omega*omega)-velocity[n]*(2*damping*omega))/240
        speed = velocity[n].length
        if speed > 1e-9: states[n] = (states[n] @ Quaternion(velocity[n]/speed, speed/240)).normalized()
        if robe and not n.endswith('4'): states[n] = q.copy(); velocity[n].zero()
    if step % 4: continue
    frame = step//4; scene.frame_set(frame)
    close = smooth((t-1.10)/.5)
    for n, (l,q,s) in bones.items():
        b = rig.pose.bones[n]; b.rotation_mode = 'QUATERNION'; b.location = l; b.scale = s
        b.rotation_quaternion = states[n].slerp(snap[0][0][n][1],close) if n in cloth else q
        for p in ('location','rotation_quaternion','scale'): b.keyframe_insert(p, frame=frame)
    sword.rotation_mode = 'QUATERNION'; sword.location, sword.rotation_quaternion = prop
    for p in ('location','rotation_quaternion'): sword.keyframe_insert(p, frame=frame)
    bpy.context.view_layer.update()
    trace.append({'time': t, 'sword': list(sword.location), 'cloth': {n:list(rig.pose.bones[n].rotation_quaternion) for n in cloth}})
for ob in (rig, sword):
    action = ob.animation_data.action; action.name = 'merge_'+ob.name
    track = ob.animation_data.nla_tracks.new(); track.name = 'merge'
    track.strips.new('merge',0,action); ob.animation_data.action = None
scene.render.fps = 60; scene.frame_start = 0; scene.frame_end = 96; scene.frame_set(0)
rig['bakedMergeHz'] = 240; rig['runtimeMergeOffset'] = .22
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects:
    if ob == rig or (ob.type == 'MESH' and not ob.hide_render): ob.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'xian_x1_v3.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'merge-only.glb'), export_format='GLB', use_selection=True,
    export_animations=True, export_animation_mode='NLA_TRACKS', export_nla_strips=True,
    export_skins=True, export_force_sampling=True, export_frame_range=True)

def read(path):
    raw=path.read_bytes(); n=struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+n]), raw[28+n:]
base, binary = read(BASE); temp, newbin = read(OUT/'merge-only.glb')
node_map = {i:next(j for j,n in enumerate(base['nodes']) if n.get('name')==node.get('name'))
            for i,node in enumerate(temp['nodes']) if node.get('name') in {n.get('name') for n in base['nodes']}}
animation = next(a for a in temp['animations'] if a['name']=='merge')
view_map={}; accessor_map={}; payload=bytearray(binary)
for aidx in sorted({s[k] for s in animation['samplers'] for k in ('input','output')}):
    a=dict(temp['accessors'][aidx]); vid=a['bufferView']
    if vid not in view_map:
        v=dict(temp['bufferViews'][vid]); start=v.get('byteOffset',0)
        while len(payload)%4: payload.append(0)
        v['byteOffset']=len(payload); v['buffer']=0
        payload.extend(newbin[start:start+v['byteLength']]); view_map[vid]=len(base['bufferViews']); base['bufferViews'].append(v)
    a['bufferView']=view_map[vid]; accessor_map[aidx]=len(base['accessors']); base['accessors'].append(a)
for s in animation['samplers']:
    for k in ('input','output'): s[k]=accessor_map[s[k]]
for c in animation['channels']: c['target']['node']=node_map[c['target']['node']]
base['animations'].append(animation); base['buffers'][0]['byteLength']=len(payload)
doc=json.dumps(base,separators=(',',':'),ensure_ascii=False).encode(); doc+=b' '*((-len(doc))%4); payload+=b'\0'*((-len(payload))%4)
raw=struct.pack('<III',0x46546c67,2,28+len(doc)+len(payload))+struct.pack('<II',len(doc),0x4e4f534a)+doc+struct.pack('<II',len(payload),0x004e4942)+payload
(OUT/'xian_x1_v3.glb').write_bytes(raw)
(OUT/'merge-trace.json').write_text(json.dumps(trace))
(OUT/'build.json').write_text(json.dumps({'source_v2_sha256':hashlib.sha256(BASE.read_bytes()).hexdigest(),
    'design_sources':sources,'spring_hz':240,'sample_fps':60,'duration':1.6,'runtime_offset':.22,
    'keys':keys,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),
    'base_binary_preserved':bytes(payload[:len(binary)])==binary,'previous_clips_preserved':base['animations'][:-1]==read(BASE)[0]['animations']},indent=2))
print('EXPORTED V3',len(raw),'bytes',flush=True)
