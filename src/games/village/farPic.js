// 🔗 멀리 보이는 그림 한 장 (낮·밤을 섞음, 안개색에 옅게 물듦) — 광장 → 마을(farVillage.js)과 마을 → 광장(farPlaza.js)이 같이 씀
import * as THREE from 'three';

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
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.35, 0.98, 0.58), fvNight * smoothstep(0.2, 0.45, diffuseColor.r)); // 불빛은 따뜻하게`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, (${haze}) * (1.0 - 0.7 * fvLit)); // 밝은 창·등은 안개를 덜 먹음
      #endif`);
  };
  mt.addEventListener('dispose', () => nightMap.value.dispose()); // 낮 그림은 map으로 정리됨
  mt.customProgramCacheKey = () => `farPic${haze}${shore}${ends}${dim}`;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt);
}
