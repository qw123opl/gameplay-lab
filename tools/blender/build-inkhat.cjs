// Integrate the generated ink pigment only into HatFollow UV texels.
// Requires `npm ci` in tools/blender/verify; macOS sips decodes the source JPEG,
// cwebp encodes the edited atlas losslessly (EXT_texture_webp is in our loader).
// Existing assets are read-only; the destination must not exist.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const crypto = require('node:crypto'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { PNG } = require('./verify/node_modules/pngjs');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'docs/assassin-art/styles/blender/toon-light');
const source = path.join(root, 'game/styles/blender/assets/assassin_v3.glb');
const dest = process.argv[2] ? path.resolve(process.argv[2]) : source.replace('_v3', '_inkhat');
assert(!fs.existsSync(dest), 'Refusing to overwrite ' + dest);
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const data = fs.readFileSync(source), n = data.readUInt32LE(12);
const doc = JSON.parse(data.subarray(20,20+n)), bin = data.subarray(28+n);
const originalDoc = structuredClone(doc);
function array(id) {
  const a=doc.accessors[id], v=doc.bufferViews[a.bufferView];
  const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
  const C={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  assert(!v.byteStride && !a.sparse);
  const start=(v.byteOffset||0)+(a.byteOffset||0), bytes=bin.subarray(start,start+a.count*width*C.BYTES_PER_ELEMENT);
  return Array.from(new C(Uint8Array.from(bytes).buffer));
}
const imageView=doc.bufferViews[doc.images[0].bufferView];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'assassin-inkhat-'));
fs.writeFileSync(path.join(tmp,'source.jpg'),bin.subarray(imageView.byteOffset,imageView.byteOffset+imageView.byteLength));
execFileSync('sips',['-s','format','png',path.join(tmp,'source.jpg'),'--out',path.join(tmp,'source.png')]);
const original=PNG.sync.read(fs.readFileSync(path.join(tmp,'source.png')));
const raw=fs.readFileSync(path.join(out,'inkhat-generated-raw.png')), generated=PNG.sync.read(raw);
const {width:W,height:H}=original, result=new PNG({width:W,height:H});
original.data.copy(result.data);
const hatMask=new Uint8Array(W*H), otherMask=new Uint8Array(W*H), radius=new Float32Array(W*H);
const p=doc.meshes.find(m=>m.name==='Body').primitives[0];
const uv=array(p.attributes.TEXCOORD_0), joints=array(p.attributes.JOINTS_0), weights=array(p.attributes.WEIGHTS_0);
const position=array(p.attributes.POSITION);
const indices=array(p.indices), hatJoint=doc.skins[0].joints.findIndex(i=>doc.nodes[i].name==='HatFollow');
assert(hatJoint>=0);
const isHat=i=>[0,1,2,3].some(k=>joints[i*4+k]===hatJoint && weights[i*4+k]>.99);
let hatTriangles=0;
for(let t=0;t<indices.length;t+=3){
  const ids=indices.slice(t,t+3), hat=ids.every(isHat), mask=hat?hatMask:otherMask;
  if(hat)hatTriangles++;
  // glTF uses top-left image coordinates; no vertical UV inversion here.
  const xy=ids.map(i=>[uv[i*2]*W,uv[i*2+1]*H]);
  const [[ax,ay],[bx,by],[cx,cy]]=xy, det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if(Math.abs(det)<1e-9)continue;
  const loX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hiX=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx)));
  const loY=Math.max(0,Math.floor(Math.min(ay,by,cy))),hiY=Math.min(H-1,Math.ceil(Math.max(ay,by,cy)));
  for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det;
    const b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det;
    if(a>=-1e-5 && b>=-1e-5 && a+b<=1.00001){
      mask[y*W+x]=1;
      if(hat){
        const px=a*position[ids[0]*3]+b*position[ids[1]*3]+(1-a-b)*position[ids[2]*3];
        const pz=a*position[ids[0]*3+2]+b*position[ids[1]*3+2]+(1-a-b)*position[ids[2]*3+2];
        radius[y*W+x]=Math.hypot(px,pz-.054);
      }
    }
  }
}
// Two texels of gutter prevent the old bamboo colour leaking at mip boundaries.
const padded=hatMask.slice();
for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(hatMask[y*W+x]){
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const xx=x+dx,yy=y+dy;
    if(xx>=0&&yy>=0&&xx<W&&yy<H&&!otherMask[yy*W+xx]){
      const dest=yy*W+xx;
      if(!padded[dest])radius[dest]=radius[y*W+x];
      padded[dest]=1;
    }
  }
}
let changed=0,outsideChanged=0,overlap=0;
const maskPng=new PNG({width:W,height:H});
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,k=i*4;
  if(hatMask[i]&&otherMask[i])overlap++;
  if(padded[i]&&!otherMask[i]){
    const gx=Math.min(generated.width-1,Math.floor((x+.5)*generated.width/W));
    const gy=Math.min(generated.height-1,Math.floor((y+.5)*generated.height/H));
    const from=(gy*generated.width+gx)*4;
    generated.data.copy(result.data,k,from,from+3);
    // A UV island's straight edge is a cut in the atlas, not a physical brim.
    // Keep pale weaving only at the actual outer 3D radius. This prevents a
    // generated island outline from becoming a bright seam across the crown.
    const rimWeight=Math.max(0,Math.min(1,(radius[i]-.415)/.022));
    const peak=Math.max(...result.data.subarray(k,k+3)),cap=44+100*rimWeight;
    if(peak>cap && result.data[k]<result.data[k+1]*1.4)
      for(let c=0;c<3;c++)result.data[k+c]=Math.round(result.data[k+c]*cap/peak);
  }
  if(!result.data.subarray(k,k+4).equals(original.data.subarray(k,k+4))){changed++;if(!padded[i]||otherMask[i])outsideChanged++;}
  maskPng.data[k]=maskPng.data[k+1]=maskPng.data[k+2]=padded[i]&&!otherMask[i]?255:0;maskPng.data[k+3]=255;
}
assert(hatTriangles>100 && changed>10000 && outsideChanged===0);
const texture=PNG.sync.write(result), maskBytes=PNG.sync.write(maskPng);
fs.writeFileSync(path.join(out,'inkhat-albedo.png'),texture);
fs.writeFileSync(path.join(out,'inkhat-uv-mask.png'),maskBytes);
const webpFile=path.join(tmp,'inkhat.webp');
execFileSync('cwebp',['-quiet','-lossless','-z','9','-exact',path.join(out,'inkhat-albedo.png'),'-o',webpFile]);
const encoded=fs.readFileSync(webpFile);
// Append a new image: all original binary data, geometry, weights and actions
// remain byte-identical. Only this image's bufferView and MIME type change.
const padding=Buffer.alloc((-bin.length>>>0)%4);
doc.bufferViews.push({buffer:0,byteOffset:bin.length+padding.length,byteLength:encoded.length});
doc.images[0]={bufferView:doc.bufferViews.length-1,mimeType:'image/webp',name:'c1-inkhat-albedo'};
doc.textures[0].extensions={...(doc.textures[0].extensions||{}),EXT_texture_webp:{source:0}};
delete doc.textures[0].source;
doc.extensionsUsed=[...new Set([...(doc.extensionsUsed||[]),'EXT_texture_webp'])];
doc.extensionsRequired=[...new Set([...(doc.extensionsRequired||[]),'EXT_texture_webp'])];
const newBin=Buffer.concat([bin,padding,encoded,Buffer.alloc((-encoded.length>>>0)%4)]);
doc.buffers[0].byteLength=newBin.length;
const json=Buffer.from(JSON.stringify(doc)),jsonPad=Buffer.concat([json,Buffer.alloc((-json.length>>>0)%4,32)]);
const head=Buffer.alloc(20),binaryHead=Buffer.alloc(8);
head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+jsonPad.length+newBin.length,8);
head.writeUInt32LE(jsonPad.length,12);head.write('JSON',16);binaryHead.writeUInt32LE(newBin.length);binaryHead.write('BIN\0',4);
fs.writeFileSync(dest,Buffer.concat([head,jsonPad,binaryHead,newBin]),{flag:'wx'});
for(const field of ['meshes','nodes','skins','animations','accessors','materials','samplers','extras'])assert.deepEqual(doc[field],originalDoc[field]);
assert(newBin.subarray(0,bin.length).equals(bin));
const report={source:path.relative(root,source),destination:path.relative(root,dest),sourceSha256:sha(data),destinationSha256:sha(fs.readFileSync(dest)),
  generatedRawSha256:sha(raw),generatedSize:[generated.width,generated.height],textureSize:[W,H],textureSha256:sha(texture),
  integration:'Normalized UV sampling; HatFollow triangle mask + 2px gutter; non-hat UVs excluded; pale weave limited to outer 3D radius .415..437',
  hatTriangles,changedPixels:changed,nonHatChangedPixels:outsideChanged,overlappingTexelsExcluded:overlap,
  originalBinaryPrefixUnchanged:true,geometryUVWeightsNodesSkinsAnimationsMaterialsUnchanged:true,
  imageEncoding:'WebP lossless; EXT_texture_webp required',
  bones:doc.skins[0].joints.length,actions:doc.animations.length,bytes:fs.statSync(dest).size};
assert(report.bytes<4*1024*1024, 'Asset exceeds 4 MiB');
fs.writeFileSync(path.join(out,'asset-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
