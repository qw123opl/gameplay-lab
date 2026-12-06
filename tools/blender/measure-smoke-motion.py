"""Compare two smoke-motion capture folders. Uses uncompressed RGB and ungraded alpha."""
import argparse
import json
import math
from collections import defaultdict
from pathlib import Path
from statistics import mean
from PIL import Image, ImageChops, ImageDraw, ImageFilter


def load(root, name, frame):
    with Image.open(root / f'{name}-{frame}.png') as im:
        return im.convert('RGB' if name == 'rgb' else 'L')


def change(root, first, last):
    mask = ImageChops.lighter(load(root, 'alpha', first), load(root, 'alpha', last))
    a, b = load(root, 'rgb', first), load(root, 'rgb', last)
    n = different = luminance = total = 0
    for x, y, ink in zip(a.get_flattened_data(), b.get_flattened_data(), mask.get_flattened_data()):
        if ink < 39:  # union of the two visible smoke footprints (alpha >= .15)
            continue
        r, g, b0 = [u-v for u, v in zip(x, y)]
        diff = abs(r)+abs(g)+abs(b0)
        total += diff
        different += diff > 24
        luminance += abs(.2126*r+.7152*g+.0722*b0) > 8
        n += 1
    return dict(pixels=n, rgb24=different/n, meanRGB=total/n, luma8=luminance/n)


def contour(root, frame):
    # Pad before flood fill, then exclude holes and the edge of a clipped frame.
    mask = load(root, 'alpha', frame).point(lambda v: 255 if v>=39 else 0)
    padded = Image.new('L', (mask.width+2, mask.height+2))
    padded.paste(mask, (1,1))
    ImageDraw.floodfill(padded, (0,0), 128)
    solid = padded.point(lambda v: 0 if v==128 else 255)
    edge = ImageChops.subtract(solid, solid.filter(ImageFilter.MinFilter(3)))
    return [(x,y) for y in range(2,mask.height) for x in range(2,mask.width) if edge.getpixel((x,y))]


def mean_nearest(a, b):
    if not a or not b:
        raise ValueError("Both frames must have a visible smoke perimeter")
    bins = defaultdict(list)
    for x,y in b:
        bins[x//16,y//16].append((x,y))
    distances = []
    for x,y in a:
        q,r=x//16,y//16
        best=math.inf
        radius=0
        while True:
            for j in range(-radius,radius+1):
                for i in range(-radius,radius+1):
                    if max(abs(i),abs(j))==radius:
                        for u,v in bins.get((q+i,r+j),()):
                            best=min(best,(x-u)**2+(y-v)**2)
            radius+=1
            # In the next ring a candidate can be on the nearest cell edge.
            if best<=(16*(radius-1))**2:
                break
        distances.append(math.sqrt(best))
    return mean(distances)


def measurements(root, interval):
    rows = {r['f']:r for r in json.loads((root/'metrics.json').read_text())['rows']}
    a,b=contour(root,89),contour(root,119)
    held=[r for f,r in rows.items() if 17<=f<=239]
    series=[(f,r['tracked']) for f,r in rows.items() if interval[0]<=f<=interval[1] and r['tracked']]
    start,end=series[0][1],series[-1][1]
    return dict(change10=change(root,89,99), change30=change(root,89,119),
                contourPx=(mean_nearest(a,b)+mean_nearest(b,a))/2,
                alpha={f:rows[f]['mean'] for f in [59,197,209,251,257,269]},holes=rows[209]['holes'],
                holes42=rows[251]['holes'],endRatio=rows[269]['mean']/rows[59]['mean'],
                residualPeak=max(r['peak'] for f,r in rows.items() if f>=269),
                inside=sum(x['inside'] for x in held)/sum(x['mass'] for x in held),
                atSix=rows[59]['nearSix'],lastAlpha=max(f for f,r in rows.items() if r['mass']),
                puffFrames=[series[0][0],series[-1][0]],spanSeconds=(series[-1][0]-series[0][0]+1)/60,
                travel=math.dist(start['world'], end['world']),growth=end['width']/start['width']-1)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('previous',type=Path)
    parser.add_argument('current',type=Path)
    args=parser.parse_args()
    rows=json.loads((args.current/'metrics.json').read_text())['rows']
    frames=[r['f'] for r in rows if r['tracked']]
    interval=min(frames),max(frames)
    print(json.dumps({k:measurements(path,interval) for k,path in [('previous',args.previous),('current',args.current)]},indent=2))
