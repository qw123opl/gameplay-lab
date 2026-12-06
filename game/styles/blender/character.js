// All coordinates used by combat continue to belong to the shared simulation.
function installFerryman(gltf, bytes) {
  const saved = Math.random;
  Math.random = rng(0x7143ce); // r128 assigns random UUIDs to visual resources.
  try {
    return bindFerryman(gltf, bytes);
  } finally {
    Math.random = saved;
  }
}

function bindFerryman(gltf, bytes) {
  const hero = HEROES.nin, model = gltf.scene;
  const corrected = new Set(gltf.userData.animationPrinciples?.corrected || []);
  hero.body.visible = false;
  hero.root.add(model);
  model.rotation.y = Math.PI / 2;
  const meshes = [];
  model.traverse(node => {
    if (!node.isMesh) return;
    node.frustumCulled = false;
    // KHR_materials_unlit is loaded as MeshBasicMaterial: baked light stays attached
    // to the costume as it turns, including in dark scenes and near FX point lights.
    node.receiveShadow = !node.material.isMeshBasicMaterial;
    meshes.push(node);
  });
  const body = model.getObjectByName('Body'), blade = model.getObjectByName('BladeR');
  const cape = model.getObjectByName('ScarfTail');
  cape.name = 'costume:sash'; // shared capture adapter groups the moving garment with cloth.
  // The ink stage composites directly to its paper palette. Encode the glTF linear-light
  // result into that palette before the common colour grade runs.
  const materials = [...new Set(meshes.map(m => m.material))];
  for (const mat of materials) {
    // Retain the existing combat flash without reintroducing scene illumination.
    if (mat.isMeshBasicMaterial) mat.userData.bakedFlash = { value: new T.Color(0) };
    mat.onBeforeCompile = shader => {
      if (mat.isMeshBasicMaterial) {
        shader.uniforms.bakedFlash = mat.userData.bakedFlash;
        shader.fragmentShader = 'uniform vec3 bakedFlash;\n' + shader.fragmentShader.replace(
          'vec3 outgoingLight = reflectedLight.indirectDiffuse;',
          'vec3 outgoingLight = reflectedLight.indirectDiffuse + bakedFlash;');
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <encodings_fragment>',
        'gl_FragColor = LinearTosRGB(gl_FragColor);');
    };
  }
  const triangles = m => (m.geometry.index || m.geometry.attributes.position).count / 3;
  const mixer = new T.AnimationMixer(model);
  const actions = new Map(gltf.animations.map(clip => {
    // The controller already lunges. Preserve the authored rise and local body motion.
    if (clip.name === 'light' || clip.name === 'finisher') {
      const travel = clip.tracks.find(track => track.name === 'root.position');
      for (let i = 0; i < travel.values.length; i += 3) {
        travel.values[i] = 0;
        travel.values[i+2] = 0;
      }
    }
    const action = mixer.clipAction(clip);
    action.play(); action.paused = true; action.enabled = false;
    return [clip.name, action];
  }));
  const skeletons = new Set(meshes.map(m => m.skeleton));
  const follow = installAccessoryFollow(model);
  // A repeated punch or the second full combo may enter while its first instance fades.
  const repeat = new Map(['flurry', 'chainhit'].map(name => {
    const clip = actions.get(name).getClip();
    const action = mixer.clipAction(new T.AnimationClip(clip.name, clip.duration, clip.tracks));
    action.play(); action.paused = true; action.enabled = false;
    return [name, action];
  }));
  const players = [...actions.values(), ...repeat.values()];
  let current, previousName, previousEvent, elapsed = 0, duration = 0;
  let outgoing = [];
  function sample(name, phase, dt, event = name) {
    if (name !== previousName || event !== previousEvent) {
      const primary = actions.get(name);
      const next = current === primary && repeat.has(name) ? repeat.get(name) : primary;
      outgoing = players.filter(a => a.enabled && a !== next && a.weight > 0)
        .map(a => [a, a.weight]);
      const sum = outgoing.reduce((n, [, w]) => n + w, 0);
      if (sum) for (const row of outgoing) row[1] /= sum;
      // Roll already contains its launch blend. Short attacks need their contact pose sooner.
      duration = !sum ? 0 : name === 'dodge' ? .025 :
        ['chainhit', 'flurry', 'backstab', 'dashstab'].includes(name) ? .035 : .08;
      current = next;
      current.enabled = true;
      previousName = name; previousEvent = event; elapsed = 0;
    }
    elapsed += dt;
    const w = duration ? Math.min(1, elapsed / duration) : 1;
    for (const [a, weight] of outgoing) {
      a.weight = weight * (1 - w);
      a.enabled = w < 1;
    }
    if (w === 1) outgoing = [];
    current.weight = w;
    current.time = clamp(phase, 0, 1) * current.getClip().duration;
    mixer.update(0);
    model.updateMatrixWorld(true);
    follow.step(dt);
    // A pose can be sampled repeatedly between renderer frames (hit-stop, manual stepping).
    // Upload its bone palette even when r128 has already seen the current render frame.
    for (const skeleton of skeletons) skeleton.update();
  }

  // Locate the physical bevel apex once in bind space. boneTransform skins that vertex.
  const rest = blade.userData.tipRest;
  const point = new T.Vector3(), tip = new T.Vector3(rest[0], rest[2], -rest[1]);
  const vertices = blade.geometry.attributes.position;
  let tipIndex = 0, distance = Infinity;
  for (let i = 0; i < vertices.count; i++) {
    const d = point.fromBufferAttribute(vertices, i).distanceToSquared(tip);
    if (d < distance) { distance = d; tipIndex = i; }
  }
  if (distance > 1e-8) throw Error('Missing right blade apex');
  STYLE_API.weaponTip = () => blade.localToWorld(blade.boneTransform(tipIndex, point)).toArray();
  STYLE_API.anim = {
    actions: [...actions.keys()], bones: body.skeleton.bones.length, bytes,
    tris: meshes.reduce((sum, m) => sum + triangles(m), 0),
    meshes: meshes.length, bodyTris: triangles(body), bodySkinned: body.isSkinnedMesh
  };

  // A wash of pigment directly underneath the planted feet costs a single ground quad.
  const paper = document.createElement('canvas'); paper.width = paper.height = 96;
  const ctx = paper.getContext('2d'), shade = ctx.createRadialGradient(48, 48, 2, 48, 48, 47);
  shade.addColorStop(0, 'rgba(43,52,43,.40)'); shade.addColorStop(.55, 'rgba(49,57,47,.22)');
  shade.addColorStop(1, 'rgba(55,59,50,0)'); ctx.fillStyle = shade; ctx.fillRect(0, 0, 96, 96);
  const shadow = new T.Mesh(new T.PlaneGeometry(1.28, .79), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(paper), transparent: true, depthWrite: false
  }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);

  const poseOutline=installInkEchoes(model, meshes);
  // Time-warp two complete performances through their three measured blade accents.
  // The full recovery and next wind-up share the interval between strikes 3 and 4.
  function flurryPhase(a, progress) {
    const beat = a.gap / a.dur;
    const first = a.su / a.dur;
    const clocks = [0, first, first+beat, first+2*beat, first+2.5*beat,
      first+3*beat, first+4*beat, first+5*beat, 1];
    const phases = [0, .314, .369, .469, 1, 1.314, 1.369, 1.469, 2];
    let i = 1;
    while (i < clocks.length-1 && progress > clocks[i]) i++;
    return lerp(phases[i-1], phases[i], clamp((progress-clocks[i-1])/(clocks[i]-clocks[i-1]),0,1));
  }
  // Cumulative ground travel and clip phase at heel strike, push-off and flight.
  // During contact the distance between knots matches the support ankle's backswing.
  // The left heel briefly rocks forward near the loop seam; keep time monotonic there.
  const runStride = 3.50;
  const runContacts = [
    [0, 0], [.027, .008], [.041, .050], [.074, .060], [.406, .140],
    [.584, .180], [.685, .200], [.822, .250], [.885, .285],
    [1.74, .450], [1.864, .500], [1.909, .553], [1.926, .587],
    [1.931, .600], [2.094, .640], [2.360, .700], [2.576, .738],
    [2.641, .750], [2.715, .800], [2.770, .825],
    [3.300, .890], [3.408, .950], [3.442, .9875], [runStride, 1]
  ];
  function runPhase(walk) {
    // The movement controller integrates actual speed × 1.7 × the hero's stride.
    const distance = (walk / (1.7 * hero.style.stride)) % runStride;
    let i = 1;
    while (distance > runContacts[i][0]) i++;
    const [start, from] = runContacts[i-1], [end, to] = runContacts[i];
    return lerp(from, to, (distance-start)/(end-start));
  }
  function attackPhase(a) {
    const phase = atkP(a);
    // v3's Blender stack is already authored in game phase. Reapplying the
    // original light/light2 warp would skip its preparation and recovery keys.
    if (corrected.has(a.name)) return phase;
    if (a.name === 'light2' && phase > .48 && phase < .86) {
      // The authored lunge holds low until .70. Spend the recovery on its rise.
      if (phase < .49) return lerp(.48, .70, (phase-.48)/.01);
      return lerp(.70, .86, (phase-.49)/.37);
    }
    // Both source swings extend into their recovery. Advance along the same curve
    // before contact so hit-stop holds a strike and leaves time for the full return.
    const atStart = a.name === 'backstab' ? .43 : .30;
    const atEnd = a.name === 'backstab' ? .58 : .70;
    if (a.name !== 'light' && a.name !== 'backstab') return phase;
    if (phase < .3) return atStart*phase/.3;
    if (phase < .48) return lerp(atStart, atEnd, (phase-.3)/.18);
    return lerp(atEnd, 1, (phase-.48)/.52);
  }
  let lastTime = P.time;
  const resetFx = STYLE_API.resetFx;
  STYLE_API.resetFx = function() { resetFx(); follow.reset(); lastTime = P.time; };
  const paint = pose;
  pose = function(dt) {
    paint(dt);
    shadow.visible = heroKey === 'nin';
    if (!shadow.visible) { previousName = undefined; follow.reset(); lastTime = P.time; return; }
    SC.mesh.visible = false;
    shadow.position.set(P.x, .018, P.z); shadow.rotation.z = -P.aim;
    const a = P.atk;
    if (P.time < lastTime) follow.reset();
    const step = clamp(P.time-lastTime, 0, dt);
    lastTime = P.time;
    model.position.y = -hero.root.position.y;
    if (P.dodge) sample('dodge', P.dodge.t / P.dodge.dur * .24 / .33, step);
    else if (a && a.name === 'flurry') {
      const phase = flurryPhase(a, a.t/a.dur);
      const second = phase >= 1;
      sample(a.name, second ? phase-1 : phase, step, second ? a.m : a);
    } else if (a && actions.has(a.name)) sample(a.name, attackPhase(a), step, a);
    else if (P.hurtT > .30) sample('hurt', (.6 - P.hurtT) / .30, step);
    else if (SMOKE.on && SMOKE.t > 4.22) sample('cast', (4.5 - SMOKE.t) / .28, step);
    else if (P.sinceDodge < .09) sample('dodge', (.24+P.sinceDodge)/.33, step);
    else if (P.holding && P.holdT > .2) sample('charge', ((P.holdT-.2)/actions.get('charge').getClip().duration)%1, step);
    else if (P.moving > .055) sample('run', runPhase(P.walk), step);
    else sample('idle', (P.time/actions.get('idle').getClip().duration)%1, step);
    for (const mat of materials)
      (mat.emissive || mat.userData.bakedFlash.value).setHex(P.flashT > 0 ? 0x654c47 : 0);
  };
  pose(0);
  return poseOutline;
}

