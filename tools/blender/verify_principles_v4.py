"""Validate preserved payloads, editable layers and the Blender-to-GLB bake.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/verify_principles_v4.py
Optional: -- --output PATH --evidence DIR
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path
import bpy
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_principles_v4 import Asset, SOURCE, OUTPUT, OUT, TARGETS, SAMPLES, action_digest


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,default=OUTPUT)
    parser.add_argument('--evidence',type=Path,default=OUT)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    output,out=args.output,args.evidence
    old,new=[Asset(p.read_bytes()) for p in (SOURCE,output)]
    assert old.doc['nodes']==new.doc['nodes']
    for field in ('materials','textures','samplers'):
        assert old.doc.get(field)==new.doc.get(field),field
    assert len(old.doc['meshes'])==len(new.doc['meshes'])
    for a,b in zip(old.doc['meshes'],new.doc['meshes']):
        assert a['name']==b['name'] and len(a['primitives'])==len(b['primitives'])
        for p,q in zip(a['primitives'],b['primitives']):
            for k,v in p['attributes'].items():assert np.array_equal(old.array(v),new.array(q['attributes'][k])),(a['name'],k)
            assert np.array_equal(old.array(p['indices']),new.array(q['indices']))
    for a,b in zip(old.doc['skins'],new.doc['skins']):
        assert a['joints']==b['joints']
        assert np.array_equal(old.array(a['inverseBindMatrices']),new.array(b['inverseBindMatrices']))
    def image(asset,i):
        view=asset.doc['bufferViews'][i['bufferView']];start=view.get('byteOffset',0)
        return asset.bin[start:start+view['byteLength']]
    for a,b in zip(old.doc['images'],new.doc['images']):assert image(old,a)==image(new,b)
    assert [a['name'] for a in old.doc['animations']]==[a['name'] for a in new.doc['animations']]
    unchanged=[];preserved_channels={}
    build=json.loads((out/'build.json').read_text())
    for a,b in zip(old.doc['animations'],new.doc['animations']):
        def channels(anim):return {(c['target']['node'],c['target']['path']):anim['samplers'][c['sampler']] for c in anim['channels']}
        ca,cb=channels(a),channels(b)
        excluded=set(build['actions'].get(a['name'],{}).get('changedBones',[]))
        preserved_channels[a['name']]=[]
        for (node,channel),s in ca.items():
            name=old.doc['nodes'][node]['name']
            if name in excluded:continue
            t=cb[node,channel]
            assert s.get('interpolation','LINEAR')==t.get('interpolation','LINEAR')
            for k in ('input','output'):assert np.array_equal(old.array(s[k]),new.array(t[k])),(a['name'],name,channel,k)
            preserved_channels[a['name']].append(name+'.'+channel)
        if a['name'] not in TARGETS:
            assert ca.keys()==cb.keys();unchanged.append(a['name'])
    run_legs=[name+'.'+channel for name in ['root','DEF-hips']+['DEF-'+n+'.'+side for side in ('L','R') for n in ('thigh','shin','foot','toe')]
              for channel in ('translation','rotation','scale')]
    assert set(run_legs).issubset(preserved_channels['run'])
    bpy.ops.wm.open_mainfile(filepath=str(out/'correction-layers.blend'))
    for n,h in build['originalBlenderActionHashesUnchanged'].items():assert action_digest(bpy.data.actions[n])==h,n
    scene=bpy.context.scene;rig=next(o for o in scene.objects if o.type=='ARMATURE')
    before=set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=str(output),bone_heuristic='BLENDER')
    baked=next(o for o in scene.objects if o.type=='ARMATURE' and o!=rig)
    for t in baked.animation_data.nla_tracks:t.mute=True
    imported={a.name.rsplit('.',1)[0]:a for a in set(bpy.data.actions)-before}
    errors={}
    for name in TARGETS:
        for t in rig.animation_data.nla_tracks:t.mute=not t.name.startswith(name+'__')
        action=imported[name]
        baked.animation_data.action=action;baked.animation_data.action_slot=action.slots[0]
        error=0
        for f in range(SAMPLES):
            scene.frame_set(f)
            expected={b.name:np.array(b.matrix@b.bone.matrix_local.inverted()) for b in rig.pose.bones}
            at=f/(SAMPLES-1)*action.frame_range.y;scene.frame_set(int(at),subframe=at-int(at))
            for b in baked.pose.bones:
                if b.name in ('HatFollow','SheathFollow','SheathTip'):continue
                got=np.array(b.matrix@b.bone.matrix_local.inverted())
                error=max(error,float(np.abs(expected[b.name]-got).max()))
        assert error<5e-5,(name,error)
        errors[name]=error
    report={'sourceSha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
      'outputSha256':hashlib.sha256(output.read_bytes()).hexdigest(),
      'nodesRestAndHierarchyUnchanged':True,'geometryNormalsUVsWeightsBindMatricesUnchanged':True,
      'materialsAndImagePayloadsUnchanged':True,'originalBlenderActionHashesVerified':True,
      'unchangedActions':unchanged,'runRootHipsLegFootToeTracksExact':True,'preservedChannels':preserved_channels,
      'bakedVsBlenderDeformationMatrixMaxError':errors,'sampledFramesPerAction':SAMPLES,
      'bytes':output.stat().st_size,'boneCount':len(new.doc['skins'][0]['joints'])}
    assert report['bytes']<4*1024*1024
    (out/'verification.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k!='preservedChannels'},indent=2))


if __name__=='__main__':main()
