// 🏠 내 집 6단계 🏆 전시 가구 (docs/dev/home.md 6단계 · 참고 그림 docs/dev/ref/home/E-1-pong-show.jpg)
// 6-1 🏓 탁구 전시 3개: 탁구채 벽걸이 · 트로피 장 · 기록 액자 — 놓으면 '내 기록'이 저절로 채워짐.
// 규칙은 furniture.js와 같음(0.5m 칸 · 원점 = 바닥 칸 가운데 · 앞 = +z · wall = 원점이 벽면 위 가운데).
// 모양 함수는 (g, data)를 받음. data가 없으면 SHOW_SAMPLE(시안용 보기 값)로 그림.
//   paddleRack  data.paddles = [아이템 id ×3] (빈 칸은 null)
//   trophyCase  data.cups = { g: ★★★ 업적 수, s: ★★, b: ★ }
//   recordFrame data.rec = [[이름, 값], ×3]
import * as THREE from 'three';
import { rbox, toon, glassMat } from './homeBuild.js';
import { C, cyl, ball, lathe } from './furnKit.js';
import { ITEM, makePaddle } from '../../items.js';

export const SHOW_SAMPLE = {
  paddles: ['paddle_red', 'paddle_gold', 'paddle_blue'],
  cups: { g: 3, s: 4, b: 5 },
  rec: [['총 승리', '42승'], ['승률', '64%'], ['김제빵 랠리', '128']],
  dex: { got: 18, total: 30 },
};
const GOLD = 0xf2c14e, SILVER = 0xc9d0d8, BRONZE = 0xcf8a55;
const GLOW = new Set(['rare', 'legend', 'myth']);

// 반짝이 별 (네 갈래, 그림판으로 한 번 만들어 둠)
let sparkTex = null;
function spark() {
  if (!sparkTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,250,220,1)'); grd.addColorStop(0.25, 'rgba(255,230,140,0.6)'); grd.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fffbe6'; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 4 : 30; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    g.fill();
    sparkTex = new THREE.CanvasTexture(c); sparkTex.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.userData.ns = true;
  return s;
}
// 등 뒤 은은한 빛 (탁구채 뒤 원판)
let haloTex = null;
function halo(col) {
  if (!haloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    haloTex = new THREE.CanvasTexture(c); haloTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: haloTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.userData.ns = true;
  return m;
}
// 3D 물체를 (w × h) 상자에 맞춰 줄이고, 가운데 x = 0 · 아래 끝 y = 0 · 뒤 끝 z = 0에 (반짝이·빛 같은 투명한 것은 크기 셈에서 뺌)
export function solidBox(obj) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3(), t = new THREE.Box3();
  obj.traverse((o) => { if (o.isMesh && !o.isSprite && !o.material?.transparent && o.geometry) { o.geometry.computeBoundingBox(); t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); b.union(t); } });
  return b.isEmpty() ? new THREE.Box3().setFromObject(obj) : b;
}
function fitTo(obj, w, h) {
  const sz = solidBox(obj).getSize(new THREE.Vector3());
  obj.scale.multiplyScalar(Math.min(h / Math.max(sz.y, 1e-3), w / Math.max(sz.x, 1e-3)));
  const b = solidBox(obj), c = b.getCenter(new THREE.Vector3());
  obj.position.x -= c.x; obj.position.y -= b.min.y; obj.position.z -= b.min.z;
  return obj;
}
// 트로피 컵 (높이 약 0.2) — col = 금·은·동
function cup(p, col, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g);
  const m = toon(col), dark = toon(0x5a4030);
  rbox(g, 0.1, 0.035, 0.08, dark, 0, 0.0175, 0, 0.008);
  rbox(g, 0.04, 0.006, 0.002, toon(GOLD), 0, 0.02, 0.041, 0.001); // 이름표
  lathe(g, [[0.001, 0.035], [0.03, 0.035], [0.028, 0.045], [0.012, 0.055], [0.01, 0.09], [0.02, 0.105], [0.045, 0.13], [0.055, 0.19], [0.052, 0.2], [0.001, 0.2]], m, 0, 0, 0, 18);
  for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12, Math.PI), m); h.position.set(sx * 0.052, 0.16, 0); h.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(h); }
  return g;
}
// 별 패 (작은 나무 패 + 금별)
function starPlaque(p, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const b = rbox(g, 0.12, 0.15, 0.025, toon(0x8a5a36), 0, 0.075, 0, 0.01); b.rotation.x = -0.15;
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i / 10 * Math.PI * 2, r = i % 2 ? 0.018 : 0.042; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const st = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }), toon(GOLD)); st.position.set(0, 0.08, 0.012); st.rotation.x = -0.15; g.add(st);
  return g;
}

