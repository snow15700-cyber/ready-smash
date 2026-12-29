// 🌑 어둠의 김제빵 차림 (docs/dev/kimch.md 3장) — 김제빵만 입음: 상점·SQL·옷장에 없음. 불러오면 ITEM에 kd_… 이 생겨 applyLook이 그대로 입힌다
import * as THREE from 'three';
import { ITEM, PADDLE_MODELS } from '../../items.js';
import { OUTFIT_KIT as K, addOutfit, canvasTex } from '../../outfits.js';
import { HAT_KIT as H, addHat } from '../../hats.js';
import { FACE_KIT as F, addFace } from '../../faces.js';

const { band, FX, M, py, BY0, BY1, lam, phong, mesh } = K, { sin, cos, PI } = Math;
const RED = '#d01824', COAL = '#17151b';
const ember = (c = RED, k = 0.9) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: k });
const line = (g, color, w, pts) => { g.strokeStyle = color; g.lineWidth = M(w); g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(FX + M(x), py(y)) : g.moveTo(FX + M(x), py(y)))); g.stroke(); };
const front = (root, tex, y0, y1, r0, r1, half) => mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true, PI - half, half * 2), lam('#fff', { map: tex, side: THREE.DoubleSide }), 0, (y0 + y1) / 2, 0, root);
const soot = (g, w, h, n, c) => { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.fillStyle = c; for (let i = 0; i < n; i++) { const q = 1 + r() * 3; g.fillRect(r() * w, r() * h, q, q); } };

// 9단계: 잿빛 조리복 + 검은 앞치마 (밀가루 대신 그을음, 주머니 안에서 새는 붉은빛)
addOutfit('kd_apron', (root) => {
  K.skin(root, (g) => { band(g, BY0, BY1, '#4a464e'); K.grain(g, BY0, BY1, 1800, 4, 'rgba(0,0,0,.16)'); band(g, 0.94, BY1, '#35323a'); band(g, BY0, 0.3, '#1c1a20'); K.shoes(g, '#100f13', '#2a2730', 0.05); });
  front(root, canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = COAL; g.fillRect(0, 0, w, h); soot(g, w, h, 1600, 'rgba(255,255,255,.05)');
    g.strokeStyle = '#5a1a20'; g.lineWidth = 5; g.setLineDash([14, 8]); g.strokeRect(14, 14, w - 28, h - 28); g.setLineDash([]);
    g.strokeStyle = '#6d6670'; g.lineWidth = 7; g.lineCap = 'round'; // 웃는 식빵이 있던 자리: 눈은 지워지고 입만
    g.beginPath(); g.arc(216, 130, 50, PI, PI * 1.9); g.arc(296, 130, 50, PI * 1.1, 0); g.lineTo(336, 240); g.lineTo(176, 240); g.closePath(); g.stroke();
    g.strokeStyle = RED; g.beginPath(); g.arc(256, 168, 34, 0.25, PI - 0.25); g.stroke();
  }), 0.2, 0.8, 0.205, 0.192, 1.05);
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 24, 1.4), lam(COAL), s * 0.02, 0.86, -0.02, root).rotation.set(PI / 2, 0, s * 0.8);
});
// 10단계: 검은 조리복 + 검붉은 앞치마, 단추는 잉걸불
addOutfit('kd_coat', (root) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, COAL); K.grain(g, 0.4, BY1, 1500, 3, 'rgba(255,255,255,.035)'); band(g, BY0, 0.42, '#0e0d11');
    for (const s of [-1, 1]) line(g, '#7d1019', 0.008, [[s * 0.1, 0.93], [s * 0.075, 0.42]]);
    K.shoes(g, '#08070a', '#7d1019', 0.06);
  });
  const hot = ember();
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.0125, 12, 8), hot, sin(s * 0.33) * 0.183, 0.86 - i * 0.075, -cos(0.33) * 0.183, root);
  mesh(new THREE.TorusGeometry(0.105, 0.024, 10, 40), lam('#5c0c14'), 0, 0.955, 0, root).rotation.x = PI / 2 - 0.08;
  front(root, canvasTex(512, 256, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3a070d'); q.addColorStop(1, '#6e0d17'); g.fillStyle = q; g.fillRect(0, 0, w, h); soot(g, w, h, 700, 'rgba(0,0,0,.25)');
    g.fillStyle = RED; g.fillRect(0, h - 30, w, 6);
    g.strokeStyle = '#120507'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(w / 2, 86, 62, 0.3, PI - 0.3); g.stroke(); // 웃는 입
  }), 0.19, 0.5, 0.207, 0.191, 1.15);
  mesh(new THREE.TorusGeometry(0.19, 0.012, 10, 44), lam('#1a0508'), 0, 0.5, 0, root).rotation.x = PI / 2;
});
// 모자: 검은 기둥 + 몽실한 위 (10단계는 검붉고 띠가 달아오름)
const hat = (body, puff, trim) => (g) => {
  const h = H.grp(g, 0, 0, 0.01); h.rotation.x = 0.3;
  mesh(H.bandGeo(0.03, 0.1, 0.01), lam('#0d0c10', { side: THREE.DoubleSide }), 0, 0, 0, h);
  if (trim) { const y = 0.09; mesh(new THREE.TorusGeometry(Math.sqrt(H.HR ** 2 - y * y) + 0.012, 0.007, 8, 40), ember(), 0, y, 0, h).rotation.x = PI / 2; }
  mesh(new THREE.LatheGeometry([[0.137, 0.095], [0.138, 0.17], [0.146, 0.25], [0.165, 0.31]].map((p) => new THREE.Vector2(...p)), 40), lam(body, { side: THREE.DoubleSide }), 0, 0, 0, h);
  const m = lam(puff); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; mesh(new THREE.SphereGeometry(0.066, 14, 10), m, cos(a) * 0.122, 0.335 + (i % 2) * 0.012, sin(a) * 0.122, h).scale.y = 0.86; }
  mesh(new THREE.SphereGeometry(0.135, 24, 14), m, 0, 0.345, 0, h).scale.y = 0.55;
};
addHat('kd_hat0', hat('#2a272e', '#38343d', false));
addHat('kd_hat', hat('#3d0a11', '#5c0f19', true));

