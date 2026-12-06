const { PNG } = require('pngjs');

// Deliberately exact: use the pinned browser/renderer and a matching environment.
// A small localized broken effect must not disappear under a whole-frame allowance.
function compare(expected, actual) {
  if (expected.width !== actual.width || expected.height !== actual.height)
    throw new Error(`畫布尺寸不一致：${expected.width}×${expected.height} / ${actual.width}×${actual.height}`);
  const diff = new PNG({ width: actual.width, height: actual.height });
  let changed = 0, absolute = 0, maxDelta = 0;
  for (let i = 0; i < actual.data.length; i += 4) {
    let different = false;
    for (let k = 0; k < 4; k++) {
      const delta = Math.abs(expected.data[i+k] - actual.data[i+k]);
      different ||= delta > 0;
      absolute += delta; maxDelta = Math.max(maxDelta, delta);
    }
    if (different) { changed++; diff.data.set([255,0,70,255], i); }
    else {
      const grey = Math.round((actual.data[i]+actual.data[i+1]+actual.data[i+2])/3*.35+165);
      diff.data.set([grey,grey,grey,255], i);
    }
  }
  return { changedPixels:changed, ratio:changed/(actual.width*actual.height),
    meanAbsoluteDelta:absolute/actual.data.length, maxDelta, diff };
}
function nonblank(image) {
  let min=255,max=0;
  for(let i=0;i<image.data.length;i+=4) {
    const l=(image.data[i]+image.data[i+1]+image.data[i+2])/3;
    min=Math.min(min,l);max=Math.max(max,l);
  }
  return max-min>20;
}
module.exports = { compare, nonblank };
