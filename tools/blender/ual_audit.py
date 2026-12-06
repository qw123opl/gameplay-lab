"""Pose-space contact audit, using rest-space garment classes from the c1 import."""
from ual_reel import FPS
from collections import defaultdict
import json
import math
from itertools import groupby
import os
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def regions(body,roles):
    labels=[]
    for p in body.data.polygons:
        role=roles[p.vertices[0]]
        x,y,z=p.center
        side='L' if x>0 else 'R'
        if role=='coat':
            if z>=1.70:role='head'
            elif z>1.55 and abs(x)<.21:role='collar'
            elif z>1.08 and abs(x)>.225+(1.35-z)*.10:role='sleeve'+side
            elif z>1.38 and abs(x)>.19:role='shoulder'
            else:role='hem' if z<.99 else 'torso'
        elif role=='sheath' and z>1.53:role='mouth'
        elif role=='glove' or role=='bracer':role+=side
        elif role=='leg':role='shoe'+side if z<.40 else 'pants'
        labels.append(role)
    return labels

def ranges(indices):
    result=[]
    for f in sorted(set(indices)):
        if result and f==result[-1][-1]+1:result[-1][-1]=f
        else:result.append([f,f])
    return result

def check(rig,parts,labels,clips):
    scene=bpy.context.scene
    deps=bpy.context.evaluated_depsgraph_get()
    body=parts[0]
    polys=defaultdict(list)
    for p,label in zip(body.data.polygons,labels):polys[label].append(tuple(p.vertices))
    polys['torso'].extend(polys['hem'])
    shoes={s:np.array(sorted({i for poly in polys['shoe'+s] for i in poly})) for s in 'LR'}
    hat=np.array(sorted({i for poly in polys['hat'] for i in poly}))
    core=np.array(sorted({i for label in ('torso','shoulder','pants','collar') for face in polys[label] for i in face}))
    assert polys['mouth']
    blades={}
    for obj in parts[2:]:
        grip=Vector(obj['gripRest'])
        axis=Vector(obj['edgeAxis'])
        steel=[tuple(p.vertices) for p in obj.data.polygons if all((obj.data.vertices[i].co-grip).dot(axis)>.092 for i in p.vertices)]
        assert steel
        blades[obj.name]=(obj,steel)
    results={}
    for name,(_,_,count,_) in clips.items():
        action=bpy.data.actions[name]
        rig.animation_data.action=action
        rig.animation_data.action_slot=action.slots[0]
        hits=defaultdict(list)
        motion=[]
        lastfeet={}
        samples={s:[] for s in 'LR'}
        for f in range(count+1):
            scene.frame_set(f)
            mesh=body.evaluated_get(deps).data
            xyz=np.empty((len(mesh.vertices),3),dtype='f')
            mesh.vertices.foreach_get('co',xyz.reshape(-1))
            coords=xyz.tolist()
            cache={}
            def surface(keys):
                k=tuple(keys)
                if k not in cache:
                    cache[k]=BVHTree.FromPolygons(coords,[face for label in k for face in polys[label]])
                return cache[k]
            torso=surface(['torso','pants','shoeL','shoeR'])
            brim=surface(['hat'])
            arms={s:surface([p+s for p in ('glove','bracer','sleeve')]) for s in 'LR'}
            hands={s:surface(['glove'+s]) for s in 'LR'}
            upper=surface(['shoulder','collar','sheath','mouth'])
            def test(key,a,b):
                if a.overlap(b):hits[key].append(f)
            test('hem/pants',surface(['hem']),surface(['pants']))
            test('hat/trunk+legs',brim,torso)
            test('hat/shoulders+collar+sheath',brim,upper)
            cloth=parts[1].evaluated_get(deps).data
            cloth_bvh=BVHTree.FromPolygons([v.co for v in cloth.vertices],[p.vertices[:] for p in cloth.polygons])
            test('scarf/sheathMouth',cloth_bvh,surface(['mouth']))
            for s in 'LR':
                test('hat/hand'+s,brim,hands[s])
                test('hat/arm'+s,brim,arms[s])
                for limb in ('glove','bracer','sleeve'):
                    arm_faces=polys[limb+s]
                    for part in ('torso','pants','shoeL','shoeR'):
                        other=polys[part]
                        contacts=surface([limb+s]).overlap(surface([part]))
                        if any(set(arm_faces[i]).isdisjoint(other[j]) for i,j in contacts):
                            hits[limb+s+'/'+part].append(f)
                if name=='dodge':
                    for part in ('torso','pants','shoeL','shoeR'):
                        test('hat/'+part,brim,surface([part]))
                obj,steel=blades['Blade'+s]
                posed=[v.co for v in obj.evaluated_get(deps).data.vertices]
                blade=BVHTree.FromPolygons(posed,steel)
                full=BVHTree.FromPolygons(posed,[p.vertices[:] for p in obj.data.polygons])
                for part,tree in [('hat',brim),('trunk+legs',torso),('head',surface(['head'])),('upper',upper)]:
                    test('wholeDagger'+s+'/'+part,full,tree)
                for part,tree in [('hat',brim),('trunk+legs',torso),('shoulders+collar+sheath',upper),('armL',arms['L']),('armR',arms['R']),('head',surface(['head']))]:
                    test('blade'+s+'/'+part,blade,tree)
                # Track the same sole vertex across each substep. Picking the
                # lowest midpoint allows the contact to roll from heel to toe.
                pts=xyz[shoes[s]]
                if f:
                    prev=lastfeet[s]
                    index=np.argmin(prev[:,2]+pts[:,2])
                    samples[s].append([f,float((prev[index,2]+pts[index,2])*.5),*(pts[index,:2]-prev[index,:2]).tolist()])
                lastfeet[s]=pts
            def head(n):return rig.pose.bones[n].head
            side='L' if name=='light2' else 'R'
            wrist=rig.pose.bones['DEF-hand.'+side]
            tip=wrist.matrix@wrist.bone.matrix_local.inverted()@Vector(blades['Blade'+side][0]['tipRest'])
            grip={}
            for s in 'LR':
                hand=rig.pose.bones['DEF-hand.'+s]
                rigid=hand.matrix@hand.bone.matrix_local.inverted()
                dagger=blades['Blade'+s][0]
                axis=(rigid@Vector(dagger['tipRest'])-rigid@Vector(dagger['guardRest'])).normalized()
                fore=hand.head-head('DEF-forearm.'+s)
                ulnar=head('DEF-f_pinky.01.'+s)-head('DEF-f_index.01.'+s)
                grip[s]={'forearmDegrees':math.degrees(axis.angle(fore)), 'ulnarDot':axis.dot(ulnar.normalized())}
            links=[rig.pose.bones['Scarf'+str(i)] for i in range(1,5)]
            bends=[math.degrees((b.tail-b.head).angle(a.tail-a.head)) for a,b in zip(links,links[1:])]
            motion.append(dict(grip=grip,scarfBendDegrees=bends,tip=list(tip),hip=list(head('DEF-hips')),hat=float(xyz[hat,2].min()),core=float(xyz[core,2].min()),floor=float(xyz[:,2].min()),
                feet={s:float(xyz[shoes[s],2].min()) for s in 'LR'},
                arms={s:list(head('DEF-hand.'+s)) for s in 'LR'},
                shoulders={s:list(head('DEF-upper_arm.'+s)) for s in 'LR'},
                knees={s:list(head('DEF-shin.'+s)) for s in 'LR'},
                ankles={s:list(head('DEF-foot.'+s)) for s in 'LR'}))
        result={'hits':{k:ranges(v) for k,v in hits.items()},'motion':motion}
        if name=='run':
            result['support']=samples
            for side,rows in samples.items():
                for contact,substeps in groupby(rows,key=lambda row:row[1]<.032):
                    if not contact:continue
                    interval=list(substeps)
                    xy=np.zeros(2)
                    path=[xy.copy()]
                    for _,_,dx,dy in interval:
                        xy+=np.array([dx,dy-7.3/FPS])
                        path.append(xy.copy())
                    drift=max(math.dist(a,b) for a in path for b in path)
                    print('STANCE',side,interval[0][0]-1,interval[-1][0],'drift (m)',round(drift,4))
        results[name]=result
        delta=np.linalg.norm(np.diff([r['tip'] for r in motion],axis=0),axis=1)
        print('AUDIT',name,'peak',round((1+np.argmax(delta))/count,3),'hat floor min',round(min(r['hat'] for r in motion),4),result['hits'],flush=True)
    if output:=os.getenv('UAL_AUDIT_JSON'):
        Path(output).write_text(json.dumps(results))
