// 광장 바닥·길·분수 둘레: 화강석 돌 무늬 — 사용자 참고 사진(12/1): 모양이 제각각인 회색 화강석 판(막돌) + 줄눈
// 사진보다 어둡고 차분하게(눈이 편하게), 가끔 줄눈 사이 이끼·얼룩 조금.
// 가볍게: 3D 물체는 그대로(판 하나), 그림(캔버스 1장 + 요철용 흑백 1장)만 처음 한 번 그림. 같은 씨앗 → 모든 PC가 같은 모습.
// 무늬는 이어 붙여도 이음매가 안 보이게(가장자리가 맞물림) 만들고, UV를 광장 좌표로 줘서 바닥·길이 판마다 끊기지 않게 한다.
// 그리는 셈(floorPaint.js)은 오래 걸려서 일꾼이 따로 함: 여기서는 빈 그림을 먼저 주고, 다 되면 그 그림에 채움 → floorReady()
import * as THREE from 'three';
import { FLOOR_TILE, PAINT, PATH_TILE, SIZE } from './floorPaint.js';

const BLANK = { floor: ['#66686b', '#d0d0d0'], path: ['#8a7a66', '#d0d0d0'], ring: ['#6e6f72', '#d0d0d0'] }; // 채우기 전 [색, 높이]
const WAIT = 6000; // 일꾼이 이보다 늦으면 본 화면이 직접 (ms)
const made = {}, left = new Set(), waits = [];
let worker = null, timer = 0;

function fill(k, { map, bump }) {
  if (!left.delete(k)) return;
  const n = SIZE[k];
  for (const [t, d] of [[made[k].map, map], [made[k].bump, bump]]) { t.image.getContext('2d').putImageData(new ImageData(d, n, n), 0, 0); t.needsUpdate = true; }
  if (left.size) return;
  clearTimeout(timer); worker?.terminate(); worker = null;
  for (const r of waits.splice(0)) r();
}
function here(why) { // 일꾼을 못 씀 → 직접
  if (why) console.warn('[바닥 무늬 일꾼]', why);
  clearTimeout(timer); worker?.terminate(); worker = null;
  for (const k of [...left]) fill(k, PAINT[k]());
}
function start(k) {
  const pair = [0, 1].map((i) => {
    const c = document.createElement('canvas'); c.width = c.height = SIZE[k];
    const g = c.getContext('2d'); g.fillStyle = BLANK[k][i]; g.fillRect(0, 0, SIZE[k], SIZE[k]);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    if (k !== 'ring') t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  pair[0].colorSpace = THREE.SRGBColorSpace;
  made[k] = { map: pair[0], bump: pair[1] }; left.add(k);
  try {
    if (!worker) {
      worker = new Worker(new URL('./floorWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => fill(data.k, data);
      worker.onerror = (e) => here(e.message || '못 받음');
    }
    worker.postMessage(k);
    clearTimeout(timer); timer = setTimeout(() => here('늦음'), WAIT);
  } catch (e) { here(e); }
}
const tex = (k) => { if (!made[k]) start(k); return made[k]; }; // 쓰는 무늬만 셈 (새 섬은 길·둘레 둘)
/* 무늬가 다 채워짐 (광장 준비 plaza.ready가 기다림) */
export const floorReady = () => (left.size ? new Promise((r) => { waits.push(r); }) : Promise.resolve());
/* 광장에서 시작할 때: 짓기 전에 미리 셈 시작 (main.js) */
export const startFloor = () => { tex('path'); tex('ring'); };

// 판(PlaneGeometry, 눕히기 전)에 광장 좌표 UV를 준다: tile m마다 무늬 한 번
function worldUV(geo, cx, cz, tile) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (cx + p.getX(i)) / tile, (p.getY(i) - cz) / tile);
  uv.needsUpdate = true;
}

let mats = null;
function materials() {
  if (mats) return mats;
  const f = tex('floor'), p = tex('path');
  mats = {
    floor: new THREE.MeshLambertMaterial({ map: f.map, bumpMap: f.bump, bumpScale: 1.2 }),
    path: new THREE.MeshLambertMaterial({ map: p.map, bumpMap: p.bump, bumpScale: 1.2 }),
  };
  return mats;
}

export const pathMat = () => materials().path; // 둘레길(campusTrail.js)도 같은 막돌
// 광장 바닥 판 (가운데 cx, cz · 크기 w×d)
export function floorMesh(w, d, cx, cz) {
  const geo = new THREE.PlaneGeometry(w, d);
  worldUV(geo, cx, cz, FLOOR_TILE);
  const m = new THREE.Mesh(geo, materials().floor);
  m.rotation.x = -Math.PI / 2; m.position.set(cx, 0, cz); m.receiveShadow = true;
  return m;
}
// 분수에서 뻗는 길 하나 [x0, z0, x1, z1]
export function pathMesh([x0, z0, x1, z1], y) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  worldUV(geo, cx, cz, PATH_TILE);
  const m = new THREE.Mesh(geo, materials().path);
  m.rotation.x = -Math.PI / 2; m.position.set(cx, y, cz); m.receiveShadow = true;
  return m;
}

// 분수·트리 둘레 원형 포장 그림 (반지름 5.2m 원판, CircleGeometry 기본 UV)
export const fountainPaveTex = () => ({ ...tex('ring') });
