// Binary invariants: replacing pigment must not modify geometry, skinning or clips.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
function read(file){
  const bytes=fs.readFileSync(path.join(root,'game/styles/blender/assets',file));
  const size=bytes.readUInt32LE(12);
  return {bytes,doc:JSON.parse(bytes.subarray(20,20+size)),bin:bytes.subarray(28+size)};
}
const original=read('assassin.glb');
assert.equal(crypto.createHash('sha256').update(original.bytes).digest('hex'),
  'cab346dcea95383b7c111cb314379d33c65445a5bde240cd019f9a45129aac5c');
for(const file of process.argv.slice(2).length?process.argv.slice(2):['assassin_baked.glb']){
  const baked=read(file);
  for(const key of ['nodes','meshes','skins','animations','accessors'])
    assert.deepEqual(baked.doc[key],original.doc[key],key+' changed');
  const imageViews=new Set(original.doc.images.map(i=>i.bufferView));
  for(const [i,v] of original.doc.bufferViews.entries()){
    if(imageViews.has(i))continue;
    const w=baked.doc.bufferViews[i];
    assert.equal(w.byteLength,v.byteLength);
    const bytes=(model,view)=>model.bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
    assert.ok(bytes(original,v).equals(bytes(baked,w)),'bufferView '+i+' changed');
  }
  assert.ok(baked.doc.materials.every(m=>m.extensions?.KHR_materials_unlit));
  assert.ok(baked.bytes.length<4*1024*1024);
  console.log(JSON.stringify({file,bytes:baked.bytes.length,unchangedBufferViews:original.doc.bufferViews.length-imageViews.size,
    bones:baked.doc.skins[0].joints.length,actions:baked.doc.animations.length,
    sha256:crypto.createHash('sha256').update(baked.bytes).digest('hex')}));
}
