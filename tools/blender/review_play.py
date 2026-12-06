"""Encode recorded game frames and compose evidence from the decoded movie."""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from compose_ual import PAPER, RED, label

root = Path(__file__).resolve().parents[2]
out = root/'docs/assassin-art/styles/blender'
scratch = Path(sys.argv[1])
rows = json.loads((scratch/'frames.json').read_text())
video = out/'play.mp4'
writer = subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','960x640',
    '-r','60','-i','-','-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',
    str(video)],stdin=subprocess.PIPE)
with writer.stdin:
    for r in rows:
        pic = Image.new('RGB',(960,640),PAPER)
        with Image.open(scratch/'frames'/f"{r['frame']:04d}.jpg") as src:
            pic.paste(src,(0,0))
        d = ImageDraw.Draw(pic)
        label(d,14,610,r['scene'],20,True)
        label(d,802,612,f"60 fps   {r['frame']:03d}",17,True,RED)
        writer.stdin.write(pic.tobytes())
if writer.wait(): raise RuntimeError('encode')
decoded=scratch/'decoded'
decoded.mkdir(exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-xerror','-y','-i',str(video),str(decoded/'%04d.png')],check=True)


def tile(f,w=148,h=126):
    x,y = rows[f-1]['screen']
    x,y = round(x*960),round(y*600)
    with Image.open(decoded/f'{f:04d}.png') as im:
        return im.crop((x-w//2,y-h//2,x-w//2+w,y-h//2+h))


def sheet(filename,title,sections,cell=(172,148)):
    cols = max(len(numbers) for _,numbers in sections)
    w,h = cell
    canvas=Image.new('RGB',(152+cols*(w+3),64+len(sections)*(h+27)),PAPER)
    draw=ImageDraw.Draw(canvas)
    label(draw,12,15,title,27,True)
    for j,(section,numbers) in enumerate(sections):
        y=60+j*(h+27)
        label(draw,10,y+8,section,17,True,RED)
        for k,f in enumerate(numbers):
            x=152+k*(w+3)
            canvas.paste(tile(f).resize(cell,Image.Resampling.LANCZOS),(x,y))
            label(draw,x+3,y+h+3,f'F{f:03d}',15)
    canvas.save(filename)


def seq(start,n=7):
    return list(range(start,start+n))

sheet(out/'play-review.png','實玩逐格　／　每列連續，格號對應影片',[
    ('直跑／左腳支撐',seq(3)),('奔跑／換向',seq(19)),('連段 A → B',seq(171)),
    ('第二刀／收高',seq(185)),('第三刀 → 收尾',seq(205)),
    ('前滾翻／倒轉',seq(256)),('滾後突刺',seq(315)),('影襲落點',seq(354)),
    ('亂舞／轉入次輪',seq(462)),('煙幕',seq(508)),('奧義／單刺',seq(557)),('受擊／回彈',seq(748))])
if '--play-only' in sys.argv[2:]:
    sys.exit(0)
sheet(out/'attack-keys.png','遊戲攻擊　／　起手、揮出、收勢',[
    ('輕擊一',[157,162,171]),('輕擊二',[175,183,189]),('收尾',[210,218,227]),
    ('滾後突刺',[318,323,329]),('影襲背刺',[355,357,375]),
    ('蓄力亂舞',[454,463,484]),('奧義單刺',[556,559,567]),('煙幕',[507,514,523])],(264,224))
sheet(out/'movement-keys.png','遊戲鏡頭　／　移動與受擊',[
    ('待機',[154,155,156]),('疾跑',[9,12,15]),('前滾翻',[254,260,266]),
    ('蓄力',[420,436,450]),('受擊',[743,751,762])],(264,224))
sheet(out/'flurry-six.png','亂舞　／　六次判定與相鄰遊戲格',[
    (f'第 {j} 刀',seq(r['frame']-1,3)) for j,r in enumerate(
        [r for r,prev in zip(rows[1:],rows) if r.get('action')=='flurry' and r.get('hit',0)>prev.get('hit',0)],1)
],(200,168))
sheet(out/'run-contact.png','直跑著地　／　連續遊戲格',[('右行',seq(10))])
for dest,f in [('portrait',154),('shadow-step',358)]:
    if dest=='portrait':
        tile(f,200,174).resize((600,522),Image.Resampling.LANCZOS).save(out/f'{dest}.png')
    else:
        with Image.open(decoded/f'{f:04d}.png') as pic: pic.crop((0,0,960,600)).save(out/f'{dest}.png')
# Complete chronological reading copies; each game frame is included exactly once.
for start in range(1,len(rows)+1,64):
    nums=list(range(start,min(start+64,len(rows)+1)))
    board=Image.new('RGB',(8*145,((len(nums)+7)//8)*143),PAPER)
    draw=ImageDraw.Draw(board)
    for j,f in enumerate(nums):
        x,y=j%8*145,j//8*143
        board.paste(tile(f,142,123),(x,y));label(draw,x+2,y+125,str(f),13)
    board.save(scratch/f'qa-{start:03}.jpg',quality=93)
