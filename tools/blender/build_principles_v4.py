"""Blender NLA corrections over main's inkhat; refuses to overwrite a GLB.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/build_principles_v4.py
Optional: -- --output PATH --evidence DIR (use fresh paths for candidate builds).
The imported 13 actions stay unchanged. Mute a COMBINE track to see its base.
"""
import argparse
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
from build_principles import (Asset, action_digest, aim_bone, compact, envelope, keep_ankle,
                             pose_action, qxyzw, set_pose, smooth, snapshot, supported_hip)

ROOT = HERE.parents[1]
SOURCE = ROOT/'game/styles/blender/assets/assassin_inkhat.glb'
OUTPUT = SOURCE.with_name('assassin_inkhat_v4.glb')
OUT = ROOT/'docs/assassin-art/styles/blender/12-principles-v4'
TARGETS = ('run', 'dodge', 'flurry', 'light2')
SAMPLES = 121


def interpolate(keys, p, ease=True):
    i = next((i for i in range(1,len(keys)) if p <= keys[i][0]),len(keys)-1)
    x,a = keys[i-1]; y,b = keys[i]
    u = min(1,max(0,(p-x)/(y-x)))
    return a+(b-a)*(smooth(u) if ease else u)


def arm_poses(rig, anchors, p, arms):
    i = next((i for i in range(1,len(anchors)) if p <= anchors[i][0]),len(anchors)-1)
    x,a = anchors[i-1]; y,b = anchors[i]
    u = min(1,max(0,(p-x)/(y-x)))
    # Preserve brisk strike spacing; ease the wind-up and the recovery only.
    if y <= .30 or x >= .48: u = smooth(u)
    for n in arms:
        rig.pose.bones[n].rotation_quaternion = a[n][1].slerp(b[n][1],u)


