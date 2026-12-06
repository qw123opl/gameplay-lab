"""Second-pass tailored robe, articulated hands and sword-command posing."""
import math,bmesh,bpy
from mathutils import Vector,Quaternion
from ual_pose import place_wrist,turn_segment

def refine_geometry(body,rig,parts,mesh,bind,material,white,steel):
 skin=material('X1 warm porcelain skin',(.72,.54,.43))
 cuff=material('X1 deep jade cuff',(.07,.19,.17));body.data.materials.append(cuff)
 bm=bmesh.new();bm.from_mesh(body.data)
 bmesh.ops.delete(bm,geom=[v for v in bm.verts if abs(v.co.x)>.705],context='VERTS')
 bm.to_mesh(body.data);bm.free()
 for p in body.data.polygons:
  center=sum((body.data.vertices[i].co for i in p.vertices),Vector())/len(p.vertices)
  if abs(center.x)>.64 and center.z>1.18:p.material_index=len(body.data.materials)-1
 added=[]
 # Real finger segments share joint positions with the fitted UAL finger bones.
 for side,sign in [('L',1),('R',-1)]:
  verts=[];faces=[];weights=[]
  def tube(points,radii,names,flat=1):
   start=len(verts)
   for j,(p,r) in enumerate(zip(points,radii)):
    tangent=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
    axis=tangent.cross(Vector((0,0,1))).normalized();other=tangent.cross(axis).normalized()
    for k in range(8):
     a=k*math.tau/8;verts.append(p+r*(axis*math.cos(a)+other*math.sin(a)*flat));weights.append(names[min(j,len(names)-1)])
   for j in range(len(points)-1):
    for k in range(8):a=start+j*8+k;b=start+j*8+(k+1)%8;faces.append((a,b,b+8,a+8))
   faces.extend([tuple(range(start+7,start-1,-1)),tuple(range(len(verts)-8,len(verts)))])
  hand=rig.data.bones['DEF-hand.'+side]
  tube([Vector((sign*.695,.02,1.32)),Vector((sign*.735,.02,1.32)),Vector((sign*.760,.02,1.32))],[.020,.030,.026],['DEF-hand.'+side]*3,flat=.50)
  for stem in ['f_index','f_middle','f_ring','f_pinky','thumb']:
   bones=sorted([b for b in rig.data.bones if b.name.startswith('DEF-'+stem) and b.name.endswith('.'+side)],key=lambda b:b.name)
   if not bones:continue
   pts=[b.head_local.copy() for b in bones]+[bones[-1].tail_local.copy()]
   tube(pts,[.0065,.0065,.0055,.0035][:len(pts)],[b.name for b in bones]+[bones[-1].name])
  obj=mesh('Hand'+side,verts,faces,skin)
  groups={name:obj.vertex_groups.new(name=name) for name in set(weights)}
  for i,name in enumerate(weights):groups[name].add([i],1,'REPLACE')
  obj.parent=rig;mod=obj.modifiers.new('Hand skin','ARMATURE');mod.object=rig;added.append(obj)
 # Four wraparound robe panels: front/back left/right, one Body mesh after joining.
 verts=[];faces=[]
 for front in [True,False]:
  for sign in [1,-1]:
   start=len(verts)
   for j in range(9):
    t=j/8;z=1.045-.72*t;width=.17+.15*t
    for i in range(7):
     u=i/6;x=sign*(.006+u*width)
     depth=(.135+.045*t)*(1-.35*u*u)
     y=(-depth if front else depth)+.018*math.sin(u*3*math.pi)*t
     verts.append((x,y,z))
   for j in range(8):
    for i in range(6):a=start+j*7+i;faces.append((a,a+1,a+8,a+7))
 robe=mesh('LongRobePanels',verts,faces,white)
 bpy.context.view_layer.objects.active=robe
 sol=robe.modifiers.new('Finished robe edges','SOLIDIFY');sol.thickness=.016
 bpy.ops.object.modifier_apply(modifier=sol.name)
 def robeweights(p):
  # Broad hip ownership preserves a robe silhouette; the leg only opens its side.
  side='L' if p.x>0 else 'R';w=.24*max(0,min(1,(1.0-p.z)/.45))
  return {'DEF-hips':1-w,'DEF-thigh.'+side:w}
 bind(robe,robeweights);added.append(robe)
 for obj in bpy.context.selected_objects:obj.select_set(False)
 for obj in [body,*added]:obj.select_set(True)
 bpy.context.view_layer.objects.active=body;bpy.ops.object.join()
 # More volume and folds keep the cape off the robe and avoid the rigid board look.
 cape=next(p for p in parts if p.name=='Cape')
 for v in cape.data.vertices:
  t=max(0,min(1,(1.33-v.co.z)/.91))
  v.co.y+=.09*t+.035*math.sin(v.co.x*25)*t
 bpy.context.view_layer.objects.active=cape
 sub=cape.modifiers.new('Cloth collision sampling','SUBSURF');sub.subdivision_type='SIMPLE';sub.levels=2
 bpy.ops.object.modifier_apply(modifier=sub.name)
 shader=steel.node_tree.nodes.get('Principled BSDF')
 shader.inputs['Base Color'].default_value=(.12,.60,.67,1)
 shader.inputs['Emission Color'].default_value=(.10,.75,1,1)
 shader.inputs['Emission Strength'].default_value=1.4
 sword=next(p for p in parts if p.name=='FlyingSword')
 guard=material('X1 jade sword hilt',(.10,.25,.21));sword.data.materials.append(guard)
 for p in sword.data.polygons:
  if max(sword.data.vertices[i].co.z for i in p.vertices)<=.075:p.material_index=1

def gesture(rig,frame,t):
 # Raise a two-finger sword sign, extend it to command the flight, then recover.
 w=min(1,t/.2,(1-t)/.22);w=max(0,w);w=w*w*(3-2*w)
 right=rig.pose.bones['DEF-hand.R'];left=rig.pose.bones['DEF-hand.L']
 place_wrist(rig,'R',right.head.lerp(Vector((-.26,-.42,1.43)),w),frame,w,Vector((-.7,-.15,-.1)))
 place_wrist(rig,'L',left.head.lerp(Vector((.18,-.27,1.17)),w),frame,w)
 rest=right.bone.matrix_local.to_quaternion()
 direction=right.matrix.to_quaternion()@rest.inverted()@Vector((-1,0,0))
 swing=direction.rotation_difference(Vector((-.12,-.20,.97)).normalized())
 turn_segment(right,Quaternion().slerp(swing,w),frame)
 for b in rig.pose.bones:
  if not b.name.endswith('.R') or not ('DEF-f_' in b.name or 'DEF-thumb' in b.name):continue
  folded=any(n in b.name for n in ['ring','pinky','thumb'])
  angle=math.radians(72 if folded else 0)*w
  basis=b.bone.matrix_local.to_quaternion()
  b.rotation_quaternion=basis.inverted()@Quaternion((0,-1,0),angle)@basis
  b.keyframe_insert('rotation_quaternion',frame=frame,group=b.name)
