"""Structural game-asset checks; visual approval is a separate check."""
import json,struct,math,sys,hashlib,subprocess
from pathlib import Path
R=Path(__file__).resolve().parents[2];file=R/'game/styles/blender/assets/xian_x1_v2.glb';raw=file.read_bytes();n=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+n]);binary=raw[28+n:]
def accessor(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']];kind={5121:'B',5123:'H',5125:'I',5126:'f'}[a['componentType']];count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];size=struct.calcsize('<'+kind)*count;stride=v.get('byteStride',size);offset=v.get('byteOffset',0)+a.get('byteOffset',0)
 return [struct.unpack_from('<'+kind*count,binary,offset+j*stride) for j in range(a['count'])]
checks=[]
def check(name,ok,detail):checks.append({'name':name,'pass':bool(ok),'detail':detail})
tris=0;draws=0
for mesh in doc['meshes']:
 for p in mesh['primitives']:
  draws+=1;tris+=doc['accessors'][p['indices']]['count']//3;attrs=p['attributes']
  check('finite '+mesh['name'],all(math.isfinite(v) for row in accessor(attrs['POSITION']) for v in row),'positions')
  if 'WEIGHTS_0' in attrs:
   check('weights '+mesh['name'],all(abs(sum(w)-1)<1e-4 and min(w)>=0 for w in accessor(attrs['WEIGHTS_0'])),'normalized')
   check('joint indices '+mesh['name'],all(0<=j<91 for row in accessor(attrs['JOINTS_0']) for j in row),'within skin')
check('triangle budget',tris<=20000,tris)
check('one animated sword',sum(node.get('name')=='FlyingSword' for node in doc['nodes'])==1,'one node')
check('91 joints',len(doc['skins'])==1 and len(doc['skins'][0]['joints'])==91,[len(s['joints']) for s in doc['skins']])
durations={};seams={}
expected={'idle':4,'walk':1.4,'walk_glide':1.4,'point':2,'sweep':2.2,'rain':1.5,'recall':2,'brush':1.8,'charge_enter':.3,'charge_loop':2,'charge_exit':.3}
for a in doc['animations']:
 times=[t[0] for s in a['samplers'] for t in accessor(s['input'])];duration=max(times)-min(times);durations[a['name']]=duration
 check('duration '+a['name'],a['name'] in expected and abs(duration-expected[a['name']])<1e-5,duration)
 sword_channels=[c for c in a['channels'] if doc['nodes'][c['target']['node']].get('name')=='FlyingSword'];check('sword channels '+a['name'],len(sword_channels)==2,len(sword_channels))
 for s in a['samplers']:
  ts=[t[0] for t in accessor(s['input'])];assert all(b>a for a,b in zip(ts,ts[1:])),a['name']
  assert all(math.isfinite(v) for row in accessor(s['output']) for v in row)
 if a['name'] in ['idle','walk','walk_glide','charge_loop']:
  maximum=0
  for c in a['channels']:
   v=accessor(a['samplers'][c['sampler']]['output']);diff=max(abs(x-y) for x,y in zip(v[0],v[-1]))
   if c['target']['path']=='rotation':diff=min(diff,max(abs(x+y) for x,y in zip(v[0],v[-1])))
   maximum=max(maximum,diff)
  seams[a['name']]=maximum;check('loop seam '+a['name'],maximum<1e-4,maximum)
check('clip names',set(durations)==set(expected),list(durations))
for p in subprocess.check_output(['git','ls-tree','-r','--name-only','origin/qw123opl/xian-x1-model','game/styles/blender/assets'],cwd=R,text=True).splitlines():
 if p.endswith('.glb'):check('unchanged '+p,subprocess.check_output(['git','show','origin/qw123opl/xian-x1-model:'+p],cwd=R)==(R/p).read_bytes(),'byte exact')
report={'status':'passed' if all(c['pass'] for c in checks) else 'failed','triangles':tris,'draw_primitives':draws,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'durations':durations,'loop_seams':seams,'checks':checks}
out=Path(sys.argv[1]);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(report,indent=2)+'\n');print(report['status'],tris,'triangles',draws,'draw primitives',len(checks),'checks');assert report['status']=='passed'