export const SHOW_BUILD = {
  // 🏓 탁구채 벽걸이 (벽 가구, 폭 1.0) — 나무 판 · 받침대 3칸 · 가진 탁구채 3개(고급 이상은 빛남)
  paddleRack(g, data = SHOW_SAMPLE) {
    const w = toon(C.wood), wd = toon(C.woodDark), bolt = toon(0x8a7a6a);
    rbox(g, 0.94, 0.5, 0.045, w, 0, 0, 0.0225, 0.03);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) cyl(g, 0.014, 0.014, 0.01, bolt, sx * 0.42, sy * 0.2, 0.048, 8).rotation.x = Math.PI / 2;
    rbox(g, 0.86, 0.045, 0.09, wd, 0, -0.17, 0.09, 0.012); // 아래 받침 선반
    const ticks = [];
    (data.paddles || []).slice(0, 3).forEach((id, i) => {
      const x = (i - 1) * 0.28;
      for (const sx of [-1, 1]) rbox(g, 0.025, 0.05, 0.09, w, x + sx * 0.04, -0.13, 0.09, 0.008); // 손잡이 받침 두 갈래
      const it = id && ITEM[id];
      if (!it) return;
      const pd = makePaddle(it);
      const holder = new THREE.Group(); holder.add(pd); fitTo(pd, 0.24, 0.44); // 칸(폭 0.24 · 높이 0.44)에 맞춤 — 통기타처럼 긴 것도 판 안에
      holder.position.set(x, -0.15, 0.08); holder.rotation.x = -0.05; g.add(holder);
      if (pd.userData.tick) ticks.push(pd.userData.tick);
      if (GLOW.has(it.grade)) {
        const col = it.grade === 'myth' ? 0xff5a6a : it.grade === 'legend' ? 0xffd25a : 0xfff0b0;
        const h = halo(col); h.scale.setScalar(it.grade === 'rare' ? 0.3 : 0.38); h.position.set(x, 0.06, 0.05); h.material.opacity = 0.5; g.add(h);
        const sp = [];
        for (let k = 0; k < (it.grade === 'rare' ? 2 : 4); k++) { const s = spark(); s.scale.setScalar(0.06); s.position.set(x + (k % 2 ? 0.13 : -0.12), 0.17 - k * 0.07, 0.17); g.add(s); sp.push([s, k * 1.7]); }
        ticks.push((t) => { for (const [s, o] of sp) { const v = Math.max(0, Math.sin(t * 2.2 + o)); s.scale.setScalar(0.03 + v * 0.06); s.material.opacity = v; } h.material.opacity = 0.45 + Math.sin(t * 1.6) * 0.12; });
      }
    });
    if (ticks.length) g.userData.tick = (t) => { for (const f of ticks) f(t); };
  },

  // 🏆 트로피 장 (1.0 × 0.5, 높이 1.45) — 나무 장 · 유리문 두 짝 · 3칸 · 업적 ★★★ 금 · ★★ 은 · ★ 동 트로피
  trophyCase(g, data = SHOW_SAMPLE) {
    const w = toon(C.wood), wd = toon(C.woodDark), W = 0.92, H = 1.36, D = 0.42, y0 = 0.1;
    for (const sx of [-1, 1]) { cyl(g, 0.035, 0.028, y0, wd, sx * 0.38, y0 / 2, 0.14, 8); cyl(g, 0.035, 0.028, y0, wd, sx * 0.38, y0 / 2, -0.14, 8); }
    for (const sx of [-1, 1]) rbox(g, 0.05, H, D, w, sx * (W / 2 - 0.025), y0 + H / 2, 0, 0.02);
    rbox(g, W + 0.04, 0.06, D + 0.03, w, 0, y0 + H - 0.03, 0.005, 0.025);
    rbox(g, W, 0.06, D, w, 0, y0 + 0.03, 0, 0.02);
    rbox(g, W - 0.04, H - 0.06, 0.02, toon(0xe9d3b0), 0, y0 + H / 2, -D / 2 + 0.01, 0.005);
    rbox(g, 0.03, H - 0.06, 0.035, w, 0, y0 + H / 2, D / 2 - 0.03, 0.008); // 가운데 문틀
    const shelfY = [y0 + 0.06, y0 + 0.5, y0 + 0.92];
    for (const y of shelfY.slice(1)) rbox(g, W - 0.08, 0.03, D - 0.06, w, 0, y, -0.01, 0.008);
    // 유리문 + 둥근 손잡이
    for (const sx of [-1, 1]) {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 0.06, H - 0.1, 0.012), glassMat()); gl.position.set(sx * (W / 4 - 0.005), y0 + H / 2, D / 2 - 0.02); g.add(gl);
      for (const yy of [0.03, H - 0.03 - 0.06]) rbox(g, W / 2 - 0.04, 0.03, 0.03, wd, sx * (W / 4 - 0.005), y0 + 0.02 + yy, D / 2 - 0.02, 0.008);
      rbox(g, 0.02, 0.1, 0.02, toon(C.woodDark), sx * 0.04, y0 + H / 2, D / 2 + 0.005, 0.008);
    }
    // 트로피 놓기: 칸마다 왼쪽 2 · 오른쪽 2 = 12자리, 금 → 은 → 동 순서. 4번째 자리마다 별 패
    const cups = data.cups || {}, list = [...Array(cups.g | 0).fill(GOLD), ...Array(cups.s | 0).fill(SILVER), ...Array(cups.b | 0).fill(BRONZE)];
    const spots = [];
    for (let s = 2; s >= 0; s--) for (const x of [-0.31, -0.13, 0.13, 0.31]) spots.push([x, shelfY[s] + 0.015]);
    list.slice(0, spots.length).forEach((col, i) => {
      const [x, y] = spots[i];
      if (i % 5 === 3) starPlaque(g, x, y, -0.06); else cup(g, col, x, y, -0.02, col === GOLD ? 1.05 : 0.95);
    });
    if (!list.length) cup(g, 0xd8d2c8, 0, shelfY[1] + 0.015, -0.02, 0.9).traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.35; } }); // 빈 장 = 흐린 컵 하나
  },

  // 📋 기록 액자 (벽 가구, 폭 1.0) — 코르크 판 · 하얀 칸 3개(글자는 그림판) · 메달 리본 · 매단 끈
  recordFrame(g, data = SHOW_SAMPLE) {
    const w = toon(C.wood), wd = toon(C.woodDark);
    rbox(g, 0.94, 0.56, 0.05, w, 0, -0.04, 0.025, 0.04);
    rbox(g, 0.84, 0.46, 0.02, toon(0xc79a68), 0, -0.04, 0.052, 0.01);
    const rec = data.rec || [];
    rec.slice(0, 3).forEach(([name, val], i) => {
      const x = (i - 1) * 0.27;
      const c = document.createElement('canvas'); c.width = 192; c.height = 256;
      const t = c.getContext('2d');
      t.fillStyle = '#fbf3e2'; t.fillRect(0, 0, 192, 256);
      t.strokeStyle = '#e2cfae'; t.lineWidth = 8; t.strokeRect(4, 4, 184, 248);
      t.fillStyle = '#8a5a36'; t.font = 'bold 30px Pretendard, sans-serif'; t.textAlign = 'center'; t.textBaseline = 'middle';
      t.fillText(name, 96, 62);
      t.fillStyle = [ '#e0333c', '#3f6fb5', '#e08a2a'][i]; t.font = `bold ${String(val).length > 4 ? 46 : 58}px Pretendard, sans-serif`; t.fillText(val, 96, 156);
      t.fillStyle = '#e2cfae'; t.fillRect(40, 214, 112, 6);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const card = rbox(g, 0.235, 0.36, 0.012, toon(0xfbf3e2), x, -0.04, 0.066, 0.004);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.225, 0.3), new THREE.MeshBasicMaterial({ map: tex })); face.position.set(x, -0.04, 0.0735); face.userData.ns = true; g.add(face);
      void card;
      ball(g, 0.012, toon([C.red, C.blue, C.ball][i]), x, 0.13, 0.08, 8); // 압정
    });
    // 매단 끈 + 못
    ball(g, 0.025, wd, 0, 0.42, 0.03, 10);
    for (const sx of [-1, 1]) { const l = cyl(g, 0.006, 0.006, 0.39, toon(0x8a6a4a), sx * 0.17, 0.33, 0.03, 5); l.rotation.z = sx * 1.08; }
    // 왼쪽 위 모서리 메달 리본
    const md = new THREE.Group(); md.position.set(-0.44, 0.2, 0.07); g.add(md);
    for (const [col, dx] of [[C.blue, -0.025], [C.white, 0], [C.red, 0.025]]) { const r = rbox(md, 0.026, 0.2, 0.008, toon(col), dx, -0.09, 0, 0.003); r.rotation.z = 0.12; }
    const m = cyl(md, 0.05, 0.05, 0.016, toon(GOLD), 0.02, -0.21, 0.01, 22); m.rotation.x = Math.PI / 2;
    cyl(md, 0.034, 0.034, 0.004, toon(0xe0a92e), 0.02, -0.21, 0.02, 18).rotation.x = Math.PI / 2;
  },
};

