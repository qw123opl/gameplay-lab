// Opt-in character lighting. Scene/FX lamps and the shared simulation stay intact.
function assassinShadingOptions(search = location.search) {
  const p = new URLSearchParams(search), preset = p.get('shading') === 'toon';
  const key = p.get('key') || (preset ? 'camera' : 'scene');
  const ramp = p.get('ramp') || (preset ? '3' : 'off');
  const rim = Number(p.get('rim') ?? (preset ? '.22' : '0'));
  if (p.has('shading') && !['standard', 'toon'].includes(p.get('shading')) ||
      !['camera', 'scene'].includes(key) || !['off', '2', '3'].includes(ramp) ||
      !Number.isFinite(rim) || rim < 0 || rim > 1) throw Error('打光參數無效');
  return { key, ramp, rim, active: key === 'camera' || ramp !== 'off' || rim > 0 };
}

function prepareAssassinShading(gltf, options) {
  if (!options.active) return;
  // Explicitly opting into lighting also re-lights baked albedo. Its painted
  // shadows remain; v3/inkhat are the recommended sources for this mode.
  const saved = Math.random, replacements = new Map();
  Math.random = rng(0x713ac);
  try {
    gltf.scene.traverse(mesh => {
      if (!mesh.isMesh || !mesh.material.isMeshBasicMaterial) return;
      const source = mesh.material;
      if (!replacements.has(source)) replacements.set(source, new T.MeshStandardMaterial({
        name: source.name, map: source.map, color: source.color, vertexColors: source.vertexColors,
        side: source.side, skinning: true, roughness: 1, metalness: 0
      }));
      mesh.material = replacements.get(source);
    });
  } finally { Math.random = saved; }
}

function installAssassinShading(gltf, options) {
  const state = { ...options }, materials = new Set();
  gltf.scene.traverse(o => { if (o.isMesh) materials.add(o.material); });
  // No shader/material/frame changes at all on the default path.
  const uniforms = { inkRim: { value: state.rim },
    inkKeyColor: { value: new T.Color() }, inkSceneRim: { value: new T.Color() } };
  const keyDirection = new T.Vector3(-.28, .45, .85).normalize();
  function update() {
    uniforms.inkKeyColor.value.copy(sun.color).multiplyScalar(sun.intensity * .75);
    uniforms.inkSceneRim.value.copy(hemi.color).multiplyScalar(hemi.intensity * .32);
    uniforms.inkSceneRim.value.r += rim.color.r * rim.intensity * .5;
    uniforms.inkSceneRim.value.g += rim.color.g * rim.intensity * .5;
    uniforms.inkSceneRim.value.b += rim.color.b * rim.intensity * .5;
  }
  if (state.active) {
    for (const mat of materials) {
      if (state.ramp !== 'off') { mat.roughness = 1; mat.metalness = 0; }
      const compile = mat.onBeforeCompile, cacheKey = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => cacheKey + ':ink-light:' + state.key + ':' + state.ramp;
      mat.onBeforeCompile = (shader, renderer) => {
        compile.call(mat, shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = 'uniform float inkRim; uniform vec3 inkKeyColor, inkSceneRim;\n' + shader.fragmentShader;
        let begin = T.ShaderChunk.lights_fragment_begin;
        if (state.ramp !== 'off') begin = 'vec3 inkLocalDiffuse = vec3(0.);\n' + begin.replace(
          '#if ( NUM_DIR_LIGHTS > 0 )',
          'inkLocalDiffuse = reflectedLight.directDiffuse;\n#if ( NUM_DIR_LIGHTS > 0 )');
        if (state.key === 'camera') {
          // r128 sorts the sole shadow-casting directional (sun) first. Retain
          // 25% of that world light, plus all other lamps and their attenuation.
          begin = begin.replace(
            'directionalLight = directionalLights[ i ];',
            'directionalLight = directionalLights[ i ];\n#if UNROLLED_LOOP_INDEX == 0\n directionalLight.color *= .25;\n#endif');
          shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
            #include <lights_fragment_end>
            reflectedLight.directDiffuse += material.diffuseColor * inkKeyColor *
              max(0., dot(normal, normalize(vec3(-.28, .45, .85))));`);
        }
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', begin);
        const ramp = state.ramp === 'off' ? '' : `
          vec3 inkDiffuse = max(vec3(0.), reflectedLight.directDiffuse + reflectedLight.indirectDiffuse - inkLocalDiffuse);
          vec3 inkIllumination = inkDiffuse / max(material.diffuseColor, vec3(.00001));
          float inkLuma = dot(inkIllumination, vec3(.2126,.7152,.0722));
          float inkBand = ${state.ramp === '2' ? 'inkLuma < .95 ? .48 : 1.30' : 'inkLuma < .65 ? .38 : (inkLuma < 1.25 ? .85 : 1.45)'};
          // Preserve coloured environmental illumination and absolute darkness.
          // High-energy FX can exceed the top band instead of being clipped away.
          inkBand *= min(1., inkLuma / .22);
          inkBand += max(0., inkLuma - 1.8);
          // Local lamps and transient FX retain continuous intensity/attenuation.
          reflectedLight.directDiffuse = inkDiffuse * inkBand / max(inkLuma, .00001) + inkLocalDiffuse;
          reflectedLight.indirectDiffuse = vec3(0.);
          reflectedLight.directSpecular = reflectedLight.indirectSpecular = vec3(0.);`;
        shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `
          #include <aomap_fragment>
          ${ramp}
          float inkEdge = smoothstep(.48,.90,1.-abs(dot(normal, geometry.viewDir)));
          reflectedLight.directDiffuse += inkSceneRim * inkRim * inkEdge;`);
      };
      mat.needsUpdate = true;
    }
    // Update immediately before drawing, including capture and paused frames.
    const before = gltf.scene.children.filter(o => o.isMesh);
    gltf.scene.traverse(o => { if (o.isMesh && !before.includes(o)) before.push(o); });
    for (const mesh of before) {
      const previous = mesh.onBeforeRender;
      mesh.onBeforeRender = function(...args) { update(); previous.apply(this, args); };
    }
    update();
  }
  STYLE_API.shading = {
    state: () => ({ ...state, keyDirectionView: keyDirection.toArray(),
      sourceBaked: STYLE_API.model.unlit, relit: state.active && STYLE_API.model.unlit }),
    setRim(value) {
      if (!state.active || !Number.isFinite(value) || value < 0 || value > 1) throw Error('輪廓光須為 0..1，並先開啟打光');
      uniforms.inkRim.value = state.rim = value;
    }
  };
  const form = document.getElementById('shadingForm');
  for (const name of ['key', 'ramp', 'rim']) form.elements[name].value = String(state[name]);
  document.getElementById('shadingStatus').textContent = state.active && STYLE_API.model.unlit
    ? '烘焙貼圖重新受光；貼圖原有陰影仍在，建議選 v3 或深墨斗笠。' : '';
  form.onsubmit = event => {
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set('shading', 'standard');
    for (const name of ['key', 'ramp', 'rim']) url.searchParams.set(name, form.elements[name].value);
    location.href = url.href;
  };
  form.elements.rim.oninput = event => {
    document.getElementById('rimValue').value = event.target.value;
    if (state.active) STYLE_API.shading.setRim(Number(event.target.value));
  };
  document.getElementById('rimValue').value = state.rim;
  for (const [id, value] of [['shadingOriginal','standard'], ['shadingToon','toon']]) {
    const url = new URL(location.href); url.searchParams.set('shading', value);
    for (const key of ['key', 'ramp', 'rim']) url.searchParams.delete(key);
    document.getElementById(id).href = url.href;
  }
}
