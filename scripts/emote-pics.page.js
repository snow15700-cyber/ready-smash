// 🔴 신화 감정표현 목록 그림 찍는 페이지 쪽 (scripts/emote-pics.cjs가 부름)
import * as THREE from 'three';
import { makeCharacter } from '/src/scene.js';
import { makeFace } from '/src/faces.js';
import { dressMatchChar } from '/src/motion/bend.js';
import { playMythicPlaza, playMythicVictory } from '/src/mythicEmotes/index.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;

const TAU = Math.PI * 2;
const glow = (g, x, y, r, c, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(0, 0, 1, 1); g.globalAlpha = 1; };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const rays = (g, x, y, n, c, a) => { g.save(); g.translate(x, y); g.fillStyle = c; g.globalAlpha = a; for (let i = 0; i < n; i++) { g.rotate(TAU / n); g.beginPath(); g.moveTo(0, 0); g.lineTo(-0.07, -1.5); g.lineTo(0.07, -1.5); g.fill(); } g.restore(); };
const tri = (g, x, y, r, w, c, up = 1) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath(); for (let i = 0; i < 3; i++) g.lineTo(x + Math.sin(i * TAU / 3) * r, y - up * Math.cos(i * TAU / 3) * r); g.closePath(); g.stroke(); };
const neonLine = (g, c, w, path) => { for (const [k, a, col] of [[5, 0.18, c], [2.4, 0.4, c], [1, 1, '#fff']]) { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w * k; g.lineCap = 'round'; g.beginPath(); path(); g.stroke(); } g.globalAlpha = 1; };

