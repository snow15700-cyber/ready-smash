// 🕵️ 쉿, 낚시 금지 — 첩보물 예고: 바닥에 떨어진 것 5개 (docs/dev/stealth-fishing.md 2장 '예고'). 광장 3개(lure.js)·겨울 마을 2개(homeView.js)가 같이 씀
//  보상 없음, 분위기만(사용자 확정). 내 화면에만 있음(소식 0건). 읽은 것은 이 기기에만 적어 반짝임을 끔
import * as THREE from 'three';
import { sfx } from './sound.js';
import './clues.css';

const { PI, hypot, sin } = Math;
// at = 자리 [x, z] · yaw = 놓인 방향 · paper = 읽는 종이 모양 · lines = 종이 대신 아래 글(살펴보기). 놀이 이름과 방법은 안 적고 '횟집'만 분명하게
export const CLUES = {
  note: { where: 'plaza', at: [-6.5, 17.4], yaw: 0.5, act: '쪽지 줍기', paper: 'note', html: '<p>밤에만 열리는 메뉴가 있다.</p><p>상자를 두려워하지 않는 자만.</p><b>횟집</b>' },
  trail: { where: 'plaza', at: [-10.2, 4.5], yaw: 0.16, len: 6, act: '자국 살펴보기', lines: ['눈 위에 상자를 끈 자국이 있다.', '이상하다. 사람 발자국은 하나도 없다.', '자국은 바닷가 횟집 쪽으로 이어진다.'] },
  seek: { where: 'plaza', at: [19.5, 15.9], yaw: -0.35, act: '전단지 보기', paper: 'seek', html: '<h3>목격자를 찾습니다</h3><p>밤마다 호수에서 몰래 낚시하는 사람</p><dl><dt>특징</dt><dd>상자를 쓰고 다님</dd><dt>마지막으로 본 곳</dt><dd>횟집 근처</dd></dl><b>호수 관리실</b>' },
  menu: { where: 'village', at: [-6, 25.1], yaw: -0.2, act: '찢어진 종이 줍기', paper: 'menu', html: '<h3>광장 횟집</h3><ul><li><span>광어</span><i></i></li><li><span>우럭</span><i></i></li><li><span>방어</span><i></i></li><li class="blot"><span>밤 메뉴</span><em></em></li></ul><p>아는 사람만 물어보세요.</p>' },
  carton: { where: 'village', at: [6.4, 41.2], yaw: 0.5, act: '상자 살펴보기', paper: 'slip', html: '<h3>배송표</h3><dl><dt>받는 곳</dt><dd>광장 횟집</dd><dt>내용물</dt><dd>빈 상자</dd><dt>주의</dt><dd>안에 사람 없음</dd></dl>' },
};
const KEY = 'smash-clues'; let seen = []; try { seen = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch { seen = []; }
const mark = (id) => { if (seen.includes(id)) return; seen = [...seen, id]; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* 이번만 */ } };

