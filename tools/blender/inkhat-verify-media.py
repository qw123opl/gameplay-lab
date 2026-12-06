"""Arrange all 28 baseline captures without changing their source PNGs.

uv run --with pillow==13.0.0 python tools/blender/inkhat-verify-media.py <baseline-dir> <new-overview.png>
"""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root, output = map(Path, sys.argv[1:])
report = json.loads((root / "manifest.json").read_text())
assert len(report["captures"]) == 28
assert not output.exists(), f"Refusing to overwrite {output}"
board = Image.new("RGB", (1920, 2350), "#202624")
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 18)
draw = ImageDraw.Draw(board)
draw.text((8, 10), f"{report['model']} / standard / {report['quality']} | 28 frames | source PNGs: 960 x 600", font=font, fill="white")
for i, row in enumerate(report["captures"]):
    source = root / row["actual"]
    assert hashlib.sha256(source.read_bytes()).hexdigest() == row["sha256"]
    x, y = (i % 4) * 480, 40 + (i // 4) * 330
    draw.text((x + 8, y + 5), f"frame {row['frame']} | {row['name']}", font=font, fill="white")
    with Image.open(source) as image:
        assert image.size == (960, 600)
        board.paste(image.convert("RGB").resize((480, 300), Image.Resampling.LANCZOS), (x, y + 30))
output.parent.mkdir(parents=True, exist_ok=True)
with output.open("xb") as target:
    board.save(target, format="PNG")
print(output)
