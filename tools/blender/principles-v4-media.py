"""Unretouched, same-scale game frames; also supports a single baseline preview.
uv run --with pillow python tools/blender/principles-v4-media.py CAPTURE OUTPUT [inkhat]
"""
import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

CAP, OUT = map(Path, sys.argv[1:3])
STILLS = '--stills' in sys.argv
VARIANTS = [v for v in sys.argv[3:] if v != '--stills'] or ['inkhat', 'inkhat_v4']
OUT.mkdir(parents=True, exist_ok=True)
FONT = '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
F = ImageFont.truetype(FONT, 22)
S = ImageFont.truetype(FONT, 16)
CUTS = {'run': ('疾跑', list(range(24, 48))),
        'dodge': ('翻滾', list(range(12, 36))),
        'flurry': ('亂舞', list(range(72, 104))),
        'light2': ('輕擊二', list(range(12, 36)))}

def text(im, xy, value, small=False):
    ImageDraw.Draw(im).text(xy, value, font=S if small else F, fill='#eee9dc')

def crop(im, row):
    x, y = row['center']
    return im.crop((round(x-90), round(y-112), round(x+90), round(y+68)))

def norm(v): return math.sqrt(sum(x*x for x in v))
def sub(a, b): return [x-y for x,y in zip(a,b)]

report = {}
for cut, (title, frames) in CUTS.items():
    data = {v: json.loads((CAP/v/cut/'frames.json').read_text()) for v in VARIANTS}
    rows = {v: d['rows'] for v, d in data.items()}
    report[cut] = {}
    for v in VARIANTS:
        active = [r for r in rows[v] if r['action'] == cut]
        hips = [r['joints']['DEF-hips'][1] for r in active]
        points = [[r['tip'][0]-r['px'],r['tip'][1],r['tip'][2]-r['pz']] for r in active]
        ds = [sub(b,a) for a,b in zip(points,points[1:])]
        turns = [(active[i+1]['f'], math.degrees(math.acos(max(-1,min(1,sum(x*y for x,y in zip(a,b))/(norm(a)*norm(b)))))))
                 for i,(a,b) in enumerate(zip(ds,ds[1:])) if norm(a)>.02 and norm(b)>.02]
        report[cut][v] = {'gpu': data[v]['gpu'], 'errors': data[v]['errors'],
            'activeFrames':[r['f'] for r in active], 'minHipY':min(hips), 'maxHipY':max(hips),
            'maxHipFrameRise':max(b-a for a,b in zip(hips,hips[1:])),
            'tipPathLengthLocal':sum(norm(d) for d in ds),
            'tipTurnsOver90':sum(a>90 for _,a in turns),
            'tipTurnFramesOver90':[f for f,a in turns if a>90],
            'tipTurningDegreesLocal':sum(a for _,a in turns),
            'maxTipFrameStepLocal':max(map(norm,ds))}
    n = len(VARIANTS)
    sheets=[('keys',frames[::max(1,len(frames)//8)][:8]),('frames',frames)]
    if cut=='run':
        sheets += [(f'seq-{start:03d}-{min(start+23,123):03d}',list(range(start,min(start+24,124)))) for start in range(12,124,24)]
    if cut=='flurry':sheets += [('recover',list(range(96,120)))]
    for kind, ff in sheets:
        bands = math.ceil(len(ff)/8)
        sheet = Image.new('RGB',(1440,bands*210*n+50),'#24282a')
        text(sheet,(12,8),title+' ｜ 每組由上到下：'+' / '.join(VARIANTS)+' ｜ 同格同尺度，暫藏 FX')
        for j,f in enumerate(ff):
            for i,v in enumerate(VARIANTS):
                xy=(j%8*180,50+(j//8*n+i)*210)
                text(sheet,(xy[0]+4,xy[1]),f'{v} F{f:03d}',True)
                sheet.paste(crop(Image.open(CAP/v/cut/f'clean-{f:03d}.png'),rows[v][f]),(xy[0],xy[1]+26))
        sheet.save(OUT/f'{cut}-{kind}.jpg',quality=94)
    if n>1 and not STILLS:
        folder=CAP/'composed'/cut;folder.mkdir(parents=True,exist_ok=True)
        for f in range(len(rows[VARIANTS[0]])):
            im=Image.new('RGB',(480*n,820),'#24282a')
            text(im,(16,8),title+' ｜ 同輸入 60 Hz，原速後接 1/4 慢放')
            for i,v in enumerate(VARIANTS):
                row=rows[v][f]; p=row['phase']
                phase=row['action'] if p is None else f"{row['action']} p={p:.3f}"
                text(im,(i*480+12,48),f'{v} F{f:03d}  {phase}',True)
                im.paste(Image.open(CAP/v/cut/f'image-{f:03d}.png').resize((480,300),Image.Resampling.LANCZOS),(i*480,88))
                clean=Image.open(CAP/v/cut/f'clean-{f:03d}.png')
                im.paste(crop(clean,row).resize((360,360),Image.Resampling.NEAREST),(i*480+60,417))
            text(im,(16,790),'上：完整畫面 1/2 ｜ 下：同格角色 2 倍像素放大，暫藏 FX，未重畫',True)
            im.save(folder/f'f{f:03d}.jpg',quality=92)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','60','-i',str(folder/'f%03d.jpg'),
          '-filter_complex','[0:v]split[a][b];[a]setpts=PTS-STARTPTS[x];[b]setpts=4*(PTS-STARTPTS)[y];[x][y]concat=n=2:v=1:a=0[v]',
          '-map','[v]','-r','60','-c:v','libx264','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/f'{cut}-comparison.mp4')],check=True)
    (OUT/f'{cut}-frames.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
(OUT/'measurements.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
