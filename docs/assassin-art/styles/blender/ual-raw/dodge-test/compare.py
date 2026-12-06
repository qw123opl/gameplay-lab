"""Assemble the 60 Hz comparison sheets and movies from render_trial.py output."""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
sys.path.insert(0, str(OUT.parents[5] / 'tools/blender'))
from compose_ual import INK, PAPER, RED, label

TITLES = {'A': '甲　全段壓縮', 'B': '乙　預先撲出', 'C': '丙　按下撲出'}
LANCZOS = Image.Resampling.LANCZOS


def caption(i):
    phase = f'起手 {i+7}/6' if i < 0 else f'翻滾 {i+1:02}/15' if i < 15 else f'收勢 {i-14}/6'
    return f'{phase}    {i/60*1000:+.0f} ms'


def sheet(name, frames, height):
    w, h = frames[0].size
    pitch = h+33
    im = Image.new('RGB', (3*(w+6)+6, 84+9*pitch), PAPER)
    draw = ImageDraw.Draw(im)
    label(draw, 12, 10, TITLES[name], 30, True)
    label(draw, 13, 49, f'60 fps　／　站姿 {height} px　／　由左至右逐格　／　每格地磚 1 m', 19)
    for j, pic in enumerate(frames):
        x, y = 6+(j%3)*(w+6), 79+(j//3)*pitch
        im.paste(pic, (x, y))
        label(draw, x+5, y+h+5, caption(j-6), 16, True, RED if 6<=j<21 else INK)
    if height==300:
        size = (2400,round(im.height*2400/im.width))
        im.resize(size,LANCZOS).save(OUT/f'{name}-300.jpg',quality=85,optimize=True)
    else:
        im.save(OUT/f'{name}-{height}.png')


def movie(name, frames, small, repeat):
    tag, speed = ('1x','原速') if repeat==1 else ('quarter','四分之一速')
    base = Image.new('RGB',(1280,720), PAPER)
    draw = ImageDraw.Draw(base)
    label(draw, 24, 22, TITLES[name], 35, True)
    label(draw, 24, 86, f'{speed}　／　60 fps', 25, True, RED)
    label(draw, 24, 142, '遊戲尺寸　90 px　→', 22)
    label(draw, 24, 201, '下圖　同鏡頭放大至 300 px', 20)
    label(draw, 868, 142, '45° 俯視　／　1 m 地磚', 21)
    cmd = ['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720',
           '-r','60','-i','-','-an','-c:v','libx264','-threads','3','-preset','fast',
           '-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/f'{name}-{tag}.mp4')]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    trial = []
    for j, pic in enumerate(frames):
        im = base.copy()
        im.paste(small[j],(448,65))
        im.paste(pic,(0,256))
        label(ImageDraw.Draw(im), 868, 84, caption(j-6), 22, True, RED)
        trial.append(im.tobytes())
    # The per-trial clocks always start at -100 ms. Holds separate the two replays.
    with proc.stdin:
        for _ in range(2):
            for buf, n in [(trial[0],18), *((buf,repeat) for buf in trial), (trial[-1],30)]:
                for _ in range(n):
                    proc.stdin.write(buf)
    if proc.wait():
        raise RuntimeError(cmd[-1])


if __name__=='__main__':
    scratch, name = Path(sys.argv[1]), sys.argv[2]
    frames = [Image.open(scratch/name/f'{j:02}.png').convert('RGB') for j in range(27)]
    small = [f.resize((384,139),LANCZOS) for f in frames]
    for pictures,height in [(small,90),(frames,300)]:
        sheet(name,pictures,height)
    for repeat in (1,4):
        movie(name,frames,small,repeat)
