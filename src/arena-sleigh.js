// 🛷 09시 '루돌프 눈썰매' 모양 (public/until09/js/07-car-models.js buildSleighTemplate 옮김). 앞 = -z, 뒤 = +z
// 썰매만 (앞에서 끄는 루돌프는 09시에서 반려동물 루돌프를 골랐을 때만 붙음 — 여기선 안 붙임)
import * as THREE from 'three';
import { std } from './arena-kit.js';

let tpl = null;
const PAINT = std(0xffffff);
function build() {
  const car = new THREE.Group();
  const darkRed = std(0x841616, { roughness: 0.45, metalness: 0.15 });
  const seatRed = std(0x992222, { roughness: 0.7 });
  const goldMat = std(0xf6cb52, { emissive: 0x5c3e08, emissiveIntensity: 0.35, metalness: 0.45, roughness: 0.32 });
  const sackMat = std(0xb08252, { roughness: 0.85 });
  const giftRed = std(0xd92b2b, { roughness: 0.45 });
  const giftGreen = std(0x2e7d47, { roughness: 0.45 });
  const giftCream = std(0xf6ebd6, { roughness: 0.5 });
  // 1) 금색 썰매 날
  for (const sd of [-1, 1]) {
    const x = sd * 0.88;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.48, -1.2), new THREE.Vector3(x, 0.14, -1.02), new THREE.Vector3(x, 0.08, -0.5), new THREE.Vector3(x, 0.08, 1.65), new THREE.Vector3(x, 0.24, 2.08)]);
    car.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.055, 8, false), goldMat));
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat); curl.position.set(x, 0.5, -1.2); car.add(curl);
    for (const z of [-0.55, 0.45, 1.45]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.44, 8), goldMat); s.position.set(x, 0.3, z); car.add(s); }
  }
  // 2) 곡선 빨간 옆판 2개
  const sh = new THREE.Shape();
  sh.moveTo(-0.85, 0.46); sh.lineTo(1.75, 0.46);
  sh.quadraticCurveTo(2.02, 0.55, 2.02, 1.38); sh.quadraticCurveTo(1.88, 1.46, 1.65, 1.32);
  sh.lineTo(0.85, 1.24); sh.quadraticCurveTo(0.5, 0.82, -0.15, 0.82);
  sh.quadraticCurveTo(-0.55, 0.85, -0.78, 1.22); sh.quadraticCurveTo(-1.02, 1.22, -0.98, 0.9);
  sh.quadraticCurveTo(-0.95, 0.55, -0.85, 0.46);
  const sideGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
  sideGeo.rotateY(-Math.PI / 2);
  for (const sd of [-1, 1]) {
    const p = new THREE.Mesh(sideGeo, PAINT); p.position.set(sd * 0.92 + (sd < 0 ? 0.14 : 0), 0, 0); car.add(p);
    const rc = new THREE.CatmullRomCurve3([new THREE.Vector3(sd * 0.92, 1.22, -0.82), new THREE.Vector3(sd * 0.92, 0.86, -0.2), new THREE.Vector3(sd * 0.92, 0.88, 0.42), new THREE.Vector3(sd * 0.92, 1.26, 0.9), new THREE.Vector3(sd * 0.92, 1.38, 1.96)]);
    car.add(new THREE.Mesh(new THREE.TubeGeometry(rc, 20, 0.055, 8, false), goldMat));
  }
  // 3) 바닥 · 앞판 · 뒷판 · 좌석
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); car.add(o); return o; };
  const roll = (r, len, m, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), m); o.rotation.z = Math.PI / 2; o.position.set(0, y, z); car.add(o); };
  box(1.76, 0.14, 2.65, darkRed, 0, 0.5, 0.48);
  box(1.78, 0.72, 0.18, PAINT, 0, 0.84, -0.84);
  roll(0.11, 1.94, PAINT, 1.2, -0.84); roll(0.055, 2.02, goldMat, 1.28, -0.84);
  box(1.78, 0.86, 0.18, PAINT, 0, 0.92, 1.86);
  roll(0.055, 2.02, goldMat, 1.39, 1.94);
  box(1.52, 0.24, 0.68, seatRed, 0, 0.66, 0.18);
  box(1.52, 0.56, 0.18, seatRed, 0, 0.94, 0.54);
  // 4) 뒤칸 선물 상자 + 보따리
  const gift = (w, h, d, bm, rm, x, y, z, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bm));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.02, d * 0.22), rm));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, h + 0.02, d + 0.03), rm));
    car.add(g);
  };
  gift(0.56, 0.52, 0.56, giftRed, goldMat, -0.02, 1.22, 1.44, 0.08);
  gift(0.48, 0.44, 0.48, giftCream, giftRed, -0.44, 1.06, 1.04, -0.14);
  gift(0.62, 0.52, 0.62, giftGreen, goldMat, 0.42, 1.12, 1.18, 0);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), sackMat); sack.scale.set(1, 1.15, 0.95); sack.position.set(-0.46, 1.24, 1.5); car.add(sack);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 8), sackMat); top.rotation.x = Math.PI; top.position.set(-0.46, 1.66, 1.5); car.add(top);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 6, 12), giftRed); tie.rotation.x = Math.PI / 2; tie.position.set(-0.46, 1.56, 1.5); car.add(tie);
  return car;
}

export function makeSleigh(color = 0xc81e1e) {
  if (!tpl) tpl = build();
  const mesh = tpl.clone();
  const paint = std(color, { metalness: 0.35, roughness: 0.3 });
  mesh.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; if (o.material === PAINT) o.material = paint; });
  return mesh;
}
