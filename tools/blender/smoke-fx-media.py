"""Build FX04 review media from basic-baseline.cjs captures. Requires Pillow and ffmpeg."""
import argparse
import io
import json
import math
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('captures', type=Path, help='basic-baseline.cjs captures, one subdirectory per scene')
parser.add_argument('out', type=Path)
parser.add_argument('--low', type=Path, help='matching low-quality smoke-range and smoke-height captures')
parser.add_argument('--boards-only', action='store_true', help='only the blind badge and hero readability boards')
args = parser.parse_args()
if not args.boards_only and not args.low:
    parser.error('full media production requires --low')
args.out.mkdir(parents=True, exist_ok=True)
font_path = '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
font = ImageFont.truetype(font_path, 20)
small = ImageFont.truetype(font_path, 15)
paper, white, muted = '#222727', '#f4f1e8', '#b9bab1'
resample = Image.Resampling.LANCZOS
def photo(root, scene, frame):
    with Image.open(root / scene / f'f{frame+18:04d}.jpg') as image:
        return image.convert('RGB')


def rows(root, scene):
    result = json.loads((root / scene / 'metrics.json').read_text())
    return {row['f']: row for row in result['rows']}


def title(canvas, xy, text, face=small):
    ImageDraw.Draw(canvas).text(xy, text, font=face, fill=white)


def save(canvas, name):
    canvas.save(args.out / name, quality=92, optimize=True)