// 얼굴: 깜박이지 않는 붉은 눈 (프레임 하나뿐 = '한 번도 눈을 깜박인 적이 없습니다')
const eyes = (g, r) => { for (const e of [F.EL, F.ER]) { F.circle(g, e[0], e[1], r + 9, '#4a0509'); F.circle(g, e[0], e[1], r, '#ff2733'); F.circle(g, e[0], e[1], r * 0.4, '#fff0e6'); } };
const smile = (g, w, d, color, lw) => { g.beginPath(); g.moveTo(256 - w, 296); g.quadraticCurveTo(256, 296 + d, 256 + w, 296); g.lineWidth = lw; g.strokeStyle = color; g.stroke(); };
addFace('kd_eyes', { frames: 1, glow: true, draw(g) { eyes(g, 17); smile(g, 34, 14, '#8a1a20', 7); } });
addFace('kd_smile', { frames: 1, glow: true, draw(g) { eyes(g, 20); smile(g, 96, 74, '#ff2733', 11); for (let i = -4; i <= 4; i++) { const u = (i + 4.5) / 9, x = 256 - 96 + 192 * u, y = 296 + 2 * u * (1 - u) * 74; F.line(g, [[x, y - 9], [x, y + 9]], 4, '#ff2733'); } } });

// 그을린 프라이팬: 원래 프라이팬에서 색만 (달걀은 까맣게 탐)
PADDLE_MODELS.kd_pan = () => {
  const g = PADDLE_MODELS.pan(), seen = new Set();
  g.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.color && !seen.has(m)) { seen.add(m); m.color.multiplyScalar(0.28); m.emissive?.set('#1a0305'); if (m.specular) m.specular.set('#5a1a20'); } });
  return g;
};
const add = (o) => { ITEM[o.id] = { name: o.id, grade: 'rare', ...o }; };
add({ id: 'kd_pan', cat: 'paddle', model: 'kd_pan', sound: 'pan' });
add({ id: 'kd_apron', cat: 'body', outfit: 'kd_apron' });
add({ id: 'kd_coat', cat: 'body', outfit: 'kd_coat' });
add({ id: 'kd_hat0', cat: 'head', hat: 'kd_hat0' });
add({ id: 'kd_hat', cat: 'head', hat: 'kd_hat' });
add({ id: 'kd_eyes', cat: 'face', face: 'kd_eyes' });
add({ id: 'kd_smile', cat: 'face', face: 'kd_smile' });
add({ id: 'kd_smash', cat: 'smash', fx: 'blackout' });
