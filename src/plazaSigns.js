// 🪧 광장 떠 있는 인포 판 (탁구대 위 · 김제빵 · 🐋 대어잡이 배 위) + 🚗 09시 옥상 간판 색 — 한곳에서 (12/13 사용자 요청: 겨울 테마 색)
//  · 테두리 색(accent)은 상태 그대로(빈 = 초록 · 모이는 중 = 노랑 · 경기 중 = 빨강) — 바탕·글자·장식만 테마가 바꿈
//  · 테마: old = 예전 네이비 · a = ❄️ 눈꽃(흰 바탕 + 눈 덮인 윗면) · b = 🧊 얼음 밤(짙은 파랑 + 서리) · c = 🎄 크리스마스(초록 + 금 + 호랑가시)
//  · 겨울(SEASON_WINTER) 동안만 겨울 테마, 끝나면 저절로 old. 시험·비교 ?signs=old|a|b|c
import * as THREE from 'three';
import { SEASON_WINTER } from './xmas/flag.js';
import { drawQuietSign } from './plazaSignsQuiet.js';
import { QUIET } from './quietTag.js';

const WINTER = 'a'; // ❄️ 눈꽃 — 12/13 사용자 확정
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const pick = Q.get('signs');
export const SIGN_THEME = ['old', 'a', 'b', 'c'].includes(pick) ? pick : SEASON_WINTER ? WINTER : 'old';

export const quietSigns = () => !pick && QUIET(); // 🌙 조용한 모양이면 plazaSignsQuiet.js가 그림. 아래 테마는 ?hud=old와 ?signs= 비교용

const THEMES = {
  old: { bg: ['rgba(28,38,66,.82)'], t1: '#fff', t2: '#ffe9a8' },
  a: { bg: ['rgba(250,252,255,.96)', 'rgba(226,238,252,.96)'], t1: '#1f3357', t2: '#c62f3a', cap: true, edge: 'rgba(31,51,87,.45)' },
  b: { bg: ['rgba(32,74,140,.92)', 'rgba(12,30,70,.92)'], t1: '#fff', t2: '#bdeaff', inner: 'rgba(190,235,255,.6)', flakes: true },
  c: { bg: ['rgba(28,86,58,.94)', 'rgba(14,52,34,.94)'], t1: '#fff', t2: '#ffd76a', inner: '#e9c15a', cap: true, holly: true },
};
const ROOF = {
  old: { bg: ['#1b2440'], border: '#ffc83d', title: '#ffe08a', pill: '#ff8a3d', pillEdge: '#fff3dc' },
  a: { bg: ['#fbfdff', '#e2eefc'], border: '#c62f3a', title: '#1f3357', pill: '#c62f3a', pillEdge: '#fff', cap: true },
  b: { bg: ['#204a8c', '#0c1e46'], border: '#9fe3ff', title: '#fff', pill: '#3b9ae0', pillEdge: '#dff5ff', flakes: true },
  c: { bg: ['#1c563a', '#0e3422'], border: '#c62f3a', inner: '#e9c15a', title: '#ffd76a', pill: '#c62f3a', pillEdge: '#ffe9a8', cap: true, holly: true },
};
export const roofTheme = () => ROOF[SIGN_THEME];
const theme = () => THEMES[SIGN_THEME];

