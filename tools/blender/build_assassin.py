"""Install the approved UAL asset. Optional --audit and --portraits inspect that same GLB."""
from pathlib import Path
from shutil import copyfile
import sys
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT/'docs/assassin-art/styles/blender'
OUT = ROOT/'game/styles/blender/assets/assassin.glb'
copyfile(DOC/'ual-raw/assassin-ual-raw.glb', OUT)
print('Installed', OUT, OUT.stat().st_size, 'bytes')


def portraits():
    for track in rig.animation_data.nla_tracks: track.mute=True
    idle = bpy.data.actions['idle']
    rig.animation_data.action = idle
    rig.animation_data.action_slot = idle.slots[0]
    scene.frame_set(0)
    bpy.context.view_layer.update()
    scene.view_settings.view_transform='Standard'
    DOC.mkdir(parents=True,exist_ok=True)
    scene.render.engine='CYCLES'; scene.cycles.device='CPU'; scene.cycles.samples=12; scene.cycles.use_denoising=True
    scene.render.resolution_x=640; scene.render.resolution_y=740; scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Paper studio'); scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes['Background']
    sky.inputs[0].default_value=(.65,.64,.61,1); sky.inputs[1].default_value=.22
    # A floor and an upright sweep give the actual soles contact shadows without
    # a near-horizontal infinite plane intersecting the camera's far clip.
    from math import cos, sin, pi
    section=[(-8,-1.3),(-8,-.005),(1.5,-.005)]
    for i in range(1,17):
        angle=i*pi/32
        section.append((1.5+1.4*sin(angle),-.005+1.4*(1-cos(angle))))
    section.append((2.9,6))
    mesh=bpy.data.meshes.new('Studio sweep')
    mesh.from_pydata([(x,y,z) for y,z in section for x in (-8,8)],[],
                     [(j,j+1,j+3,j+2) for j in range(0,2*len(section)-2,2)])
    sweep=bpy.data.objects.new('Cyclorama',mesh)
    bpy.context.collection.objects.link(sweep)
    for face in mesh.polygons: face.use_smooth=True
    paper=bpy.data.materials.new('Warm grey paper'); paper.use_nodes=True
    paper.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.52,.47,.39,1)
    mesh.materials.append(paper)
    def aim(o,target): o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
    for loc,power,size in [((-3,-4,5),420,3),((3,2,4),370,2.2),((0,1,5),150,3)]:
        bpy.ops.object.light_add(type='AREA',location=loc); lamp=bpy.context.object; lamp.data.energy=power; lamp.data.shape='DISK'; lamp.data.size=size; aim(lamp,(0,0,1))
    bpy.ops.object.camera_add(); cam=bpy.context.object; scene.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=2.52
    for view,pos in [('front',(0,-5,1.32)),('side',(5,0,1.32)),('back',(0,5,1.32))]:
        from math import atan2
        sweep.rotation_euler.z=atan2(pos[0],-pos[1])
        cam.location=pos; aim(cam,(0,0,1.06)); scene.render.filepath=str(DOC/f'{view}.png'); bpy.ops.render.render(write_still=True)

if '--audit' in sys.argv or '--portraits' in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(OUT),bone_heuristic='BLENDER')
    rig = next(o for o in scene.objects if o.type=='ARMATURE')
    assert len(rig.data.bones)==57 and len(rig.animation_data.nla_tracks)==13
    if '--portraits' in sys.argv: portraits()
