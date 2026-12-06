"""Source frames at 24 Hz. The first five timelines belong to commit 35f284d."""
from pathlib import Path

from ual_reel import STRIP

OUT = Path(__file__).resolve().parents[2] / 'docs/assassin-art/styles/blender/ual-raw'
BASELINE = '35f284d:docs/assassin-art/styles/blender/ual-preview/assassin-ual.glb'
FPS = 24
BLEND = 2                    # film frames, rendered by blending the live skeletons
BASE = ('idle', 'run', 'dodge', 'light', 'finisher')
# Library, source actions, source interval, source frames at 30% and 48%.
NEW = {
    'light2': (2, ('Sword_Regular_B', 'Sword_Regular_B_Rec'), (0, 37.6), (3.2, 8)),
    'flurry': (2, ('Sword_Regular_Combo',), (0, 72), (3.2, 39.2)),
    'dashstab': (2, ('Sword_Dash_RM',), (0, 37.6), (4, 9.6)),
    'backstab': (1, ('Sword_Attack',), (0, 36.8), (7.2, 11.2)),
    'chainhit': (1, ('Punch_Cross',), (0, 24), (3.2, 6.4)),
    'cast': (2, ('OverhandThrow',), (0, 32), ()),
    'charge': (1, ('Sword_Idle',), (0, 40), ()),
    'hurt': (1, ('Hit_Chest',), (0, 8), ()),
    'dodge_c': (1, ('Crouch_Fwd_Loop',), (0, 24), ()),
}
NAMES = dict(idle='待機', run='疾跑', dodge='前滾翻', dodge_c='C 前衝閃身',
             light='輕擊一', light2='輕擊二', finisher='收尾', flurry='亂舞',
             dashstab='滾後突刺', backstab='背刺', chainhit='奧義單刺',
             cast='煙幕', charge='蓄力', hurt='受擊')
ORIGINAL = dict(idle=('Idle_Loop',60), run=('Sprint_Loop',16), dodge=('Roll',35.2),
                light=('Sword_Regular_A + Sword_Regular_A_Rec',33.6), finisher=('Sword_Regular_C',48))
SHOTS = []
for name, title in NAMES.items():
    if name in ORIGINAL:
        source, duration = ORIGINAL[name]
    else:
        _, clips, (start, end), _ = NEW[name]
        source, duration = ' + '.join(clips), end-start
    SHOTS.append((name, title, source, duration))


def timeline(name, frames):
    if name in ('idle', 'run', 'charge'):
        return [(round(10000*(i % frames)/frames), '循環') for i in range(96)]
    speeds = (1, .5) if name in ('dodge_c', 'cast', 'hurt') else (1, 1) if name=='dodge' else (1, 1, .5)
    result = []
    for i, speed in enumerate(speeds):
        count = round(frames/speed)
        result.extend((round(j*10000/(count-1)), '半速  0.5×' if speed==.5 else f'原速  1×   ·   {i+1}')
                      for j in range(count))
    return result


def sequences(shots):
    """Overlap clip ends and starts for 2/24 s. Each token describes a live pose."""
    passes=[]
    for name,_,_,duration in shots:
        for tick,speed in timeline(name,duration):
            token=(name,tick)
            if not passes or passes[-1][-1][0]!=name or (tick==0 and speed!='循環'):
                passes.append([])
            passes[-1].append((name,speed,token))
    result=[]
    for seq in passes:
        if result:
            outgoing=result[-BLEND:]
            result=result[:-BLEND]
            for i,((_,_,a),(name,speed,b)) in enumerate(zip(outgoing,seq)):
                result.append((name,speed,(a,b,(i+1)/(BLEND+1))))
            seq=seq[BLEND:]
        result.extend(seq)
    return result


def plate_id(token):
    if isinstance(token[0],str):
        return '%s-%05d'%token
    a,b,w=token
    return f'{plate_id(a)}_{plate_id(b)}_{round(w*100)}'
