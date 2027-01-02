// ✨ 전설 단골 옷의 은은한 효과 (docs/dev/npc-fine.md 4장): 그 사람다운 알갱이 몇 개. 한 벌에 그리기 1번(Points), 그림은 모두가 같이 씀
// 득점·퍼펙트·환호 때 잠깐 많아짐(보기만 다름). 경기 중 반투명한 내 몸에서는 거의 안 보이게 해서 탁구대를 안 가림
import * as THREE from 'three';
import { OUTFIT_KIT as K } from '../../../outfits.js';
import { shared } from '../../../util.js';
const { sin, cos, PI, min, max } = Math, N = 9, MORE = 9;
// 모양: 그리기 · 색 · 크기 · 오르내림(m/s 비율) · 빠르기
const KIND = {
  dust: { c: ['#ffd978', '#fff3cf'], size: 0.05, go: 1, v: 0.16, draw(g) { const d = g.createRadialGradient(32, 32, 0, 32, 32, 30); d.addColorStop(0, '#fff'); d.addColorStop(0.3, 'rgba(255,255,255,.8)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); } }, // 금빛 밀가루
  steam: { c: ['#ffffff', '#fff6e6'], size: 0.1, go: 1, v: 0.22, k: 0.55, draw(g) { for (const [x, y, r] of [[26, 36, 20], [40, 30, 18], [32, 24, 16]]) { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(255,255,255,.6)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); } } }, // 갓 구운 김
  paw: { c: ['#ffc873', '#ffe3b0'], size: 0.062, go: 1, v: 0.14, draw(g) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 41, 14, 11.5, 0, 0, 7); g.fill(); for (const [x, y] of [[13, 29], [25, 17], [39, 17], [51, 29]]) { g.beginPath(); g.ellipse(x, y, 5.5, 7.5, (x - 32) * 0.02, 0, 7); g.fill(); } } },
  heart: { c: ['#ff9fb4', '#ffc4b0'], size: 0.052, go: 1, v: 0.18, draw(g) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(2, 32, 12, 8, 32, 22); g.bezierCurveTo(52, 8, 62, 32, 32, 54); g.fill(); } },
  flake: { c: ['#ffffff', '#cfe6ff'], size: 0.056, go: -1, v: 0.15, draw(g) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.translate(32, 32); g.rotate((i * PI) / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -26); g.moveTo(-7, -21); g.lineTo(0, -14); g.lineTo(7, -21); g.stroke(); g.restore(); } } },
  star: { c: ['#ffe08a', '#dfe8ff'], size: 0.06, go: 1, v: 0.1, draw(g) { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4 - PI / 2, q = i % 2 ? 7 : 29; g.lineTo(32 + cos(a) * q, 32 + sin(a) * q); } g.fill(); } },
};
const tex = {}; function texOf(kind) { if (tex[kind]) return tex[kind]; const c = document.createElement('canvas'); c.width = c.height = 64; KIND[kind].draw(c.getContext('2d')); return (tex[kind] = shared(new THREE.CanvasTexture(c))); }

// → { update(t, dt), react(kind) } : move = 그 옷이 원래 움직이는 것
export function legendFx(root, char, part, kind, move = null) {
  const S = KIND[kind], n = N + MORE, P = new Float32Array(n * 3), C = new Float32Array(n * 4), geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3), ca = new THREE.BufferAttribute(C, 4), cols = S.c.map((c) => new THREE.Color(c));
  geo.setAttribute('position', pa); geo.setAttribute('color', ca);
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ map: texOf(kind), size: S.size, transparent: true, depthWrite: false, vertexColors: true })); m.frustumCulled = false; m.userData.fx = true; m.name = 'legendFx'; root.add(m);
  m.onBeforeRender = (_, __, cam) => { m.material.size = S.size * cam.projectionMatrix.elements[5]; }; // 점 크기는 카메라 각도를 모름 → 어디서나 같은 크기(m)로
  const [y0, h, R] = part === 'head' ? (kind === 'steam' ? [0.36, 0.26, 0.1] : [-0.05, 0.42, 0.24]) : [0.08, 0.85, 0.33], cheer = part === 'body' && char?.group ? K.cheerWatch(char) : null; let hot = 0;
  const update = (t, dt = 0) => {
    move?.(t, dt); if (cheer?.()) hot = 1; hot = max(0, hot - dt * 0.9); const dim = [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.12 : 1, all = hot > 0 ? n : N; geo.setDrawRange(0, all);
    for (let i = 0; i < all; i++) {
      const extra = i >= N, u = (t * S.v * (1 + (i % 4) * 0.13) * (extra ? 3 : 1) + i * 0.618) % 1, a = i * 2.4 + t * 0.22 * S.go, q = R * (0.9 + 0.2 * sin(i * 7)), c = cols[i % 2], up = S.go > 0 ? u : 1 - u;
      P[i * 3] = sin(a) * q; P[i * 3 + 1] = y0 + up * h; P[i * 3 + 2] = cos(a) * q;
      C[i * 4] = c.r; C[i * 4 + 1] = c.g; C[i * 4 + 2] = c.b; C[i * 4 + 3] = min(1, sin(u * PI) * 1.3) * (0.7 + 0.3 * sin(t * 4 + i * 1.7)) * (S.k || 0.9) * (extra ? hot : 1) * dim;
    }
    pa.needsUpdate = ca.needsUpdate = true;
  };
  return { update, react(k) { if (k === 'perfect' || k === 'score' || k === 'smash') hot = 1; } };
}
