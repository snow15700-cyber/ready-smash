// 🌊 바닷가 재디자인 1단계 시안 (harbor.html) — 기획 docs/dev/fishing/harbor.md 14장 · 게임에는 아직 안 씀
// '객석과 무대': 낚시 갑판 3개(🎻 발라드 · 🎷 재즈 · 🎸 록)가 모두 남쪽을 보고, 끝에 등대(바깥 돌 받침 위).
// 서쪽 끝 🐋 대어잡이 항구(방파제) → 배는 남쪽으로 곧장 빠져 갑판 끝에서 약 30m 앞을 가로로 지나감(찌 최대 18m보다 바깥).
// 절벽 밑 돌 부두 거리(🍣 횟집 · 📈 칠판 · 🎣 용품점 상자 · 🐾 고양이 쉼터) · 절벽을 따라 옆으로 내려가는 완만한 계단 2개(약 22°).
// 좌표는 광장 좌표와 같은 m 단위(위 = 북쪽 −z). 숫자는 모두 HB 한곳.
import * as THREE from 'three';
import { addBox, canvasTex, seeded, std } from './arena-kit.js';
import { SEA_Y } from './campusLayout.js';
import { seaH } from './campusPier.js';
import { makeFishingBoat } from './games/bigfish/boat.js';
import { makeHarborBoat } from './harborBoat.js';

const TOP = SEA_Y + 1.65; // 부두·갑판 윗면 (지금 선착장과 같은 높이)
const FONT = (px) => `bold ${px}px Jua, sans-serif`;

export const HB = {
  top: TOP,
  cliff: { x0: -51, x1: 42, face: 39 },
  quay: { x0: -49, x1: 42, z0: 39, z1: 48 }, // 돌 부두 거리
  // 낚시 갑판: 목(좁은 길) → 'T' 머리(서서 던지는 곳) → 끝 가운데 바깥 돌 받침 위 등대
  spots: [
    { id: 'ballad', name: '🎻 발라드', x: -5 },
    { id: 'jazz', name: '🎷 재즈', x: 12 },
    { id: 'rock', name: '🎸 록', x: 29 },
  ],
  neck: { w: 3.6, z0: 48, z1: 60 },
  head: { w: 14, z0: 60, z1: 64.5 }, // 넓게: 등대에서 5m 떨어져 서면 낚시 화면에 등대가 안 걸림
  lh: { w: 2.8, z0: 64.5, z1: 67.2 },
  cast: { min: 6, max: 18, half: (40 * Math.PI) / 180 }, // 던지기 6~18m, 좌우 ±40° (지금 낚시와 같음)
  // 🐋 대어잡이 항구 (서쪽 끝)
  dock: { x0: -36, x1: -33, z0: 48, z1: 61 },
  boat: { x: -31.1, z: 55, yaw: -Math.PI / 2 }, // 뱃머리 = 남쪽
  breakwater: [{ x0: -49, x1: -46, z0: 48, z1: 72 }, { x0: -49, x1: -38, z0: 69, z1: 72 }],
  lane: 92, // 배 길(가로) z — 갑판 끝(64.5)에서 27.5m 앞 (찌 최대 82.5보다 9.5m 바깥)
  // 완만한 계단: 절벽을 따라 옆으로. 맨 위 평평한 곳(광장 높이) → 계단 → 쉼참 → 계단 → 부두
  stairs: [{ x0: 0.5, x1: 3.5, dir: -1 }, { x0: 18.5, x1: 21.5, dir: 1 }],
  stair: { z0: 39, z1: 42, flight: 5.5, landing: 2, steps: 8 },
  market: { x: -23.5, w: 6.4, d: 4.2 },
  board: { x: -18.6 },
  shop: { x: 8, s: 4 }, // 🎣 낚시용품점 = 정육면체 상자 (도안은 사용자가 나중에, 12/6)
  cats: { x0: 35.5, x1: 41.5 },
};
const S0 = HB.stair;
export const stairBottomX = (S) => (S.dir < 0 ? S.x0 : S.x1) + S.dir * (S0.flight * 2 + S0.landing);

// 배 길 (x, z): 부두 옆 → 남쪽으로 곧장(낚시 바다 서쪽 밖) → 동쪽으로 갑판 앞을 가로질러 → 수평선
export const ROUTE = new THREE.CatmullRomCurve3([
  [HB.boat.x, HB.boat.z], [HB.boat.x, 68], [HB.boat.x + 0.6, 80], [-26, 89], [-14, HB.lane], [13, HB.lane + 0.6], [40, HB.lane], [75, HB.lane - 2], [120, HB.lane - 5],
].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);

