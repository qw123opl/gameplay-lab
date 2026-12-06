"""Compose true game frames into comparisons; no generated/repainted imagery.
uv run --with pillow python tools/blender/follow-bones-media.py /tmp/assassin-follow-capture
"""
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

CAPTURE = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2]/'docs/assassin-art/styles/blender/follow-bones'
FONT = '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
normal, small = [ImageFont.truetype(FONT, n) for n in (24, 18)]
names = {'run':'疾跑、轉向、急停', 'dodge':'翻滾', 'flurry':'蓄力亂舞'}
paper, ink, accent = '#222629', '#f1eee8', '#ffd19b'


def crop(im, center, w, h):
    x = round(center[0]-w/2)
    y = round(center[1]-h/2)
    return im.crop((x,y,x+w,y+h))


def text(board, xy, label, large=False, colour=ink):
    ImageDraw.Draw(board).text(xy,label,font=normal if large else small,fill=colour)


for cut, title in names.items():
    frames = CAPTURE/'composed'/cut
    frames.mkdir(parents=True, exist_ok=True)
    data = {v:json.loads((CAPTURE/v/cut/'frames.json').read_text())['rows'] for v in ['original','v2']}
    for f in range(len(data['v2'])):
        board = Image.new('RGB',(1280,800),paper)
        text(board,(16,10),title+'　同輸入 60 fps　前段原速／後段 1/4 慢放',True)
        for j, variant in enumerate(['original','v2']):
            row = data[variant][f]
            im = Image.open(CAPTURE/variant/cut/f'f{f:03}.png').convert('RGB')
            x=j*640
            text(board,(x+16,45),'原版 · 配件剛性跟隨' if j==0 else 'v2 · 配件彈簧跟隨',True,accent)
            board.paste(im.resize((640,400),Image.Resampling.LANCZOS),(x,80))
            board.paste(crop(im,row['center'],280,120).resize((560,240),Image.Resampling.NEAREST),(x+40,510))
            angle=0 if not row['follow'] else row['follow'][0]['angle']*180/3.141592653589793
            text(board,(x+16,760),f'F{f:03}　角色區域 2×　斗笠相對角度 {angle:.2f}°')
        board.save(frames/f'f{f:03}.png')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','60','-i',str(frames/'f%03d.png'),
                    '-filter_complex','[0:v]split=2[a][b];[a]setpts=PTS-STARTPTS[fast];[b]setpts=4*(PTS-STARTPTS)[slow];[fast][slow]concat=n=2:v=1:a=0[out]',
                    '-map','[out]','-r','60','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/f'{cut}-comparison.mp4')],check=True)
    start = {'run':35,'dodge':16,'flurry':75}[cut]
    sheet = Image.new('RGB',(1440,1520),paper)
    text(sheet,(12,8),title+' · 連續 24 格（60 fps）· 每格上原版、下 v2 · 2× 最近鄰放大',True)
    for k,f in enumerate(range(start,start+24)):
        x=(k%6)*240;y=52+(k//6)*366
        for j,v in enumerate(['original','v2']):
            row=data[v][f];cx,cy=row['center']
            im=Image.open(CAPTURE/v/cut/f'f{f:03}.png').convert('RGB')
            sheet.paste(crop(im,(cx,cy-20),120,76).resize((240,152),Image.Resampling.NEAREST),(x,y+j*176+22))
            angle=0 if not row['follow'] else row['follow'][0]['angle']*180/3.141592653589793
            text(sheet,(x+4,y+j*176),f'F{f:03} {v}　{angle:.2f}°',colour=accent)
    sheet.save(OUT/f'{cut}-frames.jpg',quality=90)
    print(cut,'complete')
