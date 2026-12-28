// 📖 팁 구조물 (docs/dev/tips.md) — 등불 켜진 커다란 펼친 책(12/28 사용자 확정). 앞 = +z, 바닥 = y 0. 진짜 불빛은 안 씀(밤에 켜지는 빛 번짐 그림 + 바닥 불빛 그림)
// 재질은 광장 다른 물건과 같은 방식(MeshStandard → 광장이 가볍게 바꾸고 합침, userData.glow = [낮, 밤]). noSnow = 책에는 눈이 안 덮임
import * as THREE from 'three';

const C = { wood: 0x8a5a3c, wood2: 0xa97650, dark: 0x5a3b2a, stone: 0xa9a29b, stone2: 0x8d8682, iron: 0x39424f, snow: 0xf4f7fc, cover: 0x7c2f3a, gold: 0xe2b45c, page: 0xf7ecd2, edge: 0xdcc9a0, red: 0xd8493d };
const dry = (m, glow) => { m.userData.noSnow = true; if (glow) m.userData.glow = glow; return m; };
const mats = new Map(), M = (c) => { if (!mats.has(c)) mats.set(c, dry(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }))); return mats.get(c); };
const edge = dry(new THREE.MeshStandardMaterial({ color: C.edge, roughness: 0.8, side: 2 }));
const lit = dry(new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffc060, emissiveIntensity: 0.5, roughness: 0.8 }), [0.5, 1.3]);
const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, typeof m === 'number' ? M(m) : m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = m !== lit; g.add(q); return q; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), ball = (r) => new THREE.SphereGeometry(r, 18, 12);
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 28, r, 8);
const drift = (g, x, z, r, y = 0) => put(g, ball(r).scale(1, 0.3, 0.8), C.snow, x, y, z); // 밑에 쌓인 눈
const board = (w, h, d, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }); };

let glowTex = null;
function glow(g, x, y, z, s, k = 0.55) {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,140,1)'); r.addColorStop(0.3, 'rgba(255,180,90,.42)'); r.addColorStop(1, 'rgba(255,160,70,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace; }
  const o = { map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: k }, a = new THREE.Sprite(new THREE.SpriteMaterial(o)); a.position.set(x, y, z); a.scale.setScalar(s); const G = new THREE.Group(); G.userData.noBake = true; G.add(a);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(s * 2.2, s * 2.2), new THREE.MeshBasicMaterial({ ...o, opacity: k * 0.42, polygonOffset: true, polygonOffsetFactor: -4 })); f.rotation.x = -Math.PI / 2; f.position.set(x, 0.05, z + 0.25); G.add(f); g.add(G);
  G.userData.nightFx = (n) => { G.visible = n > 0.02; a.material.opacity = k * n; f.material.opacity = k * 0.42 * n; }; G.userData.nightFx(0);
}
function lantern(g, x, y, z, s = 1) { // y = 매단 고리
  const L = new THREE.Group(); L.position.set(x, y, z); L.scale.setScalar(s); g.add(L);
  put(L, new THREE.TorusGeometry(0.05, 0.012, 6, 14), C.iron, 0, -0.04, 0); put(L, new THREE.ConeGeometry(0.17, 0.14, 6), C.iron, 0, -0.15, 0); put(L, cyl(0.105, 0.085, 0.24, 6), lit, 0, -0.34, 0); put(L, cyl(0.13, 0.13, 0.035, 6), C.iron, 0, -0.475, 0);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; put(L, cyl(0.011, 0.011, 0.25, 5), C.iron, Math.sin(a) * 0.112, -0.34, Math.cos(a) * 0.112); }
  put(L, ball(0.1).scale(1, 0.4, 1), C.snow, 0, -0.09, 0);
}

