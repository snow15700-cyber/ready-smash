// 🏠 내 집 6-5 🐋 대어잡이 폴라로이드 (docs/dev/home.md 6-5 · 참고 그림 docs/dev/ref/home/E-3-polaroid.jpg)
// 🖼️ 한 장 액자(photoFrame) · 📌 코르크 보드(photoBoard, 5장) — 벽 가구. 규칙은 furniture.js와 같음(wall = 원점이 벽면 위 가운데, 앞 = +z).
// data.photos = [{ img: 그림판(canvas)·null, cap: '🐟 참치 512cm', sub: '12/18 · 가나·다라' }] — 앞에서부터 큰 액자/보드 자리 순서
//   img = 기록으로 다시 그린 장면(③단계, 지금은 시안용 그림 PHOTO_SAMPLE). 비어 있으면 '사진 없음' 모습
// 나중(사용자 12/18 예고): 📸 사진 찍기로 찍은 사진·🖼️ 네컷도 같은 액자에 — photos 줄의 img만 바꾸면 됨
import * as THREE from 'three';
import { rbox, toon } from './homeBuild.js';
import { C, cyl, ball } from './furnKit.js';

const ROPE = 0xc9a66b, PIN = [C.red, C.blue, C.gold, C.red, C.gold];

// ── 시안용 사진 그림 (그림 E-3 느낌: 하늘·바다·나무 부두·세로 거치대에 건 대어·동글 머리 셋) ──
const FISH = [[0x5d7f9c, 0xc8d6e0], [0x8d9aa8, 0xe8e2d4], [0xe8793a, 0xffe2c4]]; // 막 1 참치 · 2 개복치 · 3 핑퐁 고래
const SHIRT = ['#7fc8a9', '#e0685e', '#f2c84b', '#7aa6e0', '#c58fd8'];
export function samplePhoto(act = 1, crew = 3, seed = 0) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), hex = (n) => '#' + n.toString(16).padStart(6, '0');
  let sky = g.createLinearGradient(0, 0, 0, 150); sky.addColorStop(0, '#8fc4ec'); sky.addColorStop(1, '#d6ecf8');
  g.fillStyle = sky; g.fillRect(0, 0, S, 150);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y, r] of [[40 + seed * 17 % 60, 40, 16], [64 + seed * 17 % 60, 34, 20], [88 + seed * 17 % 60, 42, 14], [200, 60, 12], [218, 56, 16]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = '#4f97c9'; g.fillRect(0, 128, S, 40);
  g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 6; i++) g.fillRect((i * 47 + seed * 13) % S, 138 + (i % 3) * 8, 22, 2);
  // 나무 부두
  g.fillStyle = '#b98450'; g.fillRect(0, 160, S, 96);
  g.strokeStyle = '#8d5f37'; g.lineWidth = 2; for (let y = 172; y < S; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  for (let x = 6; x < S; x += 44) { g.fillStyle = '#a0703f'; g.fillRect(x, 140, 8, 26); }
  // 거치대 + 거꾸로 매단 대어
  g.fillStyle = '#8d5f37'; g.fillRect(196, 40, 12, 140); g.fillRect(118, 40, 90, 12); g.save(); g.translate(196, 52); g.rotate(-0.7); g.fillRect(-4, 0, 8, 40); g.restore();
  const [body, belly] = FISH[(act - 1) % 3], fx = 152, fs = act === 3 ? 1.25 : act === 2 ? 1.12 : 1;
  g.strokeStyle = '#6b5a44'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx, 52); g.lineTo(fx, 70); g.stroke();
  g.save(); g.translate(fx, 128); g.scale(fs, fs);
  g.fillStyle = hex(body); g.beginPath(); g.moveTo(0, -56); g.lineTo(-14, -66); g.lineTo(14, -66); g.closePath(); g.fill(); // 꼬리
  g.beginPath(); g.ellipse(0, 0, act === 2 ? 30 : 20, 56, 0, 0, 7); g.fill();
  g.fillStyle = hex(belly); g.beginPath(); g.ellipse(6, 6, act === 2 ? 18 : 10, 44, 0, 0, 7); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(-6, 40, 3, 0, 7); g.fill();
  g.restore();
  // 동글 머리 친구들 (빈자리 = 횟집 사장님 앞치마)
  const xs = [42, 96, 222].slice(0, 3);
  xs.forEach((x, i) => {
    const boss = i >= crew, y = 196;
    g.fillStyle = boss ? '#f4f1ea' : SHIRT[(i + seed) % SHIRT.length]; g.beginPath(); g.roundRect(x - 20, y - 8, 40, 40, 10); g.fill();
    if (boss) { g.fillStyle = '#5f7fa8'; g.fillRect(x - 12, y, 24, 30); }
    g.fillStyle = '#3f6fb5'; g.fillRect(x - 16, y + 30, 13, 20); g.fillRect(x + 3, y + 30, 13, 20);
    g.fillStyle = '#f6cfa6'; g.beginPath(); g.arc(x, y - 30, 26, 0, 7); g.fill();
    g.fillStyle = '#3a2a22'; g.beginPath(); g.arc(x - 8, y - 32, 2.6, 0, 7); g.arc(x + 8, y - 32, 2.6, 0, 7); g.fill();
    g.strokeStyle = '#3a2a22'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y - 26, 7, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = 'rgba(240,120,110,0.45)'; g.beginPath(); g.arc(x - 15, y - 24, 4.5, 0, 7); g.arc(x + 15, y - 24, 4.5, 0, 7); g.fill();
    if (boss) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y - 54, 20, 9, 0, 0, 7); g.fill(); } // 사장님 모자
  });
  // 즉석 사진 느낌 (따뜻하게 바램 + 가장자리 어둡게)
  g.fillStyle = 'rgba(255,214,150,0.12)'; g.fillRect(0, 0, S, S);
  const v = g.createRadialGradient(S / 2, S / 2, S * 0.35, S / 2, S / 2, S * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(60,40,20,0.28)');
  g.fillStyle = v; g.fillRect(0, 0, S, S);
  return c;
}
export const PHOTO_SAMPLE = (() => {
  let cache = null;
  return () => (cache ||= {
    photos: [
      { img: samplePhoto(3, 3, 0), cap: '🏓 핑퐁 고래 812cm 👑', sub: '12/18 · 가나 · 다라 · 마바' },
      { img: samplePhoto(2, 2, 1), cap: '🐡 개복치 455cm', sub: '12/17 · 가나 · 사아' },
      { img: samplePhoto(1, 3, 2), cap: '🐟 참치 402cm', sub: '12/16 · 가나 · 다라 · 자차' },
      { img: samplePhoto(3, 2, 3), cap: '🏓 핑퐁 고래 640cm', sub: '12/15 · 가나 · 카타' },
      { img: samplePhoto(1, 2, 4), cap: '🐟 참치 365cm', sub: '12/14 · 가나 · 파하' },
    ],
  });
})();

