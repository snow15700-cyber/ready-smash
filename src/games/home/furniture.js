// 🏠 내 집 — 가구 모양·크기 (docs/dev/home.md 3단계 · 0단계 묶음 ② 기본 가구 8개, 참고 그림 docs/dev/ref/home/0-6-starter-8.jpg)
// 크기는 0.5m 칸 단위(w = x 칸 폭, d = z 칸 깊이, m). 모델 원점 = 바닥 칸 가운데, 앞 = +z (등받이·머리판은 −z 쪽).
// wall: true = 벽 가구(벽 칸에만, 원점 = 벽면 위 가운데, 앞 = +z). 가격·판매는 서버 SQL(3단계).
import * as THREE from 'three';
import { smoothPts } from '../../outfits.js';
import { canvasTex, seeded } from '../../arena-kit.js';
import { rbox, toon, glassMat } from './homeBuild.js';

const C = { wood: 0xd5a06a, woodDark: 0xb98450, cream: 0xfbf3e2, mint: 0xa9d8c9, red: 0xe0333c, blue: 0x3f6fb5, sky: 0x9cc8e6, peach: 0xf2b294, ball: 0xff8a3d, navy: 0x2f3d5c, terracotta: 0xd9825b, leaf: 0x5fa64f, white: 0xffffff, gold: 0xf2c14e };

