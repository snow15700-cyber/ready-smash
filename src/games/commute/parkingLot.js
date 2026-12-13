// 🚗 광장 주차장 ('09시까지 출근하세요' 입구, docs/dev/commute.md 3장) — 시안 3안 (parking.html) 중 ③ 2층 주차 빌딩으로 확정(11/29)
// 자리: 광장 서쪽 밖 풀밭(축구장 남쪽, 바다 앞). 그룹 가운데 = LOT, 그룹의 +z(앞) = 동쪽(광장 쪽), +x = 북쪽.
// 차는 09시 게임의 차 5종(src/arena-cars.js) · 색은 09시 CAR_DB 색. 그림체: 낮은 폴리곤 + 둥근 모양 + 밝은 색(principles.md 2장)
import * as THREE from 'three';
import { addBox, canvasTex, std, textTex } from '../../arena-kit.js';
import { makeCar } from '../../arena-cars.js';
import { PARKING } from '../../campusLayout.js';

export const LOT = PARKING; // 자리는 campusLayout.js (w = 남북(그룹 x) · d = 동서(그룹 z))
// 09시 차 5종 (until09 js/01-data.js CAR_DB: 로드스터·SUV·해치백·드리프트·타임 컨트롤러)
export const CARS09 = [['roadster', 0xd97706], ['santafe', 0x1d4ed8], ['pony', 0x10b981], ['sonata', 0x8b5cf6], ['grandeur', 0x333333]];
const CAR_K = 0.62; // 광장 사람(약 1.7m)에 맞춘 차 크기

const M = {
  asphalt: std(0x8a8f98, { roughness: 0.95 }),
  curb: std(0xe9e2d2),
  hedge: std(0x5faa48),
  cream: std(0xfff3dc),
  blue: std(0x2a5db0),
  orange: std(0xff8a3d),
  red: std(0xe0453a),
  white: std(0xffffff),
  yellow: std(0xf2c230),
  dark: std(0x3a3d45),
  concrete: std(0xd5d1c8),
  concrete2: std(0xbfbab0),
  glass: std(0x9fd3f0, { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.75 }),
  green: std(0x58b368),
};

