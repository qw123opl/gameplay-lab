"""blender -b -P render_trial.py -- SCRATCH A|B|C"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

base = Path(sys.argv[-2])
name = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(base/f'roll-{name}.glb'),bone_heuristic='BLENDER')
rig = next(o for o in scene.objects if o.type=='ARMATURE')
for track in rig.animation_data.nla_tracks:
    track.mute = True
rig.rotation_mode = 'XYZ'
rig.rotation_euler.z = math.pi/2


def sample(action, frame):
    ad = rig.animation_data
    ad.action = bpy.data.actions[action]
    ad.action_slot = ad.action.slots[0]
    scene.frame_set(math.floor(frame),subframe=frame%1)


def aim(obj, target):
    obj.rotation_euler = (target-obj.location).to_track_quat('-Z','Y').to_euler()


sample('idle',0)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 4
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 2
scene.render.use_persistent_data = True
scene.render.resolution_x = 1280
scene.render.resolution_y = 464
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('Overcast')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.8,.8,.8,1)
world.node_tree.nodes['Background'].inputs[1].default_value = .7
for pos,power in [((-4,-4,6),450),((4,3,5),350)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    light = bpy.context.object
    light.data.energy = power
    light.data.shape = 'DISK'
    light.data.size = 5
    aim(light,Vector((2,0,1)))

# Calibrate with the projected silhouette, including the hat, scarf and blades.
up = Vector((0,1,1)).normalized()
depsgraph = bpy.context.evaluated_depsgraph_get()
heights = [up.dot(obj.matrix_world@v.co) for obj in scene.objects
           if obj.type=='MESH' and obj.name in ('Body','ScarfTail','BladeL','BladeR')
           for v in obj.evaluated_get(depsgraph).data.vertices]
scale = 1280*(max(heights)-min(heights))/300
bpy.ops.mesh.primitive_plane_add(size=200)
floor = bpy.context.object
mat = bpy.data.materials.new('Ground')
mat.use_nodes = True
shader = mat.node_tree.nodes['Principled BSDF']
shader.inputs['Base Color'].default_value = (.55,.57,.56,1)
shader.inputs['Roughness'].default_value = 1
floor.data.materials.append(mat)
line = bpy.data.materials.new('Metre lines')
line.diffuse_color = (.33,.38,.38,1)
line.use_nodes = True
line.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.30,.33,.32,1)
for axis in (0,1):
    for i in range(-10,12):
        bpy.ops.mesh.primitive_plane_add(size=1,location=(i if axis==0 else 2,0 if axis==0 else i,.001+axis*.0002))
        obj = bpy.context.object
        obj.scale = (.014,20,1) if axis==0 else (24,.014,1)
        obj.data.materials.append(line)

bpy.ops.object.camera_add()
camera = bpy.context.object
scene.camera = camera
camera.data.type = 'ORTHO'
camera.data.ortho_scale = scale
target = Vector((1.92,0,1.07))
camera.location = target+Vector((0,-1,1)).normalized()*10
aim(camera,target)
scene.render.image_settings.file_format = 'PNG'
dest = base/name
dest.mkdir(exist_ok=True)
rows = []
preroll = .1 if name!='C' else 0
for i in range(-6,21):
    t = i/60
    sample('dodge',max(0,min(.33+preroll,t+preroll))*24)
    # The controller advances g.t and moves before checking for expiry on step 15.
    steps = min(15,max(0,i))
    x = sum(23*(1-.6*(k/60)/.24)/60 for k in range(1,steps+1))
    rig.location.x = x
    bpy.context.view_layer.update()
    neck,hips = (rig.pose.bones[b].head for b in ('DEF-neck','DEF-hips'))
    angle = math.degrees(math.acos(max(-1,min(1,(neck-hips).normalized().z))))
    rows.append(dict(frame=i,ms=t*1000,x=x,angle=angle))
    scene.render.filepath = str(dest/f'{i+6:02}.png')
    bpy.ops.render.render(write_still=True)
(base/f'{name}.json').write_text(json.dumps(dict(scale=scale,standingHeight=300,rows=rows)))