/* 위에 올리는 상징: 무슨 놀이인지 */
export const EMBLEM = {
  bobber(g) { put(g, new THREE.SphereGeometry(0.24, 22, 10, 0, 6.29, 0, Math.PI / 2), C.red, 0, 0.3, 0); put(g, new THREE.SphereGeometry(0.24, 22, 10, 0, 6.29, Math.PI / 2, Math.PI / 2), 0xfaf6ec, 0, 0.3, 0); put(g, cyl(0.245, 0.245, 0.035, 22), 0x2f3540, 0, 0.3, 0); put(g, cyl(0.03, 0.045, 0.26, 10), C.red, 0, 0.64, 0); put(g, ball(0.045), 0xfaf6ec, 0, 0.79, 0); put(g, cyl(0.03, 0.02, 0.1, 8), 0x2f3540, 0, 0.03, 0); },
  paddle(g) { const q = new THREE.Group(); q.position.y = 0.5; q.rotation.z = -0.35; g.add(q); put(q, cyl(0.29, 0.29, 0.05, 28), C.wood2, 0, 0.05, 0, Math.PI / 2); put(q, cyl(0.28, 0.28, 0.09, 28), C.red, 0, 0.06, 0, Math.PI / 2); put(q, box(0.52, 0.12, 0.1), C.wood2, 0, -0.2, 0).scale.x = 0.62; put(q, board(0.1, 0.32, 0.07, 0.03), C.wood, 0, -0.38, -0.035); put(g, ball(0.085), 0xfaf6ec, 0.36, 0.28, 0.08); },
  wheel(g) { put(g, new THREE.TorusGeometry(0.27, 0.042, 10, 30), 0x2f3540, 0, 0.36, 0); put(g, cyl(0.085, 0.085, 0.07, 16), C.gold, 0, 0.36, 0.01, Math.PI / 2); for (const a of [Math.PI / 2, -2.6, -0.54]) put(g, box(0.24, 0.05, 0.03), 0x59626f, Math.cos(a - Math.PI) * 0.15, 0.36 + Math.sin(a - Math.PI) * 0.15, 0, 0, 0, a); },
  fish(g) { const q = new THREE.Group(); q.position.y = 0.36; q.rotation.z = 0.16; g.add(q); put(q, ball(0.3).scale(1.25, 0.8, 0.5), 0x4f86a8, 0, 0, 0); put(q, ball(0.27).scale(1.2, 0.55, 0.5), 0xe9eef2, 0.02, -0.09, 0); for (const k of [-1, 1]) put(q, ball(0.13).scale(1.3, 0.55, 0.3), 0x3f6f90, -0.44, k * 0.09, 0, 0, 0, -k * 0.75); put(q, new THREE.ConeGeometry(0.1, 0.18, 10).scale(1, 1, 0.4), 0x3f6f90, -0.03, 0.28, 0, 0, 0, 0.5); for (const k of [-1, 1]) put(q, ball(0.032), 0x20262e, 0.25, 0.05, k * 0.105); },
  car(g) { put(g, board(0.86, 0.2, 0.36, 0.07), C.red, 0, 0.2, -0.18); put(g, board(0.46, 0.2, 0.3, 0.08), 0xf4efe2, -0.04, 0.38, -0.15); put(g, board(0.38, 0.12, 0.32, 0.04), 0x3a4a5c, -0.04, 0.38, -0.16); for (const x of [-0.26, 0.27]) for (const z of [-0.18, 0.18]) { put(g, cyl(0.105, 0.105, 0.09, 18), 0x2b3038, x, 0.12, z, Math.PI / 2); put(g, cyl(0.055, 0.055, 0.1, 12), C.gold, x, 0.12, z, Math.PI / 2); } put(g, box(0.09, 0.03, 0.42), 0x2b3038, -0.42, 0.42, 0); for (const z of [-0.13, 0.13]) put(g, box(0.03, 0.12, 0.03), 0x2b3038, -0.4, 0.35, z); },
  snow(g) { for (const [x, y, z, r] of [[-0.2, 0.17, 0, 0.19], [0.2, 0.17, 0.02, 0.19], [0, 0.19, -0.18, 0.19], [0, 0.47, -0.03, 0.2]]) put(g, ball(r), C.snow, x, y, z); },
  skate(g) { const q = new THREE.Group(); q.position.set(0.02, 0.06, 0); g.add(q); put(q, box(0.66, 0.05, 0.025), 0xb9c4d0, 0.04, 0.03, 0); for (const x of [-0.17, 0.2]) put(q, box(0.05, 0.1, 0.05), 0xb9c4d0, x, 0.1, 0); put(q, board(0.56, 0.05, 0.16, 0.02), C.dark, 0.04, 0.17, -0.08); put(q, ball(0.15).scale(1.5, 0.75, 0.68), 0xfaf6ec, 0.14, 0.25, 0); put(q, cyl(0.12, 0.13, 0.42, 16), 0xfaf6ec, -0.12, 0.42, 0); put(q, cyl(0.14, 0.14, 0.09, 16), C.red, -0.12, 0.64, 0); for (const y of [0.34, 0.43, 0.52]) put(q, box(0.05, 0.02, 0.12), C.red, 0, y, 0); },
  sled(g) { for (const z of [-0.15, 0.15]) { put(g, tube([[-0.42, 0.06, z], [0.2, 0.06, z], [0.42, 0.14, z], [0.4, 0.34, z], [0.29, 0.34, z]], 0.024), C.red); for (const x of [-0.26, 0.12]) put(g, box(0.035, 0.18, 0.035), C.wood, x, 0.15, z); } for (const z of [-0.14, 0, 0.14]) put(g, board(0.7, 0.045, 0.1, 0.02), C.wood2, -0.06, 0.26, z - 0.05); put(g, tube([[0.4, 0.33, -0.15], [0.5, 0.42, 0], [0.4, 0.33, 0.15]], 0.014), C.gold); },
  man(g) { put(g, ball(0.25).scale(1, 0.9, 1), C.snow, 0, 0.2, 0); put(g, ball(0.18), C.snow, 0, 0.53, 0); put(g, new THREE.TorusGeometry(0.14, 0.04, 8, 20), C.red, 0, 0.4, 0, Math.PI / 2); put(g, box(0.07, 0.17, 0.03), C.red, 0.09, 0.31, 0.2, -0.25); put(g, new THREE.ConeGeometry(0.03, 0.16, 8), 0xe8893a, 0, 0.53, 0.24, Math.PI / 2); for (const x of [-0.065, 0.065]) put(g, ball(0.022), 0x20262e, x, 0.59, 0.16); put(g, cyl(0.17, 0.17, 0.025, 18), 0x2f3540, 0, 0.68, 0); put(g, cyl(0.11, 0.12, 0.17, 18), 0x2f3540, 0, 0.77, 0); },
};
const TITLE = { bobber: '낚시', paddle: '탁구', wheel: '09시', fish: '대어잡이', car: '강화', snow: '눈싸움', skate: '호수', sled: '눈썰매', man: '눈사람' };

