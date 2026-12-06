"""Check preserved GLB payloads and the evaluated Blender stack against export."""
import hashlib
import json
import sys
from pathlib import Path
import bpy
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_principles import Asset, SOURCE, OUTPUT, OUT, TARGETS


def main():
    old,new=[Asset(p.read_bytes()) for p in (SOURCE,OUTPUT)]
    assert old.doc['nodes']==new.doc['nodes']
    for field in ('materials','textures','samplers'):
        assert old.doc.get(field)==new.doc.get(field),field
    for a,b in zip(old.doc['meshes'],new.doc['meshes']):
        assert a['name']==b['name']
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
    unchanged=[]
    for a,b in zip(old.doc['animations'],new.doc['animations']):
        if a['name'] in TARGETS:continue
        assert a['channels']==b['channels']
        for s,t in zip(a['samplers'],b['samplers']):
            assert s.get('interpolation')==t.get('interpolation')
            for k in ('input','output'):assert np.array_equal(old.array(s[k]),new.array(t[k])),(a['name'],k)
        unchanged.append(a['name'])
    bpy.ops.wm.open_mainfile(filepath=str(OUT/'correction-layers.blend'))
    scene=bpy.context.scene;rig=next(o for o in scene.objects if o.type=='ARMATURE')
    before=set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=str(OUTPUT),bone_heuristic='BLENDER')
    baked=next(o for o in scene.objects if o.type=='ARMATURE' and o!=rig)
    for t in baked.animation_data.nla_tracks:t.mute=True
    imported={a.name.rsplit('.',1)[0]:a for a in set(bpy.data.actions)-before}
    errors={}
    for name in TARGETS:
        for t in rig.animation_data.nla_tracks:t.mute=not t.name.startswith(name+'__')
        action=imported[name]
        baked.animation_data.action=action;baked.animation_data.action_slot=action.slots[0]
        error=0
        for f in range(61):
            scene.frame_set(f)
            expected={b.name:np.array(b.matrix@b.bone.matrix_local.inverted()) for b in rig.pose.bones}
            at=f/60*action.frame_range.y;scene.frame_set(int(at),subframe=at-int(at))
            for b in baked.pose.bones:
                if b.name in ('HatFollow','SheathFollow','SheathTip'):continue
                got=np.array(b.matrix@b.bone.matrix_local.inverted())
                error=max(error,float(np.abs(expected[b.name]-got).max()))
        assert error<5e-5,(name,error)
        errors[name]=error
    report={'sourceSha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
      'outputSha256':hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
      'nodesRestAndHierarchyUnchanged':True,'geometryNormalsUVsWeightsBindMatricesUnchanged':True,
      'materialsAndImagePayloadsUnchanged':True,'unchangedActions':unchanged,
      'bakedVsBlenderDeformationMatrixMaxError':errors,'sampledFramesPerAction':61,
      'bytes':OUTPUT.stat().st_size,'boneCount':len(new.doc['skins'][0]['joints'])}
    assert report['bytes']<4*1024*1024
    (OUT/'verification.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))


if __name__=='__main__':main()