function cyl(p, rt, rb, h, m, x, y, z, seg = 16) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; p.add(c);
  return c;
}
function ball(p, r, m, x, y, z, seg = 12) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), m);
  s.position.set(x, y, z); s.castShadow = true; p.add(s);
  return s;
}
function lathe(p, pts, m, x, y, z, seg = 24) {
  const l = new THREE.Mesh(new THREE.LatheGeometry(smoothPts(pts, 24).map(([r, yy]) => new THREE.Vector2(r, yy)), seg), m);
  l.position.set(x, y, z); l.castShadow = true; l.receiveShadow = true; p.add(l);
  return l;
}
// 윗변이 둥글게 솟은 판 (침대 머리판·의자 등받이)
function archPanel(p, w, h, t, bulge, m, x, y, z) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.quadraticCurveTo(0, h + bulge * 2, -w / 2, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -(t - 0.02) / 2);
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; p.add(mesh);
  return mesh;
}
// 작은 탁구채 + 공 (탁구 색 소품)
function paddle(p, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  cyl(g, 0.085, 0.085, 0.015, toon(C.red), 0, 0.008, 0, 20);
  rbox(g, 0.035, 0.022, 0.1, toon(C.wood), 0, 0.011, 0.12, 0.008);
  ball(g, 0.022, toon(C.ball), 0.16, 0.022, -0.05);
  return g;
}
function picTex() {
  return canvasTex(160, 200, (g) => {
    g.fillStyle = '#cfe8f6'; g.fillRect(0, 0, 160, 200);
    g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(116, 54, 18, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(48, 48, 26, 10, 0, 0, 7); g.fill();
    g.fillStyle = '#8cc46a'; g.beginPath(); g.moveTo(0, 200); g.lineTo(0, 120); g.quadraticCurveTo(60, 80, 110, 130); g.quadraticCurveTo(140, 110, 160, 118); g.lineTo(160, 200); g.fill();
    g.fillStyle = '#6fae55'; g.beginPath(); g.moveTo(0, 200); g.lineTo(0, 160); g.quadraticCurveTo(80, 120, 160, 165); g.lineTo(160, 200); g.fill();
  });
}

const BUILD = {
  // 🛏️ 1인 침대 (1.0 × 2.0) — 나무 틀 · 둥근 머리판 · 공 모양 기둥 머리 · 줄무늬 이불
  bed(g) {
    const w = toon(C.wood), wd = toon(C.woodDark);
    for (const [sx, sz, h] of [[-1, -1, 0.92], [1, -1, 0.92], [-1, 1, 0.62], [1, 1, 0.62]]) {
      rbox(g, 0.09, h, 0.09, w, sx * 0.455, h / 2, sz * 0.955, 0.02); ball(g, 0.055, w, sx * 0.455, h + 0.03, sz * 0.955);
    }
    archPanel(g, 0.82, 0.42, 0.06, 0.08, w, 0, 0.36, -0.955);
    archPanel(g, 0.82, 0.18, 0.06, 0.05, w, 0, 0.32, 0.955);
    for (const sx of [-1, 1]) rbox(g, 0.06, 0.14, 1.82, wd, sx * 0.455, 0.27, 0, 0.02);
    rbox(g, 0.86, 0.2, 1.84, toon(C.cream), 0, 0.42, 0, 0.07); // 매트리스
    const pil = rbox(g, 0.6, 0.12, 0.32, toon(C.white), 0, 0.57, -0.68, 0.06); pil.scale.y = 0.9;
    rbox(g, 0.92, 0.07, 1.3, toon(C.mint), 0, 0.55, 0.3, 0.035); // 이불
    rbox(g, 0.93, 0.075, 0.3, toon(C.red), 0, 0.555, 0.66, 0.035);
    rbox(g, 0.93, 0.075, 0.08, toon(C.cream), 0, 0.556, 0.42, 0.03);
    rbox(g, 0.93, 0.09, 0.22, toon(C.cream), 0, 0.565, -0.3, 0.04); // 접은 이불 끝
  },
  // 🏓 책상 A: 탁구대 책상 (참고 그림 0-6 그대로) (1.0 × 0.5)
  desk(g) {
    const w = toon(C.wood);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = cyl(g, 0.03, 0.025, 0.62, w, sx * 0.44, 0.31, sz * 0.19, 8); l.rotation.z = sx * 0.03; }
    rbox(g, 0.84, 0.1, 0.36, toon(C.woodDark), 0, 0.57, 0, 0.02);
    rbox(g, 0.34, 0.07, 0.02, w, 0, 0.57, 0.185, 0.01); ball(g, 0.018, toon(C.gold), 0, 0.57, 0.2);
    rbox(g, 1.0, 0.05, 0.5, toon(C.blue), 0, 0.645, 0, 0.015);
    const wm = toon(C.white);
    for (const sz of [-1, 1]) rbox(g, 0.98, 0.052, 0.018, wm, 0, 0.646, sz * 0.24, 0.005);
    for (const sx of [-1, 1]) rbox(g, 0.018, 0.052, 0.48, wm, sx * 0.49, 0.646, 0, 0.005);
    rbox(g, 0.98, 0.052, 0.008, wm, 0, 0.646, 0, 0.003);
    paddle(g, 0.12, 0.67, 0.02, -0.5);
  },
  // 📚 책상 B: 서랍장이 달린 나무 책상 (1.0 × 0.5)
  deskB(g) {
    const w = toon(C.wood), wd = toon(C.woodDark);
    rbox(g, 1.0, 0.05, 0.5, w, 0, 0.645, 0, 0.02);
    rbox(g, 0.34, 0.6, 0.44, wd, 0.3, 0.31, 0, 0.03);
    for (const yy of [0.18, 0.42]) { rbox(g, 0.3, 0.2, 0.02, w, 0.3, yy, 0.225, 0.02); ball(g, 0.018, toon(C.gold), 0.3, yy, 0.245); }
    for (const sz of [-1, 1]) cyl(g, 0.028, 0.024, 0.62, w, -0.44, 0.31, sz * 0.19, 8);
    for (const [k, col] of [[0, C.red], [1, C.blue], [2, C.mint]]) rbox(g, 0.05, 0.2 - k * 0.02, 0.16, toon(col), -0.36 + k * 0.055, 0.77 - k * 0.01, -0.12, 0.01);
  },
  // 🪑 의자 (0.5 × 0.5) — 파란 방석 · 둥근 등받이
  chair(g) {
    const w = toon(C.wood);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.026, 0.02, 0.4, w, sx * 0.16, 0.2, sz * 0.16, 8);
    rbox(g, 0.42, 0.05, 0.42, w, 0, 0.42, 0, 0.02);
    rbox(g, 0.38, 0.06, 0.38, toon(C.sky), 0, 0.47, 0.01, 0.03);
    for (const sx of [-1, 1]) rbox(g, 0.045, 0.42, 0.045, w, sx * 0.17, 0.62, -0.18, 0.015);
    archPanel(g, 0.4, 0.2, 0.05, 0.05, w, 0, 0.66, -0.19);
  },
  // ⭕ 동그란 러그 (지름 1.5 = 3 × 3칸) — 땋은 줄 동심원
  rug(g) {
    const cols = [C.cream, C.sky, C.cream, C.peach, C.cream, C.sky, C.cream, C.peach];
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20), toon(C.cream)); disc.position.y = 0.01; g.add(disc);
    cols.forEach((c, i) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.13 + i * 0.085, 0.045, 5, 48), toon(c));
      t.rotation.x = Math.PI / 2; t.scale.z = 0.4; t.position.y = 0.018; t.receiveShadow = true; g.add(t);
    });
  },
  // 💡 스탠드 (0.5 × 0.5) — 둥근 받침 · 나무 기둥 · 빛나는 갓 · 당김 줄
  lamp(g) {
    const w = toon(C.wood);
    lathe(g, [[0.001, 0], [0.17, 0.0], [0.19, 0.03], [0.16, 0.06], [0.04, 0.075], [0.001, 0.08]], w, 0, 0, 0);
    cyl(g, 0.025, 0.03, 1.15, w, 0, 0.64, 0, 10);
    const shade = new THREE.MeshToonMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.3, side: THREE.DoubleSide });
    const sh = new THREE.Mesh(new THREE.LatheGeometry(smoothPts([[0.24, 0], [0.22, 0.12], [0.17, 0.26], [0.13, 0.32]], 16).map(([r, yy]) => new THREE.Vector2(r, yy)), 24, 0, Math.PI * 2), shade);
    sh.position.y = 1.08; g.add(sh);
    ball(g, 0.05, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), 0, 1.12, 0);
    cyl(g, 0.004, 0.004, 0.22, toon(C.woodDark), 0.1, 1.0, 0.06, 4); ball(g, 0.022, w, 0.1, 0.88, 0.06);
    const pl = new THREE.PointLight(0xffd59a, 0.45, 2.4, 2); pl.position.y = 1.0; g.add(pl);
  },
  // 🪴 화분 (0.5 × 0.5) — 테라코타 화분 + 넓은 잎 7장
  plant(g) {
    lathe(g, [[0.001, 0], [0.13, 0], [0.16, 0.2], [0.18, 0.3], [0.2, 0.31], [0.2, 0.36], [0.17, 0.36], [0.001, 0.34]], toon(C.terracotta), 0, 0, 0);
    cyl(g, 0.17, 0.17, 0.02, toon(0x6b4a33), 0, 0.345, 0, 20);
    const lm = toon(C.leaf, { flatShading: true }), lm2 = toon(0x7cbf5e, { flatShading: true }), sm = toon(0x4f8a42);
    const r = seeded(5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + r() * 0.5, tilt = (i % 2 ? 0.35 : 0.7) + r() * 0.2, len = 0.18 + r() * 0.14;
      const arm = new THREE.Group(); arm.position.y = 0.34; arm.rotation.set(0, a, 0); g.add(arm);
      const piv = new THREE.Group(); piv.rotation.x = tilt; arm.add(piv); // 바깥으로 기울기
      cyl(piv, 0.009, 0.012, len, sm, 0, len / 2, 0, 5);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), i % 2 ? lm : lm2);
      leaf.scale.set(0.085, 0.17, 0.018); leaf.position.set(0, len + 0.14, 0.02); leaf.rotation.x = 0.35; leaf.castShadow = true; piv.add(leaf);
    }
  },
  // 🐟 작은 수조 (1.0 × 0.5) — 나무 받침장 위 유리 수조 · 모래 · 돌 · 수초 · 물고기 2마리 (6단계에서 진짜 물고기)
  tank(g) {
    const w = toon(C.wood), wd = toon(C.woodDark);
    rbox(g, 0.98, 0.44, 0.48, w, 0, 0.22, 0, 0.03);
    for (const sx of [-1, 1]) { rbox(g, 0.44, 0.32, 0.02, wd, sx * 0.235, 0.22, 0.245, 0.02); ball(g, 0.016, toon(C.gold), sx * 0.04, 0.22, 0.26); }
    const y0 = 0.44, H = 0.44;
    rbox(g, 0.8, 0.05, 0.38, toon(C.navy), 0, y0 + 0.025, 0, 0.015);
    for (const sz of [-1, 1]) rbox(g, 0.8, 0.03, 0.03, toon(C.navy), 0, y0 + H, sz * 0.175, 0.01); // 위 테두리만 (물이 보이게)
    for (const sx of [-1, 1]) rbox(g, 0.03, 0.03, 0.38, toon(C.navy), sx * 0.385, y0 + H, 0, 0.01);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(g, 0.025, H - 0.04, 0.025, toon(C.navy), sx * 0.385, y0 + 0.03 + (H - 0.04) / 2, sz * 0.175, 0.008);
    const water = new THREE.Mesh(new THREE.BoxGeometry(0.76, H * 0.82, 0.34), new THREE.MeshStandardMaterial({ color: 0x7cc7ef, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
    water.position.set(0, y0 + 0.05 + H * 0.41, 0); g.add(water);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.78, H - 0.04, 0.36), glassMat()); gl.position.set(0, y0 + 0.03 + (H - 0.04) / 2, 0); g.add(gl);
    rbox(g, 0.75, 0.05, 0.33, toon(C.cream - 0x080c10), 0, y0 + 0.075, 0, 0.02);
    const rk = toon(0x9aa3ad, { flatShading: true });
    for (const [x, z, s] of [[-0.25, 0.05, 0.06], [0.22, -0.06, 0.05], [0.28, 0.08, 0.035]]) ball(g, s, rk, x, y0 + 0.1, z, 6);
    const sw = toon(0x4fa35a);
    for (const [x, z, h] of [[-0.3, -0.08, 0.26], [-0.25, -0.1, 0.2], [0.3, -0.1, 0.22]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.025, h, 5), sw); c.position.set(x, y0 + 0.1 + h / 2, z); c.rotation.z = (x > 0 ? -1 : 1) * 0.15; g.add(c); }
    const fishes = [];
    for (const [x, y, z, col] of [[-0.05, 0.27, 0.03, C.ball], [0.12, 0.18, -0.04, 0xffb04a]]) {
      const f = new THREE.Group(); f.position.set(x, y0 + y, z); g.add(f);
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), toon(col)); body.scale.set(0.055, 0.035, 0.022); f.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.05, 4), toon(col)); tail.rotation.z = Math.PI / 2; tail.position.x = -0.07; f.add(tail);
      ball(f, 0.007, toon(0x222222), 0.035, 0.01, 0.018, 6);
      fishes.push(f);
    }
    g.userData.tick = (t) => fishes.forEach((f, i) => { const a = t * 0.6 + i * 2; f.position.x = Math.sin(a) * 0.22; f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; });
  },
  // 🖼️ 액자 A: 벽에 거는 액자 (벽 가구, 폭 0.5)
  frame(g) {
    rbox(g, 0.5, 0.62, 0.05, toon(0x6fa0cf), 0, 0, 0.025, 0.02);
    rbox(g, 0.42, 0.54, 0.02, toon(C.cream), 0, 0, 0.045, 0.005);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), toon(0xffffff, { map: picTex() })); pic.position.set(0, 0, 0.057); g.add(pic);
  },
  // 🖼️ 액자 B: 책상·선반 위에 세우는 액자 (받침 다리)
  frameB(g) {
    const f = new THREE.Group(); f.position.set(0, 0.17, 0); f.rotation.x = -0.18; g.add(f);
    rbox(f, 0.26, 0.32, 0.03, toon(0x6fa0cf), 0, 0, 0, 0.012);
    rbox(f, 0.21, 0.27, 0.012, toon(C.cream), 0, 0, 0.012, 0.004);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.21), toon(0xffffff, { map: picTex() })); pic.position.set(0, 0, 0.02); f.add(pic);
    const leg = rbox(g, 0.04, 0.3, 0.015, toon(C.wood), 0, 0.15, -0.08, 0.006); leg.rotation.x = 0.35;
  },
};

