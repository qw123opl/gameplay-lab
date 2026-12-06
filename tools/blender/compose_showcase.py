"""uv run --with pillow python tools/blender/compose_showcase.py FRAME_DIR"""
from functools import lru_cache
from pathlib import Path
import subprocess
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/assassin-art/styles/blender'
INPUT=ROOT/'docs/assassin-art/character-design/tripo-inputs'
FRAMES=Path(sys.argv[1])
ACTIONS=[
    ('idle','待機'),('run','奔跑'),('dodge','翻滾'),('light','輕擊一'),('light2','輕擊二'),
    ('finisher','四段收尾'),('flurry','六刀亂舞'),('dashstab','滾後突刺'),('backstab','影襲背刺'),
    ('chainhit','奧義連刺'),('cast','煙幕'),('charge','蓄力'),('hurt','受擊')]
BENDS=[('overhead','雙臂過頭'),('forward','雙臂前舉'),('squat','深蹲'),('knee','左膝高抬'),
       ('twist','上身轉 60°'),('nod','低頭 38°'),('lookup','仰頭 35°'),('rest','靜止對照')]
PAPER='#f5f2eb'
INK='#28292c'
MUTED='#636466'
RED='#843d42'
LINE='#c8c4ba'
BG='#d5d5d2'

@lru_cache(None)
def font(size,bold=False):
    return ImageFont.truetype('/System/Library/Fonts/STHeiti '+('Medium' if bold else 'Light')+'.ttc',size)

def label(draw,xy,value,size=20,fill=INK,bold=False):
    draw.text(xy,value,font=font(size,bold),fill=fill,anchor='lt')

def background(size):
    return Image.new('RGB',size,PAPER)

def plate(name):
    with Image.open(FRAMES/(name+'.png')) as src:
        base=Image.new('RGB',src.size,BG)
        base.paste(src,mask=src.getchannel('A'))
        return base

