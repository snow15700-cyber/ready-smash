// 🔗 멀리 보이는 그림 한 장 (낮·밤을 섞음, 안개색에 옅게 물듦) — 광장 → 마을(farVillage.js)과 마을 → 광장(farPlaza.js)이 같이 씀
import * as THREE from 'three';

// 먼 그림만의 안개: mix(c) = 안개색 c를 섞는 셰이더 한 줄. 광장 기본 화면은 색 보정을 재질 안에서 하고 그 앞에 안개를 섞음(plazaGrade.js)
//  → 여기도 그 자리에서 한 번만 섞음 (안 그러면 250m 밖이라 보통 안개가 먼저 다 덮고, 우리 안개가 또 섞여 뿌옇게 됨)
export function farFog(sh, mix) {
  const own = (c) => `#ifdef USE_FOG\n${mix(c)}\n#endif`, grade = THREE.ShaderChunk.tonemapping_fragment.includes('gradeA');
  if (!grade) { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', own('fogColor')); return; }
  sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', `
#if defined( TONE_MAPPING )
  if ( gradeA.x > 0.0 ) {
    ${own('sRGBTransferEOTF(vec4(fogColor, 1.0)).rgb')}
    gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
  }
#endif`).replace('#include <fog_fragment>', `
#if defined( TONE_MAPPING )
  if ( gradeA.x <= 0.0 )
#endif
  {
    ${own('fogColor')}
  }`);
}

// night = { value: 0~1 } · haze = 안개색 섞는 정도(셰이더 식) · shore = 물가 높이(아래에서 0~1, 물안개로 스며듦 · null = 안 함) · ends = 양옆 스며드는 폭 · dim = 밤에 불빛 아닌 곳을 어둡게
export function farPicture(day, dark, { w, h, night, haze, shore, ends, dim = 0.4 }) {
  const L = new THREE.TextureLoader(), tex = (n) => { const t = L.load(`/plaza-village/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const nightMap = { value: tex(dark) }, mt = new THREE.MeshBasicMaterial({ map: tex(day), transparent: true, depthWrite: false });
  mt.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { fvNight: night, fvMap: nightMap });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float fvNight;\nuniform sampler2D fvMap;')
      .replace('#include <map_fragment>', `vec4 fvD = texture2D(map, vMapUv), fvN = texture2D(fvMap, vMapUv);
        diffuseColor = mix(fvD, fvN, fvNight);
        ${ends ? `diffuseColor.a *= smoothstep(0.0, ${ends.toFixed(2)}, min(vMapUv.x, 1.0 - vMapUv.x) - 0.16 * vMapUv.y);` : ''}
        ${shore != null ? `diffuseColor.a *= smoothstep(${(shore - 0.02).toFixed(2)}, ${(shore + 0.13).toFixed(2)}, vMapUv.y);` : ''}
        float fvLit = fvNight * smoothstep(0.15, 0.4, diffuseColor.r);
        diffuseColor.rgb *= 1.0 - ${dim.toFixed(2)} * (fvNight - fvLit);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.35, 0.98, 0.58), fvNight * smoothstep(0.2, 0.45, diffuseColor.r)); // 불빛은 따뜻하게`);
    farFog(sh, (c) => `gl_FragColor.rgb = mix(gl_FragColor.rgb, ${c}, (${haze}) * (1.0 - 0.7 * fvLit));`); // 밝은 창·등은 안개를 덜 먹음
  };
  mt.addEventListener('dispose', () => nightMap.value.dispose()); // 낮 그림은 map으로 정리됨
  mt.customProgramCacheKey = () => `farPic${haze}${shore}${ends}${dim}`;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt);
}
