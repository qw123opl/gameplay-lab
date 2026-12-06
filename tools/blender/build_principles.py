"""Non-destructive pose correction experiment; Blender 5.3, no source overwrite.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/build_principles.py
The .blend keeps imported originals, retimed base tracks and a COMBINE correction
track per move. The GLB bakes the evaluated stack; ten other actions stay exact.
"""
import copy
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build_follow_bones import Asset

ROOT = HERE.parents[1]
SOURCE = ROOT/'game/styles/blender/assets/assassin_v2.glb'
OUTPUT = SOURCE.with_name('assassin_v3.glb')
OUT = ROOT/'docs/assassin-art/styles/blender/12-principles'
TARGETS = ('light', 'light2', 'finisher')
SAMPLES = 61
# Pose-to-pose arm keys: game phase, original clip phase. Independent body timing
# leaves the hand settling after the pelvis. No new sword or gameplay trajectory.
ARM_KEYS = {
    'light': [(0,0),(.25,.25),(.30,.30),(.40,.40),(.52,.48),(.76,.88),(1,1)],
    'light2': [(0,0),(.26,.26),(.32,.32),(.43,.43),(.55,.50),(.80,.86),(1,1)],
    'finisher': [(0,0),(.27,.29),(.32,.32),(.44,.44),(.57,.53),(.82,.86),(1,1)],
}


def qxyzw(q):
    return [q.x, q.y, q.z, q.w]


def smooth(x):
    x = min(1, max(0, x))
    return x*x*(3-2*x)


def envelope(p, start=.03, top=.28, hold=.54, end=.95):
    return smooth((p-start)/(top-start))*(1-smooth((p-hold)/(end-hold)))


def source_phase(name, p):
    if name == 'light':
        return float(np.interp(p, [0,.3,.48,1], [0,.3,.70,1]))
    if name == 'light2':
        return float(np.interp(p, [0,.3,.48,.68,.86,1], [0,.3,.48,.78,.91,1]))
    return p


def snapshot(rig):
    return {b.name: (b.location.copy(), b.rotation_quaternion.copy(), b.scale.copy()) for b in rig.pose.bones}


def set_pose(rig, pose):
    for name, (loc, rot, scale) in pose.items():
        b = rig.pose.bones[name]
        b.location, b.rotation_quaternion, b.scale = loc, rot, scale
    bpy.context.view_layer.update()


def pose_action(rig, name, rows):
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    for f, pose in enumerate(rows):
        for n, (loc, rot, scale) in pose.items():
            b = rig.pose.bones[n]
            b.location, b.rotation_quaternion, b.scale = loc, rot, scale
            for path in ('location','rotation_quaternion','scale'):
                b.keyframe_insert(data_path=path, frame=f, group=n)
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    for k in curve.keyframe_points:
                        k.interpolation = 'LINEAR'
    action.use_fake_user = True
    return action


def action_digest(action):
    curves=[]
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    curves.append([curve.data_path,curve.array_index,
                      [[list(k.co),list(k.handle_left),list(k.handle_right),k.interpolation] for k in curve.keyframe_points]])
    return hashlib.sha256(json.dumps(curves,separators=(',',':')).encode()).hexdigest()


def aim_bone(bone, target):
    m = bone.matrix.copy()
    direction = m.to_quaternion() @ Vector((0,1,0))
    rotation = direction.rotation_difference((target-m.translation).normalized())
    pos, rot, scale = m.decompose()
    bone.matrix = Matrix.LocRotScale(pos, rotation @ rot, scale)
    bpy.context.view_layer.update()


def keep_ankle(rig, side, old):
    thigh, shin, foot = [rig.pose.bones['DEF-'+n+'.'+side] for n in ('thigh','shin','foot')]
    h0,k0,a0 = [old[n].translation for n in ('thigh','shin','foot')]
    h = thigh.matrix.translation.copy()
    upper, lower = (k0-h0).length, (a0-k0).length
    axis = (a0-h).normalized()
    d = min((a0-h).length, (upper+lower)*.9999)
    plane = k0-h0-axis*(k0-h0).dot(axis)
    if plane.length < 1e-6:
        plane = Vector((0,-1,0))-axis*axis.dot(Vector((0,-1,0)))
    plane.normalize()
    along = (upper*upper-lower*lower+d*d)/(2*d)
    knee = h+axis*along+plane*math.sqrt(max(0,upper*upper-along*along))
    aim_bone(thigh,knee)
    aim_bone(shin,a0)
    m=foot.matrix.copy()
    foot.matrix=Matrix.LocRotScale(m.translation,old['foot'].to_quaternion(),m.to_scale())
    bpy.context.view_layer.update()
    return (foot.matrix.translation-a0).length


