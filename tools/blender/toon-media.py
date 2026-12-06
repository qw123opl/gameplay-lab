"""Compose captured game frames, with labels; never repaint a captured pixel.

uv run --with pillow python tools/blender/toon-media.py /tmp/assassin-toon-visual
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

CAP = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'docs/assassin-art/styles/blender/toon-light'
FONT = '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
F, S = [ImageFont.truetype(FONT, n) for n in (24, 18)]
VARIANTS = [('original', '原版模型／原版打光'), ('v3', 'v3／原版打光'), ('inkhat-toon', 'v3 深墨斗笠／水墨打光')]
CUTS = [('smoke', '煙幕：Q → 前進 → 普攻 → 翻滾'), ('ghostfire', '幽冥鬼火：靠近青綠光源 → 煙幕 → 蓄力'), ('flurry', '亂舞閃光：前進 → 按住 J → 放開 J')]
PAPER = '#24282a'


def label(board, xy, text, small=False):
    ImageDraw.Draw(board).text(xy, text, font=S if small else F, fill='#eee9dc')


def crop(im, center, w, h):
    x, y = center[0]*960, center[1]*600
    return im.crop((round(x-w/2), round(y-h/2), round(x+w/2), round(y+h/2)))


sheet = Image.new('RGB', (1440, 1148), PAPER)
label(sheet, (18, 8), '八方向同一待機影格：原版／v3 原光／深墨水墨　｜　實際遊戲畫面 1.5×')
for d in range(8):
    bx, by = (d % 2)*720, 50+(d//2)*274
    for j, (variant, name) in enumerate(VARIANTS):
        report = json.loads((CAP/variant/'report.json').read_text())
        center = report['captures'][d]['center']
        im = Image.open(CAP/variant/f'direction-{d}.png').convert('RGB')
        sheet.paste(crop(im, center, 160, 160).resize((240, 240), Image.Resampling.NEAREST), (bx+j*240, by+28))
        label(sheet, (bx+j*240+6, by+3), f'{d*45}°　{["原版", "v3 原光", "深墨水墨"][j]}', True)
sheet.save(OUT/'eight-directions.png')

metadata = {(v,c):json.loads((CAP/v/c/'frames.json').read_text()) for v,_ in VARIANTS for c,_ in CUTS}
staging = Path(tempfile.mkdtemp(prefix='toon-comparison-'))
for cut_index, (cut, title) in enumerate(CUTS):
    for i in range(150):
        board = Image.new('RGB', (1920, 736), PAPER)
        label(board, (16, 8), f'{title}　｜　同輸入 60 Hz 模擬／30 fps 畫面／無配音')
        for j, (variant, name) in enumerate(VARIANTS):
            row = metadata[variant,cut]['rows'][i*2]
            im = Image.open(CAP/variant/cut/f'{i:04}.jpg').convert('RGB')
            label(board, (j*640+16, 40), name)
            board.paste(im.resize((640,400), Image.Resampling.LANCZOS), (j*640, 76))
            board.paste(crop(im, row['center'], 240, 112).resize((480,224),Image.Resampling.NEAREST), (j*640+80, 490))
            action = (row['state']['player']['attack'] or {}).get('name', 'idle')
            label(board, (j*640+16, 715), f'{i/30:.2f}s　{action}　反射光 {row["reflection"]:.2f}', True)
        board.save(staging/f'{cut_index*150+i:04}.jpg', quality=94)
subprocess.run(['ffmpeg','-v','error','-n','-framerate','30','-i',str(staging/'%04d.jpg'),
                '-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/'gameplay-comparison.mp4')],check=True)

# Review several actual frames, including all two-frame flurry reflections.
sheet = Image.new('RGB',(1440,1460),PAPER)
label(sheet,(16,8),'環境與特效實玩關鍵格　｜　各欄為同輸入、同影格的角色區域 2×')
reflection = [i for i,r in enumerate(metadata['inkhat-toon','flurry']['rows']) if r['reflection']>0]
sampled = [('smoke', 30, '煙幕展開'), ('smoke', 78, '煙幕持續'), ('ghostfire', 64, '青綠鬼火'), ('flurry', reflection[0]//2, '亂舞反射光')]
for k,(cut,i,title) in enumerate(sampled):
    y=54+k*350
    for j,(variant,name) in enumerate(VARIANTS):
        row=metadata[variant,cut]['rows'][i*2]
        im=Image.open(CAP/variant/cut/f'{i:04}.jpg').convert('RGB')
        label(sheet,(j*480+12,y),f'{title}　{["原版", "v3 原光", "深墨水墨"][j]}',True)
        sheet.paste(crop(im,row['center'],240,150).resize((480,300),Image.Resampling.NEAREST),(j*480,y+32))
sheet.save(OUT/'effects-contact-sheet.png')
(OUT/'video-frames.json').write_text(json.dumps({
    'source':'Ego Browser native Apple M4 GPU; actual canvas frames',
    'simulationHz':60,'fps':30,'seconds':15,'variants':[v for v,_ in VARIANTS],
    'shots':[{ 'cut':c, 'frames':150, 'events':metadata['inkhat-toon',c]['events'],
               'reflectionFrames': [i for i,r in enumerate(metadata['inkhat-toon',c]['rows']) if r['reflection']>0] }
              for c,_ in CUTS],
    'selectedFrames':sampled,
    'limits':['固定練習靶、無敵人 AI；不是勝率或戰術測試。','錄影由固定 60 Hz 實玩影格組成，非即時 FPS 效能量測。']
},ensure_ascii=False,indent=2)+'\n')
print(OUT)