def movie_file(name, frames):
    cmd=['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','-',
         '-an','-c:v','libx264','-preset','fast','-crf','21','-maxrate','2300k','-bufsize','3M',
         '-pix_fmt','yuv420p','-movflags','+faststart',str(args.out/name)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for frame in frames:
            data=io.BytesIO()
            frame.save(data,'JPEG',quality=95)
            proc.stdin.write(data.getvalue())
        proc.stdin.close()
        if proc.wait():raise RuntimeError(name)



def closeup(src, centre, size, zoom=2):
    x, y = (round(n) for n in centre)
    w, h = size
    left, top = x-w//2, y-h//2
    return src.crop((left, top, left+w, top+h)).resize((w*zoom, h*zoom), Image.Resampling.NEAREST)


def final_boards():
    crowd = photo(args.captures, 'smoke-cluster', 60)
    rect = rows(args.captures, 'smoke-cluster')[60]['icons']['rects'][0]
    badge = ((rect[0]+rect[2])/2, (rect[1]+rect[3])/2)
    board = Image.new('RGB', (1100, 1084), paper)
    title(board, (12, 6), '濃煙中四敵擁擠　060', font)
    board.paste(crowd.resize((660, 413), resample), (10, 36))
    board.paste(closeup(crowd, badge, (34, 34), 8), (734, 106))
    title(board, (734, 65), '置中叉號　實際圖示 8×', font)
    board.paste(closeup(crowd, (495, 189), (338, 112)), (10, 458))
    sand = rows(args.captures, 'smoke-sand')
    x, y, _ = sand[239]['icons']['barCentres'][0]
    solo = photo(args.captures, 'smoke-sand', 239)
    title(board, (713, 431), '亮沙地單敵　239　2×', font)
    board.paste(closeup(solo, (x-12, y+22), (183, 110)), (713, 461))
    for j, (f, label) in enumerate([(239,'閃前'), (246,'閃爍'), (269,'最後致盲'), (273,'解盲淡出'),
                                    (277,'將退盡'), (279,'圖示消失'), (313,'最後殘煙'), (314,'煙已散')]):
        bx, by = 10+270*(j%4), 700+190*(j//4)
        title(board, (bx, by), f'{f:03d}　{label}　2×')
        board.paste(closeup(photo(args.captures,'smoke-sand',f), (x-12,y+15), (131,77)), (bx,by+26))
    save(board, 'smoke-blind-mark.jpg')

    board = Image.new('RGB', (640, 1372), paper)
    for i, (scene, label) in enumerate([('smoke-centre','煙中央'), ('smoke-outer','煙幕外圈')]):
        row = rows(args.captures, scene)[59]
        with Image.open(args.captures/scene/'hero.png') as image:
            src = image.convert('RGB')
        by = 686*i
        title(board, (10, by+5), f'{label}　059　輪廓對比 {row["heroContrast"]:.2f}：1', font)
        board.paste(src.resize((632,395), resample), (4,by+38))
        board.paste(closeup(src, row['center'], (165,118)), (155,by+438))
        title(board, (40,by+540), '主角 2×')
    save(board, 'smoke-hero-readability.jpg')


def life_board():
    scene='smoke-motion'
    def tile(board,root,f,x,y,w,label):
        title(board,(x+5,y+2),label)
        board.paste(photo(root,scene,f).resize((w,round(w*.625)),resample),(x,y+25))
    board=Image.new('RGB',(4*385,2*273),paper)
    for j,f in enumerate([17,59,119,197,251,269,299]):
        tile(board,args.captures,f,j%4*385,j//4*273,382,f'{(f+1)/60:.1f} 秒　{f:03d}')
    save(board,'smoke-life.jpg')


def comparison():
    burnt=rows(args.captures,'smoke')
    burst=max(range(18),key=lambda f:burnt[f]['area']/burnt[f]['body'])
    scenes=[(args.captures,'light-hit',89,'普攻第四段'),(args.captures,'ref-shadow-kill',5,'影襲擊殺'),
            (args.captures,'smoke',burst,'煙幕爆開'),(args.captures,'ref-ult',109,'奧義終結')]
    board=Image.new('RGB',(1760,320),paper)
    for i,(root,scene,f,label) in enumerate(scenes):
        r=rows(root,scene)[f]
        board.paste(photo(root,scene,f).resize((440,275),resample),(440*i,0))
        title(board,(i*440+10,282),f'{label}　{f:03d}　{r["area"]/r["body"]:.2f} 倍',font)
    save(board,'smoke-vs-others.jpg')


def inside():
    scene='smoke-inside'
    info=rows(args.captures,scene)
    def hand_crop(src, f):
        hands=info[f]['hands']
        cx=round(sum(v[0] for v in hands)/2);cy=round(sum(v[1] for v in hands)/2)
        return src.crop((cx-76,cy-36,cx+76,cy+36)).resize((304,144),Image.Resampling.NEAREST)

    cmd=['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','-',
         '-an','-c:v','libx264','-crf','22','-maxrate','1800k','-bufsize','2M','-pix_fmt','yuv420p',
         '-movflags','+faststart',str(args.out/'smoke-inside.mp4')]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for repeat,label in [(1,'原速'),(4,'四分之一速')]:
            for f in range(-8,278):
                frame=Image.new('RGB',(960,744),paper)
                src=photo(args.captures,scene,f)
                frame.paste(src)
                frame.paste(hand_crop(src,f),(0,600))
                title(frame,(314,618),f'{label}　{f:03d}　　左圖為雙手與刀尖 2×',font)
                title(frame,(314,674),'煙中移動、普攻四段、連續背刺、走出再返回',font)
                buf=io.BytesIO();frame.save(buf,'JPEG',quality=93)
                for _ in range(repeat):proc.stdin.write(buf.getvalue())
        proc.stdin.close()
        if proc.wait():raise RuntimeError('smoke-inside.mp4')


def enemies():
    scene='smoke-enemies'
    info=rows(args.captures,scene)
    src=photo(args.captures,scene,60)
    board=Image.new('RGB',(1360,716),paper)
    for i,(foe,measure) in enumerate(zip(info[60]['foes'],info[60]['readability'])):
        x=i*340
        cx,cy=foe['screen']
        left=max(0,min(src.width-168,cx-84));top=max(0,min(src.height-132,cy-83))
        portrait=src.crop((left,top,left+168,top+132))
        board.paste(portrait.resize((336,264),Image.Resampling.NEAREST),(x,34))
        distance=math.hypot(foe['x'],foe['z'])
        state='致盲' if measure['blind'] else '未致盲'
        title(board,(x+6,3),f'060　{distance:.0f} m　{state}　2×',font)
        title(board,(x+6,304),f'輪廓對比 {measure["contrast"]:.2f} : 1',font)
        title(board,(x+6,338),f'改色像素　圖示 {measure["marks"][0]}　血條 {measure["bars"][0]}　菱形 {measure["jewels"][0]}')
    warn=photo(args.captures,scene,170)
    board.paste(warn.crop((122,58,642,398)),(0,375))
    title(board,(550,403),'170　8 m 起步的敵人朝煙心預備衝撞',font)
    for y,key,label in [(468,'barContrast','地面預警'),(529,'skinContrast','獸身警示')]:
        v=info[170][key]
        title(board,(550,y),f'{label}　{v["withInk"]:.2f} : 1　　{v["count"]:,} 個像素中 {v["changed"]} 個改色',font)
    title(board,(550,618),'以同格無煙與移除預警的影像測量。')
    title(board,(550,650),'關閉預警保護作對照，長條有 {:,} 個像素會被煙染色。'.format(info[170]['barContrast']['unguarded']))
    save(board,'smoke-enemies.jpg')


def low():
    board=Image.new('RGB',(1600,555),paper)
    for i,(root,label) in enumerate([(args.captures,'一般'),(args.low,'省電')]):
        cols=rows(root,'smoke-height')[60]['columns']
        threads=sum(bool(c.get('thread')) for c in cols)
        board.paste(photo(root,'smoke-range',60).resize((800,500),resample),(800*i,0))
        title(board,(800*i+10,512),f'{label}　060　當格 {len(cols)-threads} 個煙團　{threads} 道煙絲',font)
    save(board,'smoke-low.jpg')


def movies():
    crowd, sand = 'smoke-cluster', 'smoke-sand'
    def clips(scenes):
        for scene,label,start,end in scenes:
            for f in range(start,end+1):
                frame=Image.new('RGB',(960,640),paper)
                frame.paste(photo(args.captures,scene,f))
                title(frame,(12,606),f'{label}　　原速　{f:03d}',font)
                yield frame
    movie_file('smoke.mp4',clips([(crowd,'四敵擁擠・致盲圖示與復明',-10,283),(sand,'亮沙地・單敵至煙散',215,314),('smoke-range','距離與致盲範圍',-12,285),
                                  ('smoke','打斷衝撞',-15,48),('smoke-stabs','煙中連續背刺',-12,145)]))
    movie_file('smoke-motion.mp4',clips([('smoke-motion','煙幕完整週期',-10,318)]))
    def actions():
        for scene,label in [('smoke-centre','中央'),('smoke-outer','外圈')]:
            root=args.captures
            poses=rows(root,scene)
            for f in range(32,182):
                frame=Image.new('RGB',(960,744),paper)
                src=photo(root,scene,f)
                frame.paste(src)
                hands=poses[f].get('hands') or poses[f-1]['hands']
                midpoint=[round(sum(hand[i] for hand in hands)/len(hands)) for i in range(2)]
                frame.paste(closeup(src,midpoint,(152,72)),(0,600))
                title(frame,(316,622),f'{label}・三連擊、翻滾、影襲　　原速　{f:03d}',font)
                title(frame,(316,675),'雙手與刀身 2×')
                yield frame
    movie_file('smoke-hero-in-smoke.mp4',actions())

if __name__ == '__main__':
    final_boards()
    if not args.boards_only:
        enemies()
        comparison()
        low()
        life_board()
        inside()
        movies()
