"""Build ual-raw from the approved five-clip GLB and the two local libraries."""
import json
import math
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build_ual import animate_scarf, source_name
from ual_raw_reel import BASELINE, NEW, OUT


class GLB:
    def __init__(self, data):
        size = struct.unpack_from('<I', data, 12)[0]
        self.doc = json.loads(data[20:20+size])
        self.bin = bytearray(data[28+size:])
        self.nodes = {n['name']: i for i,n in enumerate(self.doc['nodes'])}
        self.encoded = {}

    def array(self, index):
        a = self.doc['accessors'][index]
        view = self.doc['bufferViews'][a['bufferView']]
        width = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        assert a['componentType']==5126 and 'byteStride' not in view
        return np.frombuffer(self.bin, '<f4', a['count']*width,
                             view.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width).copy()

    def add(self, values):
        a = np.asarray(values, dtype='<f4')
        data = a.tobytes()
        key = (a.shape,data)
        if key in self.encoded:
            return self.encoded[key]
        views, acc = self.doc['bufferViews'], self.doc['accessors']
        views.append(dict(buffer=0, byteOffset=len(self.bin), byteLength=len(data)))
        self.bin.extend(data)
        entry = dict(bufferView=len(views)-1, componentType=5126, count=len(a),
                     type={1:'SCALAR',3:'VEC3',4:'VEC4'}[a.shape[1]])
        if a.shape[1]==1:
            entry.update(min=[float(a.min())], max=[float(a.max())])
        acc.append(entry)
        self.encoded[key] = len(acc)-1
        return len(acc)-1

    def save(self,path):
        self.doc['buffers'][0]['byteLength'] = len(self.bin)
        text = json.dumps(self.doc,separators=(',',':')).encode()
        text += b' '*(-len(text)%4)
        path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(text)+len(self.bin))
                         + struct.pack('<I4s',len(text),b'JSON') + text
                         + struct.pack('<I4s',len(self.bin),b'BIN\0') + self.bin)

    def track(self, action, node, path, times, values):
        times = np.asarray(times,dtype='<f4')
        if len(times)!=len(values) or not np.all(np.diff(times)>0):
            raise ValueError(f'Invalid key times in {action["name"]} / {node} / {path}')
        sampler = dict(input=self.add(times.reshape(-1,1)), output=self.add(values), interpolation='LINEAR')
        action['channels'].append(dict(target=dict(node=node,path=path),sampler=len(action['samplers'])))
        action['samplers'].append(sampler)


def xyzw(q):
    return [q.x,q.y,q.z,q.w]


def quaternion(v):
    return Quaternion((v[3],*v[:3])).normalized()


def sample(times, values, at, rotation):
    if len(times)==1:
        return np.repeat(values,len(at),axis=0)
    right = np.searchsorted(times,at,side='right').clip(1,len(times)-1)
    u = ((at-times[right-1])/(times[right]-times[right-1])).clip(0,1)
    if rotation:
        return np.array([xyzw(quaternion(values[i-1]).slerp(quaternion(values[i]),float(w)))
                         for i,w in zip(right,u)])
    return values[right-1]+(values[right]-values[right-1])*u[:,None]


