"""Summarize the 960x600 differential renders from basic-baseline.cjs."""
import json
import sys
from itertools import groupby
from pathlib import Path

root = Path(sys.argv[1])

def spans(frames):
    return [(group[0], group[-1]) for _, items in groupby(enumerate(frames), lambda p:p[1]-p[0])
            if (group := [n for _,n in items])]

def peak(rows, score):
    r=max(rows,key=score)
    return [round(score(r), 3),r['f']]

def charge_beats(folder, view):
    scene=f'flurry-{view}-full/metrics.json'
    rows=json.loads((folder/'charge'/scene).read_text())['rows']
    frames={r['f']:r['pulse'] for r in rows if 'pulse' in r}
    pairs=[]
    for tier in (1,2):
        group=[r for r in rows if r['holding'] and r['charge']==tier and 'pulse' in r]
        dark=[r['f'] for r in group if max(r['pulse']['power'],r['pulse']['accent'])==0]
        for i,r in enumerate(group[:-1]):
            f=r['f'];p=r['pulse']
            if p['power']<1 or (i and p['level']<=group[i-1]['pulse']['level']) or p['level']<group[i+1]['pulse']['level']:
                continue
            trough=min(dark,key=lambda d:abs(d-f))
            pairs.append([f,trough,round(p['footLuma']-frames[trough]['footLuma'],2)])
    bright=[p for p in frames.values() if p['power']==1]
    pure=[100*p['white']/p['visible'] for p in bright]
    fringe=json.loads((folder/'fringe'/scene).read_text())['rows']
    return dict(peakDarkDelta=pairs, minSamePose=round(min(p['lift'] for p in bright),2),
                whitePercent=[round(min(pure),2),round(max(pure),2)],
                tipFrames=spans(f for f,p in frames.items() if any(p['glintPixels'])),
                hiddenSteel=sum(p['hidden'] for p in frames.values() if p['level']),
                steelLeaks=sum(p['leak'] for p in frames.values()),
                hiddenFringe=sum(r['pulse']['fringeHidden'] for r in fringe),
                fringeLeaks=sum(r['pulse']['fringeLeak'] for r in fringe))

if '--charge' in sys.argv:
    for view in ('front','side','back'):
        print(view,json.dumps(charge_beats(root,view)))
    sys.exit()

for mode in ('old','a'):
    if not (root/mode).is_dir():
        continue
    for scene in ('flurry-half','flurry-full','flurry-group'):
        path=root/mode/scene/'metrics.json'
        if not path.exists():
            continue
        data=json.loads(path.read_text())
        rows=data['rows']
        release=next(c['f'] for c in data['casts'] if c['n']=='flurry')
        hits=sorted({h['f'] for h in data['hits'] if h['n']=='flurry'})
        action=[r for r in rows if r['move']=='flurry']
        active=[r for r in rows if r['f']>=release]
        waiting=[r for r in rows if r['holding'] and not r['move']]
        blade=[r for r in active if r['knife']]
        tail=[r['f'] for r in active if r['f']>action[-1]['f'] and r['area']>0]
        white=[spans(r['f'] for r in active if r['whiteBodies'][i]) for i in range(len(active[0]['whiteBodies']))]
        result=dict(hits=hits,peak=peak(active,lambda r:r['area']/r['body']),
                    charge=peak(waiting,lambda r:r['area']/r['body']),
                    tip=peak(blade,lambda r:r['dist']),blade=spans(r['f'] for r in blade),
                    white=white,hero=peak(active,lambda r:100*r['over']/r['body']),
                    tail=tail[-1]-action[-1]['f'] if tail else 0,actionEnd=action[-1]['f'],
                    calls=peak(active,lambda r:r['calls']-rows[0]['calls']))
        if mode=='old' and 'sparkAlpha' in rows[0]:
            # For a group, compare only the preceding batch on the same victim.
            prior={}
            previous=[]
            for i,h in enumerate(data['hits']):
                if h['n']!='flurry':
                    continue
                frame=rows[h['f']-rows[0]['f']]
                if h['id'] in prior:
                    previous.append(frame['sparkAlpha'][prior[h['id']]])
                prior[h['id']]=i
            result['previousSparkOpacityAtBeat']=previous
        if mode!='old':
            result['impactSpans']=spans(r['f'] for r in active if r['impacts'])
            result['newOnsets']=[r['f'] for r in active if 1 in r['opacity']]
            result['previousOpacityAtBeat']=[max((a for a in r['opacity'] if a<1),default=0)
                                             for r in active if r['f'] in hits[1:]]
        strokes=[r['stroke'] for r in active if r.get('stroke')]
        if strokes:
            result['strokes']=strokes
            result['relativeLengths']=[round(s['length']/s['enemyWidth'],3) for s in strokes]
            result['anglesBetweenCuts']=[round(abs((s['angle']-p['angle']+90)%180-90),1)
                                         for p,s in zip(strokes,strokes[1:])]
        if 'ground' in active[0]:
            result['ground']=spans(r['f'] for r in active if r['ground'])
            result['partialWhite']=spans(r['f'] for r in active if any(r['halfBodies']))
        if any(r.get('scars') for r in active):
            result['cuts']={r['f']:r['scars'] for r in active if r['f'] in hits}
            result['activeScars']=[(r['f'],len(r.get('scars',[]))) for r in active if r.get('scars')]
        print(mode,scene,json.dumps(result))


# A camera-facing readout can be tiny even though the entire triangle is lit.
# Keep amplitude, white coverage and hidden-pixel counts separate by view.
for view in ('front','side','back'):
    path=root/'a'/f'flurry-{view}-full'/'metrics.json'
    if not path.exists():
        continue
    rows=json.loads(path.read_text())['rows']
    for tier in (0,1,2):
        group=[r for r in rows if 'pulse' in r and r['holding'] and r['charge']==tier]
        levels=[r['pulse']['level'] for r in group]
        peaks=[r['f'] for i,r in enumerate(group) if i+1<len(group) and levels[i]>levels[i+1]
               and (i==0 or levels[i]>levels[i-1])]
        amplitude=[r['pulse']['brightness']-r['pulse']['baseBrightness'] for r in group if r['pulse']['visible']]
        print(view,tier,json.dumps(dict(peaks=peaks,brightnessDelta=[min(amplitude),max(amplitude)] if amplitude else None,
              nearWhite=max(r['pulse']['near']/max(1,r['pulse']['visible']) for r in group),
              hidden=sum(r['pulse']['hidden'] for r in group),leaks=sum(r['pulse']['leak'] for r in group),
              outside=max(r['pulse']['outside'] for r in group))))
