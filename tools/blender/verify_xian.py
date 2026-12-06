"""Validate exported asset data, provenance, and preservation of preexisting GLBs."""
import json,struct,hashlib,math,subprocess,sys
from pathlib import Path
R=Path(__file__).resolve().parents[2]
file=R/'game/styles/blender/assets/xian_x1.glb';raw=file.read_bytes()
n=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+n]);binary=raw[28+n:]
def accessor(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']]
 kind={5121:'B',5123:'H',5125:'I',5126:'f'}[a['componentType']]
 count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
 size=struct.calcsize('<'+kind)*count;stride=v.get('byteStride',size)
 offset=v.get('byteOffset',0)+a.get('byteOffset',0)
 return [struct.unpack_from('<'+kind*count,binary,offset+j*stride) for j in range(a['count'])]
checks=[]
def check(name,ok,detail):checks.append({'name':name,'pass':bool(ok),'detail':detail})
names=[n.get('name') for n in doc['nodes'] if 'mesh' in n]
check('five objects',set(names)=={'Body','SleevePanels','Cape','HairTail','FlyingSword'},names)
check('skin joints',len(doc['skins'])==1 and len(doc['skins'][0]['joints'])==63,len(doc['skins'][0]['joints']))
tris=0
for mesh in doc['meshes']:
 for p in mesh['primitives']:
  attrs=p['attributes'];positions=accessor(attrs['POSITION']);tris+=len(accessor(p['indices']))//3
  check(mesh['name']+' finite positions',all(math.isfinite(v) for row in positions for v in row),len(positions))
  if 'WEIGHTS_0' in attrs:
   weights=accessor(attrs['WEIGHTS_0']);joints=accessor(attrs['JOINTS_0'])
   check(mesh['name']+' normalized weights',all(abs(sum(w)-1)<1e-4 and min(w)>=0 for w in weights),len(weights))
   check(mesh['name']+' valid joints',all(0<=j<63 for row in joints for j in row),max(max(row) for row in joints))
check('triangle budget',tris<=20000,tris)
clips=[a['name'] for a in doc['animations']]
check('required clips',set(['idle','run','attack','dodge','cast','jianjue']).issubset(clips),clips)
materials={m['name']:m for m in doc['materials']}
check('cyan sword emission',materials['X1 sword silver'].get('emissiveFactor',[0,0,0])[2]>.9,materials['X1 sword silver'].get('emissiveFactor'))
check('separate skin material','X1 warm porcelain skin' in materials,list(materials))
for a in doc['animations']:
 for sampler in a['samplers']:
  t=[r[0] for r in accessor(sampler['input'])]
  if not all(b>a for a,b in zip(t,t[1:])):raise ValueError('non-monotonic animation '+a['name'])
check('animation clocks',True,'all sampler times strictly increasing')
protected=[]
for p in subprocess.check_output(['git','ls-tree','-r','--name-only','origin/main','game/styles/blender/assets'],cwd=R,text=True).splitlines():
 if not p.endswith('.glb'):continue
 before=subprocess.check_output(['git','show','origin/main:'+p],cwd=R)
 ok=before==(R/p).read_bytes();protected.append(p);check('preserved '+p,ok,hashlib.sha256(before).hexdigest())
report={'status':'passed' if all(c['pass'] for c in checks) else 'failed','sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'checks':checks,'limitations':['Structural validation does not prove anatomy, collision-free cloth, or art acceptance.']}
out=Path(sys.argv[1]);out.write_text(json.dumps(report,indent=2)+'\n');print(report['status'],len(checks),'checks',tris,'triangles')
if report['status']!='passed':sys.exit(1)
