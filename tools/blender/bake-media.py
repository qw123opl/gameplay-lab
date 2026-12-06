"""Assemble actual game frames; no retouching, lighting changes or per-view scaling.

uv run --no-project --with pillow tools/blender/bake-media.py /tmp/assassin-bake-captures
"""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

scratch = Path(sys.argv[1])
out = Path(__file__).resolve().parents[2]/'docs/assassin-art/styles/blender/bake'
variants = ['original', 'baked']
names = {'original': '原版', 'baked': 'Blender 烘焙'}
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 18)
small = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 15)
directions = ['東', '東南', '南', '西南', '西', '西北', '北', '東北']
paper = '#202629'


def text(im, xy, value, size=font):
    ImageDraw.Draw(im).text(xy, value, font=size, fill='#f4f1e7')


def crop(im, center, width, height):
    x = max(0, min(im.width-width, round(center[0]*960-width/2)))
    y = max(0, min(im.height-height, round(center[1]*600-height/2)))
    return im.crop((x, y, x+width, y+height))


probes = {v: json.loads((scratch/v/'probe.json').read_text()) for v in variants}
frames = {v: json.loads((scratch/v/'frames.json').read_text()) for v in variants}
for look in [0, 2, 4]:
    board = Image.new('RGB', (len(variants)*240*2, 4*216+44), paper)
    name = next(s['stats'][0]['name'] for s in probes['original']['scenes'] if s['look']==look)
    text(board, (12, 10), name+' ／ 八方向，遊戲原尺寸；同姿勢、同場地')
    for direction in range(8):
        for j, variant in enumerate(variants):
            x = (direction%2*len(variants)+j)*240
            y = 44+direction//2*216
            scene = next(s for s in probes[variant]['scenes'] if s['look']==look)
            with Image.open(scratch/variant/f'look{look}-dir{direction}.png') as im:
                board.paste(crop(im, scene['stats'][direction]['center'], 238, 184), (x, y))
            text(board, (x+6, y+188), directions[direction]+' · '+names[variant], small)
    board.save(out/f'eight-directions-look{look}.png')

# Entire scene side by side for the lightest, warmest and greenest environments.
board = Image.new('RGB', (640*len(variants), 3*426+42), paper)
text(board, (12, 8), '場景比較 ／ 原始全景等比縮小；後製調色仍作用於全部模型')
for i, look in enumerate([0, 2, 4]):
    for j, variant in enumerate(variants):
        with Image.open(scratch/variant/f'look{look}-dir1.png') as im:
            board.paste(im.resize((640, 400), Image.Resampling.LANCZOS), (j*640, 42+i*426))
        text(board, (j*640+8, 442+i*426), names[variant], small)
board.save(out/'scene-comparison.jpg', quality=92)

for variant in variants[1:]:
    pair = ['original', variant]
    video = out/f'play-{variant}.mp4'
    process = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
        '-s', '1920x636', '-r', '60', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'fast',
        '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(video)], stdin=subprocess.PIPE)
    with process.stdin:
        for i, row in enumerate(frames[variant]):
            board = Image.new('RGB', (1920, 636), paper)
            for j, v in enumerate(pair):
                with Image.open(scratch/v/'frames'/f'{i+1:04d}.jpg') as im:
                    board.paste(im, (j*960, 0))
                text(board, (j*960+12, 607), f'{names[v]}　{row["scene"]}　F{i+1:03d}　60 fps')
            process.stdin.write(board.tobytes())
    if process.wait():
        raise RuntimeError('Video encoding failed')
    # Review frames decoded from the delivered movie, including every roll frame.
    decoded = scratch/(variant+'-decoded')
    decoded.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(video), str(decoded/'%04d.jpg')], check=True)
    picks = [155, 162, 183, 218, 254, 258, 262, 266, 323, 357, 454, 463, 484, 514, 557, 751]
    board = Image.new('RGB', (4*480, 4*214+42), paper)
    text(board, (12, 8), '從交付影片解碼 ／ 每格左原版、右'+names[variant]+'，未放大')
    for i, f in enumerate(picks):
        x, y = (i%4)*480, 42+(i//4)*214
        with Image.open(decoded/f'{f:04d}.jpg') as im:
            for j, v in enumerate(pair):
                half = im.crop((j*960, 0, (j+1)*960, 600))
                board.paste(crop(half, frames[v][f-1]['screen'], 238, 184), (x+j*240, y))
        text(board, (x+8, y+188), f'F{f:03d}　{frames[variant][f-1]["scene"]}', small)
    board.save(out/f'play-{variant}-frames.jpg', quality=94)

(out/'light-response.json').write_text(json.dumps(probes, ensure_ascii=False, indent=2)+'\n')
print('Produced evidence for '+', '.join(variants))