// 작품마다: t = 멈출 때, keep = 남길 소품(무대 자식 번호), place(소품, 머리 가운데, V) = 소품 옮기기, pose = 몸짓,
// cam = [자리, 보는 곳, 화각], rim = 뒤에서 비추는 빛 [왼, 오], back/front = 캐릭터 뒤·앞 그림(0~1 좌표)
const at = (o, x, y, z, k = 1, r = null) => { o.position.set(x, y, z); o.scale.setScalar(k); if (r) o.rotation.set(...r); };
const specks = (g, n, c, seed, r = 0.006) => { let v = seed; const rnd = () => (v = (v * 16807) % 2147483647) / 2147483647; g.fillStyle = c; for (let i = 0; i < n; i++) { g.globalAlpha = 0.35 + rnd() * 0.65; disc(g, rnd(), rnd() * 0.9, r * (0.5 + rnd()), c); } g.globalAlpha = 1; };
const heart = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 2, y - r * 0.4, x - r * 0.8, y - r * 1.5, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.8, y - r * 1.5, x + r * 2, y - r * 0.4, x, y + r); g.fill(); };
const F = Math.PI;
const P = {
  winter: { t: 3.2, face: 'glare', base: ['#04101f', '#0d3a5e'], rim: ['#7fe6ff', '#4aa8ff'], keep: [2, 13], pose: { rotY: F + 0.15, bend: { side: 0.08, fwd: -0.1 }, headRot: [0.06, 0, 0.1], armPos: [0.3, 0.9, -0.15], leftHand: [-0.22, 0.86, -0.25] }, cam: [[0, 1.0, 2.25], [0, 1.27, 0], 30],
    place: (k, h) => { at(k[2], 0, 0.1, -0.75, 0.82); at(k[13], h.x, h.y + 0.19, h.z, 1.05, [0.05, 0.3, -0.1]); },
    back: (g) => { glow(g, 0.5, 0.42, 0.62, '#6fe3ff', 0.95); }, front: (g) => specks(g, 26, '#e9fbff', 77) },
  samurai: { t: 3.2, face: 'glare', base: ['#0b0306', '#3a0610'], rim: ['#ff3b46', '#ff8a5c'], keep: [], pose: { rotY: F - 0.5, bend: { fwd: 0.22, side: -0.1 }, headRot: [-0.1, 0.25, 0], armPos: [0.2, 0.84, -0.3], leftHand: [-0.02, 0.72, -0.33] }, cam: [[0.08, 1.0, 2.1], [0.08, 1.12, 0], 30],
    back: (g) => { glow(g, 0.55, 0.4, 0.75, '#ff2a3c', 0.6); disc(g, 0.56, 0.4, 0.37, '#e8263a'); glow(g, 0.5, 0.3, 0.4, '#ff9a80', 0.75); neonLine(g, '#ff3348', 0.008, () => { g.moveTo(-0.02, 0.3); g.lineTo(1.02, 0.02); }); },
    front: (g) => { neonLine(g, '#ff3348', 0.013, () => { g.moveTo(-0.02, 1.0); g.lineTo(1.02, 0.74); }); specks(g, 12, '#ff6a5c', 31, 0.008); } },
  western: { t: 3.2, face: 'wink', base: ['#1a0a04', '#7a3510'], rim: ['#ffc24a', '#ff8a2a'], keep: [4, 17], pose: { rotY: F + 0.2, bend: { side: -0.14 }, headRot: [0, 0, -0.1], armPos: [0.3, 0.95, -0.25] }, cam: [[0, 1.05, 2.15], [0, 1.18, 0], 30],
    place: (k, h) => { at(k[17], h.x + 0.02, h.y + 0.13, h.z, 0.78, [0.1, 0.2, -0.16]); at(k[4], 0, h.y, -0.7, 1.55, [0, 0, 0.1]); },
    back: (g) => { rays(g, 0.5, 0.45, 12, '#ffd27a', 0.16); glow(g, 0.5, 0.42, 0.72, '#ffb347', 0.95); } },
  bakery: { t: 3.2, face: 'sparkle', base: ['#1f0d04', '#7a4208'], rim: ['#ffd98a', '#ffb02e'], keep: [2, 5], pose: { rotY: F - 0.05, bend: { side: 0.08 }, headRot: [0, 0, 0.1] }, cam: [[0, 1.3, 2.35], [0, 1.2, 0], 30],
    place: (k, h) => { at(k[5], h.x, h.y + 0.15, h.z, 1.1, [0, 0, -0.1]); at(k[2], 0.1, 0.83, 0.5, 0.66, [0.62, 0, 0.06]); },
    back: (g) => { rays(g, 0.5, 0.5, 14, '#ffe08a', 0.34); glow(g, 0.5, 0.48, 0.58, '#ffc34d', 1); } },
  fishing: { bare: 1, t: 3.8, face: 'happy', key: 0.8, rimK: 0.3, base: ['#062438', '#0f6f8c'], rim: ['#7ff0ff', '#ffd0e2'], keep: [2, 3, 9], pose: { rotY: F, bend: { side: -0.06 }, headRot: [0, 0, 0.08], leftHand: [-0.26, 1.36, -0.12], armPos: [0.24, 1.33, -0.12] }, cam: [[0, 1.05, 2.6], [0, 1.14, 0], 30],
    place: (k, h) => { at(k[2], -0.41, 0.42, 0.2, 0.74); at(k[3], 0.43, 0.38, 0.25, 0.74); at(k[9], h.x, h.y + 0.28, h.z, 1.05); },
    back: (g) => { rays(g, 0.5, 0.45, 12, '#d8fbff', 0.2); glow(g, 0.5, 0.42, 0.6, '#6feef5', 0.95); heart(g, 0.15, 0.24, 0.05, '#ff8fb5'); heart(g, 0.86, 0.34, 0.038, '#ff8fb5'); heart(g, 0.8, 0.13, 0.026, '#ffc3d8'); } },
  neon: { t: 3.2, face: 'laser', base: ['#0a0320', '#3a0a5c'], rim: ['#42f0ff', '#ff38b8'], keep: [], pose: { rotY: F + 0.25, bend: { side: 0.2, twist: 0.25 }, headRot: [-0.05, 0, 0.1], armPos: [0.36, 1.32, -0.1], armRot: [0, 0, -0.3], leftHand: [-0.34, 0.8, -0.2] }, cam: [[0, 0.95, 2.25], [0, 1.16, 0], 30],
    back: (g) => { const q = g.createLinearGradient(0, 0.1, 0, 0.8); q.addColorStop(0, '#ffd34d'); q.addColorStop(0.55, '#ff4fa3'); q.addColorStop(1, '#a628ff'); glow(g, 0.5, 0.45, 0.7, '#ff38b8', 0.6); disc(g, 0.5, 0.43, 0.38, q); g.fillStyle = '#4a0c66'; for (let i = 0; i < 6; i++) g.fillRect(0.1, 0.47 + i * 0.058, 0.8, 0.006 + i * 0.005);
      [0.3, 0.52, 0.4, 0.62].forEach((h, i) => { for (const m of [0, 1]) { g.fillStyle = (i + m) % 2 ? '#42f0ff' : '#ff38b8'; g.fillRect(m ? 0.955 - i * 0.062 : 0.01 + i * 0.062, 1 - h * 0.9, 0.036, h); } }); },
    front: (g) => neonLine(g, '#42f0ff', 0.012, () => g.ellipse(0.5, 0.8, 0.44, 0.09, -0.12, 0.05, F - 0.05)) },
  meteor: { bare: 1, t: 3.2, face: 'fire', base: ['#0b0318', '#3a0d52'], rim: ['#ff7a2a', '#a84bff'], keep: [15], pose: { rotY: F - 0.15, bend: { fwd: -0.1, side: 0.06 }, headRot: [0.14, 0, 0.08], leftHand: [-0.3, 1.36, -0.12], armPos: [0.25, 1.43, -0.12] }, cam: [[0, 0.9, 2.6], [0, 1.36, 0], 31],
    place: (k, h) => { at(k[15], 0.02, h.y + 0.47, -0.05, 1.5); },
    back: (g) => { specks(g, 40, '#ffe0c0', 91, 0.004); glow(g, 0.5, 0.25, 0.7, '#ff6a22', 0.95); glow(g, 0.2, 0.8, 0.5, '#a428ff', 0.5); } },
  triangle: { bare: 1, t: 3.2, face: 'sleepy', base: ['#08031a', '#2b0d5c'], rim: ['#c79bff', '#7a4bff'], keep: [], pose: { rotY: F, bend: { fwd: -0.08 }, headRot: [0.04, 0, 0], leftHand: [-0.3, 0.84, -0.25], armPos: [0.25, 0.97, -0.25] }, cam: [[0, 1.0, 2.3], [0, 1.12, 0], 30],
    back: (g) => { specks(g, 24, '#e2c4ff', 55, 0.005); glow(g, 0.5, 0.45, 0.68, '#a65cff', 0.95); for (const [w, c, a] of [[0.07, '#9b4dff', 0.35], [0.035, '#c79bff', 0.7], [0.014, '#fff', 1]]) { g.globalAlpha = a; tri(g, 0.5, 0.52, 0.49, w, c); } g.globalAlpha = 1; },
    front: (g) => { glow(g, 0.5, 0.8, 0.2, '#c79bff', 0.8); for (const [w, c, a] of [[0.03, '#9b4dff', 0.5], [0.01, '#fff', 1]]) { g.globalAlpha = a; tri(g, 0.5, 0.81, 0.11, w, c, -1); } g.globalAlpha = 1; } },
};
window.KEYS = Object.keys(P);
window.poster = async (key) => {
  const px = 512;
  const s = P[key], scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
  const mk = () => { const m = makeCharacter('#e0333c'); dressMatchChar(m); m.setHold(true); scene.add(m.group); return m; };
  const win = mk(), lose = mk(); win.setFace(makeFace(s.face)); lose.group.position.z = -2.4; win.group.rotation.y = Math.PI;
  const play = playMythicVictory('myth_' + key, { scene, camera, renderer, winner: win, losers: [lose], sound: false, mode: 'victory', overlayContainer: document.body, meta: { score: [5, 3] } });
  let t = 0; while (t < s.t) { t += 0.05; play.tick(t, 0.05); }
  const kids = play.ctx.stage.children; kids.forEach((o, i) => { o.visible = s.keep.includes(i); });
  lose.group.visible = false; scene.background = null;
  play.ctx.poseChar(win, { pos: [0, 0, 0], scale: 1, hipRoll: 0, bodyPos: [0, win.body.position.y, 0], ...s.pose });
  win.arm.visible = win.hands.off.visible = true; if (win.hands.paddle) win.hands.paddle.visible = true; win.handle.visible = win.blade.visible = !s.bare; // 장면이 숨긴 손도 보이게
  scene.updateMatrixWorld(true); const h = new THREE.Box3().setFromObject(win.rig.neck).getCenter(new THREE.Vector3());
  s.place?.(kids, h);
  // 포스터 조명: 앞은 은은하게, 뒤 양쪽에서 시리즈 색으로 테두리 빛
  scene.add(new THREE.HemisphereLight('#ffffff', s.base[1], 0.8 * (s.key || 1)));
  const L = (c, n, x, y, z) => { const d = new THREE.DirectionalLight(c, n); d.position.set(x, y, z); scene.add(d); };
  L('#fff3e2', 2.1 * (s.key || 1), 1.6, 2.6, 4); const rk = 5 * (s.rimK || 1); L(s.rim[0], rk, -4, 2, -2.2); L(s.rim[1], rk, 4, 2.4, -2.2);
  const [cp, cl, fov] = s.cam; camera.position.set(...cp); camera.fov = fov; camera.aspect = 1; camera.up.set(0, 1, 0); camera.lookAt(...cl); camera.updateProjectionMatrix();
  renderer.setSize(px, px); renderer.setClearColor(0, 0); renderer.render(scene, camera);
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.scale(px, px);
  const q = g.createLinearGradient(0, 0, 0, 1); q.addColorStop(0, s.base[1]); q.addColorStop(1, s.base[0]); g.fillStyle = q; g.fillRect(0, 0, 1, 1);
  s.back?.(g); g.drawImage(renderer.domElement, 0, 0, 1, 1);
  const v = g.createLinearGradient(0, 0.8, 0, 1); v.addColorStop(0, s.base[0] + '00'); v.addColorStop(1, s.base[0] + 'b0'); g.fillStyle = v; g.fillRect(0, 0, 1, 1); s.front?.(g);
  play.clear();
  // 큰 그림 512 · 목록 그림 128 (스매시 그림처럼 모서리를 둥글게)
  return [512, 128].map((n) => { const o = document.createElement('canvas'); o.width = o.height = n; const k = o.getContext('2d'); k.imageSmoothingQuality = 'high'; k.beginPath(); k.roundRect(0, 0, n, n, n * 0.2); k.clip(); k.drawImage(c, 0, 0, n, n); return o.toDataURL('image/webp', 0.9); });
};
window.ready = true;
