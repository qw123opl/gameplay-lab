"""Run PR #39's bot against v3 in an isolated, instrumented copy.

python3 tools/blender/check-pr39-principles.py /tmp/principles-pr39
Only adds the v3 model option and PR39's test hooks in the temporary copy.
Creates an UNAPPROVED candidate capture; does not alter any checked-in baseline.
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
REF='6f4a767a1c22f4e4adadbfb8497e4c0659d78196'
TARGET=Path(sys.argv[1]).resolve()
TARGET.mkdir(exist_ok=False)
shutil.copytree(ROOT/'game',TARGET/'game')
files=subprocess.check_output(['git','ls-tree','-r','--name-only',REF,'tools/blender/verify','docs/assassin-art/styles/blender/verify/baselines/original-normal'],cwd=ROOT,text=True).splitlines()
files.append('game/styles/blender/testkit.js')
for name in files:
    out=TARGET/name;out.parent.mkdir(parents=True,exist_ok=True)
    out.write_bytes(subprocess.check_output(['git','show',REF+':'+name],cwd=ROOT))
page=TARGET/'game/styles/blender/index.html';text=page.read_text()
text=text.replace("  const response = await fetch(","  window.ASSASSIN_MODEL = variant;\n  const response = await fetch(")
text=text.replace("['../shared/game.js', '../shared/workshop.js', '../ink/art.js', '../shared/capture.js', 'character.js', 'fx.js', 'testkit.js', 'ui.js']", "['testkit.js', '../shared/game.js', '../shared/workshop.js', '../ink/art.js', '../shared/capture.js', 'character.js', 'fx.js', 'ui.js']")
text=text.replace('  const poseOutline=installFerryman','  TESTKIT.install();\n  const poseOutline=installFerryman')
text=text.replace('  window.__manual = manual;','  window.__manual = TESTKIT.deterministic || manual;\n  TESTKIT.ready = true;')
page.write_text(text)
script=TARGET/'tools/blender/verify/verify.cjs';text=script.read_text()
text=text.replace("['original','v2'].includes(options.model)","['original','v2','v3'].includes(options.model)")
text=text.replace("options.model==='v2'?'_v2':''","options.model==='original'?'':'_'+options.model")
text=text.replace("{cwd:ROOT,encoding:'utf8'}",'{cwd:'+json.dumps(str(ROOT))+",encoding:'utf8'}")
script.write_text(text)
env=dict(os.environ)
env['NODE_PATH']=str(ROOT.parent/'assassin-verify/tools/blender/verify/node_modules')
command=['node',str(script),'--model','v3','--create-baseline','--baseline',str(TARGET/'unapproved-v3-candidate'),'--out',str(TARGET/'run')]
print('PR39 isolated adapter; candidate generation is NOT a golden regression pass.',flush=True)
result=subprocess.run(command,cwd=TARGET,env=env)
sys.exit(result.returncode)
