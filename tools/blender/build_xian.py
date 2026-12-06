"""X1: Tripo body, local cloth and sword, fitted CC0 UAL1 skeleton.

blender -b -t 2 --python-exit-code 1 -P tools/blender/build_xian.py -- <new-output-dir>
Output is exclusive: existing assets are never overwritten.
"""
import sys, math, json, hashlib
from pathlib import Path
import bpy
from mathutils import Vector, Quaternion
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_ual import library

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[sys.argv.index('--')+1])
OUT.mkdir(parents=True,exist_ok=False)
RAW=ROOT/'docs/xian-art/character-design/tripo-inputs/x1-body-raw.glb'
V=Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=24
bpy.ops.import_scene.gltf(filepath=str(RAW))
body=next(o for o in scene.objects if o.type=='MESH')
body.name='Body'
bpy.context.view_layer.objects.active=body
body.select_set(True)
mod=body.modifiers.new('Game mesh budget','DECIMATE')
mod.ratio=15000/len(body.data.polygons)
bpy.ops.object.modifier_apply(modifier=mod.name)
for v in body.data.vertices:v.co*=2
for f in body.data.polygons:f.use_smooth=True
for mat in body.data.materials:
 shader=mat.node_tree.nodes.get('Principled BSDF')
 for name in ['Normal','Metallic','Roughness']:
  for link in list(shader.inputs[name].links):mat.node_tree.links.remove(link)
 shader.inputs['Roughness'].default_value=.85
 shader.inputs['Metallic'].default_value=0
 for node in mat.node_tree.nodes:
  if node.type=='TEX_IMAGE' and node.image:
   node.image.scale(1024,1024)
   node.image.pack()

src,clips,imported=library(1)
rig=bpy.data.objects.new('X1_UAL',src.data.copy())
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
edit=rig.data.edit_bones
for b in edit:b.use_connect=False
def fit(name,head,tail):
 b=edit[name]; b.head=head; b.tail=tail
 # Preserve UAL axes and roll; limb targets are close to the source T pose.
def chain(names,pts):
 for n,a,b in zip(names,pts,pts[1:]):fit(n,a,b)
chain(['DEF-hips','DEF-spine.001','DEF-spine.002','DEF-spine.003','DEF-neck','DEF-head'],
 [(0,.02,.93),(0,.02,1.04),(0,.015,1.15),(0,.01,1.26),(0,.01,1.40),(0,.0,1.49),(0,0,1.82)])
for side,s in [('L',1),('R',-1)]:
 fit('DEF-shoulder.'+side,(s*.035,0,1.36),(s*.19,.02,1.34))
 chain(['DEF-'+n+'.'+side for n in ['upper_arm','forearm','hand']],[(s*.19,.02,1.34),(s*.46,.02,1.33),(s*.69,.02,1.32),(s*.79,.02,1.32)])
 chain(['DEF-'+n+'.'+side for n in ['thigh','shin','foot','toe']],[(s*.105,.02,.92),(s*.13,.0,.53),(s*.145,.025,.13),(s*.145,-.13,.055),(s*.145,-.20,.055)])
 for b in edit:
  if b.name.endswith('.'+side) and ('DEF-f_' in b.name or 'DEF-thumb' in b.name):
   old=src.data.bones[b.name]; origin=src.data.bones['DEF-hand.'+side].head_local
   b.head=V((s*.69,.02,1.32))+(old.head_local-origin)*.58
   b.tail=V((s*.69,.02,1.32))+(old.tail_local-origin)*.58
links=[]
def follow(prefix,parent,points):
 for i,(a,b) in enumerate(zip(points,points[1:])):
  name=f'{prefix}{i+1}'; bone=edit.new(name); bone.head=a; bone.tail=b
  bone.parent=edit[parent if i==0 else f'{prefix}{i}'];links.append(name)