export const SHOW_FURNITURE = [
  { id: 'paddleRack', name: '탁구채 벽걸이', icon: '🏓', w: 1.0, d: 0, h: 0.5, wall: true, show: 'pong', note: '내가 가진 탁구채 3개가 걸려요 · 고급·전설은 빛나요 · 벽 칸에만 놓여요' },
  { id: 'trophyCase', name: '트로피 장', icon: '🏆', w: 1.0, d: 0.5, h: 1.46, show: 'pong', note: '업적 ★★★ 금 · ★★ 은 · ★ 동 트로피가 놓여요' },
  { id: 'recordFrame', name: '기록 액자', icon: '📋', w: 1.0, d: 0, h: 0.6, wall: true, show: 'pong', note: '내 탁구 기록 3가지 · 벽 칸에만 놓여요' },
];

// 집 안에서 쓸 '내 기록' (plazaHome이 account로 채움). it = 놓인 가구 줄({ f, x, z, r, p }) — 벽걸이는 it.p = 고른 탁구채
let source = () => SHOW_SAMPLE;
export const setShowSource = (fn) => { source = fn || (() => SHOW_SAMPLE); };
export const showData = (id, it) => source(id, it) || SHOW_SAMPLE;
// 가진 탁구채 중 등급 높은 순 3개 (벽걸이를 처음 놓을 때 · 고르지 않았을 때)
const RANK = { myth: 4, legend: 3, rare: 2, common: 1, default: 0 };
export function autoPaddles(owned) {
  return [...new Set(['paddle_red', ...owned])].map((id) => ITEM[id]).filter((it) => it?.cat === 'paddle')
    .sort((a, b) => (RANK[b.grade] ?? 0) - (RANK[a.grade] ?? 0)).slice(0, 3).map((it) => it.id);
}
export const isPaddle = (id) => ITEM[id]?.cat === 'paddle';

export function makeShowFurniture(id, data) {
  const g = new THREE.Group(); g.userData.furn = id;
  SHOW_BUILD[id](g, data || SHOW_SAMPLE);
  g.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.ns) o.castShadow = true; });
  return g;
}
