"""Compose side-by-side candidate sheets and synchronized complete performances."""
from pathlib import Path
import sys
import subprocess

from PIL import Image, ImageDraw
from compose_ual import PAPER, RED, label

out = Path(__file__).resolve().parents[2]/'docs/assassin-art/styles/blender'
frames = Path(sys.argv[1])/'frames'
for name, title, clips in [
    ('chainhit','奧義連刺',['chainhit','Sword_Attack','Sword_Dash_RM']),
    ('cast','煙幕',['cast','Spell_Simple_Shoot','Farm_PlantSeed'])
]:
    names = [('現用　Punch_Cross' if name=='chainhit' else '現用　OverhandThrow'),*clips[1:]]
    sheet = Image.new('RGB',(8*232+16,3*251+75),PAPER)
    label(ImageDraw.Draw(sheet),16,16,title+'　／　完整動作　·　每列八格',32,True)
    video = []
    for j in range(36):
        board = Image.new('RGB',(1200,422),PAPER)
        label(ImageDraw.Draw(board),16,12,title+'　／　完整區間同步比較',25,True)
        for i,(clip,desc) in enumerate(zip(clips,names)):
            tick=round(10000*j/35)
            with Image.open(frames/f'raw-close-{clip}-{tick:05d}.png') as src:
                pic=src.convert('RGB')
            board.paste(pic.resize((392,348),Image.Resampling.LANCZOS),(i*400+4,72))
            label(ImageDraw.Draw(board),i*400+7,46,desc,18,True,RED)
            if j%5==0:
                x,y=8+(j//5)*232,72+i*251
                sheet.paste(pic.resize((228,203),Image.Resampling.LANCZOS),(x,y+31))
                label(ImageDraw.Draw(sheet),x+3,y+4,desc if j==0 else f'{tick/100:.0f}%',17,True)
        video.append(board.tobytes())
    sheet.save(out/f'alt-{name}.png',optimize=True)
    cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1200x422','-r','24','-i','-',
         '-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(out/f'alt-{name}.mp4')]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    with proc.stdin:
        for _ in range(2):
            for buf in [video[0]]*6+video+[video[-1]]*8: proc.stdin.write(buf)
    if proc.wait(): raise RuntimeError(name)