// 폴라로이드 한 장 (가운데 = 원점, 앞 = +z) — w = 종이 폭(사진 칸 = 폭의 86%, 아래 손글씨 띠)
const texCache = new WeakMap();
function polaroidTex(p) {
  if (p?.img && texCache.has(p.img) && texCache.get(p.img).cap === p.cap) return texCache.get(p.img).t;
  const W = 256, H = 300, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, W, H);
  const m = 16, s = W - m * 2;
  if (p?.img) g.drawImage(p.img, m, m, s, s);
  else if (p?.wait) { g.fillStyle = '#dfe9ef'; g.fillRect(m, m, s, s); g.fillStyle = '#8aa0ae'; g.font = 'bold 22px Pretendard, sans-serif'; g.textAlign = 'center'; g.fillText('📸 사진 뽑는 중…', W / 2, m + s / 2); }
  else { g.fillStyle = '#e9e4da'; g.fillRect(m, m, s, s); g.fillStyle = '#b9b0a2'; g.font = 'bold 22px Pretendard, sans-serif'; g.textAlign = 'center'; g.fillText('🐋 사진 없음', W / 2, m + s / 2 - 6); g.font = '16px Pretendard, sans-serif'; g.fillText('대어잡이 귀항하면 생겨요', W / 2, m + s / 2 + 22); }
  g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 2; g.strokeRect(m, m, s, s);
  if (p?.cap) {
    g.fillStyle = '#3d3a4a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 19px Pretendard, sans-serif'; g.fillText(p.cap, W / 2, m + s + 17, W - 20);
    g.fillStyle = '#8a8496'; g.font = '13px Pretendard, sans-serif'; g.fillText(p.sub || '', W / 2, m + s + 37, W - 20);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (p?.img) texCache.set(p.img, { cap: p.cap, t });
  return t;
}
function polaroid(parent, p, w, x, y, z, rot = 0) {
  const h = w * 300 / 256, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = rot; parent.add(g);
  rbox(g, w, h, 0.006, toon(0xfbf8f1), 0, 0, 0, 0.002); // 종이 두께
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: polaroidTex(p), toneMapped: false }));
  face.position.z = 0.0035; face.userData.ns = true; g.add(face);
  return g;
}

