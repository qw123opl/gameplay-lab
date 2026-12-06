"""Arrange unretouched gameplay screenshots; run with uv --with pillow."""
from pathlib import Path
from PIL import Image, ImageDraw
import sys
out=Path(sys.argv[1]);names=['idle','walk','sweep','charge','point','sword-out','recall','rain','brush']
sheet=Image.new('RGB',(1440,900),'#eee9d9')
for i,name in enumerate(names):
 im=Image.open(out/(name+'-game.png')).convert('RGB').resize((480,300),Image.Resampling.LANCZOS)
 sheet.paste(im,((i%3)*480,(i//3)*300))
sheet.save(out/'gameplay-overview.jpg',quality=92)
fix=out/'visual-fix'
if (fix/'after/front.png').exists():
 for name,box in [('front',(350,190,480,330)),('release',(420,185,660,345)),('white-robe-front',(350,190,480,330))]:
  w,h=(box[2]-box[0])*3,(box[3]-box[1])*3
  pair=Image.new('RGB',(w*2,h+30),'#eee9d9');draw=ImageDraw.Draw(pair)
  for i,version in enumerate(['before','after']):
   im=Image.open(fix/version/(name+'.png')).convert('RGB').crop(box).resize((w,h),Image.Resampling.NEAREST)
   pair.paste(im,(i*w,30));draw.text((i*w+12,8),version.upper()+' / 3x original pixels',fill='#273a32')
  pair.save(fix/(name+'-comparison.png'))