def solve_tip(rig, target, rest_tip):
    """Two-bone arm solve; preserve the hand's global orientation and grip."""
    upper,lower,hand=[rig.pose.bones['DEF-'+n+'.R'] for n in ('upper_arm','forearm','hand')]
    h,k,w=[b.matrix.translation.copy() for b in (upper,lower,hand)]
    hand_rotation=hand.matrix.to_quaternion()
    tip=hand.matrix@hand.bone.matrix_local.inverted()@rest_tip
    desired=w+target-tip
    a,b=(k-h).length,(w-k).length
    axis=(desired-h).normalized();d=min((desired-h).length,(a+b)*.9999)
    plane=k-h-axis*(k-h).dot(axis)
    if plane.length<1e-6:plane=Vector((0,0,1))-axis*axis.z
    plane.normalize()
    along=(a*a-b*b+d*d)/(2*d)
    elbow=h+axis*along+plane*math.sqrt(max(0,a*a-along*along))
    aim_bone(upper,elbow);aim_bone(lower,h+axis*d)
    hand.matrix=Matrix.LocRotScale(hand.matrix.translation,hand_rotation,hand.matrix.to_scale())
    bpy.context.view_layer.update()
    tip=hand.matrix@hand.bone.matrix_local.inverted()@rest_tip
    return (tip-target).length


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,default=OUTPUT)
    parser.add_argument('--evidence',type=Path,default=OUT)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    output,out=args.output.resolve(),args.evidence.resolve()
    if output.exists(): raise FileExistsError(f'Never overwrite an existing GLB: {output}')
    if out.exists(): raise FileExistsError(f'Use a fresh evidence directory: {out}')
    output.parent.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True)
    original=SOURCE.read_bytes();asset=Asset(original)
    bpy.context.window.scene=bpy.data.scenes.new('InkhatV4CorrectionLayers')
    scene=bpy.context.scene;scene.render.fps=60
    bpy.ops.import_scene.gltf(filepath=str(SOURCE),bone_heuristic='BLENDER')
    rig=next(o for o in scene.objects if o.type=='ARMATURE')
    originals={a.name:a for a in bpy.data.actions}
    hashes={n:action_digest(a) for n,a in originals.items()}
    for a in originals.values():a.use_fake_user=True
    for t in rig.animation_data.nla_tracks:t.mute=True
    for b in rig.pose.bones:b.rotation_mode='QUATERNION'
    nodes=asset.doc['nodes'];names={n['name']:i for i,n in enumerate(nodes)}
    parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
    def rest(i):
        n=nodes[i];q=n.get('rotation',[0,0,0,1])
        m=Matrix.LocRotScale(Vector(n.get('translation',[0,0,0])),Quaternion((q[3],*q[:3])),Vector(n.get('scale',[1,1,1])))
        return rest(parents[i])@m if i in parents else m
    rest_world={b.name:rest(names[b.name]) for b in rig.pose.bones}
    convert=Matrix.Rotation(-math.pi/2,4,'X')
    arms=[b.name for b in rig.pose.bones if any(k in b.name for k in ('upper_arm','forearm','hand'))]
    rest_tip=Vector(next(o for o in scene.objects if o.name=='BladeR')['tipRest'])
    report={'source':str(SOURCE.relative_to(ROOT)),'sourceSha256':hashlib.sha256(original).hexdigest(),
            'samples':SAMPLES,'actions':{},'method':'original sampled base + COMBINE correction; no source curve edits'}
    tracks=[]
    for name in TARGETS:
        for t in tracks:t.mute=True
        source=originals[name];rig.animation_data.action=source;rig.animation_data.action_slot=source.slots[0]
        end=source.frame_range.y
        def sample(p):
            at=min(1,max(0,p))*end;scene.frame_set(int(at),subframe=at-int(at))
            return snapshot(rig)
        keys=[(0,0),(.26,.26),(.30,.30),(.40,.40),(.50,.50),(1,1)] if name=='light2' else None
        anchors=[(p,sample(s)) for p,s in keys] if keys else []
        recovery=[sample(p) for p in (.40,.50,1)] if name=='light2' else []
        tuck_pose=sample(.54) if name=='dodge' else None
        tip_curve=[]
        if name=='light2':
            for p in (.40,.48,1):
                sample(p);hand=rig.pose.bones['DEF-hand.R']
                tip_curve.append(hand.matrix@hand.bone.matrix_local.inverted()@rest_tip)
        base_rows=[];delta_rows=[];max_ankle_error=0;max_tip_error=0
        for f in range(SAMPLES):
            p=f/(SAMPLES-1);base=sample(p);base_rows.append(base)
            if name=='dodge':
                # Keep launch and landing, spend less time as an extended plank.
                # The whole revolution still finishes before the 0.24 s dodge ends.
                mapped=interpolate([(0,0),(.12,.14),(.28,.36),(.50,.52),(.7272727,.7272727),(1,1)],p,False)
                final=sample(mapped);set_pose(rig,final)
                tuck=envelope(p,.06,.26,.49,.70)
                for side in ('L','R'):
                    # The source knee folds most near this inversion. Blend toward
                    # that existing local bend instead of scaling/stretching a limb.
                    set_pose(rig,final)
                    for bname,weight in [('DEF-thigh.'+side,.50),('DEF-shin.'+side,.75)]:
                        b=rig.pose.bones[bname]
                        b.rotation_quaternion=b.rotation_quaternion.slerp(tuck_pose[bname][1],tuck*weight)
                    final=snapshot(rig)
                # Round the shoulders only while airborne; hands remain attached.
                rig.pose.bones['DEF-spine.003'].rotation_quaternion @= Quaternion((1,0,0),math.radians(8)*tuck)
            elif name=='run':
                set_pose(rig,base)
                # Keep all lower-body tracks byte-for-byte. Upper-body counter
                # rotation and staggered arm swing make push-off easier to read.
                spine=rig.pose.bones['DEF-spine.003']
                spine.rotation_quaternion @= Quaternion((1,0,0),math.radians(-4))
                spine.rotation_quaternion @= Quaternion((0,1,0),math.radians(4)*math.sin(p*math.tau))
                for side,sign in [('L',1),('R',-1)]:
                    rig.pose.bones['DEF-upper_arm.'+side].rotation_quaternion @= Quaternion((1,0,0),sign*math.radians(9)*math.sin(p*math.tau))
                    rig.pose.bones['DEF-forearm.'+side].rotation_quaternion @= Quaternion((1,0,0),sign*math.radians(5)*math.sin(p*math.tau-.35))
            elif name=='flurry':
                set_pose(rig,base)
                old={side:{n:rig.pose.bones['DEF-'+n+'.'+side].matrix.copy() for n in ('thigh','shin','foot')} for side in ('L','R')}
                # Compress/extend over the three beats without the deep third
                # crouch and one-frame rise that the six-hit player exposed.
                desired=interpolate([(0,.85),(.26,.80),(.314,.79),(.369,.79),(.469,.77),(.64,.81),(1,.85)],p)
                supported_hip(rig,old,desired)
                for side in ('L','R'):max_ankle_error=max(max_ankle_error,keep_ankle(rig,side,old[side]))
                # Keep the source's three arm accents and their timing. The
                # correction changes weight transfer, not the approved six hits.
            else:
                set_pose(rig,base)
                # Retain v3 pelvis/leg improvement; remove the extra hand detour
                # in recovery, returning by one pose-to-pose arc.
                arm_poses(rig,anchors,p,arms)
                if p >= .40:
                    # Quaternion Bezier rounds the strike-to-recovery corner.
                    # A single slerp at .50 still reversed the tip in one frame.
                    u=float(np.interp(p,[.40,.48,1],[0,.40,1]))
                    for n in arms:
                        a,b,c=[row[n][1] for row in recovery]
                        rig.pose.bones[n].rotation_quaternion=a.slerp(b,u).slerp(b.slerp(c,u),u)
                    bpy.context.view_layer.update()
                    a,b,c=tip_curve
                    target=a*(1-u)**2+b*2*u*(1-u)+c*u*u
                    max_tip_error=max(max_tip_error,solve_tip(rig,target,rest_tip))
            bpy.context.view_layer.update();final=snapshot(rig)
            delta_rows.append({n:(loc-base[n][0],(base[n][1].inverted()@q).normalized(),Vector((1,1,1))) for n,(loc,q,sc) in final.items()})
        base_action=pose_action(rig,name+'__source_base',base_rows)
        correction=pose_action(rig,name+'__12_principles_v4',delta_rows)
        rig.animation_data.action=None;pair=[]
        for action,mode in [(base_action,'REPLACE'),(correction,'COMBINE')]:
            tr=rig.animation_data.nla_tracks.new();tr.name=action.name
            st=tr.strips.new(action.name,0,action);st.blend_type=mode;st.extrapolation='NOTHING';st.action_slot=action.slots[0]
            pair.append(tr);tracks.append(tr)
        old_anim=next(a for a in asset.doc['animations'] if a['name']==name)
        duration=max(float(asset.array(s['input']).max()) for s in old_anim['samplers'])
        changed={n for row in delta_rows for n,(loc,q,sc) in row.items() if loc.length>1e-6 or Vector((q.x,q.y,q.z)).length>1e-6}
        changed-={'HatFollow','SheathFollow','SheathTip'}
        rows={n:[] for n in changed}
        for f in range(SAMPLES):
            scene.frame_set(f);bpy.context.view_layer.update()
            world={b.name:convert@rig.matrix_world@b.matrix@b.bone.matrix_local.inverted()@convert.inverted()@rest_world[b.name] for b in rig.pose.bones}
            for n in changed:
                b=rig.pose.bones[n]
                local=world[b.parent.name].inverted()@world[n] if b.parent else rest(parents[names[n]]).inverted()@world[n]
                pos,q,scale=local.decompose();rows[n].append((list(pos),qxyzw(q),list(scale)))
        # Preserve unchanged channels, including the run feet, at their exact
        # original key times instead of introducing a lower-body resampling error.
        anim=copy.deepcopy(old_anim)
        anim['channels']=[c for c in anim['channels'] if nodes[c['target']['node']]['name'] not in changed]
        times=asset.add(np.linspace(0,duration,SAMPLES).reshape(-1,1),'SCALAR')
        asset.doc['accessors'][times].update(min=[0],max=[duration])
        for n in sorted(changed):
            for j,channel in enumerate(('translation','rotation','scale')):
                values=np.array([r[j] for r in rows[n]])
                if channel=='rotation':
                    for k in range(1,len(values)):
                        if np.dot(values[k-1],values[k])<0:values[k]*=-1
                tm=times
                if np.max(np.abs(values-values[0]))<2e-6:
                    values=values[:1];tm=asset.add([[0]],'SCALAR');asset.doc['accessors'][tm].update(min=[0],max=[0])
                idx=asset.add(values,'VEC4' if j==1 else 'VEC3')
                anim['channels'].append({'target':{'node':names[n],'path':channel},'sampler':len(anim['samplers'])})
                anim['samplers'].append({'input':tm,'output':idx,'interpolation':'LINEAR'})
        # Drop unreferenced samplers as well as unreachable buffers.
        used=sorted({c['sampler'] for c in anim['channels']});mapping={n:i for i,n in enumerate(used)}
        anim['samplers']=[anim['samplers'][i] for i in used]
        for c in anim['channels']:c['sampler']=mapping[c['sampler']]
        asset.doc['animations'][asset.doc['animations'].index(old_anim)]=anim
        report['actions'][name]={'duration':duration,'sourceAction':source.name,'baseTrack':base_action.name,
          'correctionTrack':correction.name,'changedBones':sorted(changed),'armKeys':keys,
          'maxAnkleAnchorError':max_ankle_error,'maxTipTargetError':max_tip_error}
        for t in pair:t.mute=True
    for t in tracks:t.mute=not t.name.startswith('flurry__')
    scene.frame_start=0;scene.frame_end=SAMPLES-1;scene.frame_set(55)
    rig['instructions']='13 original actions unchanged. Enable one source_base + COMBINE 12_principles_v4 pair. Mute the correction to compare the original at the same normalized time.'
    # Keep v3 attack-phase metadata: run/dodge/flurry have their own player clocks.
    asset.doc.setdefault('extras',{})['animationPrinciplesV4']={'version':4,'sourceSha256':report['sourceSha256'],
        'corrected':list(TARGETS),'phaseSpace':'same source clip clock; v3 light2 already uses game atkP'}
    compact(asset);asset.save(output)
    assert SOURCE.read_bytes()==original
    assert hashes=={n:action_digest(a) for n,a in originals.items()}
    report.update(outputSha256=hashlib.sha256(output.read_bytes()).hexdigest(),bytes=output.stat().st_size,
                  originalBlenderActionHashesUnchanged=hashes)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'correction-layers.blend'),compress=True)
    (out/'build.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__=='__main__':main()
