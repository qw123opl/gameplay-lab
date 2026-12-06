"""Export approved R5/R6/R7 poses; never modify their source files.

blender -b --python-exit-code 1 -P tools/blender/export_xian_v2.py -- SOURCE_WORK NEW_OUTPUT
"""
import bpy,bmesh,json,sys,math,hashlib
from pathlib import Path
from mathutils import Quaternion,Vector
args=sys.argv[sys.argv.index('--')+1:];SRC=Path(args[0]).resolve();OUT=Path(args[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
specs={
 'idle':('r5-animation-v1/idle.blend',0,4),
 'walk':('r5-animation-v1/walk.blend',0,1.4),
 'point':('r5-animation-v1/thrust-ground.blend',0,2),
 'sweep':('r6-animation-v2/sweep-v3.blend',0,2.2),
 'rain':('r7-animation-v5/rain.blend',0,1.5),
 'recall':('r6-animation-v2/recall-v3.blend',.3,2.3),
 'brush':('r6-animation-v2/dodge.blend',0,1.8),
 'charge_enter':('r6-animation-v2/charge-cover.blend',0,.3),
 'charge_loop':('r6-animation-v2/charge-loop-cover.blend',0,2),
 'charge_exit':('r6-animation-v2/charge-cover.blend',2.3,2.6),
}
clips={};provenance={}
for name,(file,start,end) in specs.items():
 path=SRC/file;provenance[file]=hashlib.sha256(path.read_bytes()).hexdigest();bpy.ops.wm.open_mainfile(filepath=str(path));rig=bpy.data.objects['X1_UAL1'];sword=bpy.data.objects['FlyingSword'];root=next(b.name for b in rig.pose.bones if b.parent is None);frames=[]
 for f in range(round(start*30)+1,round(end*30)+2):
  bpy.context.scene.frame_set(f);bones={b.name:(b.location.copy(),b.rotation_quaternion.copy(),b.scale.copy()) for b in rig.pose.bones};sl=sword.location.copy();sq=sword.rotation_quaternion.copy()
  if name=='point':
   unturn=Quaternion((0,0,1),math.radians(65));l,q,s=bones[root];bones[root]=(unturn@l,unturn@q,s);sl=unturn@sl;sq=unturn@sq
  frames.append((bones,sl,sq))
 clips[name]=frames
bpy.ops.wm.open_mainfile(filepath=str(SRC/specs['idle'][0]));sc=bpy.context.scene;rig=bpy.data.objects['X1_UAL1'];sword=bpy.data.objects['FlyingSword'];rig.animation_data_clear();sword.animation_data_clear();rig.data.pose_position='REST'
parts=[o for o in sc.objects if o.type=='MESH' and not o.hide_render];body=bpy.data.objects['Body'];before={o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in parts}
# Keep complete original hand surfaces and skin weights; decimate only the torso side.
hand_ids={v.index for v in body.data.vertices if abs(v.co.x)>.64}
hand_faces={p.index for p in body.data.polygons if any(v in hand_ids for v in p.vertices)}
hands=body.copy();hands.data=body.data.copy();hands.name='Hands_preserved';sc.collection.objects.link(hands)
for ob,keep_hand in [(body,False),(hands,True)]:
 bm=bmesh.new();bm.from_mesh(ob.data);bm.faces.ensure_lookup_table();remove=[p for p in bm.faces if (p.index in hand_faces)!=keep_hand];bmesh.ops.delete(bm,geom=remove,context='FACES');loose=[v for v in bm.verts if not v.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS');bm.to_mesh(ob.data);bm.free()
parts.append(hands);hand_vertices=len(hands.data.vertices);hand_triangles=sum(len(p.vertices)-2 for p in hands.data.polygons)
budgets={'Body':max(3000,19000-hand_triangles-4652),'Cape':900,'HairTail':700,'Sleeve.L':500,'Sleeve.R':500,**{f'Robe.{a}.{s}':500 for a in ['Front','Back'] for s in ['L','R']}}
for ob in parts:
 for m in list(ob.modifiers):
  if m.type!='ARMATURE':ob.modifiers.remove(m)
 if ob.name not in budgets:continue
 count=sum(len(p.vertices)-2 for p in ob.data.polygons);mod=ob.modifiers.new('Game triangle budget','DECIMATE');mod.ratio=min(1,budgets[ob.name]/count)
 bpy.context.view_layer.objects.active=ob
 # Evaluate collapse on rest geometry before the armature modifier.
 while ob.modifiers.find(mod.name)>0:bpy.ops.object.modifier_move_up(modifier=mod.name)
 bpy.ops.object.modifier_apply(modifier=mod.name)
# Merge the preserved hands back so material primitives do not multiply draw calls.
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);hands.select_set(True);bpy.context.view_layer.objects.active=body;bpy.ops.object.join();parts.remove(hands)
after={o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in parts};assert sum(after.values())<=20000,after
# Shared skin/materials can use one mesh; retain the sword as the animated prop.
bpy.ops.object.select_all(action='DESELECT')
for ob in parts:
 if ob!=sword:ob.select_set(True)
bpy.context.view_layer.objects.active=body;bpy.ops.object.join();parts=[body,sword]
rig.data.pose_position='POSE'
for ob in [rig,*parts]:ob.animation_data_clear()
def keyframe_clip(name,frames,glide=False):
 for ob in [rig,sword]:ob.animation_data_create();ob.animation_data.action=None
 for f,(bones,sl,sq) in enumerate(frames):
  sc.frame_set(f)
  for n,(l,q,s) in bones.items():
   b=rig.pose.bones[n];b.rotation_mode='QUATERNION';b.location=l;b.rotation_quaternion=q;b.scale=s
  bpy.context.view_layer.update()
  if glide:
   # Baked constant backward drag for the approved wind-gliding comparison.
   for b in rig.pose.bones:
    if b.name.startswith(('Cape','Hair','Robe')):
     angle=math.radians(9 if b.name.startswith('Cape') else 5 if b.name.startswith('Hair') else 3)
     target=Quaternion((1,0,0),angle)@b.matrix.to_quaternion();b.rotation_quaternion=(b.rotation_quaternion@b.matrix.to_quaternion().inverted()@target).normalized();bpy.context.view_layer.update()
  sword.rotation_mode='QUATERNION';sword.location=sl;sword.rotation_quaternion=sq
  for b in rig.pose.bones:
   for prop in ['location','rotation_quaternion','scale']:b.keyframe_insert(prop,frame=f)
  for prop in ['location','rotation_quaternion']:sword.keyframe_insert(prop,frame=f)
 for ob in [rig,sword]:
  action=ob.animation_data.action;action.name=name+'_'+ob.name;track=ob.animation_data.nla_tracks.new();track.name=name;strip=track.strips.new(name,0,action);track.mute=True;ob.animation_data.action=None
for name,frames in clips.items():keyframe_clip(name,frames)
keyframe_clip('walk_glide',clips['walk'],True)
for ob in sc.objects:ob.select_set(False)
for ob in [rig,*parts]:ob.hide_set(False);ob.select_set(True)
sc.render.fps=30;sc.frame_set(0);bpy.context.view_layer.objects.active=rig
rig['bakedFollowHz']=240;rig['runtimeSprings']=False;rig['reviewSources']='R5 idle/walk/point; R6 sweep/recall/brush/charge; R7 rain'
bpy.ops.export_scene.gltf(filepath=str(OUT/'xian_x1_v2.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_nla_strips=True,export_skins=True,export_extras=True,export_force_sampling=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'xian_x1_v2.blend'))
report={'sources':provenance,'before_triangles':before,'triangles':after,'total_triangles':sum(after.values()),'preserved_hand_vertices':hand_vertices,'preserved_hand_triangles':hand_triangles,'bones':len(rig.data.bones),'clips':{n:(len(fs)-1)/30 for n,fs in clips.items()},'glide':'Extra walk_glide bakes backward cloth drag; no runtime springs','point':'Undo review-only -65 degree staging yaw','recall':'Remove 0.3s review-only outbound pre-roll; runtime starts at actual remote sword position'}
(OUT/'build.json').write_text(json.dumps(report,indent=2));print('EXPORTED',report,flush=True)