/* 손으로 그린 듯한 그림 */
const SERIF = "'Gowun Batang', serif";
function doodle(q, kind, x, y, s, ink, accent) {
  q.save(); q.translate(x, y); q.scale(s, s); q.lineWidth = 5; q.lineCap = q.lineJoin = 'round'; q.strokeStyle = ink; q.fillStyle = accent; const P = (f, fill) => { q.beginPath(); f(); if (fill) q.fill(); q.stroke(); };
  if (kind === 'bobber') { P(() => { q.moveTo(-110, -90); q.quadraticCurveTo(40, -130, 60, -20); }); P(() => q.arc(60, 8, 27, Math.PI, 0), true); P(() => q.arc(60, 8, 27, 0, Math.PI)); for (const [a, b] of [[-120, 44], [-90, 72]]) P(() => { q.moveTo(a, b); for (let i = 0; i < 4; i++) q.quadraticCurveTo(a + 30 + i * 60, b - 20, a + 60 + i * 60, b); }); }
  if (kind === 'fish') { P(() => { q.moveTo(-90, 0); q.quadraticCurveTo(-10, -72, 74, 0); q.quadraticCurveTo(-10, 72, -90, 0); }, true); P(() => { q.moveTo(70, 0); q.lineTo(118, -38); q.lineTo(106, 0); q.lineTo(118, 38); q.closePath(); }, true); P(() => q.arc(-52, -8, 4, 0, 7)); P(() => q.arc(-60, 0, 38, -0.9, 0.9)); }
  if (kind === 'paddle') { P(() => q.arc(-10, -20, 58, 0, 7), true); P(() => { q.moveTo(-24, 38); q.lineTo(-24, 92); q.lineTo(4, 92); q.lineTo(4, 38); }); P(() => q.arc(86, -56, 14, 0, 7)); }
  if (kind === 'table') { P(() => { q.moveTo(-110, 20); q.lineTo(-60, -40); q.lineTo(60, -40); q.lineTo(110, 20); q.closePath(); }, true); P(() => { q.moveTo(-86, -8); q.lineTo(86, -8); q.moveTo(-90, 20); q.lineTo(-90, 70); q.moveTo(90, 20); q.lineTo(90, 70); }); }
  if (kind === 'wheel') { P(() => q.arc(0, 0, 66, 0, 7)); P(() => q.arc(0, 0, 18, 0, 7), true); P(() => { q.moveTo(-64, -8); q.lineTo(-18, 0); q.moveTo(64, -8); q.lineTo(18, 0); q.moveTo(0, 18); q.lineTo(0, 66); }); }
  if (kind === 'car') { P(() => { q.moveTo(-100, 26); q.lineTo(-96, -8); q.lineTo(-52, -16); q.lineTo(-26, -52); q.lineTo(40, -52); q.lineTo(66, -14); q.lineTo(102, -4); q.lineTo(102, 26); q.closePath(); }, true); for (const w of [-56, 58]) { q.fillStyle = '#fff6e0'; P(() => q.arc(w, 30, 20, 0, 7), true); } }
  if (kind === 'boat') { P(() => { q.moveTo(-104, 6); q.lineTo(104, 6); q.quadraticCurveTo(92, 54, 58, 58); q.lineTo(-66, 58); q.quadraticCurveTo(-96, 44, -104, 6); q.closePath(); }, true); P(() => { q.moveTo(-52, 6); q.lineTo(-52, -40); q.lineTo(6, -40); q.lineTo(6, 6); q.moveTo(-34, -40); q.lineTo(-34, -74); }); P(() => { q.moveTo(-120, 82); for (let i = 0; i < 4; i++) q.quadraticCurveTo(-90 + i * 60, 66, -60 + i * 60, 82); }); }
  if (kind === 'wrench') { q.rotate(-0.7); P(() => { q.moveTo(-14, -28); q.lineTo(-14, 84); q.arc(0, 84, 14, Math.PI, 0, true); q.lineTo(14, -28); q.arc(0, -56, 34, 1.15, -0.95, false); q.lineTo(14, -56); q.lineTo(-14, -56); q.lineTo(-20, -84); q.arc(0, -56, 34, -2.19, 1.99, true); q.closePath(); }, true); }
  if (kind === 'balls') { for (const [a, b, r] of [[-44, 34, 36], [44, 34, 36], [0, -26, 38]]) P(() => q.arc(a, b, r, 0, 7), true); P(() => { q.moveTo(-20, -40); q.quadraticCurveTo(-10, -52, 6, -50); }); }
  if (kind === 'flake') { for (let i = 0; i < 6; i++) { q.save(); q.rotate((i * Math.PI) / 3); P(() => { q.moveTo(0, 0); q.lineTo(0, -78); q.moveTo(-18, -66); q.lineTo(0, -48); q.lineTo(18, -66); }); q.restore(); } }
  if (kind === 'skate') { P(() => { q.moveTo(-60, -78); q.lineTo(-6, -78); q.lineTo(-2, -22); q.quadraticCurveTo(56, -14, 66, 26); q.lineTo(-62, 26); q.closePath(); }, true); P(() => { q.moveTo(-76, 60); q.lineTo(76, 60); q.quadraticCurveTo(92, 56, 90, 42); q.moveTo(-36, 26); q.lineTo(-36, 60); q.moveTo(40, 26); q.lineTo(40, 60); q.moveTo(-24, -52); q.lineTo(-4, -52); q.moveTo(-22, -32); q.lineTo(-2, -32); }); }
  if (kind === 'penguin') { P(() => { q.ellipse(0, 0, 50, 72, 0, 0, 7); }, true); q.fillStyle = '#fff6e0'; P(() => q.ellipse(0, 16, 32, 50, 0, 0, 7), true); P(() => { q.moveTo(-14, -36); q.lineTo(-14, -34); q.moveTo(14, -36); q.lineTo(14, -34); q.moveTo(-8, -20); q.lineTo(8, -20); q.lineTo(0, -8); q.closePath(); q.moveTo(-48, -6); q.lineTo(-74, 28); q.moveTo(48, -6); q.lineTo(74, 28); }); }
  if (kind === 'sled') { P(() => { q.rect(-84, -10, 150, 18); }, true); P(() => { q.moveTo(-96, 48); q.lineTo(60, 48); q.quadraticCurveTo(108, 44, 98, 0); q.quadraticCurveTo(88, -22, 66, -8); q.moveTo(-54, 8); q.lineTo(-54, 48); q.moveTo(36, 8); q.lineTo(36, 48); }); }
  if (kind === 'hill') { P(() => { q.moveTo(-112, 62); q.quadraticCurveTo(-70, -84, -30, -62); q.quadraticCurveTo(20, -30, 112, 62); q.closePath(); }, true); P(() => { q.moveTo(-34, -62); q.lineTo(-34, -100); q.lineTo(-4, -88); q.lineTo(-34, -76); q.moveTo(-6, -22); q.quadraticCurveTo(26, 4, 48, 36); }); }
  if (kind === 'man') { P(() => q.arc(0, 40, 48, 0, 7), true); P(() => q.arc(0, -32, 33, 0, 7), true); P(() => { q.moveTo(-34, -60); q.lineTo(34, -60); q.moveTo(-20, -60); q.lineTo(-20, -94); q.lineTo(20, -94); q.lineTo(20, -60); q.moveTo(-11, -40); q.lineTo(-11, -38); q.moveTo(11, -40); q.lineTo(11, -38); q.moveTo(0, -28); q.lineTo(26, -22); q.moveTo(-46, 28); q.lineTo(-86, 0); q.moveTo(46, 28); q.lineTo(86, 0); }); }
  if (kind === 'roll') { P(() => q.arc(20, 4, 60, 0, 7), true); P(() => { q.moveTo(-116, 66); q.lineTo(108, 66); q.moveTo(-112, 34); q.lineTo(-62, 34); q.moveTo(-100, 4); q.lineTo(-62, 4); q.moveTo(-12, 0); q.quadraticCurveTo(0, -30, 30, -30); }); }
  q.restore();
}
const PAIR = { bobber: ['bobber', 'fish'], paddle: ['paddle', 'table'], wheel: ['wheel', 'car'], fish: ['boat', 'fish'], car: ['car', 'wrench'], snow: ['balls', 'flake'], skate: ['skate', 'penguin'], sled: ['sled', 'hill'], man: ['man', 'roll'] };
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const go = () => { f(c.getContext('2d')); t.needsUpdate = true; }; go(); document.fonts?.load(`700 60px ${SERIF}`, Object.values(TITLE).join('') + '길잡이').then(go).catch(() => {}); return t; };