def supported_hip(rig, old_legs, desired_z):
    """Move the pelvis within both leg-reach discs, keeping the requested height.

    Raising it straight up would lock against the already straight rear leg.
    A small lateral weight transfer makes room without stretching either limb.
    """
    hip=rig.pose.bones['DEF-hips']; original=hip.matrix.translation.copy()
    legs=[]
    for side,old in old_legs.items():
        offset=rig.pose.bones['DEF-thigh.'+side].matrix.translation-original
        ankle=old['foot'].translation
        length=(old['thigh'].translation-old['shin'].translation).length+(old['shin'].translation-ankle).length
        legs.append((offset,ankle,length*.999))
    chosen=original.copy()
    for fraction in np.linspace(1,0,51):
        point=original.copy();point.z=original.z+(desired_z-original.z)*fraction
        valid=True
        for _ in range(40):
            for offset,ankle,length in legs:
                z=point.z+offset.z-ankle.z
                if abs(z)>=length:valid=False;break
                radius=math.sqrt(length*length-z*z)
                center=Vector((ankle.x-offset.x,ankle.y-offset.y,point.z))
                distance=point-center
                if distance.length>radius:point=center+distance.normalized()*radius
            if not valid:break
        if valid and all((point+o-a).length<=l+1e-5 for o,a,l in legs) and (Vector((point.x,point.y,0))-Vector((original.x,original.y,0))).length<=.30:
            chosen=point;break
    m=hip.matrix.copy();m.translation=chosen;hip.matrix=m
    bpy.context.view_layer.update()


def compact(asset):
    """Drop only unreachable old animation buffers, never alter retained values."""
    doc=asset.doc
    used=set()
    for m in doc['meshes']:
        for p in m['primitives']:
            used.update(p['attributes'].values())
            if 'indices' in p: used.add(p['indices'])
    for s in doc['skins']: used.add(s['inverseBindMatrices'])
    for a in doc['animations']:
        for s in a['samplers']: used.update((s['input'],s['output']))
    amap={i:j for j,i in enumerate(sorted(used))}
    acc=[copy.deepcopy(doc['accessors'][i]) for i in sorted(used)]
    views=set(a['bufferView'] for a in acc)|set(i['bufferView'] for i in doc.get('images',[]) if 'bufferView' in i)
    vmap={i:j for j,i in enumerate(sorted(views))}
    blob=bytearray(); newviews=[]
    for i in sorted(views):
        v=copy.deepcopy(doc['bufferViews'][i]); start=v.get('byteOffset',0)
        blob.extend(b'\0'*(-len(blob)%4)); v['byteOffset']=len(blob)
        blob.extend(asset.bin[start:start+v['byteLength']]); newviews.append(v)
    for a in acc: a['bufferView']=vmap[a['bufferView']]
    for m in doc['meshes']:
        for p in m['primitives']:
            p['attributes']={k:amap[v] for k,v in p['attributes'].items()}
            if 'indices' in p:p['indices']=amap[p['indices']]
    for s in doc['skins']:s['inverseBindMatrices']=amap[s['inverseBindMatrices']]
    for a in doc['animations']:
        for s in a['samplers']:
            s['input'],s['output']=amap[s['input']],amap[s['output']]
    for i in doc.get('images',[]):
        if 'bufferView' in i:i['bufferView']=vmap[i['bufferView']]
    doc['accessors'],doc['bufferViews'],asset.bin=acc,newviews,blob


