"""Check appended animation integrity and exact preservation of the approved asset."""
import json,struct,sys,hashlib,math
from pathlib import Path
root=Path(__file__).resolve().parents[2]
def read(path):
    raw=path.read_bytes();n=struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+n]),raw[28+n:],raw
base,bb,br=read(root/'game/styles/blender/assets/xian_x1_v2.glb')
doc,data,raw=read(Path(sys.argv[1]))
def acc(i,d=doc,b=data):
    a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];count={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
    off=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',count*4)
    assert a['componentType']==5126
    return [struct.unpack_from('<'+'f'*count,b,off+j*stride) for j in range(a['count'])]
checks=[]
def check(name,ok,detail):checks.append({'name':name,'pass':bool(ok),'detail':detail})
for k in ['nodes','meshes','skins','materials','textures','images']:
    check('unchanged '+k,base[k]==doc[k],'exact JSON equality')
check('original binary',data[:len(bb)]==bb,len(bb))
check('original animation channels',doc['animations'][:-1]==base['animations'],len(base['animations']))
merge=doc['animations'][-1];check('merge clip',merge['name']=='merge',merge['name'])
idle=next(a for a in base['animations'] if a['name']=='idle')
idle_by={(c['target']['node'],c['target']['path']):acc(idle['samplers'][c['sampler']]['output'],base,bb)[0] for c in idle['channels']}
errors=[]
for c in merge['channels']:
    sampler=merge['samplers'][c['sampler']];values=acc(sampler['output']);times=[t[0] for t in acc(sampler['input'])]
    check('finite '+str(c['target']),all(math.isfinite(v) for row in values for v in row),'finite')
    assert all(b>a for a,b in zip(times,times[1:])),times
    ref=idle_by.get((c['target']['node'],c['target']['path']))
    if ref:
        for v in (values[0],values[-1]):
            e=max(abs(x-y) for x,y in zip(v,ref))
            if c['target']['path']=='rotation':e=min(e,max(abs(x+y) for x,y in zip(v,ref)))
            errors.append(e)
check('idle start and end',max(errors)<1e-5,max(errors))
duration=max(t[0] for s in merge['samplers'] for t in acc(s['input']))
check('1.6 second duration',abs(duration-1.6)<1e-5,duration)
check('one sword',sum(n.get('name')=='FlyingSword' for n in doc['nodes'])==1,'one animated prop')
check('bounded asset growth',len(raw)-len(br)<300000,len(raw)-len(br))
report={'status':'passed' if all(c['pass'] for c in checks) else 'failed','checks':checks,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
Path(sys.argv[2]).write_text(json.dumps(report,indent=2));print(report['status'],len(checks),'checks; idle seam',max(errors));assert report['status']=='passed'
