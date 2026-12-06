"""Reuse the raw reel's two cameras and assembly with the selected 0.33 s roll."""
import math
import os
import runpy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOOLS = HERE.parents[5] / 'tools/blender'
sys.path.insert(0, str(TOOLS))
import ual_raw_reel as reel

old_timeline = reel.timeline
shot = ('dodge', '前滾翻', 'Roll  /  0.24 s + 0.09 s', .33*24)
shots = [shot if s[0]=='dodge' else s for s in reel.SHOTS if s[0]!='dodge_c']


def timeline(name, frames):
    if name!='dodge':
        return old_timeline(name, frames)
    # Two standing holds keep inter-shot blends outside the active roll.
    ticks = [0,1,1,1] + [round(min(1,i/frames)*10000) for i in range(1,9)] + [10000]*4
    return [(tick, f'原速  1×   ·   {n}') for n in (1,2) for tick in ticks]


def travel(token):
    name, tick = token.split('-')
    if name!='dodge':
        return 0
    phase = min(15, int(tick)/10000*.33*60)
    def step(i):
        return 23*(1-.6*(i/60)/.24)/60
    whole = int(phase)
    return sum(step(i) for i in range(1,whole+1)) + (phase-whole)*step(whole+1)


def render(directory):
    import bpy
    from bpy.app.handlers import persistent
    from mathutils import Vector

    @persistent
    def position(scene, *_):
        token = Path(scene.render.filepath).stem.split('-',2)[2]
        if 'dodge' not in token:
            return
        parts = token.split('_')
        x = travel(parts[0])
        if len(parts)>1:
            x += (travel(parts[1])-x)*int(parts[2])/100
        rig = next(o for o in scene.objects if o.type=='ARMATURE')
        shift = Vector((0,-x,0))
        rig.location += shift
        scene.camera.location += .88*shift
        scene['roll_shift'] = x
        bpy.context.view_layer.update()

    @persistent
    def restore(scene, *_):
        if 'roll_shift' in scene:
            shift = Vector((0,-scene['roll_shift'],0))
            rig = next(o for o in scene.objects if o.type=='ARMATURE')
            rig.location -= shift
            scene.camera.location -= .88*shift
            del scene['roll_shift']
            bpy.context.view_layer.update()

    bpy.app.handlers.render_pre.append(position)
    bpy.app.handlers.render_post.append(restore)
    sys.argv = [__file__, '--', str(directory)]
    runpy.run_path(str(TOOLS/'render_ual_raw.py'), run_name='__main__')


if __name__=='__main__':
    args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
    mode, directory = args[0], Path(args[1])
    reel.SHOTS, reel.timeline = shots, timeline
    if mode=='render':
        directory.mkdir(exist_ok=True,parents=True)
        if len(args)>2:
            # An optional baseline cache must come from the 7f9661c production render.
            for src in Path(args[2]).glob('raw-*.png'):
                if 'dodge' not in src.name and not (directory/src.name).exists():
                    os.link(src,directory/src.name)
        render(directory)
    elif mode=='compose':
        import compose_ual_raw as compose
        compose.SHOTS = [shot]
        compose.strips(directory)
        compose.SHOTS = shots
        compose.film(directory,False)
    else:
        raise ValueError(mode)
