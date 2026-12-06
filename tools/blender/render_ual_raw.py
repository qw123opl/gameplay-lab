"""Render poses from the two real GLBs, including playback-only skeletal crossfades."""
import argparse
import hashlib
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Matrix,Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from ual_raw_reel import OUT, BASE, BASELINE, SHOTS, STRIP, sequences, plate_id

args=argparse.ArgumentParser()
args.add_argument('directory',type=Path)
args.add_argument('--baseline',action='store_true')
args.add_argument('--shard',default='0/1')
args.add_argument('--strips-only',action='store_true')
opts=args.parse_args(sys.argv[sys.argv.index('--')+1:])
opts.directory.mkdir(exist_ok=True,parents=True)
path=OUT/'assassin-ual-raw.glb'
if opts.baseline:
    path=opts.directory/'35f284d.glb'
    path.write_bytes(subprocess.check_output(['git','show',BASELINE],cwd=Path(__file__).parent))
prefix='old' if opts.baseline else 'raw'
digest=hashlib.sha256()
for src in (path,Path(__file__),Path(__file__).with_name('ual_raw_reel.py')):
    digest.update(src.read_bytes())
stamp=opts.directory/(prefix+'.sha256')
if stamp.exists() and stamp.read_text()!=digest.hexdigest():
    raise ValueError('Use a fresh plate directory for the new model or camera setup')
stamp.write_text(digest.hexdigest())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(path),bone_heuristic='BLENDER')
rig=next(o for o in scene.objects if o.type=='ARMATURE')
ad=rig.animation_data
for track in ad.nla_tracks:track.mute=True

scene.render.engine='CYCLES'
scene.cycles.samples=3
scene.cycles.use_denoising=True
scene.cycles.max_bounces=2
scene.render.use_persistent_data=True
scene.render.resolution_x=496
scene.render.resolution_y=442
scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
world=bpy.data.worlds.new('Neutral studio')
scene.world=world
world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.85,.85,.85,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.68
bpy.ops.mesh.primitive_plane_add(size=200)
floor=bpy.context.object
mat=bpy.data.materials.new('Matte grey floor')
mat.diffuse_color=(.67,.67,.65,1)
floor.data.materials.append(mat)
def aim(obj,target):
    obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
for pos,energy,size in [((-4,-4,6),380,3),((2,3,5),275,3)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    light=bpy.context.object
    light.data.energy=energy
    light.data.shape='DISK'
    light.data.size=size
    aim(light,Vector((0,0,1)))
bpy.ops.object.camera_add()
cam=bpy.context.object
cam.data.type='ORTHO'
scene.camera=cam
scene.render.image_settings.file_format='PNG'
views={'game':((.44,-.898,1),3.75),'close':((-.86,-.51,.105),3.20)}
comparison=[next(s for s in SHOTS if s[0]==name) for name in BASE]
jobs={}
def request(token,view):
    jobs.setdefault(token,set()).add(view)
if not opts.strips_only:
    for _,_,token in sequences(comparison):request(token,'close')
    if not opts.baseline:
        for _,_,token in sequences(SHOTS):
            for v in views:request(token,v)
if not opts.baseline:
    for name,*_ in SHOTS:
        for t in STRIP:request((name,t),'close')

def play(token):
    name,tick=token
    action=bpy.data.actions[name]
    if ad.action!=action:
        ad.action=action
        ad.action_slot=action.slots[0]
    a,b=action.frame_range
    f=a+(b-a)*tick/10000
    scene.frame_set(int(f),subframe=f-int(f))
    return rig.pose.bones['root'].head.copy()

bones=list(rig.pose.bones)
def sample(token):
    if isinstance(token[0],str):
        return play(token)
    a,b,w=token
    start=play(a)
    previous=[p.matrix_basis.copy() for p in bones]
    end=play(b)
    current=[p.matrix_basis.copy() for p in bones]
    ad.action=None
    for p,m,n in zip(bones,previous,current):
        x,r,s=m.decompose()
        y,q,z=n.decompose()
        p.matrix_basis=Matrix.LocRotScale(x.lerp(y,w),r.slerp(q,w),s.lerp(z,w))
    bpy.context.view_layer.update()
    return start.lerp(end,w)

part,total=map(int,opts.shard.split('/'))
for index,(token,requested) in enumerate(sorted(jobs.items(),key=lambda job:plate_id(job[0]))):
    if index%total!=part:continue
    root=sample(token)
    target=Vector((root.x*.85,root.y*.85-.04,.98))
    for view in sorted(requested):
        filename=opts.directory/f'{prefix}-{view}-{plate_id(token)}.png'
        if filename.exists():continue
        direction,scale=views[view]
        cam.location=target+Vector(direction).normalized()*10
        aim(cam,target)
        if view=='close':
            if isinstance(token[0],str):
                scale+=.32*(token[0]=='cast')
            else:
                a,b,w=token
                scale+=.32*((1-w)*(a[0]=='cast')+w*(b[0]=='cast'))
        cam.data.ortho_scale=scale
        scene.render.filepath=str(filename)
        bpy.ops.render.render(write_still=True)
