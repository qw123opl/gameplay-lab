"""Encode captured browser frames without synthesizing or retouching the artwork."""
import subprocess,sys
from pathlib import Path
p=Path(sys.argv[1])
for clip in ['idle','run','run_front','attack','dodge','dodge_front','cast','jianjue','play']:
 if not (p/clip).exists():continue
 subprocess.run(['ffmpeg','-n','-loglevel','error','-framerate','30','-i',str(p/clip/'f%03d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','20',str(p/(clip+'.mp4'))],check=True)
 subprocess.run(['ffmpeg','-n','-loglevel','error','-i',str(p/clip/'f%03d.png'),'-vf',"select='not(mod(n,10))',crop=360:440:300:50,scale=180:220,tile=6x1",'-frames:v','1',str(p/(clip+'-frames.jpg'))],check=True)
for quality in ['normal','low']:
 subprocess.run(['ffmpeg','-n','-loglevel','error','-i',str(p/(quality+'-dir-%d.png')),'-vf','crop=240:240:360:150,scale=240:240,tile=4x2','-frames:v','1',str(p/(quality+'-eight.jpg'))],check=True)
