"""Label and arrange captured frames; never repaint the game image.

uv run --with pillow python tools/blender/inkhat-default-media.py <browser-output>
"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1])
report = json.loads((root / 'report.json').read_text())
names = ['basic-1-windup', 'basic-1-hit', 'basic-2-hit', 'basic-4-hit',
         'smoke-start', 'smoke-bloom', 'smoke-sustain', 'smoke-cleared',
         'charge-2', 'flurry-2-hit-1', 'flurry-2-hit-3', 'flurry-2-hit-6',
         'flurry-2-recover', 'roll-start', 'roll-mid', 'roll-recover']
board = Image.new('RGB', (1920, 1320), '#202624')
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 18)
draw = ImageDraw.Draw(board)
for i, name in enumerate(names):
    x, y = (i % 4) * 480, (i // 4) * 330
    row = next(c for c in report['captures'] if c['name'] == name)
    draw.text((x+8, y+5), f"frame {row['frame']} | {name}", font=font, fill='white')
    board.paste(Image.open(root / f'{name}.png').convert('RGB').resize((480,300)), (x,y+30))
board.save(root / 'effects-contact-sheet.png')
