// ✨ 효과 알갱이 묶음 — 같은 모양 여러 개를 한 번에 그림(안 쓰면 0번). 낚시 물보라(games/fishing/splash.js)·탁구 바운드(tableFx.js)가 같이 씀
import * as THREE from 'three';

export const NOISE = `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  // 둥글게 한 바퀴 돌아 이음매가 없는 잡음
  float ringN(float a, float k, float v) { return vn(vec2(cos(a), sin(a)) * k + vec2(v, v * 1.7) + 20.0); }`;

// 물건마다 값 묶음: A = 자리 xyz + 크기 · B = 나이 0~1 + 난수 + 세기 + 종류(k) · C(셰이더가 쓸 때만) = 속도 xyz
export function pool(scene, base, n, mat, order) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; for (const k of ['position', 'uv']) geo.setAttribute(k, base.attributes[k]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), B = A.clone().setUsage(THREE.DynamicDrawUsage);
  const C = /attribute vec3 aC/.test(mat.vertexShader) ? new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage) : null;
  geo.setAttribute('aA', A); geo.setAttribute('aB', B); if (C) geo.setAttribute('aC', C); geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = order; scene.add(mesh);
  const items = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, s: 1, t: 1, dur: 1, wait: 0, seed: 0, pow: 1, k: 0, vx: 0, vy: 0, vz: 0 }));
  let i = 0;
  return {
    mesh, items,
    add(o) { Object.assign(items[i++ % n], { t: 0, wait: 0, seed: Math.random(), pow: 1, k: 0, vx: 0, vy: 0, vz: 0 }, o); },
    write(dt, each) {
      let k = 0;
      for (const o of items) {
        if (o.t >= 1) continue;
        if (o.wait > 0) { o.wait -= dt; continue; }
        o.t += dt / o.dur; if (o.t >= 1) continue;
        each?.(o);
        A.setXYZW(k, o.x, o.y, o.z, o.s); C?.setXYZ(k, o.vx, o.vy, o.vz); B.setXYZW(k++, o.t, o.seed, o.pow, o.k);
      }
      geo.instanceCount = k; mesh.visible = k > 0;
      if (k) { A.needsUpdate = B.needsUpdate = true; if (C) C.needsUpdate = true; }
    },
  };
}