/* ───── 읽는 화면 ───── */
let box = null, page = 0, cur = null;
export const reading = () => !!box;
export function read(id) {
  const c = CLUES[id]; if (!c || box) return; cur = c; page = 0; mark(id); sfx('paper');
  box = document.createElement('div'); box.id = 'clue'; box.className = c.paper ? 'sheet' : 'look';
  box.innerHTML = `${c.paper ? `<article class="${c.paper}">${c.html}</article>` : '<p class="cl-line"></p>'}<small><kbd>E</kbd><span></span></small>`; box.onclick = turn; draw(); document.body.append(box);
}
function draw() { const last = cur.paper || page >= cur.lines.length - 1; if (!cur.paper) { const p = box.querySelector('p'); p.textContent = cur.lines[page]; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; } box.querySelector('small span').textContent = last ? (cur.paper ? '내려놓기' : '그만 보기') : '다음'; }
function turn() { if (!box) return; if (cur.lines && ++page < cur.lines.length) { draw(); return; } shut(); }
export function shut() { box?.remove(); box = null; cur = null; }
addEventListener('keydown', (e) => { // 읽는 동안은 걷기·채팅 글쇠를 막음
  if (!box || /^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
  if (['KeyE', 'Space', 'Enter'].includes(e.code)) turn(); else if (e.code === 'Escape') shut();
}, true);

/* ───── 바닥 모형 ───── */
function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const text = (g, s, x, y, px, color = '#3a2c3f', w = 700) => { g.fillStyle = color; g.font = `${w} ${px}px 'Gowun Batang', serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const FACE = {
  note: (g) => { g.fillStyle = '#e6dcc0'; g.fillRect(0, 0, 256, 320); for (const [x, y, r] of [[40, 270, 80], [225, 50, 60]]) { const q = g.createRadialGradient(x, y, r * 0.5, x, y, r); q.addColorStop(0, '#9aa6a855'); q.addColorStop(0.9, '#7d8c9066'); q.addColorStop(1, '#7d8c9000'); g.fillStyle = q; g.fillRect(0, 0, 256, 320); } for (const [y, w] of [[90, 170], [126, 190]]) { g.fillStyle = '#3a2c3f99'; g.fillRect(128 - w / 2, y, w, 7); } text(g, '횟집', 128, 220, 52); },
  seek: (g) => { g.fillStyle = '#f1e7cf'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#a3302c'; g.fillRect(0, 0, 256, 74); text(g, '목격자', 128, 39, 46, '#f1e7cf'); g.fillStyle = '#a8713f'; g.fillRect(78, 120, 100, 78); g.fillStyle = '#1e182d'; g.fillRect(96, 144, 64, 12); for (const y of [226, 250, 274]) { g.fillStyle = '#3a2c3f99'; g.fillRect(44, y, 168, 7); } },
  menu: (g) => { g.fillStyle = '#efe3c8'; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 250); for (let i = 8; i >= 0; i--) g.lineTo(i * 32, 262 + (i % 2 ? 34 : 0) + (i % 3) * 8); g.fill(); text(g, '횟집', 128, 52, 50, '#2d5a78'); for (const y of [110, 146, 182]) { g.fillStyle = '#3a2c3f99'; g.fillRect(36, y, 70, 8); g.fillRect(170, y, 48, 8); } g.fillStyle = '#1e182d'; g.fillRect(36, 214, 182, 20); },
};
const snowy = (c) => new THREE.MeshLambertMaterial(c);
function sheet(kind) { // 살짝 말린 종이
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.62, 0.78, 8, 10).rotateX(-PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.31, w = p.getZ(i) / 0.39; p.setY(i, 0.035 + Math.max(0, u * w) ** 2 * 0.12 + sin(w * 2.6) * 0.012); } geo.computeVertexNormals();
  const map = tex(256, 320, FACE[kind]); g.add(new THREE.Mesh(geo, snowy({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.28, alphaTest: 0.5, side: THREE.DoubleSide })));
  if (kind === 'seek') for (const [x, z] of [[-0.24, -0.31], [0.25, 0.29]]) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065), snowy({ color: '#7c8494' })); s.position.set(x, 0.07, z); s.scale.y = 0.7; g.add(s); }
  return g;
}
function carton() { // 납작하게 접힌 종이 상자 + 배송표
  const g = new THREE.Group(), put = (w, h, d, c, x, y, z, rz = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c); m.position.set(x, y, z); m.rotation.set(0, ry, rz); g.add(m); return m; }, a = snowy({ color: '#b98350' }), b = snowy({ color: '#9c6b3f' }), t = snowy({ color: '#d9c08e' });
  put(1.05, 0.09, 0.8, a, 0, 0.06, 0); put(0.36, 0.025, 0.78, b, -0.68, 0.13, 0, -0.35); put(0.34, 0.025, 0.76, b, 0.67, 0.1, 0, 0.22); put(1.0, 0.006, 0.09, t, 0, 0.108, -0.05);
  const map = tex(256, 170, (c) => { c.fillStyle = '#f6efdd'; c.fillRect(0, 0, 256, 170); text(c, '횟집', 128, 62, 62); for (const y of [112, 136]) { c.fillStyle = '#3a2c3f99'; c.fillRect(38, y, 180, 8); } });
  const l = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.29).rotateX(-PI / 2), snowy({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.28 })); l.position.set(0.2, 0.113, 0.2); l.rotation.y = 0.16; g.add(l); return g;
}
function trail(c, H) { // 눈에 눌린 상자 자국 (땅 높이를 따라감)
  const geo = new THREE.PlaneGeometry(0.9, c.len, 4, 40).rotateX(-PI / 2), p = geo.attributes.position, s = sin(c.yaw), k = Math.cos(c.yaw);
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + sin(p.getZ(i) * 0.9) * 0.22, w = p.getZ(i), x = c.at[0] + u * k + w * s, z = c.at[1] - u * s + w * k; p.setXYZ(i, x, H(x, z) + 0.035, z); } geo.computeVertexNormals();
  const map = tex(128, 512, (g) => { g.fillStyle = '#5d6f99'; g.globalAlpha = 0.3; g.fillRect(12, 0, 104, 512); g.globalAlpha = 0.45; for (const x of [10, 110]) g.fillRect(x, 0, 8, 512); g.globalAlpha = 0.2; for (let i = 0; i < 46; i++) g.fillRect(20 + ((i * 37) % 84), 0, 2, 512); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#0000'); q.addColorStop(0.25, '#000'); q.addColorStop(0.75, '#000'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, 128, 512); });
  const m = new THREE.Mesh(geo, snowy({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.renderOrder = 2; return m;
}
const glow = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff6dc'); q.addColorStop(0.16, '#ffe2a0cc'); q.addColorStop(1, '#ffd48a00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.34); return s; };

/* root = 붙일 곳 · H(x, z) = 땅 높이 · where = 'plaza' | 'village' */
export function createClues(root, H, where) {
  const g = new THREE.Group(), L = Object.entries(CLUES).filter(([, c]) => c.where === where).map(([id, c]) => {
    const [x, z] = c.at, m = c.len ? trail(c, H) : c.paper === 'slip' ? carton() : sheet(c.paper), s = glow(); if (!c.len) { m.position.set(x, H(x, z) + 0.01, z); m.rotation.y = c.yaw; } s.position.set(x, H(x, z) + 0.34, z); g.add(m, s); return { id, c, s };
  });
  g.name = 'clues'; g.traverse((o) => { o.userData.noBake = true; }); g.userData.noBake = true; root.add(g);
  return {
    list: L, root: g, show(v) { g.visible = v; },
    tick(now) { for (const q of L) { q.s.visible = !seen.includes(q.id); q.s.material.opacity = 0.55 + 0.35 * sin(now * 1.8 + q.c.at[0]); } },
    near(x, z, r = 1.3) { let best = '', d0 = r; for (const q of L) { const d = hypot(q.c.at[0] - x, q.c.at[1] - z); if (d < d0) { d0 = d; best = q.id; } } return best; },
    pin: (id) => { const c = CLUES[id]; return c && [c.at[0], H(...c.at) + 0.75, c.at[1]]; },
  };
}
export const clueDebug = { CLUES, read, shut, get seen() { return seen; } };
