"""Render eight camera-facing Q01 silhouettes; all views share a 3-unit frame."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
source,out=map(Path,sys.argv[sys.argv.index('--')+1:]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(source))
scene=bpy.context.scene
white=bpy.data.materials.new('Silhouette alpha');white.use_nodes=True
nodes=white.node_tree.nodes;nodes.clear();e=nodes.new('ShaderNodeEmission');e.inputs[0].default_value=(1,1,1,1)
o=nodes.new('ShaderNodeOutputMaterial');white.node_tree.links.new(e.outputs[0],o.inputs[0])
for ob in scene.objects:
    if ob.type=='MESH':
        ob.hide_render=ob.name=='FlyingSword' or not any(m.type=='ARMATURE' for m in ob.modifiers)
        ob.data.materials.clear();ob.data.materials.append(white)
scene.render.engine='CYCLES';scene.cycles.samples=8;scene.render.film_transparent=True
scene.render.resolution_x=scene.render.resolution_y=256;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard'
for i in range(8):
    a=i*math.tau/8;target=Vector((0,0,1.0));scene.camera.location=target+Vector((math.sin(a),-math.cos(a),1))*10
    scene.camera.rotation_euler=(target-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.type='ORTHO';scene.camera.data.ortho_scale=3.0
    scene.render.filepath=str(out/f'ghost-{i}.png');bpy.ops.render.render(write_still=True)
