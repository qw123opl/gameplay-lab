"""Build one deterministic alpha atlas: eight model silhouettes and dry-ink stamps.

uv run --with pillow python tools/blender/build_xian_fx_atlas.py GHOST_DIR OUTPUT
"""
from PIL import Image,ImageDraw,ImageFilter,ImageChops
from pathlib import Path
import sys,random,math
source,out=map(Path,sys.argv[1:]);rng=random.Random(719)
atlas=Image.new('RGBA',(1024,1024),(255,255,255,0))
for i in range(8):
    a=Image.open(source/f'ghost-{i}.png').getchannel('A')
    tile=Image.new('RGBA',(256,256),'white');tile.putalpha(a);atlas.paste(tile,((i%4)*256,(i//4)*256))
# A single dry brush with non-periodic fibers and coarse white islands.
brush=Image.new('L',(1024,128),255);d=ImageDraw.Draw(brush)
for i in range(48):
    x=rng.randrange(30,1000);y=rng.randrange(3,125);length=rng.randrange(40,300);width=rng.choice([1,2,3,4])
    d.line([(x,y),(x+length*.45,y+rng.uniform(-2,2)),(x+length,y+rng.uniform(-4,4))],fill=rng.choice([0,0,40,90]),width=width)
# Five broad white islands open toward the dry tail; the wet onset stays heavy.
for y,x in [(18,180),(43,50),(62,330),(88,150),(108,410)]:
    d.polygon([(x,y),(x+170,y-2),(900,y+2),(1024,y+7),(560,y+5),(x+70,y+3)],fill=0)
for i in range(240):
    x=rng.randrange(1024);y=rng.randrange(128);r=rng.uniform(.3,1);d.ellipse((x-r,y-r,x+r,y+r),fill=rng.randrange(20,160))
# Game-sized negative space: broad interrupted white cuts survive minification.
# Use a separate stream so the already approved sword/bloom/dot tiles stay exact.
ring_tile=Image.new('RGBA',brush.size,'white');ring_tile.putalpha(brush.copy());atlas.paste(ring_tile,(0,896))
dry=random.Random(625)
for y,start,end,w in [(24,95,430,13),(26,495,890,17),(52,180,655,14),
                      (55,730,1023,10),(81,80,320,10),(84,375,845,16),
                      (108,250,560,11),(108,625,1023,14)]:
    d.polygon([(start,y),(start+45,y-w*.45),(start+(end-start)*.58,y-w*.6),
               (end,y-2),(end-65,y+w*.52),(start+30,y+w*.35)],fill=0)
# Ragged dry edges, including inward splits; no rectangular solid perimeter.
for x in range(0,1024,11):
    edge=3+dry.randrange(8);span=11+dry.randrange(15)
    d.polygon([(x,0),(x+span,0),(x+span*.7,edge),(x+4,edge*.55)],fill=0)
    d.polygon([(x,127),(x+span,127),(x+span*.6,127-edge),(x+2,124)],fill=0)
for i in range(24):
    x=dry.randrange(100,1000);top=i%2==0;y=0 if top else 127;dy=1 if top else -1
    d.polygon([(x,y),(x+dry.randrange(12,36),y),(x+dry.randrange(20,65),y+dy*dry.randrange(12,28))],fill=0)
tile=Image.new('RGBA',brush.size,'white');tile.putalpha(brush);atlas.paste(tile,(0,512))
sword=Image.new('L',(128,256));d=ImageDraw.Draw(sword)
d.polygon([(64,248),(46,213),(51,68),(29,65),(29,57),(54,54),(57,20),(71,20),(74,54),(99,57),(99,65),(77,68),(82,213)],fill=255)
for i in range(25):
    x=rng.randrange(51,78);y=rng.randrange(60,220);d.line((x,y,x+rng.randrange(-2,3),y+rng.randrange(3,22)),fill=100,width=1)
tile=Image.new('RGBA',sword.size,'white');tile.putalpha(sword);atlas.paste(tile,(0,640))
# Wet ink bloom: irregular rounded lobes, then fine droplets; no symmetric star.
bloom=Image.new('L',(256,256));d=ImageDraw.Draw(bloom)
for i in range(17):
    a=rng.random()*math.tau;r=rng.uniform(8,65);x=128+math.cos(a)*r;y=128+math.sin(a)*r*.72;rad=rng.uniform(10,35)
    d.ellipse((x-rad,y-rad,x+rad,y+rad),fill=255)
for i in range(45):
    a=rng.random()*math.tau;r=rng.uniform(55,115);x=128+math.cos(a)*r;y=128+math.sin(a)*r;rad=rng.uniform(1,5)
    d.ellipse((x-rad,y-rad,x+rad,y+rad),fill=rng.randrange(160,256))
for i in range(400):
    x=rng.randrange(256);y=rng.randrange(256)
    if bloom.getpixel((x,y)):d.point((x,y),fill=rng.randrange(50,180))
for i in range(12):
    x=rng.randrange(75,180);y=rng.randrange(75,180)
    if bloom.getpixel((x,y)):
        d.line((x,y,x+rng.randrange(3,14),y+rng.randrange(-3,4)),fill=30,width=rng.choice([1,2]))
bloom=ImageChops.lighter(bloom,bloom.filter(ImageFilter.GaussianBlur(1.7)).point(lambda v:round(v*.3)))
tile=Image.new('RGBA',bloom.size,'white');tile.putalpha(bloom);atlas.paste(tile,(128,640))
dot=Image.new('L',(128,128));d=ImageDraw.Draw(dot)
d.polygon([(23,59),(43,29),(80,24),(104,61),(82,96),(46,107),(27,81)],fill=240)
tile=Image.new('RGBA',dot.size,'white');tile.putalpha(dot);atlas.paste(tile,(384,640))
out.parent.mkdir(parents=True,exist_ok=True);atlas.save(out,optimize=True)
print(out, out.stat().st_size)
