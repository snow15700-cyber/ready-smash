// 🚗 둥근 옛날 오픈카 (참고 그림 docs/dev/ref/museum/1-main.jpg) — 앞 = −z, 길이 약 4m, 바퀴 바닥 y 0
import * as THREE from 'three';
import { M, lit, box, cyl, sphere, tube, rod, group, mold } from './kit.js';

export function retroCar() {
  const g = new THREE.Group(), paint = M(0xee7b2d, { roughness: 0.38, metalness: 0.08 }), chrome = M(0xc9ccd0, { roughness: 0.3, metalness: 0.45 }), dark = M(0x3a2c28), tire = M(0x2b2b30), seat = M(0x6b4430);
  const Z = 1.98, W = 0.82;
  const top = (z) => { const t = z / Z; return 0.93 - 0.17 * Math.max(0, -t) ** 2.2 - 0.13 * Math.max(0, t) ** 2.4; };
  const body = new THREE.Mesh(mold(new THREE.BoxGeometry(2, 2, 2, 20, 12, 40), (v) => { // 긴 비누 모양: 앞뒤·모서리를 둥글게
    const t = v.z, ax = Math.abs(v.x), end = (1 - Math.abs(t) ** 5) ** 0.32, sq = 1 / (ax ** 5 + Math.abs(v.y) ** 5 || 1) ** 0.2, k = Math.max(ax, Math.abs(v.y)) * sq;
    const hw = W * (0.8 + 0.2 * end) * (1 - 0.05 * t * t), hi = top(t * Z), lo = 0.27 + 0.1 * Math.abs(t) ** 6, mid = (hi + lo) / 2, hh = ((hi - lo) / 2) * (0.52 + 0.48 * end);
    v.set(v.x * k * hw, mid + v.y * k * hh, t * Z);
  }), paint); body.castShadow = body.receiveShadow = true; g.add(body);
  for (const s of [-1, 1]) for (const z of [-1.18, 1.18]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), paint); f.scale.set(0.27, z < 0 ? 0.42 : 0.43, 0.62); f.position.set(s * 0.68, 0.54, z); f.castShadow = true; g.add(f); // 바퀴 위 둥근 펜더
    const w = group(g, s * 0.84, 0.35, z); w.rotation.z = Math.PI / 2;
    cyl(w, 0.4, 0.4, 0.1, dark, 0, 0, 0, 24); cyl(w, 0.35, 0.35, 0.24, tire, 0, 0, 0, 26); cyl(w, 0.21, 0.21, 0.26, chrome, 0, 0, 0, 22); cyl(w, 0.12, 0.12, 0.29, M(0x8f9296, { metalness: 0.4 }), 0, 0, 0, 16);
  }
  // 앉는 곳
  const pit = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), dark); pit.scale.set(0.61, 0.16, 0.86); pit.position.set(0, 0.88, 0.42); g.add(pit);
  for (const s of [-1, 1]) { box(g, 0.48, 0.2, 0.5, seat, s * 0.28, 0.92, 0.38, 0.08); const b = box(g, 0.48, 0.5, 0.17, seat, s * 0.28, 1.09, 0.7, 0.08); b.rotation.x = 0.16; }
  const top0 = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.13, 10, 24, Math.PI), M(0x4a332b)); top0.rotation.x = Math.PI / 2; top0.scale.set(1, 0.72, 1); top0.position.set(0, 0.98, 0.82); top0.castShadow = true; g.add(top0); // 접은 지붕
  box(g, 1.18, 0.09, 0.2, dark, 0, 0.96, -0.36, 0.04); const wh = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 20), M(0x2b2b30)); wh.position.set(-0.28, 1.09, -0.08); wh.rotation.x = -0.45; g.add(wh);
  const ws = group(g, 0, 0.93, -0.48); ws.rotation.x = 0.42; // 앞유리
  tube(ws, [[-0.63, 0, 0], [-0.58, 0.36, 0], [-0.44, 0.45, 0], [0.44, 0.45, 0], [0.58, 0.36, 0], [0.63, 0, 0]], 0.027, chrome, 32); rod(ws, [-0.63, 0.01, 0], [0.63, 0.01, 0], 0.026, chrome); rod(ws, [0, 0, 0], [0, 0.45, 0], 0.014, chrome);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.42), new THREE.MeshStandardMaterial({ color: 0xcfe8f2, transparent: true, opacity: 0.3, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })); gl.position.y = 0.22; ws.add(gl);
  // 앞: 눈·그릴·범퍼
  for (const s of [-1, 1]) {
    const l = group(g, s * 0.6, 0.72, -1.72); l.rotation.x = -Math.PI / 2; cyl(l, 0.18, 0.18, 0.2, chrome, 0, 0, 0, 22); sphere(l, 0.145, lit(0xfff3cc, 0.7, 1.7), 0, 0.07, 0, 16);
    rod(g, [s * 0.76, 0.98, -0.42], [s * 0.92, 1.06, -0.44], 0.018, chrome); const m = sphere(g, 0.09, chrome, s * 0.96, 1.08, -0.44, 12); m.scale.z = 0.55;
    box(g, 0.02, 0.025, 0.2, chrome, s * 0.835, 0.78, 0.28); sphere(g, 0.07, lit(0xe0453a, 0.4, 1.3), s * 0.62, 0.64, 1.86, 12);
    box(g, 0.012, 0.42, 0.012, M(0xb9591c), s * 0.826, 0.66, -0.28); box(g, 0.012, 0.42, 0.012, M(0xb9591c), s * 0.826, 0.66, 0.42); // 문 선
  }
  const gr = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), chrome); gr.scale.set(0.43, 0.165, 0.1); gr.position.set(0, 0.56, -1.9); g.add(gr); const gi = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), M(0x44474d)); gi.scale.set(0.38, 0.125, 0.1); gi.position.set(0, 0.56, -1.925); g.add(gi);
  for (const y of [-0.07, 0, 0.07]) box(g, 0.66 - Math.abs(y) * 2, 0.018, 0.02, chrome, 0, 0.56 + y, -2.02);
  for (const z of [-1, 1]) { tube(g, [[-0.84, 0.37, z * 1.72], [-0.68, 0.37, z * 1.99], [0, 0.37, z * 2.08], [0.68, 0.37, z * 1.99], [0.84, 0.37, z * 1.72]], 0.075, chrome, 30); for (const s of [-1, 1]) box(g, 0.1, 0.24, 0.11, chrome, s * 0.36, 0.41, z * 2.08, 0.04); }
  const v = group(g, 0, 0.77, -1.76); for (const s of [-1, 1]) rod(v, [0, 0, 0], [s * 0.13, 0.05, 0.05], 0.013, chrome, 6);
  return g;
}
