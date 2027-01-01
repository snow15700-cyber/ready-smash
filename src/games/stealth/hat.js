// 📦 활어 상자 모자 — '쉿, 낚시 금지' 10편 보상 (docs/dev/stealth-fishing.md 5장). 불러오면 makeHat('stealth_box')로 씀. 앞 = −z
import * as THREE from 'three';
import { canvasTex } from '../../outfits.js';
import { HAT_KIT as H, addHat } from '../../hats.js';

const W = 0.43, T = 0.25, D = 0.4;
addHat('stealth_box', (g) => {
  const face = (kind) => H.lam('#fff', { map: canvasTex(256, 148, (c, w, h) => {
    c.fillStyle = '#c0905c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.fillStyle = i % 2 ? '#a9794820' : '#d9ad7a26'; c.fillRect((i * 97) % w, (i * 53) % h, 18 + (i % 30), 1.5); }
    c.strokeStyle = '#8c633a'; c.lineWidth = 6; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#d8bd8e'; c.fillRect(w / 2 - 17, 0, 34, kind === 'top' ? h : 28); if (kind === 'top') return;
    c.fillStyle = '#2a1a12'; c.beginPath(); c.roundRect(w / 2 - 34, 38, 68, 19, 9); c.fill(); c.textAlign = 'center'; c.fillStyle = '#6d4526';
    if (kind === 'front') { c.font = "700 37px 'Pretendard Variable', Pretendard, sans-serif"; c.fillText('활어 직송', w / 2, 102); c.font = "600 20px 'Pretendard Variable', Pretendard, sans-serif"; c.fillText('바다 횟집', w / 2, 129); }
    else { c.strokeStyle = '#6d4526'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; for (const x of [w / 2 - 24, w / 2 + 24]) { c.beginPath(); c.moveTo(x, 130); c.lineTo(x, 80); c.moveTo(x - 13, 94); c.lineTo(x, 80); c.lineTo(x + 13, 94); c.stroke(); } }
  }) });
  const s = face('side'), t = face('top'), box = H.grp(g, 0, 0.055, 0.01); box.rotation.set(0.1, 0.12, -0.05); // 살짝 비뚤게 푹
  const in2 = H.lam('#8c633a'); H.mesh(new THREE.BoxGeometry(W, T, D), [s, s, t, in2, s, face('front')], 0, T / 2, 0, box);
  for (const q of [-1, 1]) { const f = H.mesh(new THREE.BoxGeometry(0.008, 0.075, D * 0.94), H.lam('#b5834f'), q * (W / 2 + 0.022), -0.018, 0, box); f.rotation.z = q * 0.62; } // 벌어진 아래 날개
});