function page(q, s, kind, ink) { // s = -1 왼쪽(제목) · 1 오른쪽(글줄)
  const d = q.createLinearGradient(s > 0 ? 0 : 640, 0, s > 0 ? 170 : 470, 0); q.fillStyle = '#f8edd3'; q.fillRect(0, 0, 640, 810); d.addColorStop(0, '#c9ab78cc'); d.addColorStop(1, '#c9ab7800'); q.fillStyle = d; q.fillRect(0, 0, 640, 810);
  q.strokeStyle = '#c9a463'; q.lineWidth = 5; q.strokeRect(46, 46, 548, 718); q.textAlign = 'center'; q.fillStyle = ink;
  if (s < 0) { q.font = `700 108px ${SERIF}`; q.fillText(TITLE[kind], 320, 206); q.font = `700 66px ${SERIF}`; q.fillText('길잡이', 320, 296); doodle(q, PAIR[kind][0], 320, 540, 1.75, ink, '#e2806f'); }
  else { doodle(q, PAIR[kind][1], 320, 250, 1.75, ink, '#8fb9c9'); q.strokeStyle = '#8b6b4faa'; q.lineWidth = 12; q.lineCap = 'round'; [470, 440, 480, 300].forEach((w, i) => { q.beginPath(); q.moveTo(86, 480 + i * 66); q.lineTo(86 + w, 480 + i * 66); q.stroke(); }); }
}