// 아스팔트 + 노란 주차선 (칸 가운데 xs, 칸 깊이 방향 z0~z1)
function lotFloor(w, d, bays) {
  const PX = 32;
  const tex = canvasTex(w * PX, d * PX, (g, W, H) => {
    g.fillStyle = '#8a8f98'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},0.05)`; g.fillRect((i * 97) % W, (i * 61) % H, 3, 2); }
    const X = (x) => (x + w / 2) * PX, Z = (z) => (z + d / 2) * PX;
    g.fillStyle = '#f2c230';
    for (const b of bays) {
      for (const e of [-1, 1]) g.fillRect(X(b.x + e * b.bw / 2) - 3, Z(b.z0), 6, (b.z1 - b.z0) * PX);
      g.fillRect(X(b.x - b.bw / 2) - 3, Z(b.z0) - 3, b.bw * PX + 6, 6);
    }
    // 들어오는 길 화살표 (앞 → 안쪽)
    g.fillStyle = 'rgba(255,255,255,0.9)';
    const cx = X(0), cz = Z(d / 2 - 2.2);
    g.fillRect(cx - 8, cz - 10, 16, 50);
    g.beginPath(); g.moveTo(cx - 26, cz - 10); g.lineTo(cx + 26, cz - 10); g.lineTo(cx, cz - 46); g.fill();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.receiveShadow = true;
  return m;
}

function car(type, color, x, z, rotY = Math.PI) {
  const c = makeCar(type, color);
  c.scale.setScalar(CAR_K); c.position.set(x, 0.03, z); c.rotation.y = rotY; // 앞(-z)이 광장 쪽을 보게 (rotY π)
  return c;
}

// 낮은 울타리 (연석 + 둥근 화단) — 입구(가운데 gap)만 비움
function hedgeRing(g, w, d, gap) {
  const H = 0.55;
  const seg = (len, x, z, rot) => {
    const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = rot;
    addBox(s, len, 0.18, 0.7, M.curb, 0, 0.09, 0);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, Math.max(0.01, len - 0.6), 4, 10), M.hedge);
    b.rotation.z = Math.PI / 2; b.position.y = 0.18 + H / 2; b.scale.set(1, 1, 1.1); b.castShadow = true; s.add(b);
    g.add(s);
  };
  seg(w, 0, -d / 2, 0); // 뒤(바다 쪽)
  seg(d, -w / 2, 0, Math.PI / 2); seg(d, w / 2, 0, Math.PI / 2); // 남·북
  const side = (w - gap) / 2; // 앞: 입구 양옆
  seg(side, -w / 2 + side / 2, d / 2, 0); seg(side, w / 2 - side / 2, d / 2, 0);
}

// 정산소 부스 + 줄무늬 차단기 (입구 오른쪽)
function gateBooth(g, x, z, armLen) {
  const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b);
  addBox(b, 1.5, 0.15, 1.5, M.concrete, 0, 0.075, 0);
  addBox(b, 1.3, 1.0, 1.3, M.cream, 0, 0.65, 0).castShadow = true; // 아래 벽
  addBox(b, 1.3, 0.9, 1.3, M.glass, 0, 1.6, 0); // 유리창
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(b, 0.1, 0.9, 0.1, M.white, sx * 0.6, 1.6, sz * 0.6);
  const roof = addBox(b, 1.8, 0.22, 1.8, M.blue, 0, 2.16, 0); roof.castShadow = true;
  addBox(b, 1.4, 0.1, 1.4, M.white, 0, 2.31, 0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: textTex('정산소', { w: 256, h: 64, bg: '#2a5db0', color: '#fff', font: 'bold 40px Jua, sans-serif' }) }));
  sign.position.set(0, 2.16, 0.91); b.add(sign);
  // 차단기: 기둥(주황) + 빨강·흰 줄무늬 막대 (입구 쪽 −x로 뻗음)
  const post = addBox(b, 0.35, 1.0, 0.35, M.orange, -0.95, 0.5, 0.45); post.castShadow = true;
  const stripe = canvasTex(256, 16, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e0453a'; c.fillRect(i * W / 8, 0, W / 8, H); } });
  const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.12, 0.12), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.6 }));
  arm.position.set(-0.95 - armLen / 2, 0.92, 0.45); arm.castShadow = true; b.add(arm);
  return b;
}

// 큰 P 표지판 (기둥 + 파란 네모 P + 아래 이름판)
function pSign(g, x, z, h = 4.2) {
  const s = new THREE.Group(); s.position.set(x, 0, z); g.add(s);
  addBox(s, 0.16, h, 0.16, M.dark, 0, h / 2, 0);
  const P = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.16), [M.blue, M.blue, M.blue, M.blue,
    new THREE.MeshStandardMaterial({ map: textTex('P', { w: 256, h: 256, bg: '#2a5db0', color: '#fff', font: 'bold 200px Jua, sans-serif', border: '#ffffff' }) }), M.blue]);
  P.position.y = h + 0.45; P.castShadow = true; s.add(P);
  const name = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.62, 0.1), [M.white, M.white, M.white, M.white,
    new THREE.MeshStandardMaterial({ map: textTex(['🚗 주차장', '09시까지 출근하세요'], { w: 512, h: 132, bg: '#fff3dc', color: '#2b2a33', font: 'bold 44px Jua, sans-serif', border: '#ff8a3d' }) }), M.white]);
  name.position.set(0, h - 0.55, 0.14); s.add(name);
  return s;
}

// 만든 사람 판 (사용자 확정 11/29: 주차장 표지판에 HINT 2조 6명) — 기둥 2개 + 크림 판, 앞(+z)을 봄
export const MAKERS = ['김창명', '김홍기', '박소희', '신재현', '정인채', '홍의성'];
function makersBoard(g, x, z) {
  const s = new THREE.Group(); s.position.set(x, 0, z); g.add(s);
  for (const sx of [-1, 1]) addBox(s, 0.12, 1.7, 0.12, M.dark, sx * 1.0, 0.85, 0);
  const tex = textTex(['🚗 09시까지 출근하세요', '만든 사람 · HINT 2조', MAKERS.slice(0, 3).join(' · '), MAKERS.slice(3).join(' · ')],
    { w: 640, h: 400, bg: '#fff3dc', color: '#2b2a33', font: 'bold 50px Jua, sans-serif', border: '#ff8a3d' });
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.45, 0.1), [M.cream, M.cream, M.cream, M.cream, new THREE.MeshStandardMaterial({ map: tex }), M.cream]);
  board.position.set(0, 1.75, 0.08); board.castShadow = true; s.add(board);
  addBox(s, 2.5, 0.14, 0.24, M.blue, 0, 2.55, 0.08);
  return s;
}

// ① 야외 주차장: 아스팔트 + 노란 칸 5개에 09시 차 5종(앞이 광장 쪽) + 낮은 화단 울타리 + 정산소·차단기 + P 표지판
function openLot() {
  const g = new THREE.Group();
  const { w, d } = LOT, xs = [-6, -3, 0, 3, 6];
  g.add(lotFloor(w, d, xs.map((x) => ({ x, bw: 3, z0: -d / 2 + 0.4, z1: -0.6 }))));
  hedgeRing(g, w, d, 4.2);
  xs.forEach((x, i) => g.add(car(CARS09[i][0], CARS09[i][1], x, -d / 2 + 3.0)));
  for (const x of xs) addBox(g, 1.6, 0.12, 0.2, M.concrete, x, 0.09, -d / 2 + 0.9); // 차 멈춤 턱
  gateBooth(g, 3.0, d / 2 - 1.1, 3.2);
  pSign(g, -3.2, d / 2 - 0.2);
  return g;
}

// 터널 속 그림 (형광등 줄 + 내려가는 경사로 + 'B2') — 땅을 파지 않고 입구 안쪽 벽에 그린 그림
function tunnelTex() {
  return canvasTex(512, 384, (g, W, H) => {
    const vx = W / 2, vy = H * 0.42;
    const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#6f8a7a'); grd.addColorStop(1, '#4f6b5c');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.fillStyle = '#8fa89a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(vx + 50, vy - 30); g.lineTo(vx - 50, vy - 30); g.fill(); // 천장
    g.fillStyle = '#5d7a68'; g.beginPath(); g.moveTo(0, H); g.lineTo(W, H); g.lineTo(vx + 50, vy + 30); g.lineTo(vx - 50, vy + 30); g.fill(); // 바닥(초록 에폭시)
    g.fillStyle = '#f2c230'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(vx + s * 150, H); g.lineTo(vx + s * 170, H); g.lineTo(vx + s * 22, vy + 30); g.lineTo(vx + s * 18, vy + 30); g.fill(); }
    g.fillStyle = '#fffbe6'; for (let k = 0; k < 6; k++) { const t = 1 - k / 6, y = vy - 30 - t * t * (vy - 40), ww = 30 + t * 140; g.fillRect(vx - ww / 2, y, ww, 4 + t * 8); }
    g.fillStyle = '#2b2a33'; g.fillRect(vx - 40, vy - 26, 80, 52);
    g.fillStyle = '#4ade80'; g.font = 'bold 34px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B2', vx, vy);
  });
}

// ② 지하 주차장 입구: 콘크리트 입구(옥상 화단) + 노랑·검정 높이 제한 막대 + 안쪽 터널 그림 + 앞 마당 차 2대 + 정산소 + P 표지판
// (탁구 '지하 주차장' 경기장 arena-parking.js와 같은 초록 바닥·노란 선·형광등 느낌)
function underground() {
  const g = new THREE.Group();
  const { w, d } = LOT;
  g.add(lotFloor(w, d, [{ x: -6, bw: 3, z0: 0.2, z1: d / 2 - 1.2 }, { x: 6, bw: 3, z0: 0.2, z1: d / 2 - 1.2 }]));
  hedgeRing(g, w, d, 4.2);
  // 입구 건물: 폭 8 · 높이 3.6 · 깊이 5 (뒤쪽 −z)
  const ent = new THREE.Group(); ent.position.set(0, 0, -d / 2 + 3.0); g.add(ent);
  const W = 8, H = 3.6, D = 5;
  for (const sx of [-1, 1]) addBox(ent, 0.8, H, D, M.concrete, sx * (W / 2 - 0.4), H / 2, 0).castShadow = true;
  addBox(ent, W, 0.6, D, M.concrete, 0, H + 0.3, 0).castShadow = true; // 지붕판
  addBox(ent, W + 0.3, 0.35, D + 0.3, M.concrete2, 0, H + 0.75, 0);
  const lawn = addBox(ent, W - 0.4, 0.25, D - 0.4, M.green, 0, H + 1.0, 0); lawn.receiveShadow = true; // 옥상 화단
  for (const [x, z] of [[-2.6, -1.2], [2.4, 0.8], [0.2, -1.6]]) {
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), M.hedge); bush.position.set(x, H + 1.5, z); bush.castShadow = true; ent.add(bush);
  }
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.6, H), new THREE.MeshBasicMaterial({ map: tunnelTex() }));
  inside.position.set(0, H / 2, -D / 2 + 0.05); ent.add(inside);
  addBox(ent, W - 1.6, 0.04, D, std(0x5d7a68), 0, 0.04, 0); // 초록 바닥
  // 이름 띠 '지하 주차장 B1·B2'
  const band = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.6), new THREE.MeshBasicMaterial({ map: textTex('🅿️ 지하 주차장  B1 · B2', { w: 1024, h: 80, bg: '#2a5db0', color: '#fff', font: 'bold 52px Jua, sans-serif' }) }));
  band.position.set(0, H + 0.3, D / 2 + 0.01); ent.add(band);
  // 높이 제한 막대 (노랑·검정 줄무늬, 사슬에 매달림)
  const hz = canvasTex(256, 32, (c, Wd, Ht) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#2b2a33' : '#f2c230'; c.beginPath(); const x = i * Wd / 10; c.moveTo(x, 0); c.lineTo(x + Wd / 10, 0); c.lineTo(x, Ht); c.lineTo(x - Wd / 10, Ht); c.fill(); } c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('높이 제한 2.3m', Wd / 2, Ht / 2); });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(W - 1.8, 0.28, 0.14), new THREE.MeshStandardMaterial({ map: hz }));
  bar.position.set(0, 2.65, D / 2 + 1.2); bar.castShadow = true; ent.add(bar);
  for (const sx of [-1, 1]) addBox(ent, 0.03, 0.62, 0.03, M.dark, sx * (W / 2 - 1.2), 3.1, D / 2 + 1.2);
  addBox(ent, W - 1.6, 0.12, 1.3, M.concrete2, 0, H - 0.06, D / 2 + 0.6); // 차양
  // 신호등 (초록 '입구')
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  lamp.position.set(W / 2 - 0.4, 2.7, D / 2 + 0.05); ent.add(lamp);
  // 앞마당: 차 2대 (남·북 칸)
  g.add(car(CARS09[0][0], CARS09[0][1], -6, 2.2, 0)); // 로드스터 (앞이 입구 쪽)
  g.add(car(CARS09[2][0], CARS09[2][1], 6, 2.2, 0)); // 해치백
  gateBooth(g, 3.0, d / 2 - 1.1, 3.2);
  pSign(g, -3.2, d / 2 - 0.2);
  return g;
}

// ③ 2층 주차 빌딩: 기둥 + 2층 판 + 옥상(난간, 파랑 띠) + 경사로 · 1층·2층·옥상에 차 5종 · 옥상 모서리 큰 P · 1층 입구 정산소
function garage() {
  const g = new THREE.Group();
  const { w, d } = LOT, W = 13, D = 8.5, F = 2.9; // 건물 폭·깊이·층 높이
  g.add(lotFloor(w, d, []));
  hedgeRing(g, w, d, 4.2);
  const b = new THREE.Group(); b.position.set(-0.8, 0, -d / 2 + D / 2 + 0.4); g.add(b);
  const rail = canvasTex(512, 32, (c, Wd, Ht) => { c.fillStyle = '#fff3dc'; c.fillRect(0, 0, Wd, Ht); c.fillStyle = '#2a5db0'; c.fillRect(0, Ht * 0.55, Wd, Ht * 0.3); c.fillStyle = '#ff8a3d'; c.fillRect(0, Ht * 0.25, Wd, Ht * 0.12); });
  const railM = new THREE.MeshStandardMaterial({ map: rail });
  for (const lv of [1, 2]) {
    const y = lv * F;
    const slab = addBox(b, W, 0.35, D, M.concrete, 0, y, 0); slab.castShadow = true; slab.receiveShadow = true;
    // 난간 (앞·뒤·남쪽, 북쪽 끝은 경사로 쪽이라 1층만 막음)
    for (const sz of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(W, 0.9, 0.18), railM); r.position.set(0, y + 0.62, sz * (D / 2 - 0.09)); r.castShadow = true; b.add(r); }
    const rs = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, D), railM); rs.position.set(-W / 2 + 0.09, y + 0.62, 0); b.add(rs);
  }
  for (const x of [-W / 2 + 0.3, -W / 6, W / 6, W / 2 - 0.3]) for (const z of [-D / 2 + 0.3, D / 2 - 0.3]) addBox(b, 0.45, 2 * F, 0.45, M.concrete2, x, F, z).castShadow = true;
  // 경사로 (북쪽 바깥, 1층 → 2층)
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 7.5), M.concrete); ramp.position.set(W / 2 + 1.4, F / 2, -0.2); ramp.rotation.x = -Math.atan2(F, 7.5); ramp.castShadow = true; b.add(ramp);
  // 차: 1층 2대 · 2층 2대 · 옥상 1대
  const at = (i, x, y, z, r = Math.PI) => { const c = car(CARS09[i][0], CARS09[i][1], x, z, r); c.position.y = y + 0.18; b.add(c); };
  at(0, -4, 0, -1.6); at(1, 0.5, 0, -1.6);
  at(2, -4, F, -1.6); at(3, 0.5, F, -1.6);
  at(4, -2, 2 * F, 0.5, Math.PI / 2);
  // 옥상 큰 P
  const P = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 0.2), [M.blue, M.blue, M.blue, M.blue,
    new THREE.MeshStandardMaterial({ map: textTex('P', { w: 256, h: 256, bg: '#2a5db0', color: '#fff', font: 'bold 200px Jua, sans-serif', border: '#ffffff' }) }), M.blue]);
  P.position.set(-W / 2 + 1.2, 2 * F + 2.1, D / 2 - 0.3); P.castShadow = true; b.add(P);
  addBox(b, 0.16, 1.4, 0.16, M.dark, -W / 2 + 1.2, 2 * F + 0.8, D / 2 - 0.3);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 0.7), new THREE.MeshBasicMaterial({ map: textTex('🚗 09시 주차 빌딩', { w: 1024, h: 110, bg: '#fff3dc', color: '#2b2a33', font: 'bold 70px Jua, sans-serif', border: '#ff8a3d' }) }));
  name.position.set(0.8, F + 1.85, D / 2 + 0.02); b.add(name);
  gateBooth(g, 3.0, d / 2 - 1.1, 3.2);
  makersBoard(g, -3.5, d / 2 - 0.5); // 입구 왼쪽 (광장 가로등(z 30)에 안 가리게)
  return g;
}


// ④ 재건축 (사용자 11/29, 레퍼런스 그림: 옅은 콘크리트 3단 데크 주차 빌딩) — 지금 광장에 쓰는 모습
//  콘크리트 바닥판 + 가장자리 잔디·낮은 폴리곤 덤불 · 사각 기둥 · 1층/2층/옥상 판(두꺼운 테두리 보) · 가는 난간 3줄 ·
//  노란 연석 · 흰 T자 주차선 · 노란 차 멈춤 턱 · 옥상으로 오르는 안쪽 경사로 · 앞 모서리 회색 정산소 + 빨강·흰 차단기 · 09시 차 5종
const D4 = {
  pad: std(0xdcd8d0, { roughness: 0.95 }),
  deck: std(0xd9d5cd, { roughness: 0.9 }),
  col: std(0xcdc8bf, { roughness: 0.9 }),
  beam: std(0xc8c3ba, { roughness: 0.9 }),
  rail: std(0xb9b5ad, { roughness: 0.6 }),
  under: std(0x9aa0aa, { roughness: 0.95 }),   // 아래층 바닥 (그늘진 회색)
  yellow: std(0xf2d23a, { roughness: 0.6 }),
  line: std(0xffffff, { roughness: 0.8 }),
  grass: std(0x9fd04e, { roughness: 1 }),
  hedge: std(0x3fa535, { roughness: 0.9, flatShading: true }),
  hedge2: std(0x2f8f2a, { roughness: 0.9, flatShading: true }),
  booth: std(0xbdb8af, { roughness: 0.8 }),
  win: std(0x5d6470, { roughness: 0.3 }),
};
// 낮은 폴리곤: 꼭짓점을 살짝 흔들어 각진 덤불처럼 (같은 씨앗 → 늘 같은 모양)
function jitter(geo, amt, seed) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const p = geo.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, [r() * amt, r() * amt, r() * amt]);
    const [dx, dy, dz] = seen.get(k);
    p.setXYZ(i, p.getX(i) + dx, p.getY(i) + dy, p.getZ(i) + dz);
  }
  geo.computeVertexNormals();
  return geo;
}
function bush(g, x, z, r, seed, m = D4.hedge) {
  const b = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(r, 1), r * 0.12, seed), m);
  b.position.set(x, r * 0.85 + 0.12, z); b.castShadow = true; g.add(b);
}
function hedgeBox(g, len, x, z, rot, seed) {
  const geo = jitter(new THREE.BoxGeometry(len, 0.9, 0.85, Math.max(2, Math.round(len)), 2, 2), 0.07, seed);
  const h = new THREE.Mesh(geo, seed % 2 ? D4.hedge : D4.hedge2);
  h.position.set(x, 0.12 + 0.45, z); h.rotation.y = rot; h.castShadow = true; g.add(h);
}
// 흰 T자 주차선 (데크 위, 칸 너비 bw · 길이 len, 앞 끝에 가로줄)
function bayLines(b, y, x0, x1, zBack, len, bw) {
  for (let x = x0; x <= x1 + 1e-6; x += bw) {
    // y + 0.03: 1층은 바닥(윗면 0.02)과 윗면이 겹쳐 깜빡였음 → 바닥보다 1.5cm 위로 (12/13)
    addBox(b, 0.09, 0.02, len, D4.line, x, y + 0.03, zBack + len / 2);
    addBox(b, 0.7, 0.02, 0.09, D4.line, x, y + 0.031, zBack + len);
  }
}
// 난간 3줄 (가는 막대) — from → to 한 변
function railRun(b, y, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az), rot = Math.atan2(bz - az, bx - ax);
  for (const h of [0.42, 0.68, 0.94]) {
    const r = addBox(b, len, 0.07, 0.07, D4.rail, (ax + bx) / 2, y + h, (az + bz) / 2);
    r.rotation.y = -rot;
  }
}
function rebuilt() {
  const g = new THREE.Group();
  const { w, d } = LOT, W = 12, D = 8.5, F = 2.9, T = 0.3; // 건물 폭·깊이·층 높이·판 두께
  // 바닥판 + 가장자리 잔디
  addBox(g, w, 0.12, d, D4.pad, 0, 0.06, 0).receiveShadow = true;
  for (const [gw, gd, gx, gz] of [[w - 0.6, 1.1, 0, -d / 2 + 0.85], [1.1, d - 2.6, -w / 2 + 0.85, -0.4], [1.1, d - 2.6, w / 2 - 0.85, -0.4]]) addBox(g, gw, 0.04, gd, D4.grass, gx, 0.13, gz).receiveShadow = true;
  // 덤불: 뒤(바다)·남·북 · 앞 입구 양옆 (낮은 폴리곤 상자 + 둥근 나무)
  // (뒤쪽은 건물이 바닥판 끝까지 와서 덤불 없음 — 1층 경사로 입구를 막지 않게)
  hedgeBox(g, 3.4, -w / 2 + 0.8, -1.6, Math.PI / 2, 5); hedgeBox(g, 3.4, w / 2 - 0.8, -1.6, Math.PI / 2, 12);
  bush(g, -w / 2 + 1.0, -d / 2 + 1.0, 0.95, 11); bush(g, -w / 2 + 1.7, -d / 2 + 0.7, 0.6, 21, D4.hedge2);
  bush(g, w / 2 - 1.0, -d / 2 + 1.0, 0.9, 31, D4.hedge2); bush(g, w / 2 - 0.9, 1.4, 0.7, 41);
  bush(g, -w / 2 + 0.9, 1.6, 0.75, 51, D4.hedge2); bush(g, -w / 2 + 1.5, 2.3, 0.5, 61);
  hedgeBox(g, 2.4, -w / 2 + 2.2, d / 2 - 0.7, 0, 14); bush(g, 6.4, d / 2 - 0.8, 0.8, 71); bush(g, 7.1, d / 2 - 1.3, 0.55, 81, D4.hedge2);
  // 건물 (뒤쪽에 붙임, 앞에 입구 마당)
  const b = new THREE.Group(); b.position.set(0.3, 0.12, -d / 2 + D / 2 + 0.4); g.add(b);
  addBox(b, W - 0.4, 0.02, D - 0.4, D4.under, 0, 0.01, 0).receiveShadow = true; // 1층 바닥
  bayLines(b, 0, -W / 2 + 1.6, W / 2 - 4.0, D / 2 - 3.6, 3.2, 2.4); // 1층 칸은 앞쪽 (광장에서 차가 보이게)
  // 경사로 두 칸 (북쪽 안, 나란히): A = 1층 → 2층(바깥 칸) · B = 2층 → 옥상(안쪽 칸). 둘 다 뒤(바다 쪽)에서 앞(광장 쪽)으로 오름
  //  → 그 층 판은 경사로 칸만 비우고(앞쪽 띠는 남겨 도착하는 곳), 경사로 끝이 위층 판에 딱 이어짐 (11/29 사용자: 예전엔 X자로 엇갈려 못 올라감)
  const LW = 2.6, Z0 = -D / 2 + 0.3, Z1 = D / 2 - 2.0; // 경사로 칸 너비 · 시작(뒤)·끝(앞)
  const LANES = [{ x1: W / 2 - 0.3, lv: 1 }, { x1: W / 2 - 0.3 - LW, lv: 2 }].map((l) => ({ ...l, x0: l.x1 - LW })); // lv = 이 경사로가 닿는 층
  const XP = LANES[1].x0; // 주차하는 곳은 이보다 남쪽
  for (const lv of [1, 2]) {
    const y = lv * F;
    // 판: 남쪽 큰 판 + 경사로 칸마다 (닿는 층이면 앞쪽 띠만, 아니면 통째)
    const big = addBox(b, XP + W / 2, T, D, D4.deck, (-W / 2 + XP) / 2, y - T / 2, 0); big.castShadow = true; big.receiveShadow = true;
    for (const l of LANES) {
      const hole = l.lv === lv, z0 = hole ? Z1 : -D / 2, cx = (l.x0 + l.x1) / 2 + (l === LANES[0] ? 0.15 : 0);
      const wx = l.x1 - l.x0 + (l === LANES[0] ? 0.3 : 0); // 바깥 칸은 건물 끝까지
      const sl = addBox(b, wx, T, D / 2 - z0, D4.deck, cx, y - T / 2, (z0 + D / 2) / 2); sl.castShadow = true; sl.receiveShadow = true;
      if (hole) for (const sx of [-1, 1]) addBox(b, 0.12, 0.1, 0.12, D4.yellow, (sx < 0 ? l.x0 : l.x1) + 0, y + 0.05, Z1); // 도착 턱 표시
    }
    // 테두리 보 (판 바깥을 두껍게)
    for (const sz of [-1, 1]) addBox(b, W + 0.3, 0.42, 0.22, D4.beam, 0, y - 0.21, sz * (D / 2 + 0.05)).castShadow = true;
    for (const sx of [-1, 1]) addBox(b, 0.22, 0.42, D + 0.3, D4.beam, sx * (W / 2 + 0.05), y - 0.21, 0).castShadow = true;
    // 난간 3줄 (네 변)
    railRun(b, y, -W / 2, D / 2, W / 2, D / 2); railRun(b, y, -W / 2, -D / 2, W / 2, -D / 2);
    railRun(b, y, -W / 2, -D / 2, -W / 2, D / 2); railRun(b, y, W / 2, -D / 2, W / 2, D / 2);
    // 구멍 둘레 낮은 벽 (떨어지지 않게): 구멍 칸의 남쪽 옆면
    const hl = LANES.find((l) => l.lv === lv);
    addBox(b, 0.16, 0.5, Z1 - Z0 + 0.3, D4.beam, hl.x0, y + 0.25, (Z0 + Z1) / 2 - 0.15);
    // 노란 연석 (앞·뒤 안쪽, 칸마다 끊김) · 흰 T자 주차선 · 노란 차 멈춤 턱
    for (let x = -W / 2 + 1.0; x < XP - 1.6; x += 2.4) for (const sz of [-1, 1]) addBox(b, 1.6, 0.1, 0.16, D4.yellow, x + 1.2, y + 0.05, sz * (D / 2 - 0.35));
    bayLines(b, y, -W / 2 + 1.0, XP - 0.8, -D / 2 + 0.5, 3.1, 2.4);
    for (const x of [-W / 2 + 2.2, -W / 2 + 4.6]) addBox(b, 1.1, 0.12, 0.18, D4.yellow, x, y + 0.06, -D / 2 + 0.95);
  }
  // 경사로: 칸마다 (닿는 층 − 1)층 뒤쪽에서 출발 → 닿는 층 앞쪽 띠(Z1)에 도착
  const rl = Z1 - Z0;
  for (const l of LANES) {
    const len = Math.hypot(rl, F), y0 = (l.lv - 1) * F;
    const r = new THREE.Mesh(new THREE.BoxGeometry(LW - 0.2, 0.22, len), D4.deck);
    r.position.set((l.x0 + l.x1) / 2, y0 + F / 2 - 0.11, (Z0 + Z1) / 2);
    r.rotation.x = -Math.atan2(F, rl); // 앞(+z)이 높음
    r.castShadow = true; r.receiveShadow = true; b.add(r);
    for (const sx of [-1, 1]) { // 경사로 노란 테두리
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), D4.yellow);
      e.position.copy(r.position); e.position.x += sx * (LW / 2 - 0.2); e.position.y += 0.15; e.rotation.x = r.rotation.x; b.add(e);
    }
    // 오르는 방향 화살표 (흰색, 경사로 가운데)
    const ar = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 3), D4.line);
    ar.rotation.set(Math.PI / 2 - Math.atan2(F, rl), 0, 0); ar.position.copy(r.position); ar.position.y += 0.14; b.add(ar);
  }
  // 기둥 (3 × 2) — 옥상 위로 1.1m 더 솟음, 위에 모자
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, D / 2]) {
    addBox(b, 0.5, 2 * F + 1.1, 0.5, D4.col, x, (2 * F + 1.1) / 2, z).castShadow = true;
    addBox(b, 0.62, 0.14, 0.62, D4.beam, x, 2 * F + 1.17, z);
  }
  // 차: 1층 2대 · 2층 2대 · 옥상 1대 (09시 차 5종)
  const at = (i, x, y, z, r = Math.PI) => { const c = car(CARS09[i][0], CARS09[i][1], x, z, r); c.position.y = y + 0.03; b.add(c); };
  at(0, -W / 2 + 2.8, 0, 1.6, 0); at(1, -W / 2 + 7.6, 0, 1.6, 0);
  at(2, -W / 2 + 2.2, F, -1.6); at(3, -W / 2 + 4.6, F, -1.6);
  at(4, -W / 2 + 4.6, 2 * F, -1.6);
  // 이름 띠 (2층 앞 보에 작게)
  const name = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.38), new THREE.MeshBasicMaterial({ map: textTex('🚗 09시 주차 빌딩', { w: 1024, h: 92, bg: '#dcd8d0', color: '#3a3d45', font: 'bold 62px Jua, sans-serif' }) }));
  name.position.set(-2.2, F - 0.21, D / 2 + 0.17); b.add(name);
  // 정산소: 앞 모서리 회색 부스 + 빨강·흰 차단기 (입구 쪽 −x로)
  const bo = new THREE.Group(); bo.position.set(3.0, 0.12, d / 2 - 1.6); g.add(bo);
  addBox(bo, 0.95, 1.55, 0.95, D4.booth, 0, 0.775, 0).castShadow = true;
  addBox(bo, 1.05, 0.1, 1.05, D4.beam, 0, 1.6, 0);
  addBox(bo, 0.6, 0.5, 0.04, D4.win, 0, 1.1, 0.48);
  addBox(bo, 0.22, 0.22, 0.05, D4.line, -0.25, 0.6, 0.48);
  const stripe = canvasTex(256, 16, (c, Wd, Ht) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e0453a'; c.fillRect(i * Wd / 8, 0, Wd / 8, Ht); } });
  const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.13, 0.13), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.6 }));
  arm.position.set(-0.5 - 1.6, 0.95, 0.15); arm.castShadow = true; bo.add(arm);
  addBox(bo, 0.12, 0.12, 0.14, D4.line, -0.5 - 3.2, 0.95, 0.15);
  makersBoard(g, -3.5, d / 2 - 0.5); // 만든 사람 판 (사용자 확정 11/29) — 입구 왼쪽 그대로
  return g;
}

export const LOT_LOOKS = { open: openLot, under: underground, garage, deck: rebuilt };

export function buildParkingLot(look = 'deck') {
  const g = (LOT_LOOKS[look] || rebuilt)();
  g.name = 'parking-lot';
  g.position.set(LOT.x, 0, LOT.z); g.rotation.y = LOT.yaw;
  g.traverse((o) => { if (o.isMesh && o.castShadow == null) o.castShadow = false; });
  return g;
}
