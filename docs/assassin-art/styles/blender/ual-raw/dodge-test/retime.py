"""blender -b -P retime.py -- SCRATCH   (write the three trial GLBs to scratch)."""
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
sys.path.insert(0, str(ROOT/'tools/blender'))
from build_ual_raw import GLB, sample, quaternion, xyzw

BASE = '7f9661c:docs/assassin-art/styles/blender/ual-raw/assassin-ual-raw.glb'
WINDOW = .24
END = .33
# Wall time relative to input, original Roll frame. Hold the player in idle before C.
MAPS = {
    'A': [(-.10, 0), (0, 0), (WINDOW, 35.2), (END, 35.2)],
    'B': [(-.10, 0), (0, 6), (WINDOW, 21), (END, 35.2)],
    'C': [(0, 0), (2/60, 6), (.20, 16), (WINDOW, 21), (END, 35.2)],
}


def compact(asset):
    """Remove data used only by the retired actions, preserving shared byte ranges."""
    doc = asset.doc
    refs = [(s, k) for a in doc['animations'] for s in a['samplers'] for k in ('input', 'output')]
    refs += [(s, 'inverseBindMatrices') for s in doc['skins']]
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            refs.append((prim, 'indices'))
            refs.extend((prim['attributes'], k) for k in prim['attributes'])
    def renumber(entries, refs):
        used = sorted({item[k] for item,k in refs})
        table = {old:new for new,old in enumerate(used)}
        for item,k in refs:
            item[k] = table[item[k]]
        return [entries[i] for i in used]
    doc['accessors'] = renumber(doc['accessors'], refs)
    views = [(item, 'bufferView') for item in doc['accessors']+doc['images']]
    doc['bufferViews'] = renumber(doc['bufferViews'], views)
    payload = bytearray()
    for v in doc['bufferViews']:
        offset = v.get('byteOffset', 0)
        v['byteOffset'] = len(payload)
        payload.extend(asset.bin[offset:offset+v['byteLength']])
        payload.extend(b'\0'*(-len(payload)%4))
    asset.bin = payload


def build(data, variant):
    asset = GLB(data)
    motions = {a['name']:a for a in asset.doc['animations']}
    idle = {(c['target']['node'],c['target']['path']): motions['idle']['samplers'][c['sampler']]
            for c in motions['idle']['channels']}
    knots = np.array(MAPS[variant])
    wall, source = knots.T
    intro_end = 2/60 if variant=='C' else 0
    action = dict(name='dodge', samplers=[], channels=[], extras={
        'source': 'UAL1 Roll', 'mapping': variant, 'activeStart': -float(wall[0]),
        'activeDuration': WINDOW, 'visualEnd': END-wall[0],
        'sourceFrames24fps': source.tolist(), 'secondsFromInput': wall.tolist()})
    for ch in motions['dodge']['channels']:
        bone,path = ch['target']['node'],ch['target']['path']
        old = motions['dodge']['samplers'][ch['sampler']]
        keys = asset.array(old['input']).ravel().astype(float)*24
        values = asset.array(old['output'])
        # Retain the original keys on each segment, including exact phase boundaries.
        times = list(wall)+list(np.arange(wall[0], END, 1/240))
        for (a,x),(b,y) in zip(knots, knots[1:]):
            if x!=y:
                times.extend(a+(keys[(keys>x)&(keys<y)]-x)*(b-a)/(y-x))
        times = np.unique(np.round(times, 7))
        frames = np.interp(times,wall,source)
        if old.get('interpolation')=='STEP':
            assert np.max(np.abs(values-values[0]))<1e-5
            posed = np.repeat(values[:1],len(times),axis=0)
        else:
            posed = sample(keys,values,frames,path=='rotation')
        rest = asset.array(idle[bone,path]['output'])[0]
        influence = np.minimum(np.clip((times-wall[0])/(intro_end-wall[0]),0,1),
                               np.clip((END-times)/(END-WINDOW),0,1))
        if path=='rotation':
            q = quaternion(rest)
            posed = [xyzw(q.slerp(quaternion(v),float(w))) for v,w in zip(posed,influence)]
        else:
            posed = rest+(posed-rest)*influence[:,None]
        asset.track(action,bone,path,times-wall[0],posed)
    asset.doc['animations'] = [action if a['name']=='dodge' else a for a in asset.doc['animations']
                               if a['name']!='dodge_c']
    compact(asset)
    return asset


if __name__=='__main__':
    out = Path(sys.argv[sys.argv.index('--')+1])
    out.mkdir(parents=True,exist_ok=True)
    data = subprocess.check_output(['git','show',BASE],cwd=ROOT)
    for name in MAPS:
        build(data,name).save(out/f'roll-{name}.glb')