def retarget(dst, lib, name, spec):
    number, names, (start,end), beats = spec
    motions={a['name']:a for a in lib.doc['animations']}
    nodes=dst.doc['nodes']
    s_nodes=lib.doc['nodes']
    joints=[i for i in dst.doc['skins'][0]['joints'] if not nodes[i]['name'].startswith('Scarf')]
    mapping={lib.nodes[source_name(nodes[i]['name'],number)]:i for i in joints}
    def leg(asset, names):
        return sum(np.linalg.norm(asset.doc['nodes'][asset.nodes[k]]['translation']) for k in names)
    labels=('DEF-shin.R','DEF-foot.R')
    ratio=leg(dst,labels)/leg(lib,[source_name(k,number) for k in labels])
    tracks={}
    cursor=0
    for clip in names:
        action=motions[clip]
        last=max(lib.doc['accessors'][s['input']]['max'][0] for s in action['samplers'])*24
        for c in action['channels']:
            node, path=c['target']['node'],c['target']['path']
            if node not in mapping:continue
            j=mapping[node]
            target=nodes[j]
            sampler=action['samplers'][c['sampler']]
            assert sampler.get('interpolation','LINEAR')=='LINEAR'
            times=np.round(lib.array(sampler['input']).ravel().astype(float)*24,5)
            vals=lib.array(sampler['output'])
            rotation=path=='rotation'
            # UAL1 and UAL2 share these 53 local bind axes with the historical
            # c1 rig. Rotations can be transferred without solving new poses.
            if rotation:
                q0=quaternion(s_nodes[node].get(path,(0,0,0,1)))
                q1=quaternion(target.get(path,(0,0,0,1)))
                assert abs(q0.dot(q1))>1-1e-6
            if path=='translation':
                scale=ratio if target['name'] in ('root','DEF-hips') else 1
                vals=(vals-s_nodes[node].get(path,(0,0,0)))*scale+target.get(path,(0,0,0))
                if target['name']=='root':
                    vals[:,[0,2]]=0  # glTF Y is up. Keep the pelvis and vertical travel.
            # Keep all original keys and insert interpolation samples only at
            # the crop, rate changes and recovery seam.
            lo=max(0,start-cursor)
            hi=min(round(last,5),end-cursor)
            cuts=[x-cursor for x in beats if lo<x-cursor<hi]
            grid=np.unique(np.r_[lo,times[(times>lo)&(times<hi)],cuts,hi])
            values=sample(times,vals,grid,rotation)
            batch=tracks.setdefault((j,path),[])
            if batch:
                # The author's recovery starts with a slightly different off-hand
                # rotation. Keep both boundary poses a fraction of a source frame apart.
                grid[0]+=0.00001
            batch.append((grid+cursor,values))
        cursor+=round(last,5)
    result=dict(name=name,channels=[],samplers=[])
    for (node,path),chunks in tracks.items():
        frames=np.concatenate([x for x,_ in chunks])
        values=np.concatenate([x for _,x in chunks])
        normalized=np.interp(frames,[start,*beats,end],[0,.30,.48,1] if beats else [0,1])
        dst.track(result,node,path,normalized*(end-start)/24,values)
    dst.doc['animations'].append(result)


def scarf_tracks(asset, intermediate):
    # Evaluate the same four delayed cloth links as the review rig. Transform
    # the world-space rest-to-pose rotation back into the original glTF axes.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=150
    bpy.ops.import_scene.gltf(filepath=str(intermediate),bone_heuristic='BLENDER')
    rig=next(o for o in scene.objects if o.type=='ARMATURE')
    for tr in rig.animation_data.nla_tracks:tr.mute=True
    nodes=asset.doc['nodes']
    parents={child:i for i,n in enumerate(nodes) for child in n.get('children',())}
    def rest(i):
        q=quaternion(nodes[i].get('rotation',(0,0,0,1)))
        return rest(parents[i]) @ q if i in parents else q
    names=['DEF-spine.003']+[f'Scarf{i}' for i in range(1,5)]
    bind={k:rest(asset.nodes[k]) for k in names}
    to_gltf=Quaternion((1,0,0),-math.pi/2)
    for a in asset.doc['animations']:
        act=bpy.data.actions[a['name']]
        rig.animation_data.action=act
        rig.animation_data.action_slot=act.slots[0]
        end=act.frame_range.y
        count=round(end)
        if abs(end-count)<1e-3:end=count
        animate_scarf(rig,a['name'],count)
        rows={k:[] for k in names[1:]}
        frames=list(range(math.ceil(end)))+[end]
        for frame in frames:
            scene.frame_set(int(frame),subframe=frame-int(frame))
            world={}
            for k in names:
                b=rig.pose.bones[k]
                delta=b.matrix.to_quaternion() @ b.bone.matrix_local.to_quaternion().inverted()
                world[k]=to_gltf @ delta @ to_gltf.inverted() @ bind[k]
            for parent,child in zip(names,names[1:]):
                q=world[parent].inverted() @ world[child]
                if rows[child]:q.make_compatible(quaternion(rows[child][-1]))
                rows[child].append(xyzw(q))
        for k,values in rows.items():
            j=asset.nodes[k]
            a['channels']=[c for c in a['channels'] if c['target']!={'node':j,'path':'rotation'}]
            asset.track(a,j,'rotation',np.array(frames)/150,values)


def main():
    old=subprocess.check_output(['git','show',BASELINE],cwd=HERE)
    dst=GLB(old)
    libs={i:GLB((HERE/f'anim_sources/UAL{i}_Standard.glb').read_bytes()) for i in (1,2)}
    for name,spec in NEW.items():retarget(dst,libs[spec[0]],name,spec)
    with tempfile.TemporaryDirectory() as tmp:
        intermediate=Path(tmp)/'body.glb'
        dst.save(intermediate)
        scarf_tracks(dst,intermediate)
    OUT.mkdir(exist_ok=True,parents=True)
    dst.save(OUT/'assassin-ual-raw.glb')


if __name__=='__main__':main()
