// ✨ '새 게임이 생겼어요' 빛나는 화살표 (docs/dev/plaza.md 10-2장, 12/1 사용자 요청)
// 광장에서 새 게임 입구 두 곳 위에 금색 화살표 + 바닥 빛 고리 + 빛 기둥 + 'NEW' 글자:
//  · 🎣 낚시터 — 바다 전망대 서쪽(광장에서 보면 오른쪽) 돌계단 입구
//  · 🚗 09시까지 출근하세요 — 주차 빌딩 정산소 앞
// 처음 한 번 가 보면(그 근처까지 걸어가거나 · 계단을 내려가거나 · 09시를 열면) 그 화살표는 이 브라우저에서 다시 안 뜸(localStorage).
// 보기만 하는 것 — 걷기·판정·네트워크 메시지는 그대로.
import * as THREE from 'three';
import { PARKING, STAIRS, heightAt } from '../campusLayout.js';
import { plazaApi, registerAddon } from './plazaAddons.js';

const KEY = 'smash-new-seen';
let seen = {};
try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { seen = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {} };

const ST = STAIRS[0]; // 서쪽 돌계단 (낚시 게시판 옆)
const SPOTS = [
  {
    id: 'fish', label: '🎣 낚시터', at: [(ST.x0 + ST.x1) / 2, ST.z0 - 0.9],
    // 계단 입구 근처까지 왔거나, 계단·선착장으로 내려갔으면 '가 봤음'
    visited: (p) => Math.hypot(p[0] - (ST.x0 + ST.x1) / 2, p[1] - (ST.z0 - 0.9)) < 2.6 || heightAt(p[0], p[1]) < -0.3,
  },
  {
    id: 'cm', label: '🚗 출근길 게임', at: PARKING.gate,
    visited: (p) => Math.hypot(p[0] - PARKING.gate[0], p[1] - PARKING.gate[1]) < 2.2 || document.body.classList.contains('cover-on'),
  },
];

// 글자 그림 (NEW 알약 + 이름)
function labelTex(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 200;
  const g = c.getContext('2d');
  g.font = 'bold 64px Jua, sans-serif';
  const w = Math.min(504, g.measureText(text).width + 60), h = 96, x = (c.width - w) / 2, y = 98;
  g.fillStyle = 'rgba(43,42,51,.88)'; g.beginPath(); g.roundRect(x, y, w, h, 42); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, y + h / 2 + 3, 480);
  // NEW 알약
  g.font = 'bold 46px Jua, sans-serif';
  const nw = 150, nx = (c.width - nw) / 2;
  g.fillStyle = '#ff8a3d'; g.beginPath(); g.roundRect(nx, 14, nw, 70, 35); g.fill();
  g.strokeStyle = '#fff3dc'; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#fff'; g.fillText('NEW!', c.width / 2, 51);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 부드러운 빛 (가운데 밝고 바깥으로 사라짐)
let GLOW = null;
const glowTex = () => {
  if (GLOW) return GLOW;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,236,150,1)'); gr.addColorStop(0.35, 'rgba(255,200,80,.55)'); gr.addColorStop(1, 'rgba(255,170,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  GLOW = new THREE.CanvasTexture(c);
  return GLOW;
};
// 빛 기둥 (아래가 밝고 위로 사라짐)
let BEAM = null;
const beamTex = () => {
  if (BEAM) return BEAM;
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,215,110,.75)'); gr.addColorStop(1, 'rgba(255,215,110,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  BEAM = new THREE.CanvasTexture(c);
  return BEAM;
};

// 아래를 가리키는 두툼한 화살표 (모양을 밀어 만든 것, 앞뒤 금색)
function arrowGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(0.62, 0.62); s.lineTo(0.25, 0.62); s.lineTo(0.25, 1.35);
  s.lineTo(-0.25, 1.35); s.lineTo(-0.25, 0.62); s.lineTo(-0.62, 0.62); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  g.translate(0, 0, -0.11);
  return g;
}

function makeMarker(sp) {
  const g = new THREE.Group();
  const y0 = heightAt(sp.at[0], sp.at[1]);
  g.position.set(sp.at[0], y0, sp.at[1]);
  const add = (o) => { o.userData.keepOp = true; o.renderOrder = 21; g.add(o); return o; };
  // 화살표 (빛나는 금색 + 흰 테두리 느낌의 뒤판)
  const arrow = new THREE.Group();
  arrow.add(new THREE.Mesh(arrowGeo(), new THREE.MeshBasicMaterial({ color: 0xffc83d })));
  const edge = new THREE.Mesh(arrowGeo(), new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.BackSide }));
  edge.scale.setScalar(1.08); edge.position.y = -0.04; arrow.add(edge);
  arrow.position.y = 2.2;
  add(arrow);
  // 화살표 뒤 빛 번짐
  const halo = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  halo.scale.set(3.2, 3.2, 1); halo.position.y = 2.85;
  // 빛 기둥 (멀리서도 보이게)
  const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 7, 20, 1, true), new THREE.MeshBasicMaterial({ map: beamTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
  beam.position.y = 3.5;
  // 바닥 빛 고리 2개 (퍼져 나가며 사라짐)
  const rings = [0, 1].map(() => {
    const r = add(new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, depthWrite: false })));
    r.rotation.x = -Math.PI / 2; r.position.y = 0.04;
    return r;
  });
  // NEW! + 이름
  const label = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(sp.label), transparent: true, depthTest: false })));
  label.scale.set(4.2, 1.64, 1); label.center.set(0.5, 0); label.position.y = 3.75;
  g.userData.tick = (t) => {
    const b = Math.sin(t * 3.2);
    arrow.position.y = 2.2 + b * 0.28; // 통통 튀기
    arrow.rotation.y = t * 1.4;
    halo.material.opacity = 0.75 + b * 0.2;
    beam.material.opacity = 0.55 + Math.sin(t * 2) * 0.2;
    rings.forEach((r, i) => { const k = (t * 0.55 + i * 0.5) % 1; r.scale.setScalar(0.6 + k * 1.3); r.material.opacity = (1 - k) * 0.85; });
    label.position.y = 3.75 + b * 0.12;
  };
  return g;
}

const marks = new Map();
function frame(_now, p) {
  const view = plazaApi.view;
  if (!view) return;
  const t = performance.now() / 1000;
  for (const sp of SPOTS) {
    if (seen[sp.id]) { const m = marks.get(sp.id); if (m) { m.removeFromParent(); marks.delete(sp.id); } continue; }
    if (p && sp.visited(p)) { seen[sp.id] = 1; save(); continue; }
    let m = marks.get(sp.id);
    if (!m) { m = makeMarker(sp); view.root.add(m); marks.set(sp.id, m); }
    m.userData.tick(t);
  }
}

registerAddon({ id: 'newArrows', order: 50, frame });

// 점검용: window.__smash.newArrows.reset() → 화살표 다시 보이기
export const newArrowsDebug = { reset() { seen = {}; save(); }, get seen() { return { ...seen }; }, marks };
