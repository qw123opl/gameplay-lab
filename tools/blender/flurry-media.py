"""Render FX05 evidence from basic-baseline captures. Use old and a for combat, charge and framing for the three blade views."""
import argparse
import json
import subprocess
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('captures', type=Path)
parser.add_argument('parts', choices=['sheets', 'films', 'ten', 'charge'], nargs='+')
args = parser.parse_args()
root = args.captures
out = Path(__file__).resolve().parents[2] / 'docs/assassin-art/styles/blender/fx05'
out.mkdir(exist_ok=True)
font_file = '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
normal, small = [ImageFont.truetype(font_file, n) for n in (19, 16)]
paper, pale, accent = '#222629', '#f1eee8', '#ffd19b'
names = {'old':'舊版', 'a':'定稿', 'refs':''}

@lru_cache()
def metrics(mode, scene):
    folder = root / mode / scene
    film = folder / 'film.json'
    return json.loads((film if film.exists() else folder / 'metrics.json').read_text())

@lru_cache()
def blade_centres(scene):
    data=json.loads((root/'framing'/scene/'tips.json').read_text())
    return {r['f']:tuple(sum(pair)/2 for pair in zip(*r['blades'])) for r in data['rows']}

def frame(mode, scene, f):
    with Image.open(root / mode / scene / f'f{f+18:04d}.jpg') as im:
        return im.convert('RGB')

def crop(im, center, w, h):
    x = max(0, min(im.width-w, round(center[0]-w/2)))
    y = max(0, min(im.height-h, round(center[1]-h/2)))
    return im.crop((x,y,x+w,y+h))

def label(board, xy, msg, colour=pale, font=small):
    ImageDraw.Draw(board).text(xy, msg, fill=colour, font=font)

def hits(scene):
    return sorted({h['f'] for h in metrics('a',scene)['hits'] if h['n']=='flurry'})