def stills():
    # Three full, aligned two-camera pairs per action.
    tw,th=195,176
    im=background((1420,142+len(ACTIONS)*(th+10)+22))
    d=ImageDraw.Draw(im)
    label(d,(28,24),'闊笠單鞘   動作分解',38,bold=True)
    label(d,(30,79),'各格依序為遊戲俯視與側前平視',19,MUTED)
    for col,name in enumerate(('起勢','中段','收勢')):
        label(d,(206+col*403,109),name,20,RED)
    for row,(action,title) in enumerate(ACTIONS):
        y=142+row*(th+10)
        label(d,(28,y+48),title,26,bold=True)
        label(d,(29,y+88),action,19,MUTED)
        samples={'run':(2,23,39),'idle':(0,24,47),'hurt':(0,9,43),'charge':(0,23,47),
                 'dodge':(4,24,42),'flurry':(4,20,40)}.get(action,(12,21,40))
        for col,idx in enumerate(samples):
            for side,view in enumerate(('game','close')):
                pic=plate(f'{action}-{view}-{idx:02d}').resize((tw,th),Image.Resampling.LANCZOS)
                im.paste(pic,(205+col*403+side*(tw+1),y))
    im.save(OUT/'showcase-sheet.png')
    im=background((1540,128+4*352+18))
    d=ImageDraw.Draw(im)
    label(d,(30,24),'闊笠單鞘   彎曲測試',38,bold=True)
    label(d,(32,82),'同一骨架與鏡距   ／   每組左為正面，右為側面',21,MUTED)
    for i,(pose,title) in enumerate(BENDS):
        x=24+(i%2)*760
        y=128+(i//2)*352
        label(d,(x,y),title,23,bold=True)
        for side,view in enumerate(('front','side')):
            pic=plate('bend-'+pose+'-'+view).resize((343,310),Image.Resampling.LANCZOS)
            im.paste(pic,(x+side*345,y+33))
    im.save(OUT/'bend-test.png')

def width(mask,y,central=False):
    line=mask.crop((0,y,mask.width,y+1))
    pixels=line.tobytes()
    if central:
        x=mask.width//2
        if not pixels[x]:
            raise ValueError('Central garment missing')
        lo=hi=x
        while lo and pixels[lo-1]: lo-=1
        while hi<mask.width-1 and pixels[hi+1]: hi+=1
        return hi-lo+1
    box=line.getbbox()
    return box[2]-box[0]

def overlay():
    im=background((1400,943))
    d=ImageDraw.Draw(im)
    label(d,(30,23),'c1   正背面輪廓疊合',36,bold=True)
    label(d,(32,77),'輸入與身體渲染各佔 50%    ／    紅線為輸入輪廓，藍線為模型輪廓',20,MUTED)
    for i,view in enumerate(('front','back')):
        guide=Image.open(INPUT/(view+'.png')).convert('RGB')
        raw=Image.open(FRAMES/('clean-'+view+'.png')).convert('RGBA')
        ref=guide.convert('L').point(lambda v:255 if v<220 else 0)
        mesh=raw.getchannel('A').point(lambda v:255 if v>127 else 0)
        white=Image.new('RGB',raw.size,'white')
        white.paste(raw,mask=raw.getchannel('A'))
        blend=Image.blend(guide,white,.5)
        for mask,color in [(ref,'#a25447'),(mesh,'#447e94')]:
            border=ImageChops.subtract(mask.filter(ImageFilter.MaxFilter(3)),mask.filter(ImageFilter.MinFilter(3)))
            blend.paste(color,mask=border)
        x=28+i*680
        im.paste(blend.resize((660,660),Image.Resampling.LANCZOS),(x,134))
        label(d,(x,106),('正面','背面')[i],19,RED,True)
        top,bottom=ref.getbbox()[1::2]
        for j,(name,frac,central) in enumerate([('斗笠',.13,False),('肩',.315,False),('腰',.49,True),('下襬',.625,True),('膝',.78,False),('踝',.925,False)]):
            y=round(top+frac*(bottom-top))
            def value(mask):
                if name=='斗笠':
                    return max(width(mask,k) for k in range(top+60,top+155))
                return width(mask,y,central)
            a,b=value(ref),value(mesh)
            print(view,name,a,b,f'{(b/a-1)*100:+.1f}%')
            xx=x+(j%3)*218
            yy=808+(j//3)*43
            label(d,(xx,yy),f'{name}  {a} / {b} px',17)
        label(d,(x,901),'原圖 / 模型，1024 px 原尺寸等比對齊',16,MUTED)
    im.save(OUT/'tripo-input-overlay.png')

def playback(action,frame):
    if action in ('idle','run'):
        return (frame%24)*2,'原速循環'
    if frame<12:
        return 0,'預備'
    if frame<36:
        return (frame-12)*2,'原速   1×'
    if frame<42:
        return 48,'收勢'
    if frame<90:
        return frame-42,'慢放   0.5×'
    index={'dodge':24,'hurt':9,'cast':25,'charge':30}.get(action,21)
    return index,'關鍵格停留'

def video():
    target=OUT/'showcase.mp4'
    ff=subprocess.Popen(['/opt/homebrew/bin/ffmpeg','-hide_banner','-loglevel','error','-y',
        '-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r','24','-i','-','-an',
        '-c:v','libx264','-preset','medium','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(target)],stdin=subprocess.PIPE)
    try:
        for n,(action,title) in enumerate(ACTIONS):
            base=background((1280,720))
            d=ImageDraw.Draw(base)
            label(d,(22,17),title,42,bold=True)
            label(d,(32+int(font(42,True).getlength(title)),26),action,26,MUTED)
            label(d,(1015,26),'闊笠單鞘   ／   c1',23,RED)
            d.line((20,72,1259,72),fill=LINE)
            label(d,(20,86),'遊戲鏡頭   ／   45° 俯視',19)
            label(d,(640,86),'側前方   ／   近景',19)
            cached={}
            for frame in range(120):
                i,speed=playback(action,frame)
                if i not in cached:
                    cached[i]=[plate(f'{action}-{v}-{i:02d}') for v in ('game','close')]
                im=base.copy()
                im.paste(cached[i][0],(16,115))
                im.paste(cached[i][1],(644,115))
                d=ImageDraw.Draw(im)
                label(d,(20,688),speed,19,RED,True)
                label(d,(1118,688),f'{n+1:02d}  /  13',18,MUTED)
                ff.stdin.write(im.tobytes())
    finally:
        ff.stdin.close()
        result=ff.wait()
    if result: raise RuntimeError(f'ffmpeg exited {result}')

if __name__=='__main__':
    stills()
    overlay()
    video()