const glowMat = (color, emissive, day, night) => { const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: day }); m.userData.glow = [day, night]; return m; };
function label(text, w = 4.2, bg = 'rgba(255,250,240,.92)', fg = '#2b2a33') {
  const t = canvasTex(512, 128, (c) => {
    c.fillStyle = bg; c.beginPath(); c.roundRect(4, 4, 504, 120, 40); c.fill();
    c.fillStyle = fg; c.font = FONT(60); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 68);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(w, w / 4, 1); s.renderOrder = 10; s.userData.label = true;
  return s;
}
function signTex(text, bg, fg, w = 512) {
  return canvasTex(w, 128, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, 128); c.fillStyle = fg; c.font = FONT(64); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, 68); });
}

export function buildHarbor(anim = []) {
  const g = new THREE.Group(); g.name = 'harborMock';
  const rnd = seeded(1206);
  const labels = new THREE.Group(); labels.name = 'labels'; g.add(labels);
  const overlay = new THREE.Group(); overlay.name = 'overlay'; g.add(overlay);
  const M = {
    rock: std(0x6f7468, { roughness: 0.95, flatShading: true }), rockDark: std(0x5a5f55, { roughness: 0.95, flatShading: true }),
    stoneTop: std(0xb9b4a6, { roughness: 0.85 }), quayWall: std(0x8d8a80, { roughness: 0.95 }),
    wood: std(0xa8794a, { roughness: 0.85 }), wood2: std(0xb3855a, { roughness: 0.85 }), woodDark: std(0x6e4a2b, { roughness: 0.9 }),
    red: std(0xe0483e, { roughness: 0.6 }), white: std(0xf3f1ec, { roughness: 0.6 }), metal: std(0x30363d, { roughness: 0.6 }),
    grass: new THREE.MeshLambertMaterial({ color: 0x86b96a }),
  };
  const cyl = (rt, rb, h, m, x, y, z, seg = 10, parent = g) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = true; parent.add(c); return c; };
  const fill = (x0, x1, z0, z1, yTop, m = M.rock) => addBox(g, x1 - x0, yTop - (SEA_Y - 3), z1 - z0, m, (x0 + x1) / 2, (yTop + SEA_Y - 3) / 2, (z0 + z1) / 2);
  const post = (x, z) => cyl(0.14, 0.16, TOP - SEA_Y + 2.2, M.woodDark, x, TOP - (TOP - SEA_Y + 2.2) / 2 + 0.15, z);
  const posts = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.9)); for (let i = 0; i <= n; i++) post(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); };
  const curb = (x0, z0, x1, z1, m = M.woodDark) => addBox(g, Math.max(0.14, x1 - x0), 0.12, Math.max(0.14, z1 - z0), m, (x0 + x1) / 2, TOP + 0.06, (z0 + z1) / 2);
  const bollard = (x, z) => { cyl(0.18, 0.22, 0.45, M.metal, x, TOP + 0.22, z, 12); cyl(0.26, 0.26, 0.08, M.metal, x, TOP + 0.48, z, 12); };
  const lampMat = glowMat(0xfff4d2, 0xffe2a0, 0.25, 1.6);
  const lamp = (x, z, h = 3.2, m = lampMat) => { cyl(0.06, 0.08, h, M.metal, x, TOP + h / 2, z, 8); const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), m); b.position.set(x, TOP + h + 0.1, z); g.add(b); };
  const Q = HB.quay, C = HB.cliff;

  // ── 땅 끝(광장 잔디 판 밖 동·서) + 절벽 벽
  for (const [x0, x1] of [[C.x0, -36], [34, C.x1]]) { const p = addBox(g, x1 - x0, 0.04, 22, M.grass, (x0 + x1) / 2, -0.04, C.face - 11); p.receiveShadow = true; }
  addBox(g, C.x1 - C.x0, -0.03 - (SEA_Y - 3), 4, M.rock, (C.x0 + C.x1) / 2, (-0.03 + SEA_Y - 3) / 2, C.face - 2);
  const busy = (x) => HB.stairs.some((S) => x > Math.min(S.x0, stairBottomX(S)) - 1 && x < Math.max(S.x1, stairBottomX(S)) + 1)
    || Math.abs(x - HB.market.x) < HB.market.w / 2 + 1 || Math.abs(x - HB.shop.x) < HB.shop.s / 2 + 1 || (x > HB.cats.x0 - 1);
  for (let x = C.x0; x <= C.x1; x += 2.3) { // 벽 앞 울퉁불퉁 바위
    const r = 0.9 + rnd() * 1.1, b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rnd() < 0.5 ? M.rock : M.rockDark);
    b.position.set(x + rnd() - 0.5, TOP + 0.8 + rnd() * 2.2, C.face - (busy(x) ? 1 : 0.35)); b.scale.set(1.3, 0.8, 0.3); b.rotation.y = rnd() * 3; b.castShadow = true; g.add(b);
  }

  // ── 돌 부두 거리 (절벽 밑, 바다 쪽 앞면은 돌 벽)
  const paveT = canvasTex(256, 256, (c) => {
    c.fillStyle = '#bdb6a6'; c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = 0.92 + ((x * 7 + y * 13) % 5) * 0.025; c.fillStyle = `rgb(${189 * k | 0},${182 * k | 0},${166 * k | 0})`; c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
  });
  paveT.wrapS = paveT.wrapT = THREE.RepeatWrapping; paveT.repeat.set((Q.x1 - Q.x0) / 4, (Q.z1 - Q.z0) / 4);
  fill(Q.x0, Q.x1, Q.z0, Q.z1, TOP - 0.1, M.quayWall);
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(Q.x1 - Q.x0, Q.z1 - Q.z0), new THREE.MeshLambertMaterial({ map: paveT }));
  pave.rotation.x = -Math.PI / 2; pave.position.set((Q.x0 + Q.x1) / 2, TOP + 0.001, (Q.z0 + Q.z1) / 2); pave.receiveShadow = true; g.add(pave);
  addBox(g, Q.x1 - Q.x0, 0.14, 0.4, M.stoneTop, (Q.x0 + Q.x1) / 2, TOP + 0.02, Q.z1 - 0.2); // 앞 테두리 돌
  const necks = HB.spots.map((s) => [s.x - HB.neck.w / 2, s.x + HB.neck.w / 2]).concat([[HB.dock.x0, HB.dock.x1]]);
  for (let x = Q.x0 + 2; x < Q.x1; x += 6) if (!necks.some(([a, b]) => x > a - 1 && x < b + 1)) bollard(x, Q.z1 - 0.7);
  for (let x = -43; x < Q.x1; x += 12) if (!necks.some(([a, b]) => x > a - 1.5 && x < b + 1.5)) lamp(x, Q.z1 - 1.3);

  // ── 완만한 계단 2개: 절벽을 따라 옆으로 (8칸 + 쉼참 2m + 8칸, 한 칸 높이 0.27m · 폭 0.69m ≈ 22°)
  for (const S of HB.stairs) {
    const z0 = S0.z0, z1 = S0.z1, cz = (z0 + z1) / 2, w = z1 - z0;
    fill(S.x0, S.x1, z0, z1, -0.12); addBox(g, S.x1 - S.x0, 0.12, w, M.stoneTop, (S.x0 + S.x1) / 2, -0.06, cz).receiveShadow = true; // 맨 위 (광장 높이)
    const xs = S.dir < 0 ? S.x0 : S.x1, run = S0.flight / S0.steps, half = TOP / 2;
    const flight = (xa, ya, yb) => {
      for (let i = 0; i < S0.steps; i++) {
        const y = ya + (yb - ya) * (i + 1) / S0.steps; if (y <= TOP + 0.01) continue;
        const x = xa + S.dir * run * (i + 0.5);
        addBox(g, run + 0.02, y - TOP, w, M.rock, x, (y + TOP) / 2, cz);
        addBox(g, run + 0.06, 0.06, w + 0.06, M.stoneTop, x, y + 0.01, cz).castShadow = true;
      }
      // 바다 쪽 손잡이 (기둥 + 비스듬한 손잡이)
      const xb = xa + S.dir * S0.flight, len = Math.hypot(S0.flight, yb - ya);
      for (let k = 0; k <= 3; k++) cyl(0.045, 0.045, 0.95, M.woodDark, xa + (xb - xa) * k / 3, ya + (yb - ya) * k / 3 + 0.48, z1 - 0.1, 6);
      const r = addBox(g, len, 0.06, 0.06, M.wood, (xa + xb) / 2, (ya + yb) / 2 + 0.95, z1 - 0.1); r.rotation.z = Math.atan2(yb - ya, xb - xa);
    };
    flight(xs, 0, half);
    const xl = xs + S.dir * S0.flight, xl2 = xl + S.dir * S0.landing;
    fill(Math.min(xl, xl2), Math.max(xl, xl2), z0, z1, half - 0.1); addBox(g, S0.landing, 0.1, w, M.stoneTop, (xl + xl2) / 2, half - 0.05, cz); // 쉼참
    flight(xl2, half, TOP);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.42), new THREE.MeshBasicMaterial({ map: signTex('🎣 바닷가 ↓', '#e8f6fb', '#1f5f8a', 340) }));
    sign.position.set((S.x0 + S.x1) / 2, 1.15, z0 - 0.6); sign.rotation.y = Math.PI; g.add(sign);
    cyl(0.04, 0.04, 0.95, M.metal, (S.x0 + S.x1) / 2, 0.48, z0 - 0.55, 6);
  }

  // ── 낚시 갑판 3개 (장르마다 생김새가 다름)
  const N = HB.neck, H = HB.head, L = HB.lh;
  const brickT = canvasTex(256, 256, (c) => {
    c.fillStyle = '#6b3a2c'; c.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { const x = k * 64 + (r % 2) * 32; c.fillStyle = ['#a8513f', '#9a4836', '#b25b46', '#93432f'][(r * 3 + k + 4) % 4]; c.fillRect(x + 2, r * 32 + 2, 60, 28); }
  });
  brickT.wrapS = brickT.wrapT = THREE.RepeatWrapping;
  const concrete = std(0xa9adb3, { roughness: 0.95 }), hazard = canvasTex(256, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#2b2a33' : '#ffcf3d'; c.beginPath(); c.moveTo(i * 16, 32); c.lineTo(i * 16 + 16, 32); c.lineTo(i * 16 + 32, 0); c.lineTo(i * 16 + 16, 0); c.fill(); } });
  hazard.wrapS = THREE.RepeatWrapping;
  const iron = std(0x22252b, { roughness: 0.5, metalness: 0.4 });
  const LOOK = {
    ballad: { body: 0xf6f3ee, band: 0x8fc4e8, lens: [0xfff6e0, 0xffe2a0] },
    jazz: { body: 0x24335e, band: 0xf2c14e, lens: [0xfff0b0, 0xffc23d] },
    rock: { body: 0xe0483e, band: 0xf3f1ec, lens: [0xfff0d0, 0xff8a3d] },
  };
  const deckPart = (sp, x0, x1, z0, z1, along) => { // along = 널빤지·무늬 방향 (z = 남북)
    if (sp.id === 'ballad') {
      if (along === 'z') for (let x = x0; x < x1 - 0.01; x += 0.5) addBox(g, 0.505, 0.1, z1 - z0, rnd() < 0.5 ? M.wood : M.wood2, x + 0.25, TOP - 0.05, (z0 + z1) / 2).receiveShadow = true;
      else for (let z = z0; z < z1 - 0.01; z += 0.5) addBox(g, x1 - x0, 0.1, 0.505, rnd() < 0.5 ? M.wood : M.wood2, (x0 + x1) / 2, TOP - 0.05, z + 0.25).receiveShadow = true;
    } else if (sp.id === 'jazz') {
      const t = brickT.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 2.5, (z1 - z0) / 2.5);
      addBox(g, x1 - x0, 0.3, z1 - z0, std(0x7a4a3a), (x0 + x1) / 2, TOP - 0.15, (z0 + z1) / 2);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ map: t })); p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, TOP + 0.002, (z0 + z1) / 2); p.receiveShadow = true; g.add(p);
    } else {
      addBox(g, x1 - x0, 0.4, z1 - z0, concrete, (x0 + x1) / 2, TOP - 0.2, (z0 + z1) / 2).receiveShadow = true;
    }
  };
  for (const sp of HB.spots) {
    const lk = LOOK[sp.id], nx0 = sp.x - N.w / 2, nx1 = sp.x + N.w / 2, hx0 = sp.x - H.w / 2, hx1 = sp.x + H.w / 2;
    deckPart(sp, nx0, nx1, N.z0, N.z1, 'z');
    deckPart(sp, hx0, hx1, H.z0, H.z1, 'x');
    if (sp.id === 'rock') { // 바위 방파제 갑판: 물속 기둥 대신 콘크리트 벽 + 둘레 테트라포드 + 노랑·검정 띠
      fill(nx0, nx1, N.z0, N.z1, TOP - 0.4, concrete); fill(hx0, hx1, H.z0, H.z1, TOP - 0.4, concrete);
      for (const [x0, x1, z] of [[hx0, hx1, H.z1 - 0.09]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 0.18), new THREE.MeshBasicMaterial({ map: hazard })); s.material.map = hazard.clone(); s.material.map.needsUpdate = true; s.material.map.repeat.set((x1 - x0) / 2, 1); s.rotation.x = -Math.PI / 2; s.position.set((x0 + x1) / 2, TOP + 0.005, z); g.add(s); }
      const tetra = (x, z, s) => {
        const t = new THREE.Group(); const legs = [[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]];
        for (const [a, b, c] of legs) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 1.3, 7), concrete); l.position.set(a * 0.6, b * 0.6, c * 0.6); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(a, b, c)); l.castShadow = true; t.add(l); }
        t.position.set(x, SEA_Y + 0.35, z); t.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); t.scale.setScalar(s); g.add(t);
      };
      for (let z = N.z0 + 1; z < N.z1; z += 1.9) for (const sx of [-1, 1]) tetra(sp.x + sx * (N.w / 2 + 0.9 + rnd() * 0.5), z + rnd() * 0.6, 0.9 + rnd() * 0.3);
      for (let x = hx0 + 0.6; x < hx1; x += 1.9) tetra(x + rnd() * 0.5, H.z0 - 0.9 - rnd() * 0.4, 0.9 + rnd() * 0.3);
      for (const sx of [-1, 1]) for (let z = H.z0; z < H.z1; z += 1.9) tetra(sp.x + sx * (H.w / 2 + 0.9), z + 0.5, 0.95);
      for (const sx of [-1, 1]) { // 🔊 스피커 (머리 뒤 모서리, 부두 쪽을 봄)
        const x = sp.x + sx * (H.w / 2 - 0.7), z = H.z0 + 0.55;
        addBox(g, 0.9, 1.4, 0.7, std(0x1d1f24, { roughness: 0.6 }), x, TOP + 0.7, z).castShadow = true;
        for (const [y, r] of [[1.0, 0.3], [0.42, 0.18]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 16), std(0x55585e, { metalness: 0.4 })); c.position.set(x, TOP + y, z - 0.36); c.rotation.y = Math.PI; g.add(c); } // 부두 쪽(북)을 봄
      }
    } else {
      posts(nx0 + 0.2, N.z0, nx0 + 0.2, N.z1); posts(nx1 - 0.2, N.z0, nx1 - 0.2, N.z1);
      posts(hx0 + 0.2, H.z0, hx0 + 0.2, H.z1 - 0.2); posts(hx1 - 0.2, H.z0, hx1 - 0.2, H.z1 - 0.2); posts(hx0 + 0.2, H.z1 - 0.2, hx1 - 0.2, H.z1 - 0.2);
      const cm = sp.id === 'jazz' ? iron : M.woodDark;
      curb(hx0, H.z1 - 0.14, hx1, H.z1, cm); curb(hx0, H.z0, hx0 + 0.14, H.z1, cm); curb(hx1 - 0.14, H.z0, hx1, H.z1, cm);
      curb(hx0, H.z0, nx0, H.z0 + 0.14, cm); curb(nx1, H.z0, hx1, H.z0 + 0.14, cm);
    }
    if (sp.id === 'ballad') {
      for (const sx of [-1, 1]) { // 갈대 (목 양옆 물가) · 벤치 · 은은한 가로등
        for (let k = 0; k < 4; k++) {
          const cx = sp.x + sx * (N.w / 2 + 0.8 + rnd() * 0.8), cz = N.z0 + 2 + k * 2.6 + rnd();
          for (let j = 0; j < 7; j++) { const r = new THREE.Mesh(new THREE.ConeGeometry(0.05, 1.6 + rnd() * 0.8, 4), std(rnd() < 0.5 ? 0x9bb35a : 0xc8b46a, { flatShading: true })); r.position.set(cx + (rnd() - 0.5) * 0.8, SEA_Y + 0.8, cz + (rnd() - 0.5) * 0.8); r.rotation.z = (rnd() - 0.5) * 0.3; g.add(r); }
        }
        const bx = sp.x + sx * (H.w / 2 - 1.4);
        addBox(g, 1.6, 0.08, 0.5, M.wood, bx, TOP + 0.45, H.z0 + 0.6); addBox(g, 1.6, 0.5, 0.06, M.wood, bx, TOP + 0.75, H.z0 + 0.38);
        for (const dx of [-0.65, 0.65]) addBox(g, 0.08, 0.45, 0.45, M.woodDark, bx + dx, TOP + 0.22, H.z0 + 0.6);
        lamp(sp.x + sx * (H.w / 2 - 0.4), H.z0 + 0.4, 2.8, glowMat(0xfff6e0, 0xffd9a0, 0.3, 1.4));
      }
    }
    if (sp.id === 'jazz') { // 철 난간(목 양옆) + 노란 전구 줄
      for (const x of [nx0 + 0.1, nx1 - 0.1]) {
        for (let z = N.z0 + 0.3; z <= N.z1; z += 1.5) addBox(g, 0.07, 1.0, 0.07, iron, x, TOP + 0.5, z);
        addBox(g, 0.06, 0.06, N.z1 - N.z0, iron, x, TOP + 1.0, (N.z0 + N.z1) / 2);
      }
      const bulb = glowMat(0xfff3b0, 0xffc23d, 0.6, 2.2);
      for (const x of [nx0 + 0.1, nx1 - 0.1]) cyl(0.05, 0.05, 2.6, iron, x, TOP + 1.3, N.z0 + 0.3, 6), cyl(0.05, 0.05, 2.6, iron, x, TOP + 1.3, N.z1 - 0.2, 6);
      for (const x of [nx0 + 0.1, nx1 - 0.1]) for (let i = 0; i <= 20; i++) {
        const u = i / 20, z = N.z0 + 0.3 + (N.z1 - N.z0 - 0.5) * u, y = TOP + 2.55 - Math.sin(u * Math.PI) * 0.5;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulb); b.position.set(x, y, z); g.add(b);
      }
      for (let i = 0; i <= 16; i++) { const u = i / 16, x = hx0 + 0.5 + (H.w - 1) * u; const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulb); b.position.set(x, TOP + 2.55 - Math.sin(u * Math.PI) * 0.35, H.z0 + 0.15); g.add(b); }
      for (const x of [hx0 + 0.5, hx1 - 0.5]) cyl(0.05, 0.05, 2.6, iron, x, TOP + 1.3, H.z0 + 0.15, 6);
    }
    // 등대: 머리 끝 가운데, 바깥 돌 받침 위
    fill(sp.x - L.w / 2, sp.x + L.w / 2, L.z0, L.z1, TOP - 0.04);
    addBox(g, L.w + 0.08, 0.1, L.z1 - L.z0 + 0.08, M.stoneTop, sp.x, TOP - 0.04, (L.z0 + L.z1) / 2).receiveShadow = true;
    const lx = sp.x, lz = (L.z0 + L.z1) / 2, r = 0.8, Hh = sp.id === 'jazz' ? 5.2 : 4.6;
    const body = std(lk.body, { roughness: 0.6 }), band = std(lk.band, { roughness: 0.55, metalness: sp.id === 'jazz' ? 0.35 : 0 });
    cyl(r + 0.12, r + 0.2, 0.4, M.stoneTop, lx, TOP + 0.2, lz, 12);
    cyl(r * 0.7, r, Hh, body, lx, TOP + 0.4 + Hh / 2, lz, 12);
    for (const k of [0.3, 0.62]) cyl(r * (1 - k * 0.3) + 0.01, r * (1 - k * 0.3 + 0.04) + 0.01, 0.45, band, lx, TOP + 0.4 + Hh * k, lz, 12);
    const yTop = TOP + 0.4 + Hh;
    cyl(r * 0.95, r * 0.95, 0.12, M.metal, lx, yTop + 0.06, lz, 14);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 10), glowMat(lk.lens[0], lk.lens[1], 0.5, 3)); lens.position.set(lx, yTop + 0.47, lz); g.add(lens);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 10), band); cap.position.set(lx, yTop + 1.17, lz); cap.castShadow = true; g.add(cap);
    addBox(g, 0.5, 0.95, 0.06, M.woodDark, lx, TOP + 0.88, lz - (r - 0.02));
    const lb = label(sp.name, 4.2); lb.position.set(sp.x, TOP + 8.6, (H.z0 + H.z1) / 2); labels.add(lb);
    // 찌가 떨어지는 곳 (머리 남쪽 가장자리 어디서나 6~18m, ±40°) — 반투명 표시
    const fan = new THREE.Shape(), steps = 24, sx0 = hx0 + 0.6, sx1 = hx1 - 0.6, zE = H.z1, cm = HB.cast;
    for (let i = 0; i <= steps; i++) { const a = -cm.half + (2 * cm.half * i) / steps, x = (a < 0 ? sx0 : sx1) + Math.sin(a) * cm.max; if (i === 0) fan.moveTo(x, zE + Math.cos(a) * cm.max); else fan.lineTo(x, zE + Math.cos(a) * cm.max); }
    fan.lineTo(sx1 + Math.sin(cm.half) * cm.min, zE + Math.cos(cm.half) * cm.min); fan.lineTo(sx1, zE + cm.min); fan.lineTo(sx0, zE + cm.min); fan.lineTo(sx0 - Math.sin(cm.half) * cm.min, zE + Math.cos(cm.half) * cm.min);
    const fm = new THREE.Mesh(new THREE.ShapeGeometry(fan), new THREE.MeshBasicMaterial({ color: { ballad: 0x8fc4e8, jazz: 0xf2c14e, rock: 0xff8a3d }[sp.id], transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    fm.rotation.x = Math.PI / 2; fm.position.y = SEA_Y + 0.35; fm.renderOrder = 5; overlay.add(fm);
  }

  // ── 🐋 대어잡이 항구: 방파제(서·남) + 부두 + 배 + 작은 배 + 입구 빨간 불
  for (const B of HB.breakwater) {
    fill(B.x0, B.x1, B.z0, B.z1, TOP - 0.3, M.quayWall);
    addBox(g, B.x1 - B.x0, 0.12, B.z1 - B.z0, M.stoneTop, (B.x0 + B.x1) / 2, TOP - 0.24, (B.z0 + B.z1) / 2).receiveShadow = true;
    for (let i = 0; i < Math.round((B.x1 - B.x0 + B.z1 - B.z0) / 1.6); i++) { // 바깥쪽 바윗덩이
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 + rnd() * 0.6, 0), rnd() < 0.5 ? M.rock : M.rockDark);
      const horiz = B.x1 - B.x0 > B.z1 - B.z0;
      b.position.set(horiz ? B.x0 + rnd() * (B.x1 - B.x0) : B.x0 - 0.6, SEA_Y + 0.4, horiz ? B.z1 + 0.6 : B.z0 + rnd() * (B.z1 - B.z0)); b.castShadow = true; g.add(b);
    }
  }
  { // 항구 입구 빨간 등 (남쪽 방파제 끝)
    const B = HB.breakwater[1], x = B.x1 - 0.8, z = (B.z0 + B.z1) / 2;
    cyl(0.35, 0.45, 2.6, M.red, x, TOP - 0.2 + 1.3, z, 10); cyl(0.38, 0.38, 0.3, M.white, x, TOP + 0.6, z, 10);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), glowMat(0xffd0c8, 0xff3b2f, 0.6, 3)); l.position.set(x, TOP + 1.35, z); g.add(l);
  }
  {
    const D = HB.dock;
    for (let x = D.x0; x < D.x1 - 0.01; x += 0.5) addBox(g, 0.505, 0.1, D.z1 - D.z0, rnd() < 0.5 ? M.wood : M.wood2, x + 0.25, TOP - 0.05, (D.z0 + D.z1) / 2).receiveShadow = true;
    posts(D.x0 + 0.2, D.z0, D.x0 + 0.2, D.z1 - 0.2); posts(D.x1 - 0.2, D.z0, D.x1 - 0.2, D.z1 - 0.2);
    curb(D.x0, D.z1 - 0.14, D.x1, D.z1); curb(D.x0, D.z0, D.x0 + 0.14, D.z1);
    for (const z of [D.z0 + 2.5, D.z1 - 2]) bollard(D.x1 - 0.4, z);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.62), new THREE.MeshBasicMaterial({ map: signTex('🐋 대어잡이 배', '#24335e', '#ffe08a', 420) }));
    sg.position.set((D.x0 + D.x1) / 2, TOP + 2.0, D.z0 - 0.6); sg.rotation.y = Math.PI; g.add(sg);
    for (const dx of [-1.2, 1.2]) cyl(0.06, 0.06, 2.3, M.metal, (D.x0 + D.x1) / 2 + dx, TOP + 1.15, D.z0 - 0.6, 6);
    const lb = label('🐋 대어잡이 항구', 5.2); lb.position.set(-39, TOP + 7, 58); labels.add(lb);
  }
  const small = [];
  for (const [x, z, yaw] of [[-43.5, 56, Math.PI / 2], [-43.5, 63, Math.PI / 2]]) {
    const { boat } = makeHarborBoat({ red: M.red, metal: M.metal }); boat.position.set(x, SEA_Y, z); boat.rotation.y = yaw; g.add(boat); small.push(boat);
  }
  anim.push((t) => { for (const b of small) b.position.y = seaH(b.position.x, b.position.z, t) - 0.05; });

  // ── 부두 거리 가게 (1단계는 자리 확인용 단순한 모양 — 3단계에서 지금 횟집·쉼터 모습을 옮김)
  const Mk = HB.market, mz = C.face + Mk.d / 2 + 0.1;
  addBox(g, Mk.w, 3.0, Mk.d, std(0xe9dcc2), Mk.x, TOP + 1.5, mz).castShadow = true;
  addBox(g, Mk.w + 0.8, 0.3, Mk.d + 0.9, std(0x5a3a28), Mk.x, TOP + 3.15, mz + 0.2).castShadow = true;
  addBox(g, 1.6, 2.0, 0.08, M.woodDark, Mk.x, TOP + 1.0, mz + Mk.d / 2 + 0.01);
  { const n = new THREE.Mesh(new THREE.PlaneGeometry(Mk.w * 0.8, 0.6), new THREE.MeshBasicMaterial({ map: signTex('바다 🍣 횟집', '#c8302a', '#fff4e0', 512), side: THREE.DoubleSide })); n.position.set(Mk.x, TOP + 2.55, mz + Mk.d / 2 + 0.05); g.add(n); }
  for (const dx of [-Mk.w / 2 - 0.2, Mk.w / 2 + 0.2]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glowMat(0xff6a4a, 0xff3b2f, 0.4, 1.8)); l.scale.y = 1.3; l.position.set(Mk.x + dx, TOP + 2.4, mz + Mk.d / 2 + 0.3); g.add(l); }
  { // 📈 시세 칠판
    const B = HB.board, z = C.face + 1.6;
    for (const dx of [-0.7, 0.7]) cyl(0.05, 0.05, 1.7, M.woodDark, B.x + dx, TOP + 0.85, z, 6);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), new THREE.MeshBasicMaterial({ map: signTex('📈 오늘 시세', '#2f4a3a', '#f3f1ec', 384) })); b.position.set(B.x, TOP + 1.3, z + 0.06); g.add(b);
  }
  { // 🎣 낚시용품점 — 정육면체 상자 (사용자 12/6: 도안은 나중에)
    const s = HB.shop.s, z = C.face + s / 2 + 0.1;
    addBox(g, s, s, s, std(0x7cc6c0, { roughness: 0.7 }), HB.shop.x, TOP + s / 2, z).castShadow = true;
    const n = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.8), new THREE.MeshBasicMaterial({ map: signTex('🎣 낚시용품점', '#fffaf0', '#1f5f8a', 512) })); n.position.set(HB.shop.x, TOP + 2.9, z + s / 2 + 0.02); g.add(n);
  }
  { // 🐾 고양이 쉼터 (상자·방석·밥그릇)
    const K = HB.cats, kz = C.face + 1.6;
    for (const [dx, dz, sz] of [[0.8, 0.3, 1.1], [2.0, 0.2, 0.9], [1.3, 0.4, 0.8], [4.6, 0.3, 1.0]]) addBox(g, sz, sz, sz, std(0xc89b62), K.x0 + dx, TOP + sz / 2 + (dx === 1.3 ? 1.05 : 0), kz + dz).castShadow = true;
    for (const [dx, c] of [[3.2, 0xe98fa6], [5.4, 0x8fc4e8]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.18, 16), std(c)); p.position.set(K.x0 + dx, TOP + 0.09, kz + 1.4); g.add(p); }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: signTex('🐾 고양이 쉼터', '#fff4e0', '#7a4a2a', 420) })); sg.position.set((K.x0 + K.x1) / 2, TOP + 2.3, C.face + 0.2); g.add(sg);
  }
  for (const [t, x, z] of [['🍣 횟집', HB.market.x, 41], ['📈 칠판', HB.board.x, 41], ['🎣 용품점(상자)', HB.shop.x, 41], ['🐾 고양이 쉼터', 38.5, 41], ['🪜 계단(약 22°)', -5, 40.5], ['🪜 계단(약 22°)', 26, 40.5]]) {
    const lb = label(t, 3.6); lb.position.set(x, TOP + 5.6, z); labels.add(lb);
  }

  // ── 배 길 표시 (점선)
  {
    const pts = ROUTE.getSpacedPoints(240).map((p) => new THREE.Vector3(p.x, SEA_Y + 0.4, p.z));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 1.2, gapSize: 0.8, depthWrite: false, transparent: true, opacity: 0.9 }));
    line.computeLineDistances(); line.renderOrder = 6; overlay.add(line);
  }

  // ── 대어잡이 배 (출항·귀항 애니메이션)
  const parts = makeFishingBoat(), boat = parts.boat; boat.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.add(boat);
  let trip = null; // { dir: 'out' | 'home', t0 }
  const TRIP = 22, FADE = 0.06;
  const place = (u, t, back) => {
    const p = ROUTE.getPointAt(u), d = ROUTE.getTangentAt(Math.min(0.999, Math.max(0.001, u)));
    let yaw = Math.atan2(-d.z, d.x) + (back ? Math.PI : 0);
    if (u <= 0.001) yaw = back ? HB.boat.yaw + Math.PI : HB.boat.yaw;
    boat.position.set(p.x, seaH(p.x, p.z, t) - 0.05, p.z); boat.rotation.set(0, yaw, 0);
    const k = u > 1 - FADE ? (1 - u) / FADE : 1; boat.visible = k > 0.02; boat.position.y -= (1 - k) * 2.5;
  };
  const ease = (x) => x * x * (3 - 2 * x);
  let parked = 0; // 0 = 부두(뱃머리 남쪽) · 1 = 바다 끝 · 2 = 귀항해서 부두(뱃머리 북쪽 — 시안은 제자리 돌기 생략)
  anim.push((t) => {
    if (trip) {
      const k = Math.min(1, (t - trip.t0) / TRIP);
      const u = trip.dir === 'out' ? ease(k) : 1 - ease(k);
      place(u, t, trip.dir === 'home');
      if (k >= 1) { parked = trip.dir === 'out' ? 1 : 2; trip = null; }
    } else if (pinU != null) place(pinU, t, false);
    else place(parked === 1 ? 1 : 0, t, parked === 2);
    lastT = t;
  });
  let lastT = 0, pinU = null;
  const go = (dir) => { pinU = null; trip = { dir, t0: lastT }; };
  const pin = (u) => { pinU = u; trip = null; }; // 점검용: 배를 길 위 한 곳에 세움 (0 = 부두, 1 = 바다 끝)
  return { group: g, labels, overlay, go, pin, boat, get trip() { return trip; }, get pinU() { return pinU; } };
}

// 낚시 화면 카메라 (지금 낚시와 같은 식: 사람 뒤 3m · 갑판 위 2.15m · 앞 11m 바다를 봄) — 사람은 등대에서 5m 옆(side −1 = 서쪽)에 섬
export function fishCam(spotId, side = -1) {
  const sp = HB.spots.find((s) => s.id === spotId), x = sp.x + side * 5, z = HB.head.z1 - 0.5;
  return { pos: [x, TOP + 2.15, z - 3.0], look: [x, SEA_Y + 0.4, z + 11] };
}