def sheet(mode):
    scene='flurry-full'
    beats=hits(scene)
    frames=list(range(60,90))+[f for f in beats if f>=90]
    w,h=410,248
    board=Image.new('RGB',(5*w,44+7*h),paper)
    label(board,(10,7),f'{names[mode]}　滿蓄放開 F060 起連續 30 格 ／ 末列補第五、六下　　上：原尺寸　下：敵人 2×',font=normal)
    for i,f in enumerate(frames):
        x,y=(i%5)*w,44+(i//5)*h
        r=metrics(mode,scene)['rows'][f+18];im=frame(mode,scene,f)
        center=r['center'];enemy=r['enemyScreen']
        board.paste(crop(im,((center[0]+enemy[0])/2,center[1]),w-4,114),(x,y))
        board.paste(crop(im,enemy,(w-4)//2,53).resize((w-4,106),Image.Resampling.NEAREST),(x,y+115))
        tag='　命中 '+str(beats.index(f)+1) if f in beats else ''
        label(board,(x+5,y+220),f'F{f:03d}　放開 +{f-60:02d}{tag}',accent if tag else pale)
    board.save(out/'flurry-frames.jpg',quality=81,optimize=True)

def contact(file, modes, shots, cols, title, width, crop_size, target):
    # Each cell has the original pixel scale and an integer 2× magnification.
    cw,ch=crop_size
    charge=target=='center'
    real_h=128 if charge else ch
    tile_h=2*ch+real_h+29
    board=Image.new('RGB',(cols*width,36+((len(shots)+cols-1)//cols)*len(modes)*tile_h),paper)
    label(board,(8,3),title,font=normal)
    for i,(scene,f,desc) in enumerate(shots):
        for j,mode in enumerate(modes):
            x=i%cols*width
            y=36+(i//cols*len(modes)+j)*tile_h
            im=frame(mode,scene,f);row=next(r for r in metrics(mode,scene)['rows'] if r['f']==f)
            center=row[target]
            close=row['screen'] if charge else center
            board.paste(crop(im,close,cw,ch).resize((cw*2,ch*2),Image.Resampling.NEAREST),(x+(width-cw*2)//2,y))
            board.paste(crop(im,center,width-2,real_h),(x+1,y+ch*2))
            label(board,(x+3,y+2*ch+real_h),f'{names[mode]}　{desc}　F{f:03}')
    board.save(out/file,quality=82,optimize=True)

def charge_sheets():
    scene='flurry-side-full'
    board=Image.new('RGB',(4*300,36+8*150),paper)
    label(board,(9,5),'側身按住 J　每三格一張，遊戲實際大小',font=normal)
    for i,f in enumerate(range(0,91,3)):
        x=(i%4)*300;y=36+(i//4)*150
        center=metrics('charge',scene)['rows'][f+18]['center']
        board.paste(crop(frame('charge',scene,f),center,298,124),(x,y+22))
        label(board,(x+4,y),f'F{f:03}')
    board.save(out/'charge-frames.jpg',quality=88,optimize=True)

    faces=[('front','正面'),('side','側面'),('back','背面')]
    board=Image.new('RGB',(3*448,916),paper)
    label(board,(8,5),'蓄力峰值 F053　兩把匕首到達滿蓄的當格',font=normal)
    for i,(d,title) in enumerate(faces):
        scene=f'flurry-{d}-full'
        x=i*448
        center=blade_centres(scene)[53]
        img=crop(frame('charge',scene,53),center,110,86).resize((440,344),Image.Resampling.NEAREST)
        board.paste(img,(x,36))
        label(board,(x+5,380),f'{title}　雙刀 4×',accent)
        f={'front':42,'side':59,'back':64}[d]
        measured=next(r for r in metrics('charge',scene)['rows'] if r['f']==f)['pulse']
        points=measured['hiddenXY']
        center=tuple(sum(p[k] for p in points)/len(points) for k in (0,1))
        im=frame('charge',scene,f)
        board.paste(crop(im,metrics('charge',scene)['rows'][f+18]['center'],440,120),(x,418))
        for j in range(2):
            if j:
                pen=ImageDraw.Draw(im)
                for xy in points:pen.point(tuple(xy),fill='#00ebe3')
            board.paste(crop(im,center,36,26).resize((216,156),Image.Resampling.NEAREST),(x+j*220,566))
        label(board,(x+4,539),f'F{f:03}　上為原尺寸　下為 6× 與遮擋遮罩')
        label(board,(x+4,723),f'青色為被擋刀身　{len(points)} px　穿透 {measured["leak"]} px')
        label(board,(x+4,751),'到滿蓄的刀尖　F053–056　8×')
        for k in range(4):
            f=53+k
            row=next(r for r in metrics('charge',scene)['rows'] if r['f']==f)
            # The front view hides the primary hand behind the hat.
            tip=row['pulse']['tips'][1 if d=='front' else 0]
            close=crop(frame('charge',scene,f),(tip[0],600-tip[1]),13,13)
            board.paste(close.resize((104,104),Image.Resampling.NEAREST),(x+110*k,781))
            label(board,(x+110*k+4,887),f'F{f:03}')
    board.save(out/'charge-side.jpg',quality=91,optimize=True)

def charge_film():
    w,h=560,296
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}',
         '-r','60','-i','-','-an','-c:v','libx264','-preset','slow','-crf','18','-maxrate','1850k','-bufsize','2600k','-pix_fmt','yuv420p',
         '-movflags','+faststart',str(out/'charge.mp4')]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        for face,title in [('front','正面'),('side','側面'),('back','背面')]:
            for tier,word,last in [('half','半蓄',30),('full','滿蓄',90)]:
                scene=f'flurry-{face}-{tier}'
                for repeat,speed in [(1,'原速'),(4,'¼ 速')]:
                    for f in range(last+2):
                        board=Image.new('RGB',(w,h),paper)
                        im=frame('charge',scene,f)
                        center=metrics('charge',scene)['rows'][f+18]['center']
                        board.paste(crop(im,center,200,240),(0,29))
                        tile=crop(im,blade_centres(scene)[f],120,80).resize((360,240),Image.Resampling.NEAREST)
                        board.paste(tile,(200,29))
                        label(board,(6,2),'實際大小',accent)
                        label(board,(206,2),'雙刀 3×',accent)
                        label(board,(7,270),f'{title}　{word}　{speed}　F{f:03d}')
                        data=board.tobytes()
                        for _ in range(repeat):enc.stdin.write(data)
        enc.stdin.close()
        if enc.wait():raise RuntimeError('charge.mp4')

def scar_sheets():
    scene='flurry-full'
    seq=hits(scene)
    contact('flurry-scars.jpg',['a'],[(scene,f,'命中' if f in seq else '末刀後') for f in seq+[seq[-1]+1]],7,
            '六次命中與尾刀後一格　每格上方 2×，下方遊戲大小',284,(140,96),'enemyScreen')

def sixth_sheet():
    scene='flurry-full';beat=hits(scene)[-1]
    w,h=228,221
    board=Image.new('RGB',(9*w,3*h+35),paper)
    label(board,(8,4),'第六下前兩格至地面墨痕消失　每排由左至右　／　上：原尺寸，下：2× 命中處與地面留墨',font=normal)
    mode='a'
    for i,f in enumerate(range(beat-2,beat+25)):
        x=(i%9)*w;y=35+(i//9)*h
        r=metrics(mode,scene)['rows'][f+18];im=frame(mode,scene,f)
        ex,ey=r['enemyScreen']
        board.paste(crop(im,(ex-35,ey+12),w-2,90),(x,y))
        # The grounded stroke stays at the impact site as the target recoils.
        origin=metrics(mode,scene)['rows'][beat+18]['enemyScreen']
        board.paste(crop(im,(origin[0]+29,origin[1]+39),(w-2)//2,52).resize((w-2,104),Image.Resampling.NEAREST),(x,y+90))
        label(board,(x+3,y+194),f'{names[mode]}　F{f:03d}　{f-beat:+d}',accent if f==beat else pale)
    board.save(out/'flurry-sixth.jpg',quality=79,optimize=True)

def encode(file, width, height, segments, rate):
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{width}x{height}',
         '-r','60','-i','-','-an','-c:v','libx264','-preset','fast','-crf','21','-maxrate',rate,
         '-bufsize',rate,'-pix_fmt','yuv420p','-movflags','+faststart',str(out/file)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        for scene, modes, frames, speeds, title in segments:
            for repeat in speeds:
                for f in frames:
                    board=Image.new('RGB',(width,height),paper)
                    for i,mode in enumerate(modes):
                        col=width//len(modes)
                        im=frame(mode,scene,f)
                        r=metrics(mode,scene)['rows'][f+18]
                        if scene=='flurry-ten':
                            tile=im.resize((col,height-36),Image.Resampling.LANCZOS)
                        else:
                            hero=r['center'];center=(hero[0]+56,hero[1]+5)
                            tile=crop(im,center,col,height-35)
                        board.paste(tile,(i*col,0))
                        speed='原速' if repeat==1 else '¼ 速'
                        count=f'　{max(0,f)//134+1}/10' if scene=='flurry-ten' else ''
                        label(board,(i*col+7,height-31),f'{names[mode]}　{title}{count}　{speed}　F{f:03d}',font=normal)
                    raw=board.tobytes()
                    for _ in range(repeat):
                        enc.stdin.write(raw)
        enc.stdin.close()
        if enc.wait():
            raise RuntimeError(file)

if 'sheets' in args.parts:
    sheet('a')
    scar_sheets()
    sixth_sheet()
if 'films' in args.parts:
    comparison=[(s,['old','a'],range(-10,end+1),[1,4],title) for s,end,title in
                [('flurry-half',118,'半蓄'),('flurry-full',148,'滿蓄'),('flurry-group',148,'敵群')]]
    encode('flurry.mp4',1200,300,comparison,'1250k')
    encode('flurry-vs-others.mp4',820,480,[
        ('light-hit',['refs'],range(-10,136),[1],'普攻四段'),
        ('flurry-full',['a'],range(-10,147),[1],'滿蓄亂舞'),
        ('ref-shadow-kill',['refs'],range(-10,83),[1],'影襲擊殺')],'2600k')
if 'ten' in args.parts:
    encode('flurry-ten.mp4',960,636,[('flurry-ten',['a'],range(-6,1330),[1],'連放')],'2100k')

if 'charge' in args.parts:
    charge_sheets()
    charge_film()
