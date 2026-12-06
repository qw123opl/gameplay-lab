"""Build the fourteen-clip review GLB from the two local CC0 libraries."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import import_tripo
import model

ROOT = HERE.parents[1]
OUT = ROOT / 'docs/assassin-art/styles/blender/ual-preview'
V = Vector
IDENTITY = Quaternion()
from ual_reel import CLIPS, FPS

def sample_keys(keys, t):
    for (a,x),(b,y) in zip(keys,keys[1:]):
        if t<=b:
            return x+(y-x)*(t-a)/(b-a)
    return keys[-1][1]

def source_name(name, lib):
    if lib==1 or name=='root':
        return name
    key=name.removeprefix('DEF-')
    trunk={'hips':'pelvis','spine.001':'spine_01','spine.002':'spine_02',
           'spine.003':'spine_03','neck':'neck_01','head':'Head'}
    if key in trunk:
        return trunk[key]
    stem,side=key.rsplit('.',1)
    limbs={'shoulder':'clavicle','upper_arm':'upperarm','forearm':'lowerarm',
           'shin':'calf','toe':'ball'}
    stem=limbs.get(stem,stem.removeprefix('f_').replace('.','_'))
    return stem+'_'+side.lower()

def library(n):
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(HERE/f'anim_sources/UAL{n}_Standard.glb'),bone_heuristic='BLENDER')
    imported=set(bpy.data.objects)-before
    rig=next(o for o in imported if o.type=='ARMATURE')
    tracks=rig.animation_data.nla_tracks
    clips={t.strips[0].action.name.split('.00')[0]:t.strips[0].action for t in tracks}
    for t in tracks:
        t.mute=True
    return rig,clips,imported

def build_rig(src, old):
    rig=bpy.data.objects.new('C1_UAL',src.data.copy())
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    edit=rig.data.edit_bones
    source=src.data.bones
    for b in edit:
        b.use_connect=False
    # Store the reference A-space of each bone as a transform from the target T rest.
    # Bind positions are fitted to c1. Rest axes and roll come from the actual UAL1 rig.
    to_a={}
    def place(name,position,scale=1,aposition=None,rotation=None):
        b=edit[name]
        original=source[name]
        b.head=position
        b.tail=b.head+(original.tail_local-original.head_local)*scale
        b.roll=rolls[name]
        q=rotation if rotation is not None else IDENTITY
        to_a[name]=Matrix.Translation(aposition if aposition is not None else position)@q.to_matrix().to_4x4()@Matrix.Translation(-V(position))
    rolls={b.name:b.roll for b in edit}
    place('root',(0,0,0))
    for n,z,y in [('hips',.935,-.030),('spine.001',1.075,-.025),('spine.002',1.225,-.024),
                  ('spine.003',1.385,-.023),('neck',1.585,-.023),('head',1.705,-.045)]:
        place('DEF-'+n,(0,y,z),1.1 if n!='head' else 2.2)
    for sign,side in model.SIDES:
        suffix='.'+side
        def point(n):
            return old.data.bones[n+side].head_local.copy()
        place('DEF-shoulder'+suffix,(sign*.038,-.059,1.49),1.1)
        for chain,landmarks,end in [
                (['upper_arm','forearm','hand'],['Upper','Fore','Hand'],old.data.bones['Hand'+side].tail_local),
                (['thigh','shin','foot'],['Thigh','Shin','Foot'],old.data.bones['Foot'+side].tail_local)]:
            a=[point(n) for n in landmarks]+[end]
            t=a[0].copy()
            for i,stem in enumerate(chain):
                name='DEF-'+stem+suffix
                original=source[name]
                direction=(original.tail_local-original.head_local).normalized()
                segment=a[i+1]-a[i]
                length=segment.length
                rotation=direction.rotation_difference(segment.normalized())
                if stem=='foot':
                    # Both source and c1 soles are flat at bind. Using the old
                    # rig's elevated toe endpoint as a pitch reference puts the
                    # whole shoe on tiptoe even in a planted library stance.
                    src_xy=V((direction.x,direction.y,0)).normalized()
                    dst_xy=V((segment.x,segment.y,0)).normalized()
                    rotation=src_xy.rotation_difference(dst_xy)
                place(name,t,length/original.length,a[i],rotation)
                t=t+direction*length
            if chain[0]=='thigh':
                name='DEF-toe'+suffix
                toe_a=to_a['DEF-foot'+suffix]@t
                place(name,t,.60,toe_a,rotation)
        hand='DEF-hand'+suffix
        for b in source:
            if b.name.endswith(suffix) and (b.name.startswith('DEF-f_') or b.name.startswith('DEF-thumb')):
                place(b.name,edit[hand].head+(b.head_local-source[hand].head_local)*.83,.83)
    for i,(a,b) in enumerate(zip(model.SCARF,model.SCARF[1:])):
        bone=edit.new('Scarf'+str(i+1))
        bone.head=a
        bone.tail=b
        bone.parent=edit['DEF-spine.003' if i==0 else 'Scarf'+str(i)]
        to_a[bone.name]=Matrix.Identity(4)
    bpy.ops.object.mode_set(mode='OBJECT')
    assert len(rig.data.bones)==57
    return rig,to_a

def spine_weights(z):
    anchors=[(.935,'DEF-hips'),(1.075,'DEF-spine.001'),(1.225,'DEF-spine.002'),(1.385,'DEF-spine.003')]
    if z<=anchors[0][0]:return {anchors[0][1]:1}
    for (a,n),(b,m) in zip(anchors,anchors[1:]):
        if z<=b:
            w=(z-a)/(b-a)
            return {n:1-w,m:w}
    return {anchors[-1][1]:1}

def rebind(obj, rig, to_a, roles):
    groups={g.name:g.index for g in obj.vertex_groups}
    oldnames={i:n for n,i in groups.items()}
    mappings={'Upper':'upper_arm','Fore':'forearm','Hand':'hand','Thigh':'thigh','Shin':'shin','Foot':'foot'}
    new_groups={b.name:obj.vertex_groups.get(b.name) or obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
    for v in obj.data.vertices:
        x,y,z=v.co
        side='.L' if x>0 else '.R'
        values={}
        for g in v.groups:
            n=oldnames[g.group]
            if n in ('Chest','Hips'):
                weights=spine_weights(z)
            elif n=='Hood':
                weights={'DEF-head':1}
            elif n.startswith('Scarf'):
                weights={n:1}
            else:
                weights={'DEF-'+mappings[n[:-1]]+'.'+n[-1]:1}
                if n.startswith('Foot'):
                    toe=min(1,max(0,(-y-.115)/.10))
                    weights={'DEF-foot'+side:1-toe,'DEF-toe'+side:toe}
            for key,w in weights.items(): values[key]=values.get(key,0)+w*g.weight
        if roles:
            role=roles[v.index]
            if role=='sheath':
                values={'DEF-spine.003':1}
            elif role=='hat' or role=='coat' and z>=1.724:
                values={'DEF-head':1}
            elif role=='coat' and abs(x)<.185 and 1.54<z<1.724:
                neck=min(1,(z-1.54)/.085)
                head=max(0,(z-1.625)/.099)
                values={'DEF-spine.003':1-neck,'DEF-neck':neck-head,'DEF-head':head}
            elif role=='coat' and 1.40<z<1.58 and abs(x)>.15:
                collar=min(.76,max(0,(abs(x)-.15)/.12)) * values.get('DEF-spine.003',0)
                values['DEF-spine.003']=values.get('DEF-spine.003',0)-collar
                values['DEF-shoulder'+side]=collar
            if role=='coat' and 1.075<z<1.57:
                # Gradually hand the armpit from the ribs to the upper arm.
                band=max(0,min(1,(z-1.075)/.10,(1.57-z)/.12))
                arm=max(0,min(1,(abs(x)-.15)/.24))
                arm=arm*arm*(3-2*arm)
                blend=band*.95
                values={n:(1-blend)*v for n,v in values.items()}
                for n,frac in spine_weights(z).items():
                    values[n]=values.get(n,0)+blend*(1-arm)*frac
                n='DEF-upper_arm'+side
                values[n]=values.get(n,0)+blend*arm
            if role=='coat' and .65<z<.98:
                thigh='DEF-thigh'+side
                w=min(.50,max(0,.98-z)*2)*min(1,abs(x)/.10)
                values={n:(1-w)*v for n,v in values.items()}
                values[thigh]=values.get(thigh,0)+w
        best=sorted(((w,n) for n,w in values.items() if w>1e-6),reverse=True)[:4]
        total=sum(w for w,n in best)
        blend=Matrix(((0,0,0,0),)*4)
        for idx in [g.group for g in v.groups]:
            obj.vertex_groups[idx].remove([v.index])
        for w,n in best:
            weight=w/total
            blend=blend+to_a[n]*weight
            new_groups[n].add([v.index],weight,'REPLACE')
        # Invert blended T->A skinning, keeping the measured A pose exactly
        # recoverable even on a vertex shared by two bent bones.
        position=v.co.copy()
        if roles and roles[v.index]=='coat' and z<1.03:
            # Allow the lower tunic to clear the trousers without moving the belt.
            outward=V((x,y+.025,0)).normalized()
            amount=min(1,max(0,(1.03-z)/.23))
            position+=outward*(.060*amount*amount)
        v.co=blend.inverted()@position
    for n in list(groups):
        if n not in rig.data.bones:
            obj.vertex_groups.remove(obj.vertex_groups[n])
    if obj.name.startswith('Blade'):
        inv=to_a['DEF-hand.'+obj.name[-1]].inverted()
        for key in ('gripRest','guardRest','tipRest'):
            obj[key]=list(inv@V(obj[key]))
        obj['edgeAxis']=list(inv.to_3x3()@V(obj['edgeAxis']))
    obj.modifiers[0].object=rig
    obj.parent=rig
    obj.data.update()

def clip_correction(name,bone,t,source,delta):
    # Additive rotations in the hand/upper-arm's T-rest world axes, preserving
    # each library clip's shoulder, pelvis, elbows and planted-foot performance.
    side=1 if bone.endswith('.L') else -1
    if name=='dodge' and bone in ('DEF-neck','DEF-thigh.L','DEF-thigh.R'):
        envelope=sample_keys([(0,0),(.20,0),(.30,1),(.41,1),(.50,0),(1,0)],t)
        if bone=='DEF-neck':
            return Quaternion((1,0,0),math.radians(-25*envelope))
        reach=source['DEF-shin'+bone[-2:]].head-source[bone].head
        shift=delta['DEF-hips']@V((side*.10,0,-.14))*envelope
        return delta[bone].inverted()@reach.rotation_difference(reach+shift)@delta[bone]
    if bone.startswith('DEF-upper_arm.'):
        # Widen the roll's hand cradle and lower the weapon at the brim on the
        # rising cut. Offsets are in chest space, then applied to the upper arm.
        suffix=bone[-2:]
        world=V((0,0,0))
        if name=='idle':
            lateral,down=.035,-.025
        elif name=='dodge':
            amount=sample_keys([(0,.08),(.07,.19),(.17,.35),(.41,.38),(.54,.33),(.67,.14),(1,.14)],t)
            lateral,down=amount,-.04
        elif name in ('light','light2','chainhit','flurry'):
            lateral,down=.16,-.19
        elif name in ('cast','backstab','charge','dashstab','dodge_c','hurt'):
            lateral,down=.19,-.04
        elif name=='finisher' and side<0:
            lateral=sample_keys([(0,.08),(.36,0),(.67,0),(.79,.18),(.86,.22),(1,.14)],t)
            down=0
            world=V((.06,-.35,.25))*sample_keys([(0,0),(.34,0),(.415,1),(.66,1),(.76,.85),(.86,.55),(.94,0),(1,0)],t)
        elif name=='finisher':
            lateral,down=.12,0
        else:
            return IDENTITY
        reach=source['DEF-hand'+suffix].head-source[bone].head
        shift=delta['DEF-spine.003']@V((side*lateral,0,down))+world
        swing=reach.rotation_difference(reach+shift)
        return delta[bone].inverted()@swing@delta[bone]
    if bone.startswith('DEF-hand.'):
        angle={'idle':12,'run':16,'dodge':24,'finisher':32}.get(name,22)
        if name=='finisher' and side<0:
            angle+=sample_keys([(0,0),(.70,0),(.83,30),(.92,35),(1,0)],t)
        return Quaternion((side,0,0),math.radians(angle))
    return IDENTITY

def animate(rig,libraries,parts):
    from ual_pose import bake
    bake(rig,libraries,parts,source_name,clip_correction,conform_floor)

def conform_floor(rig,parts,name,count):
    import numpy as np
    scene=bpy.context.scene
    deps=bpy.context.evaluated_depsgraph_get()
    root=rig.pose.bones['root']
    up=root.bone.matrix_local.to_quaternion().inverted()@V((0,0,1))
    arrays=[(o,np.empty(3*len(o.data.vertices),dtype='f')) for o in parts if o.name!='ScarfTail']
    samples=[]
    for f in range(count+1):
        scene.frame_set(f)
        lows=[]
        for obj,coords in arrays:
            obj.evaluated_get(deps).data.vertices.foreach_get('co',coords)
            lows.append(float(coords[2::3].min()))
        samples.append((root.location.copy(),min(lows)))
    # Keep the source's airborne intervals. Correct the support plane locally
    # for the larger brim, longer shoe sole and shorter limbs.
    for f,(p,z) in enumerate(samples):
        correction=max(0,.008-z)
        if name in ('dodge','dodge_c'):
            t=f/count
            w=max(0,min(1,(t-.18)/.10,(.83-t)/.10))
            correction-=w*max(0,z-.008)
        root.location=p+up*correction
        root.keyframe_insert(data_path='location',frame=f,group='root')
    if name=='run':
        stabilize_support(rig,parts[0],count)
    animate_scarf(rig,name,count)


def stabilize_support(rig,body,count):
    """Small horizontal pelvic shifts keep the plant on a 7.3 m/s treadmill."""
    import numpy as np
    scene=bpy.context.scene
    deps=bpy.context.evaluated_depsgraph_get()
    sole={}
    for side in 'LR':
        ids={body.vertex_groups['DEF-'+n+'.'+side].index for n in ('foot','toe')}
        sole[side]=[v.index for v in body.data.vertices if any(g.group in ids and g.weight>.45 for g in v.groups)]
    old={}
    corrections={}
    shift=np.zeros(2)
    last=None
    hip=rig.pose.bones['DEF-hips']
    basis=hip.bone.matrix_local.to_quaternion().inverted()
    offsets=[]
    for f in range(count+1):
        scene.frame_set(f)
        offsets.append(hip.location.copy())
        xyz=np.empty((len(body.data.vertices),3),dtype='f')
        body.evaluated_get(deps).data.vertices.foreach_get('co',xyz.reshape(-1))
        pts={s:xyz[indices] for s,indices in sole.items()}
        if f:
            contact=None
            for side,positions in pts.items():
                height=(positions[:,2]+old[side][:,2])*.5
                idx=height.argmin()
                if height[idx]<.032:
                    contact=side
                    if last!=side:
                        shift=np.zeros(2)
                        corrections[f-1]=shift.copy()
                    shift=shift+np.array([0,7.3/FPS])-(positions[idx,:2]-old[side][idx,:2])
                    corrections[f]=shift.copy()
                    break
            last=contact
        old=pts
    # The original sprint closes on the landing. Blend between contacts during
    # flight, extending anchors cyclically across that same seam.
    keys=sorted(corrections)
    from itertools import groupby
    for _,span in groupby(enumerate(keys),lambda pair:pair[1]-pair[0]):
        frames=[k for _,k in span]
        values=np.array([corrections[k] for k in frames])
        center=(values.max(axis=0)+values.min(axis=0))*.5
        for k in frames:
            corrections[k]=corrections[k]-center
    for f in range(count+1):
        before=max((k for k in keys if k<=f),default=keys[-1]-count)
        after=min((k for k in keys if k>=f),default=keys[0]+count)
        a=corrections[before if before in corrections else before+count]
        b=corrections[after if after in corrections else after-count]
        u=(f-before)/(after-before) if after>before else 0
        delta=np.clip(.94*(a+(b-a)*u),-.11,.11)
        hip.location=offsets[f]+basis@V((float(delta[0]),float(delta[1]),0))
        hip.keyframe_insert(data_path='location',frame=f,group=hip.name)


def animate_scarf(rig,name,count):
    # Drive the four links from delayed chest motion, then bend along the floor.
    bones=[rig.pose.bones[f'Scarf{i}'] for i in range(1,5)]
    scene=bpy.context.scene
    poses=[]
    chest=rig.pose.bones['DEF-spine.003']
    rear_left=[V((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el)))
               for el in (math.radians(i) for i in range(-90,91,3))
               for az in (math.radians(i) for i in range(0,91,3))]
    trail=[]
    for f in range(count+1):
        scene.frame_set(f)
        trail.append(chest.head.copy())
    for f in range(count+1):
        scene.frame_set(f)
        chest=rig.pose.bones['DEF-spine.003']
        rotation=chest.matrix.to_quaternion()@chest.bone.matrix_local.to_quaternion().inverted()
        p=chest.matrix@chest.bone.matrix_local.inverted()@bones[0].bone.head_local
        parent=rotation
        result=[]
        for link,b in enumerate(bones):
            vector=b.bone.tail_local-b.bone.head_local
            # Sample earlier chest motion per link; transform to chest space.
            # Before a one-shot begins the cloth hangs as it does in idle.
            lag=3+link*3
            loop=name in ('run','idle')
            old=(f-lag)%count if loop else max(0,f-lag)
            driver=rotation.inverted()@(trail[old]-trail[f])
            t=f/count
            envelope=1 if name=='run' else min(1,t/.14,(1-t)/.18)
            wave=0.0
            if name=='run':
                wave=math.sin(4*math.pi*(f-lag)/count)
            bend=envelope*(1+link*.30)
            local=vector+V((.015*link, .015*link, .006*link))
            local.x+=bend*(min(.05,max(-.045,driver.x*.4))+.009*wave)
            local.y+=bend*(min(.095,max(-.055,driver.y*.55))+.044*wave)
            local.z+=bend*min(.11,max(-.07,driver.z*.6))
            local.x=max(.005,local.x)
            local.y=max(.025,local.y)
            d=rotation@local.normalized()*vector.length
            # Gravity acts in world space. The collar supports the first link,
            # while a longer lever arm makes the free end hang more steeply.
            sag=(.10,.33,.78,1.42)[link]
            if name=='run':
                sag*=.35
            d=(d.normalized()+V((0,0,-sag))).normalized()*vector.length
            if name in ('backstab','cast','dodge_c','dashstab','finisher'):
                # When the collar pitches forward, the proximal section rides
                # over the shoulder. Leave the progressively freer links to sag.
                back=rotation@V((.23,1,0))
                heading=V((back.x,back.y,0)).normalized()
                pitch=math.radians((-4,-24,-48,-76)[link])
                hanging=heading*math.cos(pitch)+V((0,0,math.sin(pitch)))
                drape=envelope*min(1,.65+abs(back.z)*.70)
                d=d.normalized().lerp(hanging,drape).normalized()*vector.length
            floor=.095
            if p.z+d.z<floor:
                dz=min(d.length*.95,max(-d.length*.95,floor-p.z))
                flat=V((d.x,d.y,0))
                if flat.length<.01:flat=V((.5,1,0))
                d=flat.normalized()*math.sqrt(vector.length_squared-dz*dz)+V((0,0,dz))
            corrected=rotation.inverted()@d
            if corrected.x<0 or corrected.y<0:
                # Project onto the intersection of the ground half-space and
                # the rear-left quarter-sphere, maintaining this link's length.
                wanted=d.normalized()
                up_local=rotation.inverted()@V((0,0,1))
                target_z=(floor-p.z)/vector.length
                preferred=rotation.inverted()@wanted
                feasible=[u for u in rear_left if u.dot(up_local)>=target_z]
                candidate=(max(feasible,key=preferred.dot) if feasible
                           else max(rear_left,key=up_local.dot))
                d=rotation@candidate*vector.length
            total=(rotation@vector).rotation_difference(d)@rotation
            basis=b.bone.matrix_local.to_quaternion()
            result.append(basis.inverted()@parent.inverted()@total@basis)
            p+=d
            parent=total
        poses.append(result)
    for f,values in enumerate(poses):
        for b,q in zip(bones,values):
            b.rotation_quaternion=q
            b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)

def fit_cuff_landmarks(rig):
    """Fit elbow just above the c1 bracer rim and wrist inside its lower cuff."""
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    for sign,side in model.SIDES:
        bones=rig.data.edit_bones
        elbow=V((sign*.413,.044,1.250))
        wrist=V((sign*.510,.026,.982))
        bones['Upper'+side].tail=elbow
        bones['Fore'+side].head=elbow
        bones['Fore'+side].tail=wrist
        bones['Hand'+side].head=wrist
    bpy.ops.object.mode_set(mode='OBJECT')


def fitted_dagger(old,cloth,sign,side):
    blade=model.dagger(old,cloth,sign,side)
    axis=V(blade['edgeAxis'])
    guard=V(blade['gripRest'])+.093*axis
    blade['guardRest']=list(guard)
    blade['bladeLength']=(V(blade['tipRest'])-guard).length
    assert abs(blade['bladeLength']/old.data.bones['Fore'+side].length-1.2)<1e-5
    pigment=blade.data.color_attributes['Pigment']
    for face in blade.data.polygons:
        if (face.center-guard).dot(axis)>.001:
            shade='606773' if abs(face.normal.z)<.65 else '939DA8'
            for index in face.loop_indices:
                pigment.data[index].color=model.linear(shade)
    return blade


def cast_pellet(rig,blade):
    """Attach the pellet to the thumb side of the grip until the release."""
    scene=bpy.context.scene
    action=bpy.data.actions['cast']
    rig.animation_data.action=action
    rig.animation_data.action_slot=action.slots[0]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.065)
    pellet=bpy.context.object
    pellet.name='SmokePellet'
    mat=bpy.data.materials.new('Vermilion lacquer')
    mat.use_nodes=True
    shader=mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value=model.linear('BB502F')
    shader.inputs['Roughness'].default_value=.65
    pellet.data.materials.append(mat)
    data=pellet.animation_data_create()
    pellet_slot=action.slots.new('OBJECT',pellet.name)
    data.action=action
    data.action_slot=pellet_slot
    hand=rig.pose.bones['DEF-hand.R']
    socket=hand.bone.matrix_local.inverted() @ (V(blade['gripRest'])-.11*V(blade['edgeAxis']))
    end=CLIPS['cast'][2]
    release=round(end*.51)
    impact=round(end*.74)
    for f in range(end+1):
        scene.frame_set(f)
        if f<=release:
            position=hand.matrix @ socket
            if f==release:
                origin=position.copy()
                foot=rig.pose.bones['DEF-foot.L'].head
                landing=V((foot.x-.20,foot.y-.52,.065))
        else:
            u=min(1,(f-release)/(impact-release))
            position=origin.lerp(landing,u)
            position.z+=.11*u*(1-u)
        visibility=min(1,f/4,(end-f)/6)
        pellet.location=position
        pellet.scale=(visibility,)*3
        pellet.keyframe_insert(data_path='location',frame=f)
        pellet.keyframe_insert(data_path='scale',frame=f)
    track=data.nla_tracks.new()
    track.name='cast'
    strip=track.strips.new('cast',0,action)
    strip.action_slot=pellet_slot
    track.mute=True
    data.action=None
    pellet.scale=(0,0,0)
    rig.animation_data.action=bpy.data.actions['idle']
    rig.animation_data.action_slot=rig.animation_data.action.slots[0]
    scene.frame_set(0)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=24
    libraries={n:library(n) for n in [1,2]}
    body,roles=import_tripo.clean(ROOT/'docs/assassin-art/character-design/tripo-out/assassin-c1/model.glb')
    import_tripo.color_atlas(body)
    old=model.skeleton()
    fit_cuff_landmarks(old)
    import_tripo.bind(body,old,roles)
    cloth=model.surface('Mineral pigments')
    parts=[body,model.scarf(old,cloth)]+[fitted_dagger(old,cloth,s,k) for s,k in model.SIDES]
    # Persist rest-space face labels for the optional local motion audit only.
    if '--audit' in sys.argv:
        from ual_audit import regions
        labels=regions(body,roles)
    rig,to_a=build_rig(libraries[1][0],old)
    for obj in parts:rebind(obj,rig,to_a,roles if obj==body else None)
    animate(rig,libraries,parts)
    scene.render.fps=FPS
    for _,_,imported in libraries.values():
        for obj in imported:bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.objects.remove(old,do_unlink=True)
    for act in list(bpy.data.actions):
        if act.name not in CLIPS:bpy.data.actions.remove(act)
    OUT.mkdir(parents=True,exist_ok=True)
    scene.frame_start=0
    scene.frame_end=300
    if '--audit' in sys.argv:
        from ual_audit import check
        check(rig,parts,labels,CLIPS)
    cast_pellet(rig,next(obj for obj in parts if obj.name=='BladeR'))
    bpy.ops.export_scene.gltf(filepath=str(OUT/'assassin-ual.glb'),export_format='GLB',export_extras=True,
        export_image_format='JPEG',export_image_quality=94,export_animation_mode='ACTIONS',export_force_sampling=True,
        export_frame_range=False,export_vertex_color='ACTIVE',export_anim_slide_to_zero=True)
if __name__=='__main__':main()
