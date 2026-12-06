"""blender -b -P tools/blender/ual_alternatives.py -- SCRATCH"""
import runpy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from build_ual_raw import GLB, retarget, scarf_tracks
import ual_raw_reel as reel

scratch = Path(sys.argv[-1])
scratch.mkdir(exist_ok=True,parents=True)
asset = GLB((reel.OUT/'assassin-ual-raw.glb').read_bytes())
shipping = [a for a in asset.doc['animations'] if a['name'] in ('chainhit','cast')]
asset.doc['animations'] = []
candidates = [(1,'Sword_Attack'), (2,'Sword_Dash_RM'), (1,'Spell_Simple_Shoot'), (2,'Farm_PlantSeed')]
for number, name in candidates:
    src = GLB((HERE/f'anim_sources/UAL{number}_Standard.glb').read_bytes())
    clip = next(a for a in src.doc['animations'] if a['name']==name)
    end = round(max(src.doc['accessors'][s['input']]['max'][0] for s in clip['samplers'])*24,5)
    retarget(asset,src,name,(number,(name,),(0,end),()))
intermediate = scratch/'body.glb'
asset.save(intermediate)
scarf_tracks(asset,intermediate)
asset.doc['animations'].extend(shipping)
asset.save(scratch/'assassin-ual-raw.glb')
reel.OUT = scratch
reel.SHOTS = [(a['name'],a['name'],'',1) for a in asset.doc['animations']]
reel.BASE = ()
reel.STRIP = [round(10000*i/35) for i in range(36)]
sys.argv = [__file__,'--',str(scratch/'frames'),'--strips-only']
runpy.run_path(str(HERE/'render_ual_raw.py'),run_name='__main__')