// 바탕 채우기 (한 색 또는 위→아래 그라데이션)
export function fillBg(g, cols, y0, y1) {
  if (cols.length < 2) { g.fillStyle = cols[0]; return; }
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, cols[0]); gr.addColorStop(1, cols[1]);
  g.fillStyle = gr;
}
// ❄️ 판 윗면에 소복이 쌓인 눈 (울퉁불퉁 + 고드름처럼 몇 방울)
export function snowCap(g, x0, x1, y, r = 16) {
  g.save();
  g.fillStyle = '#fff'; g.shadowColor = 'rgba(70,110,160,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
  g.beginPath();
  g.roundRect(x0, y - r * 0.55, x1 - x0, r * 1.2, r * 0.6);
  for (let x = x0 + r, i = 0; x < x1 - r * 0.4; i++) {
    const rr = r * (0.7 + ((i * 37) % 10) / 22);
    g.moveTo(x + rr, y - r * 0.35); g.arc(x, y - r * 0.35, rr, 0, Math.PI * 2);
    x += rr * 1.45;
  }
  for (let k = 0; k < 5; k++) {
    const dx = x0 + (x1 - x0) * (0.14 + 0.18 * k), dl = r * (0.5 + ((k * 53) % 7) / 8), w = r * 0.32;
    g.moveTo(dx + w, y + dl); g.arc(dx, y + dl, w, 0, Math.PI * 2); g.rect(dx - w, y, w * 2, dl);
  }
  g.fill();
  g.restore();
}
// 🧊 모서리 눈송이
export function flakes(g, x0, y0, x1, y1, s = 30) {
  g.save();
  g.fillStyle = 'rgba(215,242,255,.85)'; g.font = `${s}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, y, k] of [[x0 + s * 0.9, y0 + s * 0.9, 1], [x1 - s * 0.9, y0 + s * 0.9, 0.8], [x0 + s * 0.8, y1 - s * 0.8, 0.7], [x1 - s * 0.9, y1 - s * 0.85, 1]]) {
    g.font = `${Math.round(s * k)}px sans-serif`; g.fillText('❄', x, y);
  }
  g.restore();
}
// 🎄 호랑가시 잎 2장 + 빨간 열매 3알 (왼쪽 위 모서리)
export function holly(g, x, y, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#2f9a4e'; g.strokeStyle = '#1d6a33'; g.lineWidth = 2;
  for (const a of [-0.5, 0.55]) { g.save(); g.rotate(a); g.beginPath(); g.ellipse(22, 0, 22, 9, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); }
  g.fillStyle = '#e0303a';
  for (const [bx, by] of [[0, -6], [-7, 4], [7, 4]]) { g.beginPath(); g.arc(bx, by, 7, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

// 떠 있는 판 하나 (탁구대처럼 크기가 거리에 따라 변함). w = 가로(m)
const CAP = 34; // 눈 쌓일 자리 (캔버스 위쪽 여유)
export function makeSign(w = 2.6) {
  const c = document.createElement('canvas');
  const capH = theme().cap ? CAP : 0;
  c.width = 640; c.height = 200 + capH;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(w, w * c.height / c.width, 1);
  sp.renderOrder = 5;
  return { sp, c, tex, key: '', top: capH };
}
// lines = [큰 줄, 작은 줄], color = 상태 테두리 색
export function drawSign(sg, lines, color) {
  const key = JSON.stringify([lines, color]);
  if (sg.key === key) return;
  sg.key = key;
  if (quietSigns()) { drawQuietSign(sg, lines, color); return; }
  const T = theme(), g = sg.c.getContext('2d'), W = sg.c.width, H = sg.c.height, y0 = 6 + sg.top, y1 = H - 6;
  g.clearRect(0, 0, W, H);
  fillBg(g, T.bg, y0, y1);
  g.beginPath(); g.roundRect(6, y0, W - 12, y1 - y0, 40); g.fill();
  if (T.edge) { g.strokeStyle = T.edge; g.lineWidth = 14; g.stroke(); }
  g.strokeStyle = color; g.lineWidth = 8; g.stroke();
  if (T.inner) { g.strokeStyle = T.inner; g.lineWidth = 3; g.beginPath(); g.roundRect(20, y0 + 14, W - 40, y1 - y0 - 28, 30); g.stroke(); }
  if (T.flakes) flakes(g, 6, y0, W - 6, y1, 30);
  const cy = (y0 + y1) / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = T.t1; g.font = 'bold 64px Jua, sans-serif';
  g.fillText(lines[0] || '', W / 2, lines[1] ? cy - 34 : cy, W - 70);
  if (lines[1]) { g.fillStyle = T.t2; g.font = 'bold 50px Jua, sans-serif'; g.fillText(lines[1], W / 2, cy + 40, W - 70); }
  if (T.cap) snowCap(g, 26, W - 26, y0 + 2, 15);
  if (T.holly) holly(g, 44, y0 + 10, 1);
  sg.tex.needsUpdate = true;
}
