// 🌟 진짜 밤하늘에 뜬 소원 별자리 (docs/dev/stars.md 3장) — 광장 하늘(plazaSky.js)과 겨울 마을 하늘(village/homeWinter.js)이 같이 씀
//   별 묶음 1 + 선 묶음 1 = 그리기 두 번. 밤이 되어 처음 보일 때 소원을 한 번만 받고, 소원 창이 새로 받으면(setSkyWishes) 그것으로 바꿈
import * as THREE from 'three';
import { xmasWishesList } from '../../account.js';
import { layout, STAR_COLOR } from './starMap.js';

const SLOTS = 60, K = 0.00125, TAU = Math.PI * 2, frac = (v) => v - Math.floor(v); // SLOTS = 하늘에 거는 별자리 수(최근 것부터) · K = 지도 1칸 → 하늘 각도
let wishes = null, asked = 0, dot = null; const all = new Set();
export function setSkyWishes(list) { wishes = list; for (const s of all) s.fill(); }
function ask() { // 입장이 끝난 뒤 천천히 · 못 받으면 5분 뒤 다시
  const now = performance.now(); if (wishes || (asked && now - asked < 300e3)) return; asked = now;
  setTimeout(() => { if (!wishes) xmasWishesList().then((r) => { if (!wishes && r?.status === 'ok') setSkyWishes((r.wishes || []).map((w, i, a) => ({ ...w, no: w.no || a.length - i }))); }).catch(() => {}); }, 6000);
}
function dotTex() { if (dot) return dot; const o = document.createElement('canvas'); o.width = o.height = 64; const c = o.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.16, '#ffffffee'); g.addColorStop(0.3, '#ffffff44'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return (dot = new THREE.CanvasTexture(o)); }

// 별 하나의 하늘 방향: 별자리마다 정해진 자리(고르게 흩음), 모양은 소원 하늘 화면과 같음
function dir(s, R) {
  const n = (s.c % SLOTS) + 1, a0 = 3.45 + frac(n * 0.7548777) * TAU, e0 = Math.asin(0.26 + frac(n * 0.5698403) * 0.58), e = e0 - s.ly * K, a = a0 - (s.lx * K) / Math.cos(e0), q = Math.cos(e) * R;
  return [Math.sin(a) * q, Math.sin(e) * R, Math.cos(a) * q];
}
export function createSkyStars(R, size = 24) { // → { root, set(k 0~1), dispose }
  const root = new THREE.Group(); root.name = 'wish-stars'; root.visible = false;
  const P = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size, map: dotTex(), sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  P.material.onBeforeCompile = (s) => { s.vertexShader = `attribute float big;\n${s.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * big;')}`; }; P.material.customProgramCacheKey = () => 'wish-stars';
  const S = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xcfd8ff, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  for (const o of [S, P]) { o.frustumCulled = false; o.renderOrder = R > 200 ? -2 : -9; root.add(o); } const c = new THREE.Color();
  const me = {
    root,
    fill() {
      if (!wishes?.length) { root.userData.n = 0; root.visible = false; return; } const top = Math.max(...wishes.map((w) => w.no)), from = (Math.floor((top - 1) / 8) - SLOTS + 1) * 8, L = layout(wishes.filter((w) => w.no > from)), at = L.stars.map((s) => dir(s, R));
      const set = (o, k, a, n) => o.geometry.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); for (const o of [P, S]) { o.geometry.dispose(); o.geometry = new THREE.BufferGeometry(); }
      set(P, 'position', at.flat(), 3); set(P, 'color', L.stars.flatMap((s) => c.set(STAR_COLOR[s.w.ornament] || STAR_COLOR.star).toArray()), 3); set(P, 'big', L.stars.map((s) => 1 + Math.min(0.9, Math.sqrt(s.w.likes || 0) * 0.2)), 1);
      set(S, 'position', L.lines.flatMap(([a, b]) => [...at[a], ...at[b]]), 3); root.userData.n = L.stars.length; me.set(k);
    },
    set(v) { k = v; if (k > 0.3) ask(); root.visible = k > 0.02 && root.userData.n > 0; P.material.opacity = k; S.material.opacity = k * 0.34; },
    dispose() { all.delete(me); for (const o of [P, S]) { o.geometry.dispose(); o.material.dispose(); } },
  };
  let k = 0; all.add(me); me.fill(); return me;
}
