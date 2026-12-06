"""Pack four CC0 Kenney grayscale smoke sprites. Pass the Particle Pack PNG folder."""
import argparse
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

# Top-left, top-right, bottom-left, bottom-right in the output PNG.
SPRITES = ('smoke_02', 'smoke_04', 'smoke_06', 'smoke_08')
CELL = 160


def prepare(source):
    with Image.open(source) as image:
        density = image.convert('L')
    # Leave a clear margin around each frame. Soft edges below the crop
    # threshold still contribute inside the source rectangle.
    box = density.point(lambda n: 255 if n > 3 else 0).getbbox()
    crop = ImageOps.contain(density.crop(box), (CELL-12, CELL-12), Image.Resampling.LANCZOS)
    cloud = Image.new('L', (CELL, CELL))
    cloud.paste(crop, ((CELL-crop.width)//2, (CELL-crop.height)//2))
    soft = cloud.filter(ImageFilter.GaussianBlur(3.5))
    pixels = []
    for y in range(CELL):
        for x in range(CELL):
            value = cloud.getpixel((x,y))/215
            upstream = soft.getpixel((max(0,x-6), max(0,y-9)))/215
            # The source luminance supplies optical density. The difference
            # across the lit lip keeps the billows readable once dyed charcoal.
            light = .59-.25*value+.53*(value-upstream)
            opacity = min(1,value)**.93
            pixels.append((round(255*min(1,max(0,light))) if value else 0, round(255*opacity)))
    frame = Image.new('LA', (CELL, CELL))
    frame.putdata(pixels)
    return frame


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    args = parser.parse_args()
    sheet = Image.new('LA', (CELL*2, CELL*2))
    for i, name in enumerate(SPRITES):
        sheet.paste(prepare(args.source/(name+'.png')), ((i%2)*CELL, (i//2)*CELL))
    dest = Path(__file__).resolve().parents[2]/'game/styles/blender/assets/fx/smoke_puffs.webp'
    sheet.convert('RGBA').save(dest, lossless=True, method=6, exact=True)
