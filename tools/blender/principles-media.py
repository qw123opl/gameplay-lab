"""Compose unretouched game frames, videos and measured joint/trajectory data.
uv run --with pillow python tools/blender/principles-media.py /tmp/assassin-principles-capture
"""
import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

CAP=Path(sys.argv[1]);OUT=Path(__file__).resolve().parents[2]/'docs/assassin-art/styles/blender/12-principles'
FONT='/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
F=ImageFont.truetype(FONT,24);S=ImageFont.truetype(FONT,17)
VARIANTS=['original','v2','v3'];NAMES=['原版','v2 跟隨骨','v3 動作修正']
CUTS={'light':'輕擊一','light2':'輕擊二','finisher':'收尾'}
REPORT={}
def text(im,xy,t,small=False):ImageDraw.Draw(im).text(xy,t,font=S if small else F,fill='#eee9dc')
def crop(im,row,w=180,h=180):
    x,y=row['center'];return im.crop((round(x-w/2),round(y-h*.62),round(x+w/2),round(y+h*.38)))
def norm(v):return math.sqrt(sum(x*x for x in v))
def sub(a,b):return [x-y for x,y in zip(a,b)]
for cut,title in CUTS.items():
    data={v:json.loads((CAP/v/cut/'frames.json').read_text()) for v in VARIANTS}
    rows={v:data[v]['rows'] for v in VARIANTS};REPORT[cut]={}
    for v in VARIANTS:
        rr=rows[v]; active=[r for r in rr if r['action']==cut]; ids=[r['f'] for r in active]
        hip=[r['joints']['DEF-hips'][1] for r in active]
        points=[[r['tip'][0]-r['px'],r['tip'][1],r['tip'][2]-r['pz']] for r in active]
        ds=[sub(b,a) for a,b in zip(points,points[1:])]
        turns=[math.degrees(math.acos(max(-1,min(1,sum(x*y for x,y in zip(a,b))/(norm(a)*norm(b)))))) for a,b in zip(ds,ds[1:]) if norm(a)>.02 and norm(b)>.02]
        REPORT[cut][v]={'gpu':data[v]['gpu'],'errors':data[v]['errors'],'frames':ids,
          'minHipY':min(hip),'maxHipY':max(hip),'maxHipFrameRise':max(b-a for a,b in zip(hip,hip[1:])),
          'hipF26to27':rr[27]['joints']['DEF-hips'][1]-rr[26]['joints']['DEF-hips'][1],
          'tipPathLengthLocal':sum(norm(d) for d in ds),'tipTurningDegreesLocal':sum(turns),'tipTurnsOver90':sum(a>90 for a in turns),
          'maxTipFrameStepLocal':max(map(norm,ds))}
    folder=CAP/'composed'/cut;folder.mkdir(parents=True,exist_ok=True)
    for f in range(72):
        im=Image.new('RGB',(1440,820),'#24282a');text(im,(16,8),title+'　同輸入 60 fps ｜ 前段原速、後段 1/4 慢放')
        for i,v in enumerate(VARIANTS):
            row=rows[v][f];p=row['phase'];phase='待機' if p is None else f'p={p:.3f}'
            text(im,(i*480+12,48),f'{NAMES[i]}　F{f:03d}　{phase}')
            shot=Image.open(CAP/v/cut/f'image-{f:03d}.png');im.paste(shot.resize((480,300),Image.Resampling.LANCZOS),(i*480,88))
            clean=Image.open(CAP/v/cut/f'clean-{f:03d}.png');im.paste(crop(clean,row).resize((360,360),Image.Resampling.NEAREST),(i*480+60,417))
        text(im,(16,790),'上：完整遊戲畫面縮至 1/2　下：暫藏 FX 的同格角色 2× 像素放大；未重畫姿勢',True)
        im.save(folder/f'f{f:03d}.jpg',quality=92)
    # A single key sheet plus every consecutive action frame for direct inspection.
    for kind,frames in [('keys',[12,15,18,21,24,27,30,33]),('frames',list(range(12,36)))]:
        cols=8;bands=math.ceil(len(frames)/cols);sheet=Image.new('RGB',(1440,bands*630+50),'#24282a')
        text(sheet,(12,8),title+' ｜ 每組依序：原版、v2、v3 ｜ 暫藏 FX，保持同格同尺度')
        for j,f in enumerate(frames):
            col=j%cols;band=j//cols
            for i,v in enumerate(VARIANTS):
                row=rows[v][f];xy=(col*180,50+band*630+i*210)
                text(sheet,(xy[0]+4,xy[1]),f'{v} F{f:03d}',True)
                shot=Image.open(CAP/v/cut/f'clean-{f:03d}.png');sheet.paste(crop(shot,row),(xy[0],xy[1]+26))
        sheet.save(OUT/f'{cut}-{kind}.jpg',quality=94)
    # Duplicate the sequence in one graph to keep the frame numbers aligned.
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','60','-i',str(folder/'f%03d.jpg'),
      '-filter_complex','[0:v]split[a][b];[a]setpts=PTS-STARTPTS[x];[b]setpts=4*(PTS-STARTPTS)[y];[x][y]concat=n=2:v=1:a=0[v]',
      '-map','[v]','-r','60','-c:v','libx264','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/f'{cut}-comparison.mp4')],check=True)
    # Store compact raw pose rows, enough to independently recompute metrics.
    (OUT/f'{cut}-frames.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
(OUT/'measurements.json').write_text(json.dumps(REPORT,indent=2)+'\n')
print(json.dumps(REPORT,indent=2))