// 목록 (가구점·꾸미기에서 씀). w·d = 바닥 칸 크기(m) · h = 높이(m) · wall = 벽 가구 · on = 책상 위에도 놓임
export const FURNITURE = [
  { id: 'bed', name: '침대', icon: '🛏️', w: 1.0, d: 2.0, h: 0.95 },
  { id: 'desk', name: '책상 A · 탁구대 책상', icon: '🏓', w: 1.0, d: 0.5, h: 0.67 },
  { id: 'deskB', name: '책상 B · 나무 책상', icon: '📚', w: 1.0, d: 0.5, h: 0.87 },
  { id: 'chair', name: '의자', icon: '🪑', w: 0.5, d: 0.5, h: 0.92 },
  { id: 'rug', name: '동그란 러그', icon: '⭕', w: 1.5, d: 1.5, h: 0.03, flat: true },
  { id: 'lamp', name: '스탠드', icon: '💡', w: 0.5, d: 0.5, h: 1.4 },
  { id: 'plant', name: '화분', icon: '🪴', w: 0.5, d: 0.5, h: 0.85 },
  { id: 'tank', name: '작은 수조', icon: '🐟', w: 1.0, d: 0.5, h: 0.9 },
  { id: 'frame', name: '액자 A · 벽걸이', icon: '🖼️', w: 0.5, d: 0, h: 0.62, wall: true },
  { id: 'frameB', name: '액자 B · 세우는', icon: '🖼️', w: 0.5, d: 0.5, h: 0.34, on: true },
];

export function makeFurniture(id) {
  const g = new THREE.Group(); g.userData.furn = id;
  BUILD[id](g);
  g.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  return g;
}