// Three additional joints only: the approved body and weapon tracks stay untouched.
// World rotation inertia naturally responds to sprinting, turns and the fast roll;
// bounded local offsets keep rigid accessories attached. No oscillation is invented.
function installAccessoryFollow(model) {
  const specs = [['HatFollow', 26, .72, .115], ['SheathFollow', 22, .76, .085],
    ['SheathTip', 30, .78, .050]];
  const links = specs.map(([name, frequency, damping, limit]) => {
    const bone = model.getObjectByName(name);
    return bone && { bone, frequency, damping, limit, rest: bone.quaternion.clone(),
      offset: new T.Quaternion(), target: new T.Quaternion(), world: new T.Quaternion(),
      velocity: new T.Vector3(), ready: false };
  }).filter(Boolean);
  const desired = new T.Quaternion(), target = new T.Quaternion(), delta = new T.Quaternion();
  const axis = new T.Vector3(), pivot = new T.Vector3(), previousPivot = new T.Vector3();
  let hasPivot = false;
  function reset() {
    hasPivot = false;
    for (const s of links) {
      s.ready = false; s.velocity.set(0, 0, 0); s.offset.identity();
      s.bone.quaternion.copy(s.rest);
    }
  }
  function rotationVector(q, out) {
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const length = Math.hypot(q.x, q.y, q.z);
    return length < 1e-9 ? out.set(0, 0, 0) :
      out.set(q.x, q.y, q.z).multiplyScalar(2*Math.atan2(length, q.w)/length);
  }
  function step(dt) {
    if (!links.length) return;
    model.getWorldPosition(pivot);
    // Shadow teleports and long background-tab gaps must not fling attachments.
    if (dt > .1 || (hasPivot && pivot.distanceToSquared(previousPivot) > 4)) reset();
    previousPivot.copy(pivot); hasPivot = true;
    for (const s of links) {
      s.bone.parent.getWorldQuaternion(desired).multiply(s.rest).normalize();
      if (!s.ready) {
        s.world.copy(desired); s.target.copy(desired); s.ready = true;
      }
      if (dt > 0 && dt <= .1) {
        const count = Math.ceil(dt*120), h = dt/count;
        for (let i=1; i<=count; i++) {
          target.copy(s.target).slerp(desired, i/count);
          delta.copy(s.world).invert().premultiply(target);
          rotationVector(delta, axis);
          s.velocity.addScaledVector(axis, s.frequency*s.frequency*h)
            .multiplyScalar(Math.exp(-2*s.damping*s.frequency*h));
          const speed = s.velocity.length();
          if (speed > 1e-9) {
            axis.copy(s.velocity).multiplyScalar(1/speed);
            delta.setFromAxisAngle(axis, speed*h);
            s.world.premultiply(delta).normalize();
          }
          // Clamp each link against this substep's target, retaining only inward speed.
          const angle = s.world.angleTo(target);
          if (angle > s.limit) {
            delta.copy(target).invert().premultiply(s.world);
            rotationVector(delta, axis).normalize();
            s.velocity.addScaledVector(axis, -Math.max(0, s.velocity.dot(axis)));
            s.world.slerp(target, 1-s.limit/angle).normalize();
          }
        }
        s.target.copy(desired);
        s.offset.copy(desired).invert().multiply(s.world).normalize();
      }
      // dt=0 (hit-stop / repeated render) preserves the exact local offset.
      s.bone.quaternion.copy(s.rest).multiply(s.offset);
      s.bone.updateMatrixWorld(true);
    }
  }
  STYLE_API.followBones = {
    enabled: links.length === 3,
    state: () => links.map(s => ({ name: s.bone.name, angle: 2*Math.acos(Math.min(1, Math.abs(s.offset.w))),
      limit: s.limit, offset: s.offset.toArray(), velocity: s.velocity.toArray() }))
  };
  return { step, reset };
}

