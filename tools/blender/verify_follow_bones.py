"""Verify source preservation, bind matrices and same-input browser captures.

blender -b --python-exit-code 1 -P tools/blender/verify_follow_bones.py -- /tmp/assassin-follow-capture
"""
import json
import sys
from pathlib import Path
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_follow_bones import Asset, SOURCE, OUTPUT, REPORT


def main():
    old, new = Asset(SOURCE.read_bytes()), Asset(OUTPUT.read_bytes())
    assert new.bin[:len(old.bin)] == old.bin, 'An original binary payload changed'
    assert old.doc['animations'] == new.doc['animations'], 'An original action changed'
    for field in ['materials', 'images', 'textures', 'samplers']:
        assert old.doc.get(field) == new.doc.get(field), field
    for a, b in zip(old.doc['nodes'], new.doc['nodes']):
        assert {k:v for k,v in a.items() if k != 'children'} == {k:v for k,v in b.items() if k != 'children'}
        assert b.get('children', [])[:len(a.get('children', []))] == a.get('children', [])
    total_changed = 0
    for a, b in zip(old.doc['meshes'], new.doc['meshes']):
        assert a['name'] == b['name'] and len(a['primitives']) == len(b['primitives'])
        for p, q in zip(a['primitives'], b['primitives']):
            assert {k:v for k,v in p.items() if k != 'attributes'} == {k:v for k,v in q.items() if k != 'attributes'}
            for key in p['attributes']:
                av, bv = old.array(p['attributes'][key]), new.array(q['attributes'][key])
                if a['name'] != 'Body' or key not in ['JOINTS_0', 'WEIGHTS_0']:
                    assert np.array_equal(av, bv), (a['name'], key)
            if a['name'] == 'Body':
                aj, bj = old.array(p['attributes']['JOINTS_0']), new.array(q['attributes']['JOINTS_0'])
                aw, bw = old.array(p['attributes']['WEIGHTS_0']), new.array(q['attributes']['WEIGHTS_0'])
                changed = np.any(aj != bj, axis=1)
                total_changed = int(changed.sum())
                assert total_changed == 2388
                assert np.array_equal(aw[~changed], bw[~changed])
                assert np.all(bw[changed] == [1, 0, 0, 0])
                assert set(bj[changed, 0]) == {57, 59}
    nodes = new.doc['nodes']
    parents = {c:i for i,n in enumerate(nodes) for c in n.get('children', [])}

    def world(i):
        n = nodes[i]
        q = n.get('rotation', (0,0,0,1))
        m = Matrix.LocRotScale(Vector(n.get('translation', (0,0,0))), Quaternion((q[3], *q[:3])), Vector(n.get('scale', (1,1,1))))
        return world(parents[i]) @ m if i in parents else m

    skin = new.doc['skins'][0]
    inv = new.array(skin['inverseBindMatrices'])
    assert np.array_equal(inv[:57], old.array(old.doc['skins'][0]['inverseBindMatrices']))
    rest_error = max(float(np.abs(np.array(world(i)) @ inv[j].reshape(4,4).T-np.eye(4)).max())
                     for j,i in enumerate(skin['joints']) if j >= 57)
    assert rest_error < 2e-6, rest_error
    report = dict(originalBinaryPayloadUnchanged=True, originalActionsUnchanged=13,
                  nonAccessoryGeometryAndWeightsUnchanged=True, changedVertices=total_changed,
                  newBones=3, restMatrixMaxError=rest_error, captures={})
    capture = Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else None
    if capture:
        for cut in ['run', 'dodge', 'flurry']:
            a, b = [json.loads((capture/v/cut/'frames.json').read_text()) for v in ['original', 'v2']]
            assert a['errors'] == b['errors'] == []
            assert len(a['rows']) == len(b['rows'])
            body_error = tip_error = 0
            for x, y in zip(a['rows'], b['rows']):
                for key in ['f', 'time', 'px', 'pz', 'aim', 'action', 'phase']:
                    assert x.get(key) == y.get(key), (cut, x['f'], key)
                body_error = max(body_error, float(np.abs(np.array(x['bodyBones'])-y['bodyBones']).max()))
                tip_error = max(tip_error, float(np.abs(np.array(x['tip'])-y['tip']).max()))
                for link in y['follow']:
                    assert np.isfinite(link['offset']).all() and np.isfinite(link['velocity']).all()
                    assert link['angle'] <= link['limit']+1e-10
            assert body_error == tip_error == 0, (cut, body_error, tip_error)
            report['captures'][cut] = dict(frames=len(a['rows']), bodyBoneMaxError=body_error,
                                           bladeTipMaxError=tip_error,
                                           maxOffsetDegrees=[float(np.degrees(max(r['follow'][i]['angle'] for r in b['rows']))) for i in range(3)])
            if cut == 'run':
                head = np.array([r['head'] for r in b['rows']])
                hat = np.array([r['hat'] for r in b['rows']])
                errors = [float(np.degrees(np.mean(2*np.arccos(np.clip(abs(np.sum(hat[35:70]*head[35-k:70-k], axis=1)), 0, 1))))) for k in range(9)]
                report['sprintLag'] = dict(window=[35,69],fps=60,candidateFrames=list(range(9)),
                                          meanAngularErrorDegrees=errors,bestFrames=int(np.argmin(errors)))
    (REPORT/'verification.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
