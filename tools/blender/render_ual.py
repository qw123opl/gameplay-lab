"""blender -b -P tools/blender/render_ual.py -- FRAME_DIRECTORY [--proof]"""
import hashlib
import sys
from pathlib import Path
import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from ual_reel import OUT, SHOTS, STRIP, timeline

dest=Path(sys.argv[sys.argv.index('--')+1])
dest.mkdir(exist_ok=True,parents=True)
# Both passes can share a directory. Reject stale plates from an earlier model
# or camera setup when building the review reel.
digest=hashlib.sha256()
for source in (OUT/'assassin-ual.glb',Path(__file__),Path(__file__).with_name('ual_reel.py')):
    digest.update(source.read_bytes())
stamp=dest/'.render-source'
if stamp.exists() and stamp.read_text()!=digest.hexdigest():
    raise ValueError('Choose a fresh frame directory for this GLB and camera setup')
if not stamp.exists() and any(dest.glob('*.png')):
    raise ValueError('Frame directory contains unverified plates')
stamp.write_text(digest.hexdigest())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(OUT/'assassin-ual.glb'))
rig=next(o for o in scene.objects if o.type=='ARMATURE')
pellet=scene.objects['SmokePellet']
pellet_strip=pellet.animation_data.nla_tracks['cast'].strips[0]
for obj in (rig,pellet):
    for track in obj.animation_data.nla_tracks:
        track.mute=True
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.render.use_persistent_data=True
scene.cycles.samples=4
scene.cycles.use_denoising=True
scene.cycles.max_bounces=2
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
views=[('game',(.44,-.898,1),3.75),('close',(-.86,-.51,.105),3.12)]
for name,_,_,duration in SHOTS:
    act=bpy.data.actions[name]
    rig.animation_data.action=act
    rig.animation_data.action_slot=act.slots[0]
    pellet.animation_data.action=act if name=='cast' else None
    if name=='cast':
        pellet.animation_data.action_slot=pellet_strip.action_slot
    else:
        pellet.scale=(0,0,0)
    a,b=act.frame_range
    film_ticks={i for i,_ in timeline(name,duration)}
    ticks=sorted(set(STRIP)|film_ticks)
    if '--proof' in sys.argv:ticks=STRIP
    scene.frame_set(int(b))
    end_travel=rig.pose.bones['root'].head.copy()
    for tick in ticks:
        pos=a+(b-a)*tick/10000
        scene.frame_set(int(pos),subframe=pos-int(pos))
        travel=rig.pose.bones['root'].head
        target=Vector((.7*travel.x+.15*end_travel.x,.7*travel.y+.15*end_travel.y-.04,.99))
        for view,direction,scale in views:
            if view=='game' and ('--proof' in sys.argv or tick not in film_ticks):continue
            cam.location=target+Vector(direction).normalized()*10
            aim(cam,target)
            cam.data.ortho_scale=scale+.16 if name=='dodge' and view=='close' else scale
            scene.render.filepath=str(dest/f'{name}-{view}-{tick:05}.png')
            if not Path(scene.render.filepath).exists():
                bpy.ops.render.render(write_still=True)
