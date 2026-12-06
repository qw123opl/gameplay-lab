"""Compose rendered c1 frames with Pillow, and encode the review copy with ffmpeg."""
import argparse
import subprocess
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from ual_reel import OUT, SHOTS, STRIP, FILM_FPS, timeline

PAPER='#f4f1e9'
INK='#252a28'
RED='#863e3d'
def label(d,x,y,text,size=19,bold=False,color=INK):
    d.text((x,y),text,font=font(size,bold),fill=color,anchor='lt')

@lru_cache(None)
def font(size,bold):
    return ImageFont.truetype('/System/Library/Fonts/STHeiti '+('Medium' if bold else 'Light')+'.ttc',size)

def read(directory,name,view,i):
    with Image.open(directory/f'{name}-{view}-{i:05}.png') as src:
        return src.convert('RGB')

def strips(directory):
    dest=OUT/'strips'
    dest.mkdir(parents=True,exist_ok=True)
    for name,zh,source,_ in SHOTS:
        width,height=410,365
        im=Image.new('RGB',(4*width+50,4*(height+36)+116),PAPER)
        d=ImageDraw.Draw(im)
        label(d,18,20,zh+'  /  '+name,37,True)
        label(d,18,72,source+'     ·     側前方   ／   等間隔取樣',22,color=RED)
        for j,i in enumerate(STRIP):
            x=16+j%4*(width+6)
            y=108+j//4*(height+36)
            pic=read(directory,name,'close',i)
            im.paste(pic.resize((width,height),Image.Resampling.LANCZOS),(x,y))
            label(d,x+6,y+height+5,f'{j+1:02d}    {i/100:.1f}%',16)
        im.save(dest/(name+'.png'))

def dodge_comparison(directory):
    width,height=410,365
    canvas=Image.new('RGB',(2*width+46,4*(height+30)+95),PAPER)
    draw=ImageDraw.Draw(canvas)
    label(draw,16,14,'閃避比較   ／   0.24 秒',31,True)
    for col,(name,title) in enumerate([('dodge','A 前滾翻'),('dodge_c','C 前衝閃身')]):
        x=16+col*(width+14)
        label(draw,x,62,title,21,True,RED)
        for row,index in enumerate([3,5,8,11]):
            tick=STRIP[index]
            y=94+row*(height+30)
            canvas.paste(read(directory,name,'close',tick).resize((width,height),Image.Resampling.LANCZOS),(x,y))
            label(draw,x+4,y+height+3,f'{tick/100:.1f}%   ·   {tick*0.024:.0f} ms',16)
    canvas.save(OUT/'dodge-compare.png')


def movie(directory):
    ff=subprocess.Popen(['/opt/homebrew/bin/ffmpeg','-hide_banner','-loglevel','error','-y',
        '-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r',str(FILM_FPS),'-i','-','-an',
        '-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/'showcase-ual.mp4')],stdin=subprocess.PIPE)
    try:
        for name,zh,source,duration in SHOTS:
            base=Image.new('RGB',(1280,720),PAPER)
            d=ImageDraw.Draw(base)
            label(d,18,19,zh+'   '+name,36,True)
            label(d,436,30,source,25,color=RED)
            d.line((18,74,1262,74),fill='#bdbab3')
            label(d,18,86,'遊戲鏡頭   ／   45° 俯視')
            label(d,644,86,'側前方   ／   近景')
            label(d,943,686,'Quaternius   ·   CC0   ／   c1')
            for i,speed in timeline(name,duration):
                im=base.copy()
                for x,view in [(16,'game'),(644,'close')]:
                    im.paste(read(directory,name,view,i).resize((620,552),Image.Resampling.LANCZOS),(x,115))
                label(ImageDraw.Draw(im),18,685,speed,20,True,RED)
                ff.stdin.write(im.tobytes())
    finally:
        ff.stdin.close()
        if ff.wait():raise RuntimeError('ffmpeg failed')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path)
    parser.add_argument('--strips-only',action='store_true')
    args=parser.parse_args()
    strips(args.directory)
    dodge_comparison(args.directory)
    if not args.strips_only:movie(args.directory)
