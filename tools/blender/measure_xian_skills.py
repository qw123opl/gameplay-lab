"""Exact same-frame RGB difference masks at the native 960 x 600 canvas.

uv run --with pillow python tools/blender/measure_xian_skills.py CAPTURE_DIR
"""
import json,sys,statistics
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1]);rows=[]
def lum(p):
    def lin(v):
        v/=255
        return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return sum(lin(v)*w for v,w in zip(p[:3],[.2126,.7152,.0722]))
for full in sorted(root.glob('*-full.png')):
    name=full.name.removesuffix('-full.png')
    a,b,h,r,body=[list(Image.open(root/(name+'-'+k+'.png')).convert('RGB').get_flattened_data()) for k in ['full','off','nohero','restored','body']]
    oc,oh=[list(Image.open(root/(name+'-'+k+'.png')).convert('RGB').get_flattened_data()) for k in ['occludedBody','occludedNohero']]
    fx=[];hero=[];noise=0
    for i,(p,q,s,t) in enumerate(zip(a,b,h,r)):
        changed=sum(abs(v-w) for v,w in zip(p,q))>24
        unstable=sum(abs(v-w) for v,w in zip(p,t))>6
        if changed and unstable:noise+=1
        if changed and not unstable:fx.append(i)
        if sum(abs(v-w) for v,w in zip(body[i],s))>24:hero.append(i)
    L=statistics.mean(lum(a[i]) for i in fx) if fx else 0
    B=statistics.mean(lum(b[i]) for i in fx) if fx else 0
    visible=sum(sum(abs(v-w) for v,w in zip(q,s))>24 for q,s in zip(b,oh))
    occluded=sum(sum(abs(v-w) for v,w in zip(q,s))>24 for q,s in zip(oc,oh))
    rows.append(dict(name=name,fxPixels=len(fx),heroPixels=len(hero),visibleHeroPixels=visible,occludedHeroPixels=occluded,ratio=round(len(fx)/max(1,len(hero)),3),
        contrast=round((max(L,B)+.05)/(min(L,B)+.05),3),noise=noise))
(root/'readability.json').write_text(json.dumps(rows,indent=2)+'\n')
print(json.dumps(rows,indent=2))
