// Capture fixture for the real style page. Inject game/artcheck/page-lib.js first.
// Each cut starts from a fixed arena. Within a cut only normal player inputs advance it.
(() => {
  const tap = () => { attackDown(0); attackUp(); };
  const keys4 = ['KeyD','KeyS','KeyA','KeyW'];
  const scenes = [
    ['八方向', 152, {}, f => {
      const dirs = [[0],[0,1],[1],[1,2],[2],[2,3],[3],[3,0]];
      ART.keys(Object.fromEntries(keys4.map((k,j) => [k, f<144 && dirs[Math.floor(f/18)].includes(j)])));
    }],
    ['四段連擊', 94, {}, f => { if ([4,20,37,53].includes(f)) tap(); }],
    ['翻滾、滾後突刺', 100, {}, f => {
      if (f===5 || f===55) { ART.keys({KeyD:true}); dodgeDown(); }
      if (f===20 || f===70) ART.keys({KeyD:false});
      if (f===71) tap();
    }],
    ['影襲', 49, {enemies:[{x:4,z:1,cd:99}]}, f => { if (f===8) skillDown(0); }],
    ['蓄力亂舞', 106, {}, f => {
      if (f===5) attackDown(0);
      if (f===58) attackUp();
    }],
    ['煙幕', 45, {enemies:[{x:3,z:-2,cd:99}]}, f => { if (f===5) skillDown(1); }],
    ['千里不留行', 149, {qi:100,enemies:[{x:-3,z:-1,cd:99,hp:300},{x:4,z:1,cd:99,hp:300}]},
      f => { if (f===8) skillDown('ult'); }],
    ['受擊', 84, {enemies:[{x:3,z:0,cd:.6}]}, () => {}]
  ];
  let frame = 0, scene = 0, within = 0;
  window.playTrial = {
    length: scenes.reduce((t,s)=>t+s[1],0),
    next(picture) {
      const [label,length,setup,input] = scenes[scene];
      if (!within) ART.reset(setup);
      input(within);
      ART.step(1/60,1);
      const a=P.atk;
      const screen=STYLE_API.toScreen(P.x,1,P.z);
      const tip=STYLE_API.weaponTip();
      const feet=['DEF-footL','DEF-footR'].map(n=>{
        const bone=H.root.getObjectByName(n);
        return bone ? bone.getWorldPosition(new T.Vector3()).toArray() : null;
      });
      const row={frame:++frame,scene:label,within,screen,tip,feet,x:P.x,z:P.z,time:P.time,
        aim:P.aim,move:P.moving,walk:P.walk,hp:P.hp,hurt:P.hurtT,roll:P.dodge?.t,tail:P.sinceDodge,
        charge:P.holding?P.holdT:0,smoke:SMOKE.on?SMOKE.t:0,
        action:a?.name,progress:a?atkP(a):null,t:a?.t,hit:a?.hitN,gap:a?.gap,su:a?.su,dur:a?.dur};
      if (++within===length) { scene++; within=0; }
      if (picture) {
        ART.grab();
        row.image=ART.cv.toDataURL('image/jpeg',.94);
      }
      return row;
    }
  };
})();
