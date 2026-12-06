"""Make FX03 comparison media from basic-baseline.cjs captures (macOS, Pillow and ffmpeg)."""
import argparse
import io
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('old', type=Path)
parser.add_argument('new', type=Path)
parser.add_argument('tasks', nargs='*')
parser.add_argument('--round-two', type=Path, required=True)
parser.add_argument('--second', type=Path, required=True)
parser.add_argument('--parts', type=Path)
parser.add_argument('--recommend', type=int, choices=(1,2), default=1)
args = parser.parse_args()
old, new = args.old, args.new
out = Path(__file__).resolve().parents[2] / 'docs/assassin-art/styles/blender/fx03'
out.mkdir(exist_ok=True)
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 19)
small = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 15)
paper = '#202524'
versions=[(old,'舊版'),(args.round_two,'第二輪・膠帶'),(new,'半月一・舊畫法貼刀'),(args.second,'半月二・刀身掃面')]
candidates=versions[2:]


def rows(root, name):
    return json.loads((root/name/'metrics.json').read_text())


def frame(root, name, n):
    with Image.open(root/name/f'f{n+18:04d}.jpg') as img:
        return img.convert('RGB')


def film(file, scenes, panels):
    multi=len(panels)>1
    cw,ch=(480,335) if multi else (960,600)
    width,height=cw*len(panels),ch+33
    height+=height%2
    command=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','60',
             '-c:v','mjpeg','-i','-','-an','-c:v','libx264','-crf','21','-preset','fast',
             '-pix_fmt','yuv420p','-movflags','+faststart',str(out/file)]
    with subprocess.Popen(command,stdin=subprocess.PIPE) as encoder:
        for name,label,last,speeds,solo in scenes:
            reference=rows(new,name)['rows']
            for repeats in speeds:
                for n in range(-12,last+1):
                    board=Image.new('RGB',(width,height),paper)
                    d=ImageDraw.Draw(board)
                    for i,(root,title) in enumerate([solo] if solo else panels):
                        im=frame(root,name,n)
                        if multi:
                            cx,cy=reference[n+18]['center']
                            left=min(960-cw,max(0,cx-cw//2+32))
                            top=min(600-ch,max(0,cy-ch//2))
                            im=im.crop((left,top,left+cw,top+ch))
                        board.paste(im,(i*cw,0))
                        speed='原速' if repeats==1 else '四分之一速'
                        d.text((i*cw+8,ch+3),f'{title}　{label}　{speed}　{n:03d}',font=font,fill='white')
                    data=io.BytesIO()
                    board.save(data,'JPEG',quality=95)
                    for _ in range(repeats):
                        encoder.stdin.write(data.getvalue())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError(file)


def sheets():
    data = rows(new,'light-hit')
    for stage,cast in enumerate(data['casts'],1):
        band=238*len(versions)
        board=Image.new('RGB',(4*646,4*band),paper)
        draw=ImageDraw.Draw(board)
        for j in range(16):
            n=cast['f']+j
            r=data['rows'][n+18]
            hx,hy=r['center']
            tx,ty=r['screen']
            cx,cy=round(.8*hx+.2*tx),round(.7*hy+.3*ty)
            x,y=j%4*646,j//4*band
            for root,label in versions:
                im=frame(root,'light-hit',n)
                # Context includes the full target. Native 162 x 110 hand inset is shown at 2x.
                box=(hx-152,hy-106,hx+164,hy+114)
                board.paste(im.crop(box),(x,y+18))
                close=im.crop((cx-81,cy-55,cx+81,cy+55)).resize((324,220),Image.Resampling.NEAREST)
                board.paste(close,(x+318,y+18))
                draw.text((x+4,y-2),f'{n:03d}　{label}',font=small,fill='white')
                draw.text((x+322,y-2),'手與刀尖　2×',font=small,fill='white')
                y+=238
        board.save(out/f'light-{stage}-frames.jpg',quality=88,optimize=True)


def backgrounds():
    names=[('light-whiff','亮沙地'),('light-rage','殺機'),('light-night','幽冥鬼火')]
    n=7
    board=Image.new('RGB',(3*460,2*290),paper)
    d=ImageDraw.Draw(board)
    for i,(root,version) in enumerate(candidates):
        for j,(name,title) in enumerate(names):
            hx,hy=rows(root,name)['rows'][n+18]['center']
            im=frame(root,name,n)
            x,y=j*460,i*290
            d.text((x+8,y+4),f'{version}　{title}　{n:03d}',font=font,fill='white')
            board.paste(im.crop((hx-114,hy-65,hx+114,hy+63)).resize((456,256),Image.Resampling.NEAREST),(x,y+32))
    board.save(out/'light-on-backgrounds.jpg',quality=95)


def old_parts():
    items=[('complete','舊版合成'),('geometry','三條幾何帶合成・敵前紅黑月牙'),
           ('fan','通用武器曲線寬拖尾・灰扇'),('base','月牙・墨色主帶'),
           ('vermilion','月牙・朱紅細帶'),('edge','月牙・灰綠細邊'),
           ('sparks','放射火花'),('rings','第四段地面圓環'),
           ('contact','敵人受擊圓環'),('dust','地面塵粒'),
           ('backarc','敵人背刺方位提示'),('flash','白身受擊材質')]
    w,h=660,420
    board=Image.new('RGB',(w*3,h*4),paper)
    d=ImageDraw.Draw(board)
    for i,(key,label) in enumerate(items):
        x,y=i%3*w,i//3*h
        d.text((x+8,y+3),f'105　{label}　2×',font=font,fill='white')
        im=Image.open(args.parts/'light-hit'/f'{key}.png')
        board.paste(im.crop((409,160,737,352)).resize((656,384),Image.Resampling.NEAREST),(x,y+31))
    board.save(out/'light-old-parts.jpg',quality=95,optimize=True)


tasks=args.tasks or ['pair','sheets','versus','twenty','backgrounds','parts']
if 'parts' in tasks:
    if args.parts is None:
        parser.error('parts requires --parts with the isolated old captures')
    old_parts()
if 'backgrounds' in tasks:
    backgrounds()
if 'sheets' in tasks:
    sheets()
if 'pair' in tasks:
    film('light-r3.mp4',[(n,l,e,(1,4),None) for n,l,e in [
        ('light-hit','四段命中單敵',153),('light-whiff','四段空揮',104),('light-group','四段命中三敵',172)
    ]],versions)
if 'versus' in tasks:
    film('light-vs-shadow.mp4',[('light-versus','四段普攻 → 影襲擊殺',218,(1,4),None)],[candidates[args.recommend-1]])
if 'twenty' in tasks:
    scenes=[]
    for root,title in candidates:
        data=rows(root,'light-twenty')
        assert len(data['casts'])==20
        last=max(r['f'] for r in data['rows'] if r['move'] or r['area'])+8
        scenes.append(('light-twenty','對敵群連打二十下',last,(1,),(root,title)))
    film('light-twenty.mp4',scenes,[candidates[0]])