follow('Cape','DEF-spine.003',[(0,.17,1.32),(0,.21,1.03),(0,.24,.72),(0,.27,.41)])
follow('Hair','DEF-head',[(0,.16,1.80),(0,.28,1.57),(0,.31,1.34),(0,.33,1.13)])
for side,s in [('L',1),('R',-1)]:follow('Sleeve'+side,'DEF-forearm.'+side,[(s*.51,.045,1.32),(s*.55,.065,1.10),(s*.59,.08,.88)])
bpy.ops.object.mode_set(mode='OBJECT')
def bind(obj,weights):
 groups={b.name:obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
 for v in obj.data.vertices:
  values=dict(sorted(weights(v.co).items(),key=lambda row:row[1],reverse=True)[:4]); total=sum(values.values())
  for n,w in values.items():
   if w>0:groups[n].add([v.index],w/total,'REPLACE')
 obj.parent=rig
 mod=obj.modifiers.new('UAL skin','ARMATURE');mod.object=rig
def distance(p,b):
 a=b.head_local;d=b.tail_local-a;t=max(0,min(1,(p-a).dot(d)/d.length_squared))
 return (p-a-t*d).length
def weights(p):
 x,y,z=p;side='L' if x>0 else 'R'
 if z>1.49:return {'DEF-head':1}
 if z>1.40 and abs(x)<.20:
  w=min(1,(z-1.40)/.09);return {'DEF-neck':1-w,'DEF-head':w}
 if abs(x)>.25 and z>1.15:
  names=['DEF-'+n+'.'+side for n in ['upper_arm','forearm','hand']]
  if abs(x)>.72:names+= [b.name for b in rig.data.bones if b.name.endswith('.'+side) and ('DEF-f_' in b.name or 'DEF-thumb' in b.name)]
 elif z<.90:
  names=['DEF-'+n+'.'+side for n in ['thigh','shin','foot','toe']]
  if z>.72:names+=['DEF-hips']
 else:
  names=['DEF-hips','DEF-spine.001','DEF-spine.002','DEF-spine.003']
  if z>1.24 and abs(x)>.13:names+=['DEF-shoulder.'+side,'DEF-upper_arm.'+side]
 pairs=sorted((distance(p,rig.data.bones[n]),n) for n in names)[:3]
 return {n:1/(d+.015)**4 for d,n in pairs}
bind(body,weights)
def material(name,color,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 s=m.node_tree.nodes.get('Principled BSDF');s.inputs['Base Color'].default_value=(*color,1);s.inputs['Roughness'].default_value=.78;s.inputs['Metallic'].default_value=metal
 return m
jade=material('X1 jade cape',(.47,.60,.51));white=material('X1 ivory cloth',(.86,.88,.82));hairmat=material('X1 white hair',(.92,.93,.89));steel=material('X1 sword silver',(.53,.80,.83),.55)
def mesh(name,verts,faces,mat):
 data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
 o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.data.materials.append(mat)
 for p in data.polygons:p.use_smooth=True
 return o
def panel(name,rows,mat):
 verts=[];faces=[]
 for z,y,width in rows:
  for i in range(9):
   u=(i-4)/4;verts.append((u*width,y+.035*(1-u*u),z))
 for j in range(len(rows)-1):
  for i in range(8):a=j*9+i;faces.append((a,a+1,a+10,a+9))
 o=mesh(name,verts,faces,mat)
 bpy.context.view_layer.objects.active=o
 solid=o.modifiers.new('Closed fabric thickness','SOLIDIFY');solid.thickness=.014
 bpy.ops.object.modifier_apply(modifier=solid.name)
 return o
def chainweights(prefix,t,count):
 t=max(0,min(count-1,t));i=int(t);f=t-i
 return {f'{prefix}{i+1}':1-f, f'{prefix}{min(count,i+2)}':f} if f else {f'{prefix}{i+1}':1}
cape=panel('Cape',[(1.33,.18,.22),(1.17,.23,.24),(.99,.25,.27),(.80,.28,.30),(.60,.30,.33),(.42,.31,.34)],jade)
for v in cape.data.vertices:
 if v.co.z<.44 and abs(v.co.x)<.09:v.co.z+=.055
bind(cape,lambda p:chainweights('Cape',(1.32-p.z)/.31,3))
# Both open sleeve panels are one object, with two disconnected closed-thickness islands.
verts=[];faces=[]
for s in [1,-1]:
 start=len(verts)
 for j in range(5):
  t=j/4
  for i in range(6):
   u=i/5;verts.append((s*(.47+.22*u),.065+.025*math.sin(u*math.pi),1.32-t*(.22+.06*u)))
 for j in range(4):
  for i in range(5):a=start+j*6+i;faces.append((a,a+1,a+7,a+6))
sleeves=mesh('SleevePanels',verts,faces,white)
bpy.context.view_layer.objects.active=sleeves
sol=sleeves.modifiers.new('Closed open-panel edges','SOLIDIFY');sol.thickness=.012
bpy.ops.object.modifier_apply(modifier=sol.name)
def sleeveweights(p):
 side='L' if p.x>0 else 'R';w=min(1,max(0,(1.31-p.z)/.13));base=weights(V((p.x,p.y,1.33)))
 result={n:v/sum(base.values())*(1-w) for n,v in base.items()}
 for n,v in chainweights('Sleeve'+side,(1.31-p.z)/.24,2).items():result[n]=v*w
 return result
bind(sleeves,sleeveweights)
verts=[];faces=[]
for j in range(9):
 t=j/8;z=1.81-.69*t;y=.19+.15*math.sin(t*math.pi/2);width=.095*(1-t)**.4+.008
 for i in range(10):
  a=math.tau*i/10;verts.append((width*math.cos(a),y+.042*math.sin(a),z))
for j in range(8):
 for i in range(10):a=j*10+i;b=j*10+(i+1)%10;faces.append((a,b,b+10,a+10))
faces.extend([tuple(range(9,-1,-1)),tuple(range(80,90))])
hair=mesh('HairTail',verts,faces,hairmat);bind(hair,lambda p:chainweights('Hair',(1.80-p.z)/.23,3))
# Sword uses a grip-centered origin. Blade points +Z in Blender / +Y in glTF.
verts=[];faces=[]
def swordsection(z,w,d):
 verts.extend([(-w,0,z),(0,-d,z),(w,0,z),(0,d,z)])
for z,w,d in [(-.20,.025,.025),(-.02,.025,.025),(0,.15,.035),(.06,.12,.025),(.075,.045,.018),(.81,.035,.012),(.93,0,.002)]:swordsection(z,w,d)
for j in range(6):
 for i in range(4):a=j*4+i;b=j*4+(i+1)%4;faces.append((a,b,b+4,a+4))
faces.extend([(3,2,1,0),(24,25,26,27)])
sword=mesh('FlyingSword',verts,faces,steel)
sword.location=(.57,-.12,1.05)
parts=[body,sleeves,cape,hair,sword]
from refine_xian import refine_geometry
refine_geometry(body,rig,parts,mesh,bind,material,white,steel)

# Bake relative rest-space rotations, following build_ual/ual_pose's source hierarchy.
clipmap={'idle':'Idle_Loop','sword_idle':'Sword_Idle','run':'Sprint_Loop','dodge':'Roll','attack':'Sword_Attack','cast':'Spell_Simple_Shoot','spell_idle':'Spell_Simple_Idle_Loop','jianjue':'Spell_Simple_Shoot'}
data=rig.animation_data_create();bones=[b for b in rig.pose.bones if b.name not in links]
bases={b.name:b.bone.matrix_local.to_quaternion() for b in bones}
actions=[]
for name,source in clipmap.items():
 action=clips[source];src.animation_data.action=action;src.animation_data.action_slot=action.slots[0]
 start,end=action.frame_range;count=math.ceil(end-start);samples=[]
 for frame in range(count+1):
  pos=start+(end-start)*frame/count;scene.frame_set(int(pos),subframe=pos%1)
  delta={b.name:src.pose.bones[b.name].matrix.to_quaternion() @ src.data.bones[b.name].matrix_local.to_quaternion().inverted() for b in bones}
  rotations={b.name:bases[b.name].inverted() @ ((delta[b.parent.name] if b.parent else Quaternion()).inverted() @ delta[b.name]) @ bases[b.name] for b in bones}
  hip=src.pose.bones['DEF-hips'];root=src.pose.bones['root']
  relative=root.matrix.inverted()@hip.head-root.bone.matrix_local.inverted()@hip.bone.head_local
  shift=root.bone.matrix_local.to_3x3()@relative
  samples.append((rotations,shift))
 act=bpy.data.actions.new(name);data.action=act
 for frame,(rot,shift) in enumerate(samples):
  for b in bones:
   b.rotation_mode='QUATERNION';b.rotation_quaternion=rot[b.name];b.location=(0,0,0)
   if b.name=='DEF-hips':b.location=bases[b.name].inverted()@V((shift.x,shift.y,shift.z))
   b.keyframe_insert('rotation_quaternion',frame=frame,group=b.name)
   if b.name in ['root','DEF-hips']:b.keyframe_insert('location',frame=frame,group=b.name)
  if name in ['cast','jianjue','spell_idle']:
   from refine_xian import gesture
   bpy.context.view_layer.update()
   gesture(rig,frame,frame/count if name!='spell_idle' else .5)
 actions.append(act)
data.action=None
for act in actions:
 track=data.nla_tracks.new();track.name=act.name;strip=track.strips.new(act.name,0,act);track.mute=True
for o in imported:
 if o.name in bpy.data.objects:bpy.data.objects.remove(o,do_unlink=True)
for o in scene.objects:o.select_set(False)
for o in [rig,*parts]:o.select_set(True)
bpy.context.view_layer.objects.active=rig
rig['source']='Quaternius UAL1 CC0';rig['followBones']=links
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(OUT/'xian_x1.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_nla_strips=True,export_skins=True,export_extras=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'xian_x1.blend'))
(OUT/'build.json').write_text(json.dumps({'raw_sha256':hashlib.sha256(RAW.read_bytes()).hexdigest(),'bones':len(rig.data.bones),'follow_bones':links,'objects':[o.name for o in parts],'triangles':{o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in parts},'clips':clipmap,'blender':bpy.app.version_string},indent=2)+'\n')