// Print the previous pose onto the air as an ink silhouette. Project the real cloth,
// joints and weapon edges into the fixed camera plane when a teleport/roll emits a print.
function installInkEchoes(model, meshes) {
  const up = new T.Vector3(0, Math.SQRT1_2, -Math.SQRT1_2);
  const right = new T.Vector3(1, 0, 0), v = new T.Vector3();
  const patches = [];
  for (const mesh of meshes) {
    const groups = new Map(), geo = mesh.geometry, pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bone = mesh.name === 'Body' ? geo.attributes.skinIndex.getX(i) : 0;
      if (!groups.has(bone)) groups.set(bone, []);
      groups.get(bone).push(i);
    }
    // Support points of each garment section; roughly 250 vertices per impression.
    for (const indices of groups.values()) {
      const edge = new Set();
      for (let j = 0; j < 30; j++) {
        const y = 1 - 2 * (j + .5) / 30, r = Math.sqrt(1-y*y), a = j*2.39996;
        const dir = new T.Vector3(r*Math.cos(a), y, r*Math.sin(a));
        let best = -Infinity, idx;
        for (const i of indices) {
          const d = v.fromBufferAttribute(pos,i).dot(dir);
          if (d > best) { best = d; idx = i; }
        }
        edge.add(idx);
      }
      patches.push([mesh, [...edge]]);
    }
  }
  const maxVerts = patches.reduce((n, [, edge]) => n + 3 * edge.length, 0);
  // All twelve impressions share one GPU allocation. Each draw selects its own slice.
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.BufferAttribute(new Float32Array(3*maxVerts*GH.length),3).setUsage(T.DynamicDrawUsage));
  for (const [slot,g] of GH.entries()) {
    g.g.clear(); g.pairs.length = 0;
    const stamp = new T.Mesh(geom, g.mat); stamp.frustumCulled = false; g.mat.side = T.DoubleSide;
    g.start = slot*maxVerts; g.count = 0;
    stamp.onBeforeRender = () => geom.setDrawRange(g.start,g.count);
    g.g.add(stamp);
  }
  function hull(points) {
    points.sort((a,b) => a.x-b.x || a.y-b.y);
    function half(p) {
      const out = [];
      for (const c of p) {
        while (out.length >= 2) {
          const a = out[out.length-2], b = out[out.length-1];
          if ((b.x-a.x)*(c.y-a.y) > (b.y-a.y)*(c.x-a.x)) break;
          out.pop();
        }
        out.push(c);
      }
      out.pop(); return out;
    }
    return half(points).concat(half(points.reverse()));
  }
  // The live ice mask and the frozen ghosts read the same posed support points,
  // but write into separate fixed buffers. Sampling never advances the mixer.
  function writeOutline(buffer,start,origin) {
    model.getWorldPosition(origin);
    let count = 0;
    for (const [mesh,edge] of patches) {
      const outline = hull(edge.map(i => {
        mesh.localToWorld(mesh.boneTransform(i,v)).sub(origin);
        return { x:v.dot(right), y:v.dot(up) };
      }));
      for (let i=2; i<outline.length; i++) for (const p of [outline[0],outline[i-1],outline[i]])
        buffer.setXYZ(start+count++,p.x,p.y*up.y,p.y*up.z);
    }
    buffer.needsUpdate = true;
    return count;
  }
  ghost = function(life) {
    const g = GH[ghI++ % GH.length];
    g.count=writeOutline(geom.attributes.position,g.start,g.g.position);
    g.t = 0; g.life = life; g.mat.opacity = .4; g.g.visible = true;
  };
  return {maxVerts,writeOutline};
}