def main():
    original=SOURCE.read_bytes(); asset=Asset(original)
    OUT.mkdir(parents=True,exist_ok=True)
    bpy.context.window.scene=bpy.data.scenes.new('AssassinPrinciplesLayers')
    scene=bpy.context.scene; scene.render.fps=60
    bpy.ops.import_scene.gltf(filepath=str(SOURCE),bone_heuristic='BLENDER')
    rig=next(o for o in scene.objects if o.type=='ARMATURE')
    originals={name:bpy.data.actions[name] for name in TARGETS}
    original_actions={a.name:a for a in bpy.data.actions}
    action_hashes={name:action_digest(a) for name,a in original_actions.items()}
    for a in bpy.data.actions:a.use_fake_user=True
    for track in rig.animation_data.nla_tracks:track.mute=True
    for b in rig.pose.bones:b.rotation_mode='QUATERNION'
    nodes=asset.doc['nodes']; names={n['name']:i for i,n in enumerate(nodes)}
    parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
    def rest(i):
        n=nodes[i]; q=n.get('rotation',[0,0,0,1])
        m=Matrix.LocRotScale(Vector(n.get('translation',[0,0,0])),Quaternion((q[3],*q[:3])),Vector(n.get('scale',[1,1,1])))
        return rest(parents[i])@m if i in parents else m
    rest_world={b.name:rest(names[b.name]) for b in rig.pose.bones}
    convert=Matrix.Rotation(-math.pi/2,4,'X')
    arms=[b.name for b in rig.pose.bones if any(k in b.name for k in ('upper_arm','forearm','hand'))]
    report={'sourceSha256':hashlib.sha256(original).hexdigest(),'samples':SAMPLES,'actions':{}}
    layer_tracks=[]
    for name in TARGETS:
        for t in layer_tracks:t.mute=True
        source=originals[name]
        rig.animation_data.action=source; rig.animation_data.action_slot=source.slots[0]
        end=source.frame_range.y
        def sample(p):
            at=min(1,max(0,p))*end
            scene.frame_set(int(at),subframe=at-int(at))
            return snapshot(rig)
        anchors=[(p,sample(s)) for p,s in ARM_KEYS[name]]
        base_rows=[]; correction_rows=[]; max_ankle_error=0
        for f in range(SAMPLES):
            p=f/(SAMPLES-1); s=source_phase(name,p)
            base=sample(s); base_rows.append(base)
            # Filter the pelvis's abrupt rise through adjacent source poses only.
            hips=[sample(s+x)['DEF-hips'][0] for x in [-.045,-.025,0,.025,.045]]
            set_pose(rig,base)
            old_legs={side:{n:rig.pose.bones['DEF-'+n+'.'+side].matrix.copy() for n in ('thigh','shin','foot')} for side in ('L','R')}
            hip=rig.pose.bones['DEF-hips']
            hip.location=sum((v*w for v,w in zip(hips,[1,2,4,2,1])),Vector())/10
            bpy.context.view_layer.update()
            desired_z=hip.matrix.translation.z+.055*envelope(p)
            if name=='light2':
                knots=[(0,.86),(.26,.76),(.38,.71),(.52,.73),(.68,.79),(.84,.87),(1,.896)]
            elif name=='finisher':
                knots=[(0,.86),(.18,.94),(.30,.85),(.46,.69),(.55,.70),(.72,.83),(.90,.90),(1,.92)]
            else:knots=None
            if knots:
                j=next((j for j in range(1,len(knots)) if p<=knots[j][0]),len(knots)-1)
                x0,z0=knots[j-1];x1,z1=knots[j]
                desired_z=z0+(z1-z0)*smooth((p-x0)/(x1-x0))
            supported_hip(rig,old_legs,desired_z)
            for side in ('L','R'):max_ankle_error=max(max_ankle_error,keep_ankle(rig,side,old_legs[side]))
            i=next((i for i in range(1,len(anchors)) if p<=anchors[i][0]),len(anchors)-1)
            p0,a0=anchors[i-1]; p1,a1=anchors[i]
            u=(p-p0)/(p1-p0)
            # Ease the preparation and return, keeping the strike's spacing brisk.
            if p1<=.30 or p0>=.52:u=smooth(u)
            for n in arms:
                if name!='light2':rig.pose.bones[n].rotation_quaternion=a0[n][1].slerp(a1[n][1],u)
            # Small counter-rotation in the upper torso; no scale deformation.
            spine=rig.pose.bones['DEF-spine.003']
            spine.rotation_quaternion=spine.rotation_quaternion @ Quaternion((0,1,0),math.radians(4 if name!='finisher' else 7)*math.sin(p*math.tau)*envelope(p))
            bpy.context.view_layer.update()
            final=snapshot(rig); delta={}
            for n,(loc,q,sc) in final.items():
                bl,bq,bs=base[n]
                delta[n]=(loc-bl,bq.inverted()@q,Vector((1,1,1)))
            correction_rows.append(delta)
        base_action=pose_action(rig,name+'__retimed_base',base_rows)
        layer_action=pose_action(rig,name+'__12_principles_correction',correction_rows)
        rig.animation_data.action=None
        pair=[]
        for action,mode in [(base_action,'REPLACE'),(layer_action,'COMBINE')]:
            tr=rig.animation_data.nla_tracks.new();tr.name=action.name
            st=tr.strips.new(action.name,0,action);st.blend_type=mode;st.extrapolation='NOTHING'
            st.action_slot=action.slots[0];pair.append(tr);layer_tracks.append(tr)
        # Export the evaluated Blender layer stack back into original glTF axes.
        source_anim=next(a for a in asset.doc['animations'] if a['name']==name)
        duration=max(float(asset.array(s['input']).max()) for s in source_anim['samplers'])
        rows={b.name:[] for b in rig.pose.bones}
        for f in range(SAMPLES):
            scene.frame_set(f); bpy.context.view_layer.update()
            world={b.name:convert@rig.matrix_world@b.matrix@b.bone.matrix_local.inverted()@convert.inverted()@rest_world[b.name] for b in rig.pose.bones}
            for b in rig.pose.bones:
                local=world[b.parent.name].inverted()@world[b.name] if b.parent else rest(parents[names[b.name]]).inverted()@world[b.name]
                pos,q,scale=local.decompose(); rows[b.name].append((list(pos),qxyzw(q),list(scale)))
        anim={'name':name,'channels':[],'samplers':[]}
        times=asset.add(np.linspace(0,duration,SAMPLES).reshape(-1,1),'SCALAR')
        asset.doc['accessors'][times].update(min=[0],max=[duration])
        for b in rig.pose.bones:
            if b.name in ('HatFollow','SheathFollow','SheathTip'):continue
            for j,path in enumerate(('translation','rotation','scale')):
                values=np.array([r[j] for r in rows[b.name]])
                if path=='rotation':
                    for k in range(1,len(values)):
                        if np.dot(values[k-1],values[k])<0:values[k]*=-1
                # Deduplicate constants; keep all sampled motion where it exists.
                constant=np.max(np.abs(values-values[0]))<2e-6
                tm=times
                if constant:
                    values=values[:1];tm=asset.add([[0]],'SCALAR');asset.doc['accessors'][tm].update(min=[0],max=[0])
                output=asset.add(values,'VEC4' if j==1 else 'VEC3')
                anim['channels'].append({'target':{'node':names[b.name],'path':path},'sampler':len(anim['samplers'])})
                anim['samplers'].append({'input':tm,'output':output,'interpolation':'LINEAR'})
        asset.doc['animations'][asset.doc['animations'].index(source_anim)]=anim
        report['actions'][name]={'sourceAction':source.name,'baseTrack':base_action.name,'correctionTrack':layer_action.name,'maxAnkleAnchorError':max_ankle_error,'duration':duration,'armKeys':ARM_KEYS[name]}
        for tr in pair:tr.mute=True
    # Open on light2 with correction track visibly available for toggling.
    for tr in layer_tracks:tr.mute=not tr.name.startswith('light2__')
    scene.frame_start=0;scene.frame_end=60;scene.frame_set(22)
    rig['instructions']='Original actions unchanged. Each move has retimed_base + COMBINE 12_principles_correction NLA tracks. Enable one pair only; mute correction to inspect its contribution.'
    asset.doc.setdefault('extras',{})['animationPrinciples']={'version':3,'sourceSha256':report['sourceSha256'],'corrected':list(TARGETS),'phaseSpace':'game atkP; bypass legacy attackPhase for these three only'}
    compact(asset);asset.save(OUTPUT)
    assert SOURCE.read_bytes()==original
    report['outputSha256']=hashlib.sha256(OUTPUT.read_bytes()).hexdigest();report['bytes']=OUTPUT.stat().st_size
    assert action_hashes=={name:action_digest(a) for name,a in original_actions.items()}
    report['originalBlenderActionHashesUnchanged']=action_hashes
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'correction-layers.blend'),compress=True)
    (OUT/'build.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__=='__main__':main()