export const PHOTO_BUILD = {
  // 🖼️ 한 장 액자 (벽 가구, 폭 0.5) — 밝은 나무 틀 · 큰 폴라로이드 한 장 · 못에 건 밧줄
  photoFrame(g, data) {
    data ||= PHOTO_SAMPLE();
    const w = toon(C.wood), wd = toon(C.woodDark), W = 0.46, H = 0.52, cy = -0.06, T = 0.035;
    rbox(g, W - 0.04, H - 0.04, 0.012, toon(0xf3efe6), 0, cy, 0.012, 0.004); // 안쪽 흰 바탕
    for (const sy of [-1, 1]) rbox(g, W, T, 0.04, w, 0, cy + sy * (H / 2 - T / 2), 0.02, 0.008);
    for (const sx of [-1, 1]) rbox(g, T, H - T * 2 + 0.004, 0.04, w, sx * (W / 2 - T / 2), cy, 0.02, 0.008);
    polaroid(g, data.photos?.[0], 0.34, 0, cy - 0.005, 0.024);
    // 못 + 밧줄 두 갈래
    ball(g, 0.016, toon(0x9aa0a6), 0, 0.31, 0.01, 10);
    const top = cy + H / 2 - 0.02;
    for (const sx of [-1, 1]) {
      const dx = sx * 0.15, dy = top - 0.31;
      const r = cyl(g, 0.006, 0.006, Math.hypot(dx, dy), toon(ROPE), dx / 2, (0.31 + top) / 2, 0.012, 6); r.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
      ball(g, 0.012, toon(ROPE), dx, top, 0.03, 8); // 매듭
    }
  },

  // 📌 코르크 보드 (벽 가구, 폭 1.0) — 둥근 나무 테 · 코르크 · 폴라로이드 5장(살짝 기울게) · 색 압정 · 종이 물고기
  photoBoard(g, data) {
    data ||= PHOTO_SAMPLE();
    const w = toon(C.wood), W = 0.96, H = 0.62, cy = 0, T = 0.045;
    rbox(g, W - 0.06, H - 0.06, 0.02, toon(0xc59562, { }), 0, cy, 0.012, 0.006); // 코르크
    // 코르크 알갱이 (작은 점 몇 개)
    const dot = toon(0xa87b4c);
    for (let i = 0; i < 26; i++) { const r = ((i * 9301 + 49297) % 233280) / 233280, q = ((i * 4271 + 1033) % 1000) / 1000; ball(g, 0.006, dot, (r - 0.5) * (W - 0.12), cy + (q - 0.5) * (H - 0.12), 0.023, 5); }
    for (const sy of [-1, 1]) rbox(g, W, T, 0.05, w, 0, cy + sy * (H / 2 - T / 2), 0.025, 0.018);
    for (const sx of [-1, 1]) rbox(g, T, H - T * 2 + 0.01, 0.05, w, sx * (W / 2 - T / 2), cy, 0.025, 0.018);
    // 자리 5 (그림 E-3처럼: 왼쪽 위·아래, 가운데, 오른쪽 위·아래)
    const SPOT = [[0, 0.03, 0.04], [-0.3, 0.1, 0.09], [0.3, 0.12, -0.05], [-0.3, -0.15, -0.06], [0.3, -0.13, 0.07]], PW = 0.2;
    const ph = data.photos || [];
    SPOT.forEach(([x, y, rot], i) => {
      const p = ph[i];
      if (!p) return;
      polaroid(g, p, PW, x, cy + y, 0.03 + i * 0.002, rot);
      const px = x - Math.sin(rot) * 0.1, py = cy + y + Math.cos(rot) * 0.1; // 압정 = 종이 위쪽 가운데
      cyl(g, 0.012, 0.016, 0.012, toon(PIN[i]), px, py, 0.045, 10).rotation.x = Math.PI / 2;
      ball(g, 0.014, toon(PIN[i]), px, py, 0.055, 10);
    });
    // 종이 물고기 (빈 칸 쪽 · 하나도 없으면 가운데)
    const fish = new THREE.Group(); fish.position.set(ph.length ? 0.02 : 0, cy + (ph.length ? -0.2 : 0), 0.028); fish.rotation.z = -0.15; g.add(fish);
    const sh = new THREE.Shape(); sh.absellipse(0, 0, 0.06, 0.032, 0, Math.PI * 2);
    const tail = new THREE.Shape(); tail.moveTo(-0.05, 0); tail.lineTo(-0.09, 0.03); tail.lineTo(-0.09, -0.03); tail.closePath();
    for (const [s, col, z] of [[sh, 0x7fc8b8, 0], [tail, 0xf39a8a, 0]]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(s), toon(col)); m.position.z = z; fish.add(m); }
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.006, 8), toon(0x2b2a33)); eye.position.set(0.032, 0.008, 0.001); fish.add(eye);
    const border = new THREE.Mesh(new THREE.ShapeGeometry(sh), toon(0xffffff)); border.scale.setScalar(1.22); border.position.z = -0.001; fish.add(border);
  },
};

export const PHOTO_FURNITURE = [
  { id: 'photoFrame', name: '대어 폴라로이드 액자', icon: '🖼️', w: 0.5, d: 0, h: 0.62, wall: true, show: 'bigfish', note: '대어잡이 귀항 사진 한 장을 크게 · 사진은 내가 골라요 · 벽 칸에만 놓여요' },
  { id: 'photoBoard', name: '대어 사진 보드', icon: '📌', w: 1.0, d: 0, h: 0.62, wall: true, show: 'bigfish', note: '귀항 사진 5장을 코르크 판에 · 벽 칸에만 놓여요' },
];

export function makePhotoFurniture(id, data) {
  const g = new THREE.Group(); g.userData.furn = id;
  PHOTO_BUILD[id](g, data);
  g.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.ns) o.castShadow = true; });
  return g;
}
