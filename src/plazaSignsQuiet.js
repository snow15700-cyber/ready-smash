// 🌙 광장에 떠 있는 안내판(탁구대·김제빵·대어잡이 배·자동차 강화·마을 탁구 쉼터)과 옥상 간판 '조용한 모양' (design.md 6-4, 12/26 사용자 B안 확정) — PC·휴대폰 같이. ?hud=old는 예전 눈꽃 판(plazaSigns.js)
//  · 짙은 보라 판 한 장, 제목 고운바탕 + 아랫줄 Pretendard, 이모지 없음. 판은 글자 폭만큼만 · 상태는 아래 끝 줄(모이는 중 = 금색, 경기 중 = 붉은색, 비었으면 없음)
import * as THREE from 'three';
import { GOLD, INK, SERIF, UI, whenFonts } from './quietTag.js';

const W = 960, H = 350, NIGHT = '#1e182d';
const T = (px) => `700 ${px}px ${SERIF}`, S = (px) => `600 ${px}px ${UI}`;
const plain = (t) => (t || '').replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '').trim();
// 상태 색 → 조용한 색: 초록(빈) = 없음 · 노랑·주황(모이는 중) = 금색 · 빨강(경기 중) = 붉은색
const mark = (c) => (c === '#ff5a5f' ? '#e8685e' : c === '#7ad35a' || c === '#2f8a4e' ? null : GOLD);
function fit(g, font, px, text, max) { let p = px; do { g.font = font(p); p -= 2; } while (g.measureText(text).width > max && p > 20); }
function plank(g, a, b, m) {
  fit(g, S, 62, b, W - 110); const bw = g.measureText(b).width, bf = g.font; fit(g, T, 92, a, W - 110); const w = Math.max(g.measureText(a).width, bw) + 90, x = (W - w) / 2;
  g.save(); g.shadowColor = 'rgba(18,14,32,.4)'; g.shadowBlur = 14; g.fillStyle = `${NIGHT}ee`; g.beginPath(); g.roundRect(x, 40, w, 262, 14); g.fill(); g.restore();
  if (m) { g.save(); g.beginPath(); g.roundRect(x, 40, w, 262, 14); g.clip(); g.fillStyle = m; g.fillRect(x, 293, w, 9); g.restore(); }
  g.fillStyle = INK; g.fillText(a, W / 2, 130); g.font = bf; g.fillStyle = '#d9ccb6'; g.fillText(b, W / 2, 230);
}
export function drawQuietSign(sg, lines, color) {
  const c = sg.c, a = plain(lines[0]), b = plain(lines[1]), key = sg.key;
  if (c.width !== W) { sg.tex.dispose(); c.width = W; c.height = H; sg.sp.scale.y = sg.sp.scale.x * H / W; }
  const go = () => { const g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; plank(g, a, b, mark(color)); sg.tex.needsUpdate = true; };
  go(); whenFonts(a + b, [T(90), S(56)], () => { if (sg.key === key) go(); });
}

// 🚗 옥상 간판 (판 7.4×2.17m 자리). 받침 기둥은 따로 세움
const A = '09시까지 출근하세요', B = '누르면 바로 출발';
function roof(g) {
  g.fillStyle = NIGHT; g.beginPath(); g.roundRect(10, 20, 2028, 560, 20); g.fill();
  g.font = T(196); g.fillStyle = '#fff3da'; const w = g.measureText(A).width; g.fillText(A, 1024, 232); g.textAlign = 'left'; g.fillStyle = GOLD; g.fillText('09시', 1024 - w / 2, 232); g.textAlign = 'center';
  g.fillStyle = '#efe0c22e'; g.fillRect(1024 - w / 2, 372, w, 4); g.font = S(108); g.fillStyle = '#e6d9c1'; g.fillText(B, 1024, 474);
}
export function quietRoof() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 600; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const go = () => { const g = c.getContext('2d'); g.clearRect(0, 0, 2048, 600); g.textAlign = 'center'; g.textBaseline = 'middle'; roof(g); tex.needsUpdate = true; };
  go(); whenFonts(A + B, [T(196), S(108)], go);
  const grp = new THREE.Group(), front = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.17), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  front.position.y = 1.35; grp.add(front);
  const dark = new THREE.MeshLambertMaterial({ color: 0x3a3044 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.0), dark); back.position.set(0, 1.35, -0.02); back.rotation.y = Math.PI; grp.add(back);
  for (const x of [-2.9, 0, 2.9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), dark); p.position.set(x, 0.7, -0.09); grp.add(p); }
  grp.userData.tick = () => {};
  return grp;
}
