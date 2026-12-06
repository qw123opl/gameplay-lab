// Serve the checkout to measure, then run: node tools/blender/measure-run.cjs URL [Hz] > contacts.csv
const path = require('node:path');
const { chromium } = require('playwright');

function measure({preset, dx, dz, hz}) {
  const length = Math.hypot(dx, dz);
  const x0 = -6 * dx / length, z0 = -6 * dz / length;
  ART.reset({aim: Math.atan2(dz, dx), px: x0, pz: z0});
  setPreset(preset); // reset selects fast
  ART.keys({KeyD: dx > 0, KeyA: dx < 0, KeyS: dz > 0, KeyW: dz < 0});
  const skin = H.root.getObjectByName('Body'), v = new THREE.Vector3();
  const feet = ['L','R'].map(side => {
    const ankle = H.root.getObjectByName('DEF-foot' + side);
    const toe = H.root.getObjectByName('DEF-toe' + side);
    const bones = [ankle,toe].map(b => skin.skeleton.bones.indexOf(b));
    const indices = [], attr = skin.geometry.attributes.skinIndex;
    for (let i = 0; i < attr.count; i++) {
      if (bones.includes(attr.getX(i))) indices.push(i);
    }
    return {side, ankle, indices, period: 0, points: [], last: null};
  });
  const contacts = [];
  let travel = 0;
  for (let tick = 1; travel < 12; tick++) {
    if (tick > 3 * hz) throw Error('Straight run did not reach 12 units');
    ART.step(1/hz, 1);
    const previousTravel = travel;
    travel = Math.hypot(P.x-x0, P.z-z0);
    for (const foot of feet) {
      let sole = Infinity;
      for (const i of foot.indices) {
        sole = Math.min(sole, skin.localToWorld(skin.boneTransform(i,v)).y);
      }
      const last = foot.last, p = foot.ankle.getWorldPosition(v).clone();
      foot.last = {p, sole};
      if (!last) continue;
      const down = sole <= .04;
      if (down !== (last.sole <= .04)) {
        const fraction = (.04-last.sole)/(sole-last.sole);
        const edge = last.p.clone().lerp(p, fraction);
        const time = (tick-1+fraction)/hz;
        if (down && previousTravel > 1) {
          foot.start = time;
          foot.points = [edge];
        } else if (!down && foot.points.length) {
          foot.points.push(edge);
          let span = 0;
          for (const a of foot.points) for (const b of foot.points) {
            span = Math.max(span, Math.hypot(a.x-b.x, a.z-b.z));
          }
          const first = foot.points[0];
          const height = 2.070559; // Body bounding height including the hat, idle end pose
          contacts.push([foot.side, ++foot.period, foot.start, time, span, span/height*100,
            Math.hypot(first.x-edge.x, first.z-edge.z), first.distanceTo(edge)]);
          foot.points = [];
        }
      }
      if (down && foot.points.length) foot.points.push(p);
    }
  }
  return contacts;
}

(async () => {
  const url = new URL('/game/styles/blender/index.html?hero=nin&low=0', process.argv[2]);
  const hz = Number(process.argv[3] || 240);
  if (!Number.isInteger(hz) || hz < 60) throw Error('Expected sample rate >= 60 Hz');
  const browser = await chromium.launch({args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => { window.__manual = true; });
    await page.goto(url.href);
    await page.waitForFunction(() => window.STYLE_API?.anim);
    await page.addScriptTag({path: path.resolve(__dirname, '../../game/artcheck/page-lib.js')});
    await page.evaluate(() => ART.init());
    console.log('preset,direction,foot,period,start_s,end_s,max_xz,max_xz_pct_height,net_xz,net_xyz');
    const directions = [['E',1,0],['SE',1,1],['S',0,1],['SW',-1,1],
      ['W',-1,0],['NW',-1,-1],['N',0,-1],['NE',1,-1]];
    for (const preset of ['steady','fast','blitz']) for (const [name,dx,dz] of directions) {
      const contacts = await page.evaluate(measure, {preset, dx, dz, hz});
      for (const [foot, period, ...values] of contacts) {
        console.log([preset, name, foot, period, ...values.map(x => x.toFixed(6))].join(','));
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
