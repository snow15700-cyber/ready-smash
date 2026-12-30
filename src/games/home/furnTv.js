// 📺 TV 화면 (docs/dev/furniture-use.md 4단계): 짧은 그림 4편이 14초마다 넘어감. 시각(Date.now)으로 정해서 같은 집 친구 화면도 같은 그림
//  그림판 하나를 모든 TV가 같이 씀 · 꺼져 있으면 그리지 않음 (켜진 동안만 1초 12번)
import * as THREE from 'three';

const W = 160, H = 128, LEN = 14, GAP = 80;
let cv = null, tex = null, drawn = 0;
const P = Math.PI * 2;
const disc = (x, a, b, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, P); x.fill(); };
const box = (x, a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
// { 둘레를 물들이는 빛깔, 그리기(그림판, 편 안의 초) }
const SHOWS = [
  { glow: 0x7fb4ff, draw(x, t) { // 탁구 중계
    box(x, 0, 0, W, H, '#2b4a86'); box(x, 0, 84, W, 44, '#c98a52');
    x.fillStyle = '#2f77d0'; x.beginPath(); x.moveTo(34, 76); x.lineTo(126, 76); x.lineTo(142, 98); x.lineTo(18, 98); x.fill();
    box(x, 78, 66, 4, 32, '#f4efe4'); box(x, 26, 98, 5, 18, '#24364f'); box(x, 129, 98, 5, 18, '#24364f');
    const k = (t * 0.9) % 2, go = k < 1 ? k : 2 - k, bx = 24 + go * 112, by = 74 - Math.abs(Math.sin(go * P * 0.75)) * 26;
    for (const [s, col, hit] of [[1, '#e0625a', go], [-1, '#f2c14e', 1 - go]]) { const px = s > 0 ? 14 : 146, d = Math.max(0, 0.25 - hit) * 26 * s; disc(x, px, 46, 9, '#f7e3cd'); x.fillStyle = col; x.beginPath(); x.roundRect(px - 9, 55, 18, 34, 8); x.fill(); disc(x, px + 9 * s + d, 68, 6, '#b8322e'); }
    disc(x, bx, by, 3.5, '#ffffff');
  } },
  { glow: 0x8fe0e8, draw(x, t) { // 바다 낚시
    box(x, 0, 0, W, 58, '#9fdcec'); disc(x, 126, 22, 11, '#ffe9a0'); box(x, 0, 58, W, 70, '#2f86a8');
    for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(((i * 47 + t * 9) % 200) - 30, 68 + i * 12, 24, 2); }
    const dip = t % 7 > 5 ? Math.sin(t * 22) * 4 + 4 : Math.sin(t * 2) * 1.5;
    x.strokeStyle = '#6b4a2c'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 96); x.quadraticCurveTo(40, 40, 78, 26 + dip); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 1; x.beginPath(); x.moveTo(78, 26 + dip); x.lineTo(92, 70 + dip); x.stroke();
    disc(x, 92, 72 + dip, 5, '#ffffff'); x.fillStyle = '#e0483f'; x.beginPath(); x.arc(92, 72 + dip, 5, Math.PI, P); x.fill();
    const fx = 176 - ((t * 24) % 210); x.fillStyle = '#f2a154'; x.beginPath(); x.ellipse(fx, 104, 13, 7, 0, 0, P); x.moveTo(fx + 11, 104); x.lineTo(fx + 21, 97); x.lineTo(fx + 21, 111); x.fill(); disc(x, fx - 7, 102, 1.5, '#2b2a33');
  } },
  { glow: 0xffc890, draw(x, t) { // 빵 굽기
    box(x, 0, 0, W, H, '#f3d9b0'); box(x, 0, 98, W, 30, '#a8703f'); x.fillStyle = '#6f4a35'; x.beginPath(); x.roundRect(26, 20, 108, 78, 10); x.fill();
    x.fillStyle = '#ff9d4a'; x.beginPath(); x.roundRect(36, 34, 88, 52, 6); x.fill();
    const k = Math.min(1, (t % LEN) / 9), r = 10 + k * 9, col = `rgb(${245 - k * 50},${220 - k * 90},${170 - k * 110})`;
    for (const cx of [58, 102]) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, 80, r + 3, r, 0, Math.PI, P); x.fill(); }
    box(x, 36, 80, 88, 3, '#5a3a2a');
    for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; x.globalAlpha = 0.6 * (1 - u); disc(x, 62 + i * 18 + Math.sin(u * 6 + i) * 4, 18 - u * 14, 4 + u * 4, '#ffffff'); } x.globalAlpha = 1;
  } },
  { glow: 0xa9a4ff, draw(x, t) { // 눈 오는 마을 밤 기차
    box(x, 0, 0, W, H, '#2a2c55'); disc(x, 130, 24, 10, '#fff3c8');
    x.fillStyle = '#4a4f86'; x.beginPath(); x.moveTo(0, 82); x.lineTo(34, 44); x.lineTo(66, 78); x.lineTo(104, 40); x.lineTo(W, 84); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    box(x, 0, 88, W, 40, '#e8ecf8');
    for (const hx of [20, 118]) { box(x, hx, 70, 22, 20, '#a85b4a'); x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(hx - 4, 72); x.lineTo(hx + 11, 58); x.lineTo(hx + 26, 72); x.fill(); box(x, hx + 7, 76, 8, 8, '#ffd98a'); }
    const tx = ((t * 26) % 280) - 90; box(x, 0, 112, W, 2, '#8e93b5');
    for (let i = 0; i < 3; i++) { box(x, tx + i * 28, 98, 25, 13, i === 2 ? '#c94f45' : '#4c7d8e'); for (let j = 0; j < 2; j++) box(x, tx + 4 + i * 28 + j * 10, 101, 6, 5, '#ffe6a6'); }
    for (let i = 0; i < 26; i++) disc(x, (i * 61 + Math.sin(t + i) * 6 + 160) % W, (i * 37 + t * (12 + (i % 4) * 4)) % H, 1.2 + (i % 3) * 0.4, '#ffffff');
  } },
];
const nowShow = () => { const s = Date.now() / 1000, i = Math.floor(s / LEN) % SHOWS.length; return [SHOWS[i], s % LEN]; };
function paint() {
  const n = performance.now(); if (n - drawn < GAP) return; drawn = n;
  const x = cv.getContext('2d'), [S, t] = nowShow(); S.draw(x, t);
  if (t < 0.35) for (let y = 0; y < H; y += 4) for (let q = 0; q < W; q += 4) { const v = (Math.random() * 200) | 0; x.fillStyle = `rgba(${v},${v},${v},.8)`; x.fillRect(q, y, 4, 4); } // 치익 — 채널 넘어감
  tex.needsUpdate = true;
}
// 화면 하나 → { mesh, light, lamp(켜짐 0~1) }. 꺼지면 투명해져서 원래 회색 유리가 보임 (재질은 그대로라 켤 때 안 멈칫함)
export function makeTvScreen(w, h) {
  if (!cv) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
  mesh.userData.ns = true;
  const light = new THREE.PointLight(0xffffff, 0, 3.2, 1.6); light.visible = false; light.userData.i0 = 0.7; // 밝기는 homeLight.js가
  return { mesh, light, lamp(v) {
    mesh.material.opacity = v; if (v < 0.01) return;
    paint(); light.color.set(nowShow()[0].glow); light.userData.flick = 1 + Math.sin(performance.now() / 170) * 0.06 + Math.sin(performance.now() / 610) * 0.08;
  } };
}