export function book(kind = 'bobber') {
  const g = new THREE.Group(), ink = '#5b3d2b';
  put(g, cyl(0.62, 0.7, 0.16, 8), C.stone2, 0, 0.08, 0, 0, Math.PI / 8); put(g, cyl(0.48, 0.55, 0.16, 8), C.stone, 0, 0.24, 0, 0, Math.PI / 8); drift(g, -0.55, 0.2, 0.36); drift(g, 0.5, -0.32, 0.42);
  put(g, new THREE.LatheGeometry([[0.24, 0], [0.24, 0.07], [0.14, 0.14], [0.17, 0.36], [0.12, 0.56], [0.2, 0.68], [0.2, 0.76]].map((p) => new THREE.Vector2(...p)), 16), C.wood, 0, 0.32, 0);
  // 책상과 책: 읽는 사람 쪽으로 기울임
  const T = new THREE.Group(); T.position.set(0, 1.2, 0.02); T.rotation.x = 0.72; g.add(T);
  put(T, board(2.1, 1.42, 0.07, 0.08), C.wood2, 0, -0.1, 0, -Math.PI / 2); put(T, box(2.0, 0.09, 0.07), C.wood, 0, 0.06, 0.72);
  const W = 0.98, H = 1.24, top = (t) => 0.05 + 0.17 * (1 - Math.exp(-t * 8)) * (1 - 0.62 * t * t);
  // 두 쪽 그림 = 한 장(왼쪽 반 · 오른쪽 반) → 재질 하나로 한 번에 그림
  const tex = paint(1280, 810, (q) => { for (const s of [-1, 1]) { q.save(); q.translate(s < 0 ? 0 : 640, 0); page(q, s, kind, ink); q.restore(); } }), paper = dry(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffe2b0, emissiveMap: tex, emissiveIntensity: 0.08 }), [0.08, 0.3]);
  for (const s of [-1, 1]) {
    put(T, board(W + 0.07, H + 0.1, 0.03, 0.05), C.cover, (s * (W + 0.05)) / 2, 0, 0, -Math.PI / 2);
    const sh = new THREE.Shape(); sh.moveTo(0, 0.03); for (let i = 0; i <= 20; i++) sh.lineTo((i / 20) * W * s, top(i / 20)); sh.lineTo(W * s, 0.03); put(T, new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false }), edge, 0, 0, -H / 2);
    for (let i = 1; i < 4; i++) put(T, box(0.006, 0.006, H), 0xb99d6c, s * (W + 0.002), 0.03 + (i * (top(1) - 0.03)) / 4, 0);
    const p = new THREE.PlaneGeometry(W, H, 20, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) + W / 2, z = -a.getY(i), t = s > 0 ? x / W : 1 - x / W; a.setXYZ(i, s > 0 ? x : x - W, top(t) + 0.006, z); } p.computeVertexNormals();
    const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (s < 0 ? 0 : 0.5)); put(T, p, paper);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(T, box(0.15, 0.045, 0.15), C.gold, x * 0.965, 0.022, z * 0.6); // 금 모서리
  put(T, board(0.09, 0.42, 0.012, 0.01), C.red, 0.16, 0.1, 0.72, -0.5);  // 갈피끈
  // 뒤 기둥: 굽은 쇠 팔에 등불, 꼭대기에 상징
  put(g, cyl(0.055, 0.075, 2.6, 10), C.iron, 0, 1.4, -0.62); put(g, ball(0.09), C.iron, 0, 2.68, -0.62); put(g, tube([[0, 2.35, -0.62], [0.45, 2.72, -0.5], [0.85, 2.62, -0.34], [0.92, 2.42, -0.3]], 0.03), C.iron); lantern(g, 0.92, 2.44, -0.3, 1.15); glow(g, 0.92, 2.05, -0.28, 2.0);
  put(g, cyl(0.17, 0.12, 0.08, 12), C.gold, 0, 2.74, -0.62); const e = new THREE.Group(); e.position.set(0, 2.78, -0.62); e.scale.setScalar(0.92); EMBLEM[kind](e); g.add(e); return g;
}
