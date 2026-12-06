// Run against a local HTTP server at the repository root. Captures are made with the
// game's own pose adapter and camera angle; enlargement is confined to this study.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');
const destination = path.join(root,'docs/assassin-art/styles/blender');
const base = process.argv[2] || 'http://127.0.0.1:8176';
const save = (name, data) => fs.writeFileSync(path.join(destination,name+'.png'), Buffer.from(data.split(',')[1], 'base64'));

async function enter(page, style) {
  await page.goto(base+'/game/styles/'+style+'/index.html?hero=nin&low=0');
  await page.waitForFunction(style => window.STYLE_API && (style !== 'blender' || STYLE_API.anim), style);
  await page.addScriptTag({path:path.join(root,'game/artcheck/page-lib.js')});
  await page.evaluate(() => ART.init());
}

async function comparison(page) {
  const frames = [];
  for (const style of ['ink','blender']) {
    await enter(page,style);
    frames.push(await page.evaluate(()=>{
      ART.reset({aim:.7,enemies:[{x:1.45,z:1.15,face:.7+Math.PI,cd:99},{x:-3,z:-2,cd:99}]});
      P.combo=3;P.comboT=1;attackDown(.7);attackUp();
      let frame=0, wind;
      function garment() {
        STYLE_API.hide('fx');
        const png=ART.png();
        STYLE_API.restore();
        const [x,y]=STYLE_API.toScreen(P.x,1.0,P.z);
        return {png,x,y,frame};
      }
      do {
        ART.step(1/60,1);
        frame++;
        if(!wind && P.atk && atkP(P.atk)>=.25)wind=garment();
      } while (frame<40 && (!P.atk || atkP(P.atk)<.418));
      if (!P.atk || atkP(P.atk)>.48) throw Error('Finisher contact frame missing');
      const full=ART.png(), [x,y]=STYLE_API.toScreen(P.x,1.02,P.z);
      return {full,x,y,wind,contact:garment(),frame,phase:atkP(P.atk),hp:enemies[0].hp,p:[P.x,P.z]};
    }));
  }
  if (frames[0].frame!==frames[1].frame || JSON.stringify(frames[0].p)!==JSON.stringify(frames[1].p) || frames[0].hp!==frames[1].hp || frames[0].phase!==frames[1].phase) throw Error('Comparison states differ');
  save('ink-comparison',await page.evaluate(async frames=>{
    const cv=document.createElement('canvas');cv.width=1240;cv.height=738;
    const g=cv.getContext('2d');g.fillStyle='#e9e4d5';g.fillRect(0,0,1240,738);
    for(const [i,f] of frames.entries()){
      const img=new Image();img.src=f.full;await img.decode();const x=18+i*612;
      g.fillStyle='#263f37';g.font='bold 25px "Songti TC",serif';g.fillText(['紙墨寒汀　程式版','闊笠單鞘　Blender'][i],x,42);
      g.drawImage(img,0,0,960,600,x,60,592,370);
      for(const [k,moment] of [f.wind,f.contact].entries()){
        const shot=new Image();shot.src=moment.png;await shot.decode();
        const tileX=x+k*300;
        g.font='16px sans-serif';
        g.fillText((k?'揮出':'蓄勢')+'　遊戲第 '+moment.frame+' 格',tileX,461);
        g.drawImage(shot,moment.x*960-81,moment.y*600-72,162,140,tileX,476,292,252);
      }
    }
    return cv.toDataURL();
  },frames));
  console.log('Comparison, simulation frame '+frames[0].frame, {position:frames[0].p,phase:frames[0].phase,hp:frames[0].hp});
}

async function turnaround(page) {
  save('turnaround-comparison', await page.evaluate(async () => {
    const cv=document.createElement('canvas');
    cv.width=2176; cv.height=668;
    const g=cv.getContext('2d');
    g.fillStyle='#efecdf'; g.fillRect(0,0,cv.width,cv.height);
    g.fillStyle='#26292d'; g.font='bold 26px "Songti TC",serif';
    g.fillText('闊笠單鞘　／　Blender',24,42);
    g.fillText('c1　／　定稿三視圖',1024,42);
    async function load(path) {
      const img=new Image(); img.src='/docs/assassin-art/'+path;
      await img.decode(); return img;
    }
    for (const [i,view] of ['front','side','back'].entries()) {
      const img=await load('styles/blender/'+view+'.png');
      g.drawImage(img,70,0,500,740,18+i*330,108,324,480);
      g.font='18px sans-serif'; g.fillText(['正面','左側','背面'][i],24+i*330,651);
    }
    const guide=await load('character-design/final/turnaround.png');
    g.drawImage(guide,1010,64,1152,1152*guide.height/guide.width);
    return cv.toDataURL();
  }));
}

(async()=>{
  const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:900}}); const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>{window.__manual=true});
    await comparison(page);
    await turnaround(page);
    await page.evaluate(() => {
      ART.reset({aim:0,enemies:[{x:1.46,z:0,face:Math.PI,cd:99}]});
      attackDown(0); attackUp();
    });
    save('light-hit', await page.evaluate(() => {
      const hp=enemies[0].hp;
      for (let i=0; i<24; i++) {
        ART.step(1/60,1);
        if (enemies[0].hp<hp) return ART.png();
      }
      throw Error('Light attack missed capture target');
    }));
    const scratch=process.argv[3];
    if (scratch) {
      const dir=path.join(scratch,'frames');
      fs.mkdirSync(dir,{recursive:true});
      await page.addScriptTag({path:path.join(__dirname,'play-session.js')});
      const length=await page.evaluate(()=>playTrial.length);
      const rows=[];
      for (let i=0;i<length;i++) {
        const row=await page.evaluate(()=>playTrial.next(true));
        fs.writeFileSync(path.join(dir,String(row.frame).padStart(4,'0')+'.jpg'),Buffer.from(row.image.split(',')[1],'base64'));
        delete row.image;
        rows.push(row);
      }
      fs.writeFileSync(path.join(scratch,'frames.json'),JSON.stringify(rows));
    }
    if(errors.length)throw Error(errors.join('\n'));
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
