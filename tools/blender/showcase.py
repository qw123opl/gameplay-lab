"""blender -b -P tools/blender/showcase.py -- <frame-directory> [--proof]"""
import math
from pathlib import Path
import sys
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from motion import ACTIONS, rotate, two_link

DEST=Path(sys.argv[sys.argv.index('--')+1])
DEST.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(HERE.parents[1]/'game/styles/blender/assets/assassin.glb'))
rig=next(o for o in scene.objects if o.type=='ARMATURE')
anim=rig.animation_data
for track in anim.nla_tracks:
    track.mute=True
scene.render.engine='BLENDER_WORKBENCH'
scene.view_settings.view_transform='Standard'
shading=scene.display.shading
shading.light='STUDIO'
shading.studio_light='paint.sl'
shading.color_type='TEXTURE'
shading.show_specular_highlight=False
shading.show_shadows=True
shading.shadow_intensity=.16
scene.display.light_direction=(.18,.25,.95)
scene.view_settings.exposure=.35
shading.show_cavity=False
scene.display.render_aa='FXAA'
scene.render.resolution_percentage=100
scene.render.resolution_x=620
scene.render.resolution_y=560
scene.render.image_settings.color_mode='RGBA'
scene.render.film_transparent=True

# Workbench accepts one colour source per render. Give vertex-painted accessories
# a tiny flat swatch atlas in the review scene only; the GLB keeps its vertex colours.
def swatches(obj):
    mesh=obj.data
    colors=mesh.color_attributes.active_color
    palette={}
    faces=[]
    for face in mesh.polygons:
        li=face.loop_start
        idx=li if colors.domain=='CORNER' else mesh.loops[li].vertex_index
        rgb=tuple(round(c,5) for c in colors.data[idx].color[:3])
        faces.append(palette.setdefault(rgb,len(palette)))
    image=bpy.data.images.new(obj.name+' pigments',width=len(palette),height=1,float_buffer=True)
    image.pixels=[x for rgb in palette for x in (*rgb,1)]
    image.update()
    mat=obj.active_material.copy()
    mesh.materials[0]=mat
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=image
    tex.interpolation='Closest'
    mat.node_tree.nodes.active=tex
    for face,idx in zip(mesh.polygons,faces):
        for li in face.loop_indices:
            mesh.uv_layers.active.data[li].uv=((idx+.5)/len(palette),.5)

props=[bpy.data.objects[n] for n in ('BladeL','BladeR','ScarfTail')]
for obj in props:
    swatches(obj)
tex=next(n for n in bpy.data.objects['Body'].active_material.node_tree.nodes if n.type=='TEX_IMAGE')
bpy.data.objects['Body'].active_material.node_tree.nodes.active=tex

# Large matte ground; slight elevation on the close camera shows contact.
bpy.ops.mesh.primitive_plane_add(size=120,location=(0,0,-.006))
floor=bpy.context.object
floor.name='Review floor'
mat=bpy.data.materials.new('Pale neutral ground')
mat.diffuse_color=(.78,.79,.78,1)
floor.data.materials.append(mat)
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type='ORTHO'
def camera(direction,scale,center):
    target=Vector(center)
    cam.location=target+Vector(direction).normalized()*8
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=scale

def render(name):
    scene.render.filepath=str(DEST/(name+'.png'))
    bpy.ops.render.render(write_still=True)

def rest():
    anim.action=None
    for b in rig.pose.bones:
        b.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()

def bend(name):
    rest()
    bones=rig.data.bones
    total={b.name:Quaternion() for b in bones}
    shift=Vector((0,0,0))
    for s,k in [(-1,'R'),(1,'L')]:
        a,b,c=[bones[n+k].head_local for n in ('Upper','Fore','Hand')]
        if name in ('overhead','forward'):
            target=Vector((s*.24,0,.69)) if name=='overhead' else Vector((s*.03,-.7,.015))
            up,fore=two_link(a,b,c,a+target,Vector((s*.6,.1,-.4)))
            total['Upper'+k]=up
            total['Fore'+k]=total['Hand'+k]=fore
        if name=='squat' or (name=='knee' and k=='L'):
            a,b,c=[bones[n+k].head_local for n in ('Thigh','Shin','Foot')]
            shift=Vector((0,.13,-.47)) if name=='squat' else Vector((0,0,0))
            target=c-shift if name=='squat' else c+Vector((0,-.27,.69))
            total['Thigh'+k],total['Shin'+k]=two_link(a,b,c,target,Vector((s*.1,-1,0)))
    if name in ('twist','squat','nod','lookup'):
        chest=rotate(27 if name=='squat' else 0,0,60 if name=='twist' else 0)
        for n in ('Chest','Hood',*[p+k for k in 'LR' for p in ('Upper','Fore','Hand')],*[f'Scarf{i}' for i in range(1,5)]):
            total[n]=chest
        total['Hood']=chest@rotate({'nod':38,'lookup':-35,'squat':-13}.get(name,0),0,0)
    for bone in rig.pose.bones:
        basis=bone.bone.matrix_local.to_quaternion()
        parent=total[bone.parent.name] if bone.parent else Quaternion()
        bone.rotation_quaternion=basis.inverted()@parent.inverted()@total[bone.name]@basis
    rig.pose.bones['Hips'].location=bones['Hips'].matrix_local.to_quaternion().inverted()@shift
    bpy.context.view_layer.update()

floor.hide_render=True
for pose in ('overhead','forward','squat','knee','twist','nod','lookup','rest'):
    bend(pose)
    for view,direction in [('front',(0,-1,.018)),('side',(1,0,.018))]:
        camera(direction,3.05,(0,-.06,1.19))
        render('bend-'+pose+'-'+view)

rest()
for obj in props+[floor]:
    obj.hide_render=True
scene.render.resolution_x=scene.render.resolution_y=1024
for view,sign in [('front',-1),('back',1)]:
    camera((0,sign,0),2.136*1024/870,(0,0,1.068))
    render('clean-'+view)
for obj in props+[floor]:
    obj.hide_render=False
scene.render.resolution_x=620
scene.render.resolution_y=560
for name in ACTIONS:
    act=bpy.data.actions[name]
    anim.action=act
    anim.action_slot=act.slots[0]
    start,end=act.frame_range
    for i in (range(0,49) if '--proof' not in sys.argv else (0,21,39)):
        pos=start+(end-start)*i/48
        scene.frame_set(int(pos),subframe=pos-int(pos))
        for view,direction,scale in [('game',(.44,-.898,1),3.45),('close',(-.86,-.51,.085),2.65)]:
            camera(direction,scale,(0,-.08,1.00))
            render(f'{name}-{view}-{i:02d}')
