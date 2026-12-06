"""Compose the render plates into the raw contact sheets and both review films."""
import argparse
import subprocess
from pathlib import Path

from PIL import Image,ImageDraw
from compose_ual import PAPER, RED, label
from ual_raw_reel import BASE, FPS, OUT, SHOTS, STRIP, plate_id, sequences


def panel(directory,prefix,view,token,size):
    path=directory/f'{prefix}-{view}-{plate_id(token)}.png'
    with Image.open(path) as pic:
        return pic.convert('RGB').resize(size,Image.Resampling.LANCZOS)


def strips(directory):
    target=OUT/'strips'
    target.mkdir(exist_ok=True,parents=True)
    for name,zh,source,_ in SHOTS:
        sheet=Image.new('RGB',(1690,1720),PAPER)
        draw=ImageDraw.Draw(sheet)
        label(draw,18,20,zh+'  /  '+name,37,True)
        label(draw,18,72,source+'     ·     側前方   ／   等間隔取樣',22,color=RED)
        for j,tick in enumerate(STRIP):
            x,y=16+j%4*416,108+j//4*401
            sheet.paste(panel(directory,'raw','close',(name,tick),(410,365)),(x,y))
            label(draw,x+6,y+370,f'{j+1:02d}    {tick/100:.1f}%',16)
        sheet.save(target/f'{name}.png')


def film(directory,compare):
    shots=[next(s for s in SHOTS if s[0]==k) for k in BASE] if compare else SHOTS
    path=OUT/('compare-35f284d.mp4' if compare else 'showcase-raw.mp4')
    ff=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo',
        '-pix_fmt','rgb24','-s','1280x720','-r',str(FPS),'-i','-','-an','-c:v','libx264',
        '-preset','medium','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',str(path)],stdin=subprocess.PIPE)
    headers={}
    for name,zh,source,_ in shots:
        base=Image.new('RGB',(1280,720),PAPER)
        d=ImageDraw.Draw(base)
        label(d,18,19,zh+'   '+name,36,True)
        label(d,436,30,source,25,color=RED)
        d.line((18,74,1262,74),fill='#bdbab3')
        label(d,18,86,'35f284d   ／   側前方' if compare else '遊戲鏡頭   ／   45° 俯視')
        label(d,644,86,'原樣使用版   ／   側前方' if compare else '側前方   ／   近景')
        label(d,943,686,'Quaternius   ·   CC0   ／   c1')
        headers[name]=base
    try:
        for name,speed,token in sequences(shots):
            frame=headers[name].copy()
            sources=(('old','close'),('raw','close')) if compare else (('raw','game'),('raw','close'))
            for x,(prefix,view) in zip((16,644),sources):
                frame.paste(panel(directory,prefix,view,token,(620,552)),(x,115))
            label(ImageDraw.Draw(frame),18,685,'交叉淡入' if isinstance(token[0],tuple) else speed,20,True,RED)
            ff.stdin.write(frame.tobytes())
    finally:
        ff.stdin.close()
        if ff.wait():raise RuntimeError(f'Encoding {path.name} failed')


if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('directory',type=Path)
    args.add_argument('--strips-only',action='store_true')
    opts=args.parse_args()
    strips(opts.directory)
    if not opts.strips_only:
        film(opts.directory,False)
        film(opts.directory,True)
