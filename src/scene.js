// Three.js 로우폴리 카툰 체육관, 탁구대, 캐릭터
import { createChargeRing } from './chargeRing.js';
import * as THREE from 'three';
import { canvasTex as baseCanvasTex, isShared } from './util.js';
import { createFx } from './fx.js';
import { makeBall, ballFx } from './balls.js';
import { addBallEdge, isEdge } from './ballEdge.js';
import { playCrack, playPeep, playRoar, playSmashCut, playSmashFinish, playSmashAlert } from './audio.js';
import { TABLE_L, TABLE_W, HALF_L, HALF_W, TY, NET_H, HIT_Z, sideSign, ballPos } from './physics.js';
import { createCrowd } from './crowd.js';
import { createSmashLook } from './smashLook.js';
import { makeTableFx } from './tableFx.js';
import { createSmashCut } from './smashCut.js';
import { createSmashFinish } from './smashFinish.js';
import { createSmashAlert } from './smashAlert.js';
import { makeTable } from './tables.js';
import { buildPlaza } from './arena-plaza.js';
import { bakeArena } from './arena-bake.js';
import { addGroundAO, ownMats, pxRatio, shadowSize } from './plazaLook.js';
import { SOLO } from './solo/flag.js';
import { addShadowProxies } from './plazaShadow.js';
import { installGrade, clearGrade, setGrade } from './plazaGrade.js';
import { dimTable, dressTable, roomLook, tableDim, tableU } from './look/build.js';
import { room as gymRoom } from './look/rooms/gym/parts.js';
import gymLight from './look/rooms/gym/light.webp';
import { warmPlaza } from './plazaWarm.js';
import { estep } from './perfProbe.js';
import { makeHands, OFF_REST, OFF_MATCH } from './hands.js';
import { TITLE_FX_TEXT } from './achievements.js';
import { seriesTitle } from './titleColors.js';
import { QUIET, drawQuietTag, watchTagFonts } from './quietTag.js';

// 머리 위 이름표 그리기 (칭호 알약 + 이름 알약). fx 'gold' = 금빛 반짝 칭호 (plaza.css .tpill.gold와 같은 모양·움직임, t = 초)
const goldStar = (g, x, y, r, a) => {
  if (a <= 0.01) return;
  g.save(); g.translate(x, y); g.rotate(a * Math.PI / 4); g.scale(a, a);
  g.globalAlpha = a; g.fillStyle = '#fff8c0'; g.shadowColor = '#ffd34d'; g.shadowBlur = 10;
  g.beginPath();
  for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.28 : r, an = i * Math.PI / 4 - Math.PI / 2; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  g.closePath(); g.fill(); g.restore();
};
// ❄️ '퇴근 완료했습니다' 이름표: 눈 내리는 밤길 위로 전조등 불빛이 지나감 (plaza.css .tpill.last와 같은 모양·4.8초)
function drawLastPill(g, c, title, t) {
  const tw = Math.min(500, g.measureText(title).width + 56), x0 = (c.width - tw) / 2, y0 = 20, h = 68, k = (t % 4.8) / 4.8;
  const sky = g.createLinearGradient(x0, y0, x0 + tw, y0 + h * 0.6);
  sky.addColorStop(0, '#141d38'); sky.addColorStop(0.5, '#2f3d66'); sky.addColorStop(0.8, '#7d5558'); sky.addColorStop(1, '#d98f4e');
  g.save();
  g.shadowColor = 'rgba(255,170,90,.75)'; g.shadowBlur = 16;
  g.fillStyle = '#0d1428'; g.beginPath(); g.roundRect(x0, y0 + 4, tw, h, h / 2); g.fill();
  g.shadowBlur = 0;
  g.fillStyle = sky; g.beginPath(); g.roundRect(x0, y0, tw, h, h / 2); g.fill();
  g.clip();
  const bw = tw * 0.42, bx = x0 - bw + Math.max(0, Math.min(1, (k - 0.12) / 0.48)) * (tw + bw); // 전조등 불빛
  const beam = g.createLinearGradient(bx, 0, bx + bw, 0);
  beam.addColorStop(0, 'rgba(255,226,170,0)'); beam.addColorStop(0.8, 'rgba(255,226,170,.75)'); beam.addColorStop(1, 'rgba(255,226,170,0)');
  g.fillStyle = beam; g.fillRect(bx, y0, bw, h);
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 26; i++) { // 눈: 번호마다 자리·빠르기가 정해져 있음
    const v = 9 + (i * 7) % 8, y = y0 + (i * 37 + t * v) % h, x = x0 + (((i * 71 - t * 5) % tw) + tw) % tw;
    g.beginPath(); g.arc(x, y, 1.6 + (i % 3) * 0.6, 0, 7); g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(214,228,255,.6)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x0 + 1, y0 + 1, tw - 2, h - 2, h / 2); g.stroke();
  const cx0 = x0 + 28, cw = tw - 56; // 위에 쌓인 눈
  g.save(); g.shadowColor = 'rgba(10,16,36,.45)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.fillStyle = '#f4f8ff'; g.beginPath(); g.moveTo(cx0, y0 + 3);
  const edge = (i) => Math.sin(Math.PI / 2 * Math.min(1, Math.min(i, 40 - i) / 5)); // 양 끝은 뾰족하게
  for (let i = 0; i <= 40; i++) g.lineTo(cx0 + cw * i / 40, y0 + 3 - edge(i) * (8 + Math.sin(i * 0.7) * 1.8));
  for (let i = 40; i >= 0; i--) g.lineTo(cx0 + cw * i / 40, y0 + 3 + edge(i) * (3 + Math.max(0, Math.sin(i * 0.95)) * 5));
  g.closePath(); g.fill(); g.restore();
  const mid = c.width / 2;
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgba(12,18,40,.6)'; g.strokeText(title, mid, y0 + h / 2 + 6, tw - 48);
  g.fillStyle = '#fff'; g.fillText(title, mid, y0 + h / 2 + 6, tw - 48);
}
function drawTag(tag, text, on, title, fx, t, guest = false) {
  if (QUIET()) { drawQuietTag(tag, text, on, title, fx, t, guest); return; } // 🌙 PC 새 모양
  const c = tag.material.map.image;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (title) {
    g.font = 'bold 46px Jua, sans-serif';
    const tw = Math.min(500, g.measureText(title).width + 44), x0 = (c.width - tw) / 2;
    if (fx === 'last') drawLastPill(g, c, title, t);
    else if (fx === 'gold') {
      const y0 = 18, h = 68;
      const grd = g.createLinearGradient(0, y0, 0, y0 + h);
      grd.addColorStop(0, '#fff2a8'); grd.addColorStop(0.55, '#ffc93c'); grd.addColorStop(1, '#f2a20c');
      g.save();
      g.shadowColor = 'rgba(255,190,40,0.9)'; g.shadowBlur = 18;
      g.fillStyle = '#c77f00'; g.beginPath(); g.roundRect(x0, y0 + 4, tw, h, h / 2); g.fill(); // 아래 그림자
      g.shadowBlur = 0;
      g.fillStyle = grd; g.beginPath(); g.roundRect(x0, y0, tw, h, h / 2); g.fill();
      g.clip();
      const k = (t % 2.4) / 2.4, p = k < 0.35 ? 0 : k > 0.75 ? 1 : (k - 0.35) / 0.4; // 빛줄기 (2.4초마다)
      const sx = x0 - tw * 0.4 + p * tw * 1.8, sw = tw * 0.4;
      const sh = g.createLinearGradient(sx, 0, sx + sw, 0);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.9)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sh; g.fillRect(sx, y0, sw, h);
      g.restore();
      g.strokeStyle = '#fff7d1'; g.lineWidth = 3; g.beginPath(); g.roundRect(x0 + 1.5, y0 + 1.5, tw - 3, h - 3, h / 2); g.stroke();
      g.fillStyle = '#5a3a00';
      g.fillText(title, c.width / 2, y0 + h / 2 + 2, 470);
      const tw8 = (d) => { const q = ((t + d) % 1.6) / 1.6; return Math.sin(q * Math.PI); }; // 별 반짝 (1.6초, 셋이 번갈아)
      goldStar(g, x0 + 4, y0 + 2, 14, tw8(0.53));
      goldStar(g, x0 + tw - 6, y0 - 2, 16, tw8(0));
      goldStar(g, x0 + tw * 0.45, y0 + h + 6, 11, tw8(1.06));
    } else {
      g.fillStyle = 'rgba(61,59,92,0.92)';
      g.beginPath();
      g.roundRect(x0, 16, tw, 72, 36);
      g.fill();
      g.fillStyle = '#fff3c4';
      g.fillText(title, c.width / 2, 54, 470);
    }
  }
  if (guest) { drawGuestName(g, c, text, on); tag.material.map.needsUpdate = true; return; }
  g.font = 'bold 64px Jua, sans-serif';
  const w = Math.min(500, g.measureText(text).width + 56);
  g.fillStyle = on ? 'rgba(255,214,61,0.95)' : 'rgba(43,42,51,0.55)';
  g.beginPath();
  g.roundRect((c.width - w) / 2, 110, w, 100, 50);
  g.fill();
  g.fillStyle = on ? '#2b2a33' : '#ffffff';
  if (!on) { g.strokeStyle = 'rgba(14,18,30,.58)'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeText(text, c.width / 2, 164, 470); }
  g.fillText(text, c.width / 2, 164, 470);
  tag.material.map.needsUpdate = true;
}
// 👤 손님 이름표 (N-01, 사용자 12/10 A안): 이름 뒤에 작은 '손님' (회원과 같은 모양의 알약)
function drawGuestName(g, c, text, on) {
  g.font = 'bold 64px Jua, sans-serif'; const nw = g.measureText(text).width;
  g.font = 'bold 40px Jua, sans-serif'; const sw = g.measureText('손님').width;
  const gap = 14, tw = Math.min(444, nw + gap + sw), k = tw / (nw + gap + sw), w = tw + 56, x0 = (c.width - w) / 2;
  g.fillStyle = on ? 'rgba(255,214,61,0.95)' : 'rgba(43,42,51,0.55)';
  g.beginPath(); g.roundRect(x0, 110, w, 100, 50); g.fill();
  g.textAlign = 'left';
  if (!on) { g.strokeStyle = 'rgba(14,18,30,.58)'; g.lineJoin = 'round'; }
  g.font = 'bold 64px Jua, sans-serif'; g.fillStyle = on ? '#2b2a33' : '#ffffff';
  if (!on) { g.lineWidth = 4; g.strokeText(text, x0 + 28, 164, nw * k); }
  g.fillText(text, x0 + 28, 164, nw * k);
  g.font = 'bold 40px Jua, sans-serif'; g.fillStyle = on ? '#6b5a1a' : '#c9cdd8';
  if (!on) { g.lineWidth = 3; g.strokeText('손님', x0 + 28 + (nw + gap) * k, 168, sw * k); }
  g.fillText('손님', x0 + 28 + (nw + gap) * k, 168, sw * k);
  g.textAlign = 'center';
}

// 광장에서 그림자를 드리울 물건 고르기 (11/29): 서 있는 불투명 물건만. 바닥·길·바다처럼 납작하거나 아주 큰 것, 빛·유리(투명)·빛나는 그림, 효과는 뺌
const _bb = new THREE.Box3(), _sz = new THREE.Vector3();
function plazaCasters(root) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.userData.castChecked || o.isInstancedMesh && o.count > 400) return;
    o.userData.castChecked = true;
    if (o.castShadow || o.userData.fx || o.userData.fxKeep || o.userData.nightFx) return;
    for (let q = o; q; q = q.parent) if (q.userData.noCast) return; // 그림자 안 드리우게 표시한 것 (바다 위 박자 친구들)
    const ms = [].concat(o.material);
    if (ms.some((m) => !m || m.transparent || m.isMeshBasicMaterial || m.isPointsMaterial || m.isSpriteMaterial || m.isShaderMaterial)) return;
    _bb.setFromObject(o).getSize(_sz);
    if (_sz.y < 0.12 || Math.max(_sz.x, _sz.z) > 40) return;
    o.castShadow = true;
  });
}

const mat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });

// 카메라: 어깨 뒤 낮게 + 공 따라가기 + 타격 흔들림
// 관전 1인칭(관중석 내 자리): 눈높이 eye, 공을 따라 고개 돌리기 follow. backX: 관중석에 자리가 없을 때 (맨 뒤 가운데)
const SEAT_CAM = { eye: 1.2, lookY: 0.8, fov: 58, maxFov: 100, follow: 0.55, lerp: 4, backX: -(HALF_W + 4.5) };
const SMASH_CAM = { fov: 7, look: 0.3 }; // 💥 스매시 멈춤 카메라 당김: 화각 몇 도 좁힐지, 공 쪽으로 얼마나 볼지 (smash.md)
const camLookZ = new THREE.Vector3();
const CAM = { y: 1.5, back: 1.2, x: 0.3, lookY: 0.86, lookZ: 1.0, fov: 60, followChar: 0.75, followBall: 0.35, lerp: 7, shake: 0.05 };

// 몰입 연출: 최대일 때 체육관 밝기를 이만큼 줄인다 (0.9 = 원래의 10%)
const FOCUS_DARK = 0.9;
const TABLE_DARK = 0.65; // 탁구대도 랠리에 맞춰 어둡게, 배경보다는 조금 덜 (12/27 사용자 확정)
const FOCUS_BG = new THREE.Color('#120f14');

// 주소에 ?bg=commute 처럼 붙이면 그 배경으로 (시안 보기용)
function arenaFromUrl() {
  try { return new URLSearchParams(location.search).get('bg'); } catch { return null; }
}
// 배경을 바꿀 때 옛 배경의 그림·모양을 GPU에서 내린다 (여러 배경이 같이 쓰는 것도 다시 쓰면 자동으로 다시 올라간다)
function disposeArena(root) {
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) {
      for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap']) m[k]?.dispose?.();
      m.dispose();
    }
  });
}

// 📸 사진 찍기 '이름표 숨기기' (docs/dev/xmas.md 7-2): 머리 위 이름표를 한꺼번에 숨김/다시 보임
// WeakRef로만 기억 (12/23): 그냥 담아 두면 나간 사람의 이름표 → 그 사람 → 있던 장면(집·마을)까지 메모리에 계속 남음 (optimization.md 14번)
const ALL_TAGS = new Set();
let tagsOff = false;
const eachTag = (fn) => { for (const r of ALL_TAGS) { const t = r.deref(); if (t) fn(t); else ALL_TAGS.delete(r); } };
export function setNameTagsHidden(on) {
  tagsOff = !!on;
  eachTag((t) => { t.visible = !tagsOff && !!t.parent?.userData.tag; });
}
// 금빛 이름표 다시 그리기 몫 (그리기 한 번마다 2개까지, setTag)
const goldBudget = { frame: -1, n: 0 }, goldV = new THREE.Vector3();

// 그림자 비교 스위치 (optimization.md 8번, 12/12): 노트북에서 ?fps=1과 같이 켜서 그림자가 얼마나 무거운지 재 보기 — 진짜 서비스 주소에선 꼬리표가 지워짐(P-05)
//   ?shadow=0 = 그림자 끔 · ?shadow=hard = 가장자리 딱딱한 그림자(Basic, 한 점에 확인 1번, 가장 가벼움) · 없으면 지금처럼(PCF, 가장자리 살짝 흐림)
const SHADOW_Q = new URLSearchParams(location.search).get('shadow');
export const SHADOW_MODE = SHADOW_Q === '0' ? 'off' : SHADOW_Q === 'hard' ? 'hard' : 'soft';
export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(pxRatio()); // 느린 PC는 저절로 낮춤 (plazaLook.js liteGuard)
  renderer.shadowMap.enabled = SHADOW_MODE !== 'off';
  renderer.shadowMap.type = SHADOW_MODE === 'hard' ? THREE.BasicShadowMap : THREE.PCFShadowMap; // three 0.187은 PCFSoft를 없애고 PCF로 바꿔 씀(경고만) → 처음부터 PCF
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  installGrade(renderer); // 광장 색보정을 재질 안에서 (optimization.md 7-B, ?grade=post = 예전 방식)

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#efe3cc');
  scene.fog = new THREE.Fog('#efe3cc', 18, 40);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);

  scene.add(new THREE.HemisphereLight('#fff7ea', '#b98f62', 1.6));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.6);
  sun.position.set(-3, 8, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(shadowSize()); // 2048, 느린 PC는 1024 (plazaLook.js liteGuard)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // 배경 (탁구 뽑기의 '배경'). 체육관도 배경 하나로 다룬다. setArena(id)로 언제든 바꾼다
  // 주소에 ?bg=... 가 있으면 그 배경으로 고정 (시안 보기용)
  const urlBg = arenaFromUrl();
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  let arena = null, arenaId = null;
  // 몰입 연출용: 배경 재질의 원래 색을 기억해 두고 setFocus로 어둡게.
  // 재질이 아니라 '물건(+몇 번째 재질)'을 기억한다: 물결 효과(bubbleFx prepWave)가 바닥·벽 같은 큰 물건의 재질을
  // 복사본으로 바꿔 끼우므로, 그때그때 물건에 지금 붙어 있는 재질을 어둡게 해야 한다
  let envMats = [];
  const envMat = (e) => (e.i < 0 ? e.o.material : e.o.material[e.i]);
  let bg0 = scene.background.clone();
  let focusK = 0;
  // 배경 코드(arenas.js, 약 170KB)는 첫 로딩을 빠르게 하려고 처음에는 안 받고, 체육관이 아닌 배경이 필요할 때 받는다
  // (첫 화면 몇 초 뒤 쉬는 시간에도 미리 받아 둔다). 받는 동안·그림 준비(셰이더) 동안은 지금 배경을 그대로 보여 준다
  let arenaMod = null, arenaLoad = null, pending = null;
  const loadArenas = () => (arenaLoad ||= import('./arenas.js').then((m) => (arenaMod = m)).catch((e) => { arenaLoad = null; console.warn('[배경] 불러오기 실패', e); }));
  // (12/2 고침: '한가할 때'만 기다리면 광장이 계속 그려져서 그때가 안 와 결국 안 받았음 → 3초 안에는 꼭 받는다)
  setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(loadArenas, { timeout: 3000 }) : loadArenas()), 4000);
  let wantArena = 'gym'; // 마지막으로 시킨 배경 (받는 중·짓는 중인지 arenaBusy로 앎)
  function setArena(id) {
    if (urlBg) id = urlBg;
    id = id || 'gym';
    wantArena = id;
    if (id === arenaId) { if (pending) { disposeArena(pending.a.root); pending = null; } return; }
    if (pending) { if (pending.id === id) return; disposeArena(pending.a.root); pending = null; }
    if (id !== 'gym' && !arenaMod) { loadArenas(); return; }
    const next = id === 'gym' ? null : arenaMod.buildArena(id, { renderer });
    if (id !== 'gym' && !next) { if (arenaId) { wantArena = arenaId; return; } id = 'gym'; wantArena = id; }
    const a = next || gymArena(renderer);
    // 새 배경의 그림 준비(셰이더 컴파일)를 화면을 멈추지 않고 먼저 끝낸 뒤 바꿔 끼운다
    if (arenaId && renderer.compileAsync) {
      const job = (pending = { id, a });
      renderer.compileAsync(a.root, camera, scene).catch(() => {}).then(() => { if (pending === job) { pending = null; swapArena(id, a); } });
      return;
    }
    swapArena(id, a);
  }
  function swapArena(id, next) {
    // 몰입 연출을 풀어 원래 색으로 되돌린 뒤 옛 배경을 치운다
    for (const e of envMats) envMat(e).color.copy(e.c);
    if (arena) { scene.remove(arena.root); disposeArena(arena.root); }
    arena = next;
    arenaId = id;
    tableInLook();
    arena.root.visible = !plazaOn;
    scene.add(arena.root);
    crowd.setRows(arena.crowd); // 관중 줄 위치 (배경 물건과 안 겹치게, 없으면 기본)
    if (!plazaOn) applyEnv(arena);
    envMats = [];
    arena.root.traverse((o) => {
      if (o.userData.noFocus || !o.material) return;
      const ms = [].concat(o.material);
      ms.forEach((m, i) => { if (m.color) envMats.push({ o, i: Array.isArray(o.material) ? i : -1, c: m.color.clone() }); });
    });
    if (focusK) { const k = focusK; focusK = -1; world.setFocus(k); }
  }
  // 하늘·안개·빛을 배경(또는 광장)에 맞춘다
  function applyEnv(a) {
    scene.background = new THREE.Color(a.sky);
    // 안개·빛은 지금 배경 것 그대로(광장도 — 광장 분위기 plazaSky가 따로 덮음). 배경을 아직 못 받았으면(?bg= 주소로 연 처음) 넘겨받은 것으로
    // (12/2 고침: 전에는 이때 arena가 없어 멈춰서 ?bg= 주소로 열면 화면이 안 나왔음)
    const e = arena || a;
    scene.fog = new THREE.Fog(e.sky, e.fog[0], e.fog[1]);
    // 보이는 거리는 넘겨받은 것(광장이면 광장 700) — 12/13 고침: 전에는 광장도 고른 배경 값(체육관 80)을 써서 하늘 공(반지름 90) 꼭대기가 잘려 하늘에 다각형 구멍이 보였음
    camera.far = a.far || e.far; camera.updateProjectionMatrix();
    const [hs, hg, hi] = e.light.hemi;
    hemi.color.set(hs); hemi.groundColor.set(hg); hemi.intensity = hi;
    sun.color.set(e.light.sun[0]); sun.intensity = e.light.sun[1]; sun.position.set(...e.light.sun[2]);
    const b = a.light.shadow || 5; // (11/29 고침: 전에는 광장에서도 경기장 값을 써서 광장 그림자가 가운데 5m만 그려졌음)
    Object.assign(sun.shadow.camera, { left: -b, right: b, top: b, bottom: -b, far: a.light.shadow ? (a === plaza ? 100 : 60) : 20 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld(); // 광장에서는 plazaSky가 그림자 칸을 카메라 앞으로 옮김
    sun.shadow.radius = (a !== plaza && e.light.radius) || 1; // 광장 분위기(plazaSky)가 그림자를 더 흐리게 했으면 되돌림
    bg0 = scene.background.clone();
  }
  // 광장 로비 (docs/dev/plaza.md): 배경 아이템과 상관없는 고정 배경. 처음 켤 때 한 번 짓고 합쳐서(bakeArena) 계속 둔다.
  // 켜 있는 동안 지금 배경·탁구대·공은 숨기고 하늘·빛은 광장 것으로. 끄면 원래대로
  let plaza = null, plazaOn = false;
  function setPlaza(on) {
    on = !!on;
    if (on === plazaOn) return;
    plazaOn = on;
    if (on && !plaza) {
      estep('광장 짓기 시작'); plaza = buildPlaza(); estep('광장 모양 만듦');
      ownMats(plaza.root);
      plaza.root.traverse((o) => { if (o.isMesh && !o.castShadow) o.receiveShadow = true; });
      plazaCasters(plaza.root); // 건물·나무·소품이 그림자를 드리움 (합치기 전에 — 합칠 때 그림자 여부로 나눔)
      if (!/[?&]nobake=1/.test(location.search)) {
        const t0 = performance.now();
        try { plaza.bake = { ...bakeArena(plaza, 'plaza'), ms: Math.round(performance.now() - t0) }; } catch (e) { console.warn('[광장 합치기 실패, 그대로 씀]', e); }
        // 그림자 전용 모형 (src/plazaShadow.js): 0.5초마다 다시 그리는 그림자를 가볍게. ?shadowproxy=0이면 예전처럼 (비교용)
        if (plaza.bake && !/[?&]shadowproxy=0/.test(location.search)) try { plaza.root.userData.shadow = plaza.bake.shadow = addShadowProxies(plaza.root, sun); } catch (e) { console.warn('[그림자 전용 모형 실패, 그대로 씀]', e); }
      }
      estep('광장 합치기'); plaza.relink?.(); // 합친 메시는 재질을 복사하므로 밤에 켜지는 재질 목록을 다시 모음
      // 분위기 시안 C·D(src/plazaLook.js): 흉내 낸 구석 그늘. 합치기 뒤에 붙인다(먼저 붙이면 재질이 달라져 합쳐지지 않음)
      const ao = () => { ownMats(plaza.root); plaza.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) addGroundAO(m); }); };
      ao(); plaza.ready?.then(() => { plazaCasters(plaza.root); ao(); renderer.shadowMap.needsUpdate = true; });
      scene.add(plaza.root);
      if (plaza.after) { // 🏗️ 새 섬: 지붕 눈·섬 지도 굽기 — 소품까지 온 뒤 한 번만 (소품이 늦으면 먼저 한 번, 온 뒤 다시)
        const a = plaza; let late = setTimeout(() => { late = 0; a.after(renderer); }, 400);
        a.ready = Promise.resolve(a.ready).then(() => { clearTimeout(late); a.after(renderer); });
      }
    }
    if (plaza) plaza.root.visible = on;
    if (arena) arena.root.visible = !on;
    if (table) table.visible = !on;
    if (on) { focusK = 0; for (const e of envMats) envMat(e).color.copy(e.c); tableU.uDim.value = tableDim.value = 1; }
    if (on || arena) applyEnv(on ? plaza : arena);
  }
  // 대기실·김제빵 탁구대에서 경기 배경 미리 준비 (12/2): 광장에서는 배경이 숨겨져 있어 그림 준비(셰이더)가 안 되어 있다가
  // 첫 경기 시작 때 한꺼번에 되어 화면이 멈췄다. 경기 시작 전에(plazaBubble.js warmWave가 물결 재질을 먼저 바꿔 둔 뒤) 한 번,
  // 잠깐 '경기 화면 상태'(배경·탁구대 보이기, 배경 빛·안개)로 바꿔 그림 준비를 걸어 두고 바로 되돌린다.
  // 준비 자체는 그래픽 카드가 따로 하므로 화면이 멈추지 않는다. 배경마다 한 번만
  const warmed = new WeakSet();
  // 그림(텍스처)을 그래픽 카드에 미리 — 한 프레임에 4ms까지만 나눠 올림 (12/13 optimization.md 9번). 다 올리면 끝나는 약속
  const texsOf = (objs, out = new Set()) => {
    for (const r of objs) r?.traverse?.((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap']) if (m[k]?.isTexture) out.add(m[k]); });
    return out;
  };
  const upTex = (texs) => new Promise((res) => {
    const tq = [...texs];
    const up = () => { const t0 = performance.now(); while (tq.length && performance.now() - t0 < 4) renderer.initTexture(tq.shift()); if (tq.length) requestAnimationFrame(up); else res(); };
    requestAnimationFrame(up);
  });
  // 잠깐 '경기 화면 상태'(배경·탁구대·광장 보이기, 배경 빛·안개)로 바꿔 fn()을 부르고 바로 되돌린다 — compileAsync가 그 순간의 빛·안개로 셰이더를 고르므로
  // 광장도 보이게 둔다(물결 때 상태): 경기 시작 물결 동안 광장·배경이 같이 보이고, 물결용으로 바뀐 광장 재질도 준비해야 함 (plazaBubble.js warmWave)
  // inGame = 광장은 숨김(경기 중 상태) — 광장에 진짜 빛(가구점 스탠드 등)이 있으면 물결 때와 경기 중의 빛 개수가 달라 셰이더가 따로 필요함 (12/16)
  function arenaEnv(fn, inGame = false) {
    const shown = [plaza.root.visible, arena.root.visible, table?.visible];
    const keep = { bg: scene.background, fog: scene.fog, far: camera.far, hemi: [hemi.color.clone(), hemi.groundColor.clone(), hemi.intensity],
      sun: [sun.color.clone(), sun.intensity, sun.position.clone(), sun.shadow.radius, { ...sun.shadow.camera }, sun.target.position.clone()] };
    plaza.root.visible = !inGame; arena.root.visible = true; if (table) table.visible = true;
    const b0 = bg0;
    applyEnv(arena);
    let out;
    try { out = fn(); } finally {
      // 되돌리기 (광장 하늘·빛은 plazaSky가 매 프레임 다시 맞춘다)
      plaza.root.visible = shown[0]; arena.root.visible = shown[1]; if (table) table.visible = shown[2];
      scene.background = keep.bg; scene.fog = keep.fog; camera.far = keep.far; camera.updateProjectionMatrix();
      hemi.color.copy(keep.hemi[0]); hemi.groundColor.copy(keep.hemi[1]); hemi.intensity = keep.hemi[2];
      const [sc, si, sp, sr, cam, tp] = keep.sun;
      sun.color.copy(sc); sun.intensity = si; sun.position.copy(sp); sun.shadow.radius = sr;
      for (const k of ['left', 'right', 'top', 'bottom', 'near', 'far']) sun.shadow.camera[k] = cam[k];
      sun.shadow.camera.updateProjectionMatrix(); sun.target.position.copy(tp); sun.target.updateMatrixWorld();
      bg0 = b0;
    }
    return out;
  }
  function warmArena() {
    if (warmed.has(arena)) return true;
    if (!plazaOn || !plaza || !arena || pending || !renderer.compileAsync) return false;
    warmed.add(arena);
    // 배경 그림(텍스처)도 미리 그래픽 카드에 올려 둔다
    upTex(texsOf([arena.root]));
    arenaEnv(() => renderer.compileAsync(scene, camera).catch(() => {}), true); // 경기 중 상태(광장 숨김). 🚪 문으로 바꾼 뒤로 광장과 같이 보이는 순간이 없음
    return true;
  }
  // 🎒 경기 준비물 가방 (src/matchPrep.js, optimization.md 13번): 받은 물건(선수·탁구대·공 등)만 '경기 화면 상태'로 셰이더를 뒤에서 만들고
  // 그림을 나눠 올린다. 셰이더는 12개씩 차례로(한꺼번에 주문하면 그래픽 쪽이 바빠 화면이 늦게 나옴). 이미 있는 셰이더는 그대로 다시 씀
  // left = 남은 묶음 수 (렉 찾기 판). 광장이 아니거나 준비가 안 됐으면 바로 끝남
  const prepJob = { left: 0 };
  // 같은 재질·같은 종류 물건은 셰이더가 같으므로 하나만 (합친 배경은 재질이 거의 다 따로라 많이 줄지는 않음)
  const meshesOf = (objs) => {
    const list = [], seen = new Set();
    for (const r of objs) r?.traverse?.((o) => {
      if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.material || !o.layers.mask) return; // 층(layers)이 꺼진 것 = 묶어서 그리는 원래 조각 (안 그림)
      const g = o.geometry;
      const key = [].concat(o.material).map((m) => m.uuid).join() + (o.isInstancedMesh ? 'I' : o.isSkinnedMesh ? 'K' : o.isPoints ? 'P' : o.isLine ? 'L' : o.isSprite ? 'S' : 'M')
        + (g ? Object.keys(g.attributes).join() + (g.morphAttributes.position ? 'm' : '') : '') + (o.receiveShadow ? 'r' : '');
      if (seen.has(key)) return;
      seen.add(key); list.push(o);
    });
    return list;
  };
  // 🎬 컷신 '전용 무대' 상태(renderStage와 같게: 장면 바로 아래는 하늘빛·해만 켜고 배경·광장·탁구대는 숨김 → 가로등 빛 0개)로 fn()
  function stageEnv(fn) {
    return arenaEnv(() => {
      const kids = scene.children, vis = kids.map((o) => o.visible);
      for (const o of kids) o.visible = o === sun || o === sun.target || !!o.isHemisphereLight;
      try { return fn(); } finally { kids.forEach((o, i) => { o.visible = vis[i]; }); }
    }, true);
  }
  // modes = 어느 상태로 준비할지: 'wave' 물결 때(광장도 보임) · 'game' 경기 중(광장 숨김) · 'stage' 컷신 무대
  function prepObjects(objs, modes = ['game']) {
    if (!plazaOn || !plaza || !arena || !renderer.compileAsync) return Promise.resolve(false);
    const list = meshesOf(objs);
    const tex = upTex(texsOf(objs));
    scene.updateMatrixWorld();
    const parts = [];
    while (list.length) parts.push(list.splice(0, 12));
    prepJob.left += parts.length;
    const run = () => {
      const part = parts.shift();
      if (!part) return Promise.resolve();
      const g = new THREE.Group();
      g.children = part; // 부모는 그대로 두고 훑을 목록만 (compile은 훑기만 하고 옮기지 않음)
      // 물결 때(광장도 보임)와 경기 중(광장 숨김) 두 상태 모두
      const job = () => renderer.compileAsync(g, camera, scene);
      const p = plaza && arena && plazaOn ? Promise.all(modes.map((m) => (m === 'stage' ? stageEnv(job) : arenaEnv(job, m === 'game')))) : Promise.resolve();
      return p.catch(() => {}).then(() => { prepJob.left--; return new Promise((r) => requestAnimationFrame(r)); }).then(run);
    };
    return Promise.all([run(), tex]).then(() => true);
  }
  // 탁구대: 꾸미기로 바뀐다 (tables.js). 방에서는 방장 것, 로비·혼자 하기는 내 것 (main.js 루프). 보기만 다름
  let table = null, tableId = null;
  function setTable(id) {
    id = id || 'blue';
    if (id === tableId) return;
    tableId = id;
    if (table) {
      scene.remove(table);
      table.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.skeleton?.dispose(); o.geometry?.dispose?.(); for (const mt of [].concat(o.material || [])) mt.dispose?.(); });
    }
    table = makeTable(id, !/[?&]bake=0/.test(location.search)); table.userData.look = table.name; table.name = 'game-table'; // 이름 = 렉 찾기 판(perfPanel.js)이 찾음
    table.visible = !plazaOn;
    if (table.userData.plain) dressTable(table);
    dimTable(table);
    tableInLook();
    scene.add(table);
  }
  // 새 그래픽 방(arena.look)에서는 탁구대 그늘이 바닥에 구워져 있어 탁구대는 그림자를 안 그림 (움직이는 선수·공만 — 그림자 아끼기). 다른 배경은 그대로
  function tableInLook() {
    const on = !!arena?.look;
    tableU.uOn.value = on ? 1 : 0;
    table?.traverse((o) => { if (!o.isMesh) return; o.userData.cast0 ??= o.castShadow; o.castShadow = !on && o.userData.cast0; });
  }
  setTable(null);

  // team[side][slot]: 2v2용으로 한쪽에 두 명씩. chars = 각 쪽 1번 선수 (1v1·AI용)
  const team = [0, 1].map((side) => [0, 1].map((slot) => {
    const c = makeCharacter(side === 0 ? PADDLE_COLOR.me : PADDLE_COLOR.opp);
    c.group.position.set(0, 0, sideSign(side) * CHAR_Z);
    c.group.rotation.y = side === 0 ? 0 : Math.PI;
    c.group.visible = slot === 0;
    scene.add(c.group);
    return c;
  }));
  const chars = [team[0][0], team[1][0]];

  // 공 + 잔상 + 그림자. ball은 자리만 잡는 그룹이고, 안의 모양(ballModel)은 탁구공 꾸미기로 바뀐다 (balls.js)
  const ball = new THREE.Group();
  scene.add(ball);
  let ballModel = null, ballId = null, ballSmash = false;
  const ballPrev = new THREE.Vector3(), ballVel = new THREE.Vector3();
  const bounceQ = []; // 앞으로 튈 때 효과 { at: performance 초, p, smash, floorY }
  function setBallSkin(id) {
    id = id || 'white';
    if (id === ballId) return;
    ballId = id;
    if (ballModel) {
      ball.remove(ballModel);
      ballModel.traverse((o) => { for (const mt of [].concat(o.material || [])) { if (isEdge(mt)) continue; mt.map?.dispose?.(); mt.emissiveMap?.dispose?.(); mt.dispose?.(); } });
    }
    ballModel = makeBall(id);
    ballModel.traverse((o) => { for (const mt of [].concat(o.material || [])) mt.toneMapped = false; }); addBallEdge(ballModel, id); // 공은 색감 보정에서 빼서 늘 하얗고 또렷하게
    ball.add(ballModel);
  }
  setBallSkin(null);
  const trail = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.024 - i * 0.002, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28 - i * 0.035, depthWrite: false, toneMapped: false }));
    scene.add(m);
    trail.push(m);
  }
  const trailHist = []; // [x, y, z, 초]
  const TRAIL_GAP = 2 / 60; // 잔상 하나당 간격(초) — 예전 60fps에서 2장 간격과 같음
  const tv1 = new THREE.Vector3(), tv2 = new THREE.Vector3();
  const TRAIL_WHITE = new THREE.Color('#ffffff'), TRAIL_CURVE_L = new THREE.Color('#b8e6ff'), TRAIL_CURVE_R = new THREE.Color('#ffe39a'), TRAIL_FAST = new THREE.Color('#a8f0ff'), _trailCol = new THREE.Color();
  let ballSpinAx = 0, lastTrailHex = 0xffffff;
  // 찬스볼 물결 잔상 (gameplay.md 찬스볼): 친 순간 ~ 공이 가장 높이 올라갈 때(정점, c.tb)까지 하얀 줄이 살랑살랑. 그 뒤 사라지고 상대가 칠 때까지 잔상 없음.
  // 색은 안 쓴다(나중에 궤적 아이템이 색을 바꿔도 모양으로 알아보게). '똑 똑 똑 띵' 박자에 맞춰 튀기 전엔 물결이, 튄 뒤엔 공이 반짝
  const WAVE = { amp: 0.045, freq: 20, speed: 9, w: 0.022, alpha: 0.75, fade: 0.12, max: 240 };
  const wave = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WAVE.max * 6), 3));
    g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(WAVE.max * 2), 1));
    const idx = [];
    for (let i = 0; i < WAVE.max - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(1.0, 1.0, 1.0, vA); }',
    }));
    m.frustumCulled = false;
    m.visible = false;
    m.userData.noFocus = true;
    scene.add(m);
    return m;
  })();
  // 정점 뒤 박자 반짝임: 공 둘레의 하얀 빛
  const ballGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }),
    transparent: true, depthWrite: false, opacity: 0,
  }));
  ballGlow.visible = false;
  ball.add(ballGlow);
  // 💥 스매시 멈춤(모으기) 빛: 공 둘레의 따뜻한 빛이 점점 커지며 떨림 (smash.md 1단계 기본 효과). world.smashCharge(0~1)
  const smashGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,236,170,0.85)'); gr.addColorStop(0.6, 'rgba(255,150,60,0.35)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }),
    transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending,
  }));
  smashGlow.visible = false;
  ball.add(smashGlow);
  function drawSmashCharge(t) {
    const c = world.smashCharge;
    smashGlow.visible = c > 0.001 && ball.visible;
    if (!smashGlow.visible) return;
    const map = smashLook.glowMap();
    if (smashGlow.material.map !== map) { smashGlow.material.map = map; smashGlow.material.needsUpdate = true; }
    const pulse = 1 + Math.sin(t * (18 + 22 * c)) * 0.12 * c;
    smashGlow.material.opacity = Math.min(1, 0.35 + 0.65 * c);
    smashGlow.scale.setScalar((0.09 + 0.2 * c) * pulse);
    ball.scale.setScalar(1 + 0.35 * c * pulse);
  }
  let chance = null; // { segs, t0, tb, now, flash } — game.js가 매 프레임 넣음
  const wPts = [], wTg = new THREE.Vector3(), wN = new THREE.Vector3(), wV = new THREE.Vector3(), wS = new THREE.Vector3(), wQ = new THREE.Vector3();
  for (let i = 0; i < WAVE.max; i++) wPts.push(new THREE.Vector3());
  function drawChance() {
    const c = chance;
    const fade = !c ? 0 : c.now < c.tb ? 1 : Math.max(0, 1 - (c.now - c.tb) / WAVE.fade);
    const bounced = c && c.now >= c.tb;
    // 공 반짝임 (정점 뒤)
    const bf = c && bounced && ball.visible ? c.flash : 0;
    ballGlow.visible = bf > 0.01;
    ballGlow.material.opacity = bf * 0.9;
    ballGlow.scale.setScalar(0.07 + 0.09 * bf);
    ball.scale.setScalar(1 + 0.3 * bf);
    if (!c || fade <= 0 || c.now <= c.t0) { wave.visible = false; return; }
    // 공이 지나온 길: [공 쪽 → 친 곳]
    const end = Math.min(c.now, c.tb);
    let n = 0;
    if (bounced) wPts[n++].fromArray(ballPos(c.segs, c.tb));
    for (let t = end; t > c.t0 && n < WAVE.max - 1; t -= 1 / 240) wPts[n++].fromArray(ballPos(c.segs, t));
    wPts[n++].fromArray(ballPos(c.segs, c.t0));
    const wf = bounced ? 0 : c.flash; // 정점 전 박자 반짝임: 더 진하고 굵게
    const pos = wave.geometry.attributes.position.array, al = wave.geometry.attributes.alpha.array;
    let s = 0;
    for (let i = 0; i < WAVE.max; i++) {
      const k = Math.min(i, n - 1);
      const p = wPts[k];
      if (i > 0 && i < n) s += p.distanceTo(wPts[k - 1]);
      wTg.subVectors(wPts[Math.max(k - 1, 0)], wPts[Math.min(k + 1, n - 1)]).normalize();
      wV.subVectors(camera.position, p).normalize();
      wN.crossVectors(wTg, wV).normalize(); // 화면에서 공 길에 수직 (어느 쪽에서 봐도 물결이 보이게)
      const u = n > 1 ? k / (n - 1) : 0; // 0 = 공, 1 = 꼬리
      const amp = WAVE.amp * Math.min(1, s / 0.12); // 공 바로 뒤에서는 작게 시작
      wQ.copy(p).addScaledVector(wN, Math.sin(s * WAVE.freq - c.now * WAVE.speed) * amp);
      wS.copy(wN).multiplyScalar(WAVE.w * (1 + 0.6 * wf) * (1 - u * 0.6) * 0.5);
      pos[i * 6] = wQ.x + wS.x; pos[i * 6 + 1] = wQ.y + wS.y; pos[i * 6 + 2] = wQ.z + wS.z;
      pos[i * 6 + 3] = wQ.x - wS.x; pos[i * 6 + 4] = wQ.y - wS.y; pos[i * 6 + 5] = wQ.z - wS.z;
      al[i * 2] = al[i * 2 + 1] = i < n ? Math.min(1, WAVE.alpha + 0.25 * wf) * Math.pow(1 - u, 1.3) * Math.min(1, s / 0.05) * fade : 0;
    }
    wave.geometry.attributes.position.needsUpdate = true;
    wave.geometry.attributes.alpha.needsUpdate = true;
    wave.visible = n > 1;
  }
  // 잔상 중 카메라와 공 사이에 있으면서 화면에서 공과 겹치는 것은 숨긴다 (공 반지름 0.028, 겹침 여유 1.15배)
  function hideTrailOverBall() {
    if (!ball.visible) return;
    tv1.copy(ball.position).sub(camera.position);
    const dB = tv1.length(); tv1.divideScalar(dB);
    for (const m of trail) {
      if (!m.visible) continue;
      tv2.copy(m.position).sub(camera.position);
      const dT = tv2.length();
      if (dT >= dB) continue; // 공 뒤쪽이면 공이 가려 줌
      const ang = Math.acos(Math.min(1, tv1.dot(tv2) / dT));
      if (ang < (0.028 / dB + m.geometry.parameters.radius / dT) * 1.15) m.visible = false;
    }
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  // 타이밍 링
  const ring = new THREE.Group();
  const ringTarget = new THREE.Mesh(new THREE.RingGeometry(0.062, 0.072, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false }));
  const ringMove = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.074, 40), new THREE.MeshBasicMaterial({ color: '#ffd23d', transparent: true, opacity: 0.95, depthTest: false }));
  ringTarget.renderOrder = ringMove.renderOrder = 10;
  // 두 원 뒤에 짙은 띠 (밝은 모래·눈에서도 보이게, 12/27)
  for (const [o, a, b] of [[ringTarget, 0.056, 0.078], [ringMove, 0.053, 0.081]]) {
    const e = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), new THREE.MeshBasicMaterial({ color: '#140c1c', transparent: true, opacity: 0.62, depthTest: false }));
    e.renderOrder = 9; o.add(e);
  }
  ring.add(ringTarget, ringMove);
  ring.visible = false;
  scene.add(ring);
  const chargeRing = createChargeRing(scene); // 🏓 충전 서브 표시 (serve.md)

  // 노리는 방향 표시 (상대 테이블 위)
  const aim = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.09, 28), new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.55, depthWrite: false }));
  aim.rotation.x = -Math.PI / 2;
  aim.position.y = TY + 0.004;
  scene.add(aim);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (renderer.getPixelRatio() !== pxRatio()) renderer.setPixelRatio(pxRatio()); // 화면 확대·다른 모니터로 옮김
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  // 창 크기를 드래그하는 동안 WebGL 버퍼를 매 픽셀마다 다시 잡지 않도록 120ms 디바운스
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });
  resize();

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let camInit = false;
  // 전설 탁구채 효과 (칠 때 튀는 그림 + 탁구채가 스스로 움직이는 연출)
  const fx = createFx(scene);
  const ballBfx = ballFx(scene, fx); // 탁구공의 튈 때·스매시·알 깨짐 효과
  const kids0 = new Set(scene.children);
  const waves = makeTableFx(scene); // 🏓 공이 튈 때 또렷한 물결 (smash.md 6장)
  const smashLook = createSmashLook(scene, camera, fx, waves); // 💥 스매시 연출 꾸미기 (smash.md 2-2 시안)
  const smashCut = createSmashCut(scene, camera, fx, playSmashCut); // 🎬 전설 스매시 컷신 (smash.md 4단계)
  const smashFinish = createSmashFinish(scene, camera, fx, playSmashFinish); // 💫 전설 스매시 마무리 장면 (못 받은 사람)
  const smashAlert = createSmashAlert(scene, camera, playSmashAlert); // ❗ 전설 스매시 예고 (머리 위 '!' + 히트스톱)
  const smashObjs = scene.children.filter((o) => !kids0.has(o)); // 🎒 스매시 연출 소품 전부 (숨어 있음) — 경기 준비물 가방이 셰이더를 미리
  const stageVis = [];
  smashCut.onTex = (t) => renderer.initTexture(t); // 컷신 배경 그림을 미리 올려 둠 (처음 나올 때 멈칫 없게)
  smashCut.canvas = renderer.domElement; // 임팩트 프레임(색 뒤집기)은 캔버스에 필터만
  const keep = { sky: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), pos: new THREE.Vector3(), at: new THREE.Vector3() };
  function renderStage(stg) {
    const kids = scene.children;
    stageVis.length = 0;
    for (const o of kids) { stageVis.push(o.visible); o.visible = stg.show.has(o) || o === sun || o === sun.target || !!o.isHemisphereLight || (o.visible && !!o.isSprite); } // 효과 알갱이(scene 바로 아래 Sprite)는 그대로
    const bg = scene.background, fog = scene.fog;
    scene.background = stg.bg;
    // 안개는 끄지 않고 멀리 (끄고 켜면 재질을 다시 준비해서 멈칫함)
    const fn = fog?.near, ff = fog?.far, fd = fog?.density;
    if (fog?.isFog) { fog.near = 1e4; fog.far = 2e4; } else if (fog?.isFogExp2) fog.density = 0;
    const L = stg.light, hm = hemi;
    let hi = 0, si = 0;
    if (L) {
      if (hm) { keep.sky.copy(hm.color); keep.ground.copy(hm.groundColor); hi = hm.intensity; hm.color.copy(L.sky); hm.groundColor.copy(L.ground); hm.intensity = L.hi; }
      keep.sun.copy(sun.color); si = sun.intensity; keep.pos.copy(sun.position); keep.at.copy(sun.target.position);
      sun.color.copy(L.sun); sun.intensity = L.si; sun.position.copy(L.sunPos); sun.target.position.copy(L.sunAt); sun.target.updateMatrixWorld();
    }
    renderer.render(scene, camera); clearGrade();
    if (L) {
      if (hm) { hm.color.copy(keep.sky); hm.groundColor.copy(keep.ground); hm.intensity = hi; }
      sun.color.copy(keep.sun); sun.intensity = si; sun.position.copy(keep.pos); sun.target.position.copy(keep.at); sun.target.updateMatrixWorld();
    }
    scene.background = bg;
    if (fog?.isFog) { fog.near = fn; fog.far = ff; } else if (fog?.isFogExp2) fog.density = fd;
    for (let i = 0; i < kids.length; i++) kids[i].visible = stageVis[i];
  }
  // 💥 스매시 멈춤 동안 '세상이 느려짐': 관중·배경·탁구대·채·효과가 timeScale만큼 느리게. 멈춤이 끝나면 조금 빠르게 따라잡아 원래 시계로
  const slow = { last: 0, lag: 0, t: 0, dt: 0 };
  const fxPos = new THREE.Vector3();
  let fxLast = 0;
  let warm = false, warm0 = false, viewWarm = 2; // viewWarm: 음수 = 기다리는 프레임 · 0 = 준비 걸기 · 1 = 준비 중 · 2 = 됨
  // 지금 카메라에 보이는 것만 모아 뒤에서 준비 — 이미 있는 셰이더는 그대로 다시 씀 (compile에 장면을 통째로 주면 숨긴 것까지 훑어서 필요한 것의 몇 배를 만듦)
  const wvFr = new THREE.Frustum(), wvM = new THREE.Matrix4();
  function warmView() {
    if (!renderer.compileAsync) return Promise.resolve();
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    wvFr.setFromProjectionMatrix(wvM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const list = [];
    scene.traverseVisible((o) => {
      if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.material || !o.layers.test(camera.layers)) return;
      if (o.frustumCulled && !(o.isSprite ? wvFr.intersectsSprite(o) : wvFr.intersectsObject(o))) return;
      list.push(o);
    });
    if (!list.length) return Promise.resolve();
    const g = new THREE.Group();
    g.children = list; // 부모는 그대로 두고 훑을 목록만 (compile은 훑기만 하고 옮기지 않음)
    // 그림(텍스처)도 그래픽 카드에 미리 — 한 프레임에 4ms까지만 나눠 올림 (warmArena와 같은 방법)
    const texs = new Set();
    for (const o of list) for (const m of [].concat(o.material)) for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap']) if (m[k]?.isTexture) texs.add(m[k]);
    const tq = [...texs];
    const up = new Promise((res) => {
      const step = () => { const t0 = performance.now(); while (tq.length && performance.now() - t0 < 4) renderer.initTexture(tq.shift()); if (tq.length) requestAnimationFrame(step); else res(); };
      requestAnimationFrame(step);
    });
    return Promise.all([renderer.compileAsync(g, camera, scene).catch(() => {}), up]);
  }
  // 광장에 곧 나올 것 하나(obj)만 뒤에서 미리 준비 — 장면에 안 넣고 셰이더만 (🐋 대어잡이 새 배가 나타날 때, plazaBoat.js)
  const warmObjects = (obj) => (renderer.compileAsync ? renderer.compileAsync(obj, camera, scene).catch(() => {}) : Promise.resolve());
  let ballPrevY = 0, ballPrevVy = 0;

  const crowd = createCrowd(scene, makeCharacter); // 관중석 (관전 4단계): 관중도 선수와 같은 캐릭터
  const world = {
    renderer, scene, camera, chars, team, ball, shadow, ring, ringMove, chargeRing, aim, crowd,
    shake: 0,
    smashCharge: 0, // 💥 스매시 멈춤 진행 (0~1, 공 빛) — game.js smashFrame
    smashCut, // 🎬 전설 스매시 컷신 — game.js startSmash·update
    smashAlert, // ❗ 전설 스매시 예고 — game.js startSmash·update
    smashFinish, // 💫 전설 스매시 마무리 장면 — game.js 'miss'·update
    waves, // 🏓 또렷한 물결 (비교 화면이 숨길 때)
    smashLook, // 💥 스매시 연출 꾸미기 (모으기 장식·출발·꼬리·튈 때) — game.js가 부름
    timeScale: 1, // 💥 스매시 멈춤 동안 세상 빠르기 (1 = 보통)
    // 느려지는 시계 (main.js가 매 프레임 맨 앞에서 한 번): 관중·배경 움직임용
    slowClock(now) {
      const d = Math.min(0.1, now - (slow.last || now));
      slow.last = now;
      const k = world.timeScale;
      if (k < 1) slow.lag += d * (1 - k);
      else slow.lag = Math.max(0, slow.lag - d * 0.35);
      slow.t = now - slow.lag;
      slow.dt = d * Math.min(1.35, k < 1 ? k : slow.lag > 0 ? 1.35 : 1);
      return slow.t;
    },
    smashRecv: null, // 🔍 받는 쪽 줌인 { fov, look, push } (game.js SMASH_RECV, smash.md 5단계)
    tossLook: false, // 🏓 충전 서브로 뜬 공이 화면 위로 나가면 그만큼 올려다봄 (serve.md)
    tossTilt: 0,
    serveCam: null, // 🏓 충전 서브 줌인 { fov, look, push } (serveShow.js)
    smashZoom: 0, // 💥 스매시 카메라 당김 (0~1): 화각을 좁히고 공 쪽을 봄
    // 몰입 정도 k (0~1): 체육관을 어둡게 해서 선수·탁구대·공만 보이게
    // rally = 랠리로 어두워진 정도만 (탁구대용): 💥 스매시 순간의 잠깐 어두워짐에는 탁구대가 밝은 채로 (smash.md)
    baseFocus: 0, // 🍞 챌린지 9·10단계: 가게 불이 꺼진 만큼 늘 어둡게 (games/kimch/backroom.js). 탁구대는 밝은 채로
    setFocus(k, rally = k) {
      tableDim.value = Math.pow(1 - TABLE_DARK * rally, 2.2);
      k = Math.max(k, world.baseFocus);
      if (Math.abs(k - focusK) < 0.003) return;
      focusK = k;
      const f = Math.pow(1 - FOCUS_DARK * k, 2.2); // 눈으로 보는 밝기 기준으로 줄이기
      for (const e of envMats) envMat(e).color.copy(e.c).multiplyScalar(f);
      crowd.setDim(f); // 관중석도 같이 (경기 도중에 들어온 관중 포함)
      scene.background.copy(bg0).lerp(FOCUS_BG, k);
      scene.fog.color.copy(scene.background);
      arena?.setFocus?.(k); // 배경 스스로 하는 몰입 연출 (지하 주차장: 형광등이 하나둘 꺼짐)
    },
    // 대기실 구도: 화면 위쪽 h픽셀(카드 위 공간)을 기준으로 장면을 맞춘다. h가 없으면 원래대로
    setStageView(h) {
      const w = window.innerWidth, H = window.innerHeight;
      if (h) {
        camera.aspect = w / h;
        camera.setViewOffset(w, h, 0, 0, w, H);
      } else {
        camera.clearViewOffset();
        camera.aspect = w / H;
      }
      camera.updateProjectionMatrix();
    },
    // 화면의 점 (px, py)을 지나는 시선이 깊이 z 평면과 만나는 곳의 x (m)
    screenToX(px, py, z) {
      camera.updateMatrixWorld();
      const v = new THREE.Vector3((px / window.innerWidth) * 2 - 1, 1 - (py / window.innerHeight) * 2, 0.5).unproject(camera);
      const o = camera.position;
      const d = v.sub(o);
      return o.x + (d.x * (z - o.z)) / d.z;
    },
    // 3D 점 → 화면 좌표(px)
    toScreen(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      return [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight];
    },
    kick(amount) { this.shake = Math.max(this.shake, amount); },
    // 전설 탁구채로 쳤을 때 효과. pos가 없으면 탁구채 자리에서
    hitFx(char, pos, grade) {
      if (char && table?.userData.hit) table.userData.hit(pos || char.group.position.toArray(), grade === 'perfect', fx); // 오락실 게임기: 조이스틱·버튼
      const model = char?.paddleModel;
      if (!char?.fx || !model) return;
      if (!pos) pos = model.getWorldPosition(fxPos).toArray();
      model.userData.hit?.(grade);
      fx.hit(char.fx, pos, grade, char.group.position.z >= 0 ? -1 : 1);
    },
    // ballX: 공이 지금 있는 좌우 위치 (공 따라가기용)
    // charZ: 내 캐릭터가 테이블에서 떨어진 거리 (2v2에서 뒤로 물러나면 카메라도 같이)
    updateCamera(side, charX, dt, ballX = 0, charZ = CHAR_Z, back = 0, dip = 0) { // back: 깊은 공을 받으러 물러난 만큼 · dip: 다이빙한 내 몸이 보이게 물러나 내려다보기 0~1 (motion.md)
      const s = sideSign(side);
      const P = CAM;
      const fx = charX * P.followChar + ballX * P.followBall;
      // b: 2v2에서 팀원 차례라 뒤로 물러난 정도 (0~1). 물러나 있으면 카메라를 내 몸 안쪽(탁구대 가운데 쪽)으로 옮기고
      // 탁구대 가운데를 본다. 반투명한 내 몸이 탁구대를 가리지 않게
      const b = Math.max(0, Math.min(1, (charZ - CHAR_Z) / 0.6));
      const inX = charX - Math.sign(charX) * Math.min(Math.abs(charX), 0.3);
      const tp = new THREE.Vector3((fx + s * P.x) * (1 - b) + inX * b, P.y + dip * 0.25, s * (charZ - CHAR_Z + HIT_Z + P.back + back + dip * 0.9));
      const tl = new THREE.Vector3((charX * 0.2 + ballX * P.followBall * 0.6) * (1 - b) + ballX * P.followBall * 0.6 * b, P.lookY - dip * 0.45, -s * P.lookZ);
      if (!camInit) { camPos.copy(tp); camLook.copy(tl); camInit = true; }
      const k = 1 - Math.exp(-dt * P.lerp);
      camPos.lerp(tp, k);
      camLook.lerp(tl, k);
      camera.position.copy(camPos);
      if (P.shake && this.shake > 0.001) {
        camera.position.x += (Math.random() - 0.5) * this.shake * P.shake;
        camera.position.y += (Math.random() - 0.5) * this.shake * P.shake;
      }
      this.shake *= Math.exp(-dt * 12);
      // 💥 스매시 멈춤: 화각을 살짝 좁히고(당김) 공 쪽을 조금 더 봄
      const z = this.smashZoom, r = this.smashRecv || this.serveCam;
      const fov = P.fov - SMASH_CAM.fov * z - (r ? r.fov : 0);
      const lk = Math.max(SMASH_CAM.look * z, r ? r.look : 0);
      if (r && r.push > 0.001) camera.position.add(camLookZ.subVectors(ball.position, camera.position).normalize().multiplyScalar(r.push));
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (lk > 0.001) camLookZ.copy(camLook).lerp(ball.position, lk);
      camera.lookAt(lk > 0.001 ? camLookZ : camLook);
      // 🏓 높이 뜬 서브 공: 화면 위쪽 85% 선을 넘는 만큼만 고개를 듦 → 떨어져서 칠 때쯤엔 저절로 원래 화면
      let up = 0;
      if (this.tossLook) {
        camera.updateMatrixWorld();
        const q = camera.worldToLocal(camLookZ.copy(ball.position));
        up = Math.max(0, Math.atan2(q.y, -q.z) - Math.atan(Math.tan((camera.fov * Math.PI) / 360) * 0.85));
      }
      this.tossTilt += (up - this.tossTilt) * (1 - Math.exp(-dt * 24));
      if (this.tossTilt > 0.0005) camera.rotateX(this.tossTilt);
    },
    // 관전 '내 자리에서'(1인칭): 관중석에 선 내 캐릭터의 눈높이에서 탁구대를 본다. 고개는 공을 따라 돌아간다
    // spot: 내 자리 {x, z} (관중석 자리가 없으면 맨 뒤 가운데), halfW: 화면 가로에 꼭 들어가야 하는 반폭
    updateSeatCamera(dt, spot, ballX = 0, ballZ = 0, halfW = 2.5) {
      const P = SEAT_CAM;
      const sx = spot ? spot.x : P.backX, sz = spot ? spot.z : 0;
      ballZ = Math.max(-HALF_L * 1.5, Math.min(HALF_L * 1.5, ballZ));
      const tp = new THREE.Vector3(sx, P.eye, sz);
      const narrow = camera.aspect < 1; // 휴대폰 세로 화면: 다 안 들어오니 고개를 공 쪽으로 더 많이 돌린다
      const tl = new THREE.Vector3(ballX * 0.3, P.lookY, ballZ * (narrow ? 0.9 : P.follow));
      if (!camInit) { camPos.copy(tp); camLook.copy(tl); camInit = true; }
      camPos.lerp(tp, 1 - Math.exp(-dt * 8));
      camLook.lerp(tl, 1 - Math.exp(-dt * P.lerp));
      // 세로로 긴 화면(휴대폰)은 양쪽 선수가 들어오게 화각을 넓힌다
      const dist = Math.abs(sx) + 0.5;
      const need = (Math.atan(halfW / (camera.aspect * dist)) * 360) / Math.PI;
      const fov = Math.min(P.maxFov, Math.max(P.fov, need)) - SMASH_CAM.fov * this.smashZoom - (this.serveCam ? this.serveCam.fov : 0); // 💥 스매시 멈춤: 살짝 당김
      camera.position.copy(camPos);
      if (this.shake > 0.001) camera.position.y += (Math.random() - 0.5) * this.shake * CAM.shake * 0.4;
      this.shake *= Math.exp(-dt * 12);
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (this.serveCam) camLookZ.copy(camLook).lerp(ball.position, this.serveCam.look); // 🏓 서브를 모으는 동안 그 공 쪽으로
      camera.lookAt(this.serveCam ? camLookZ : camLook);
    },
    // smash: 지금 공이 스매시인가 (전설 공의 스매시 꼬리 등), spinAx: 좌우 스핀 가속도, fast: 팡!(빠른 직선)
    setBall(p, visible = true, smash = false, spinAx = 0, fast = false) {
      ballSmash = smash;
      ballSpinAx = visible ? (spinAx || 0) : 0;
      ball.visible = visible;
      ball.position.set(p[0], p[1], p[2]);
      // 잔상: '몇 장 전 화면'이 아니라 '몇 초 전 위치'로 (모니터 화면 수가 달라도 꼬리 길이가 같게).
      // 잔상은 빛을 안 받는 납작한 하얀 원이라, 공을 덮을 만큼 가까운 것은 숨긴다
      // (공이 상대 쪽으로 날아갈 때 잔상이 카메라와 공 사이에 와서 공이 2D 원처럼 보이던 문제)
      const now = performance.now() / 1000;
      trailHist.unshift([p[0], p[1], p[2], now]);
      while (trailHist.length > 2 && now - trailHist[trailHist.length - 1][3] > TRAIL_GAP * (trail.length + 2)) trailHist.pop();
      if (trailHist.length > 120) trailHist.length = 120;
      const absSpin = Math.abs(ballSpinAx);
      const tCol = (!smash && !chance && fast)
        ? TRAIL_FAST
        : (!smash && !chance && absSpin >= 1.0)
          ? _trailCol.copy(TRAIL_WHITE).lerp(ballSpinAx < 0 ? TRAIL_CURVE_L : TRAIL_CURVE_R, 0.42 + 0.50 * Math.min(1, (absSpin - 1.0) / 3.2))
          : TRAIL_WHITE;
      const tHex = tCol.getHex();
      if (tHex !== lastTrailHex) {
        lastTrailHex = tHex;
        for (const m of trail) m.material.color.setHex(tHex);
      }
      let j = 0;
      trail.forEach((m, i) => {
        const age = TRAIL_GAP * (i + 1);
        while (j < trailHist.length - 1 && now - trailHist[j][3] < age) j++;
        const h = trailHist[j];
        const ok = !!h && now - h[3] >= age * 0.8;
        m.visible = visible && ok;
        if (ok) m.position.set(h[0], h[1], h[2]);
      });
      const onTable = Math.abs(p[0]) <= HALF_W && Math.abs(p[2]) <= HALF_L && p[1] >= TY - 0.01;
      const gy = onTable ? TY + 0.003 : 0.003;
      shadow.visible = visible;
      shadow.position.set(p[0], gy, p[2]);
      const hgt = Math.max(0, p[1] - gy);
      shadow.scale.setScalar(1 + hgt * 0.8);
      shadow.material.opacity = Math.max(0.08, 0.4 - hgt * 0.35);
    },
    clearTrail() { trailHist.length = 0; },
    // 찬스볼 물결 잔상 (c = null이면 끔): 찬스볼이 날아가는 동안에는 보통 잔상(동그라미)을 안 그린다
    chanceFx(c) { chance = c; },
    // 탁구공 꾸미기: 방에서는 방장 것, 로비·혼자 하기는 내 것 (main.js 루프)
    setBallSkin,
    setTable,
    get table() { return table; },
    tableRally: 0, // 지금 랠리 수 (game.js가 넣음, 오락실 게임기 콤보)
    // 득점: 전설 탁구대 연출 (z = 공이 빠져나간 끝, smash = 스매시로 득점)
    tableScore(info) { table?.userData.score?.(info, fx); },
    // 배경 연출 신호 (game.js): 'charge' 스매시 멈춤 {k} · 'launch' 출발 · 'score' 득점 {side, z, smash, big} — 눈 오는 밤 등
    arenaFx(type, info) { arena?.fx?.(type, info); },
    get ballSound() { return ballModel?.userData.sound || null; },
    // 공이 delay초 뒤에 튄다 (game.js·lobbyDemo.js가 소리와 같은 세그먼트로 예약): 공의 튈 때 반응 + 효과
    ballBounce(delay, p, smash, floor, fast = false) { // fast = 팡!
      bounceQ.push({ at: performance.now() / 1000 + Math.max(0, delay), p, smash, fast, floorY: floor ? 0 : TY });
    },
    // 스매시로 득점: 알 공이면 깨지고 병아리·아기 용이 나온다 → true (부른 쪽이 공을 숨김)
    hatch(pos, dir) {
      return ballBfx.hatch(ballModel, pos, dir, TY, dir * HALF_L, { crack: playCrack, peep: playPeep, roar: playRoar });
    },
    clearHatch() { ballBfx.clearKid(); },
    render() {
      drawChance();
      const t = performance.now() / 1000;
      const dt = Math.min(0.1, t - fxLast || 0.016);
      fxLast = t;
      drawSmashCharge(t);
      if (world.smashCharge > 0.001) smashLook.charge(world.smashCharge, ball, t, dt);
      if (smashLook.frame(t, dt, ball)) for (const m of trail) m.visible = false; // 스매시 꼬리가 보통 잔상을 대신
      if (chance) for (const m of trail) m.visible = false;
      hideTrailOverBall();
      const st = slow.last ? slow.t : t, sdt = slow.last ? Math.min(0.1, slow.dt || dt) : dt; // 느려지는 시계
      for (const side of team) for (const c of side) if (c.group.visible) c.paddleModel?.userData.tick?.(st, sdt);
      if (arena && !plazaOn) {
        // 공이 막 튄 순간(아래로 가다 위로) → 반려동물이 반응
        const vy = ball.position.y - ballPrevY;
        const bounce = ball.visible && ballPrevVy < -0.0005 && vy > 0 ? 1 : 0;
        ballPrevVy = vy; ballPrevY = ball.position.y;
        arena.tick?.(st, sdt, ball.visible ? ball.position : null, bounce);
      }
      // 탁구공: 스스로 움직임(굴러감·얼굴 방향·반짝이) + 튈 때 효과 + 스매시 꼬리 + 커브 스핀
      if (ballModel) {
        if (ball.visible && Math.abs(ballSpinAx) > 0.3) {
          ball.rotation.y += ballSpinAx * dt * 2.8;
          ball.rotation.z += ballSpinAx * dt * 1.1;
        } else if (ball.rotation.y !== 0 || ball.rotation.z !== 0) {
          ball.rotation.set(0, 0, 0);
        }
        ballVel.copy(ball.position).sub(ballPrev).divideScalar(dt);
        if (ballVel.lengthSq() > 900) ballVel.set(0, 0, 0); // 공이 순간 이동(새 서브)하면 무시
        ballPrev.copy(ball.position);
        ballModel.visible = ball.visible;
        ballModel.userData.tick(t, dt, { vel: ballVel, smash: ballSmash });
        for (let i = bounceQ.length - 1; i >= 0; i--) {
          const q = bounceQ[i];
          if (t < q.at) continue;
          bounceQ.splice(i, 1);
          if (t - q.at < 0.3 && ball.visible) {
            ballBfx.bounce(ballModel, q.p, q.smash, q.floorY);
            if (q.floorY === TY) table?.userData.bounce?.([q.p[0], TY, q.p[2]], q.smash, fx); // 탁구대도 반응 (고급·전설)
            const land = q.smash && q.floorY === TY && smashLook.land(); // 이 스매시의 첫 바운드
            // 🏓 또렷한 물결: 튈 때 자기 효과가 있는 전설 공·산 스매시 연출이 꽂히는 순간에는 겹치지 않게 뺌
            if (!ballModel.userData.fx?.bounce && !(land && smashLook.look !== 'basic')) waves.bounce(q.p, { smash: land, fast: q.fast, floor: q.floorY !== TY });
            if (q.smash && q.floorY === TY) smashLook.bounce(q.p); // 💥 스매시가 꽂히는 순간
          }
        }
        ballBfx.frame(ballModel, ball.visible ? ball.position.toArray() : null, ballSmash && ball.visible, dt);
      }
      // 탁구대 스스로 움직임 (고급·전설). heat = 몰입 정도(랠리가 길어질수록 화려하게)
      table?.userData.tick?.(st, sdt, fx, { ball: ball.visible ? ball.position.toArray() : null, rally: world.tableRally, heat: Math.max(0, focusK) });
      fx.update(sdt);
      waves.update(sdt);
      // 첫 화면: 그림 준비(셰이더 컴파일)를 먼저 끝낸다. 그동안 글자·버튼(HTML)은 먼저 보이고 화면이 멈추지 않는다
      if (!warm) {
        if (!warm0) { warm0 = true; (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).catch(() => {}).then(() => (warm = true)); }
        return;
      }
      if (viewWarm !== 2) { // rewarm() 뒤 (덮개 아래)
        if (viewWarm < 0) { viewWarm++; return; } // 입어 보기·랠리 화면이 다 차려지도록 몇 프레임 기다림 (그리지는 않음)
        if (viewWarm === 0) {
          viewWarm = 1;
          const ok = () => { if (viewWarm === 1) viewWarm = 2; };
          warmView().then(ok);
          setTimeout(ok, 2000); // 준비가 안 끝나도 2초 뒤엔 그냥 그린다 (화면이 멈춘 채로 남지 않게)
        }
        return;
      }
      if (document.body.classList.contains('map-on')) { world.postOn = false; return; } // 🗺️ 지도가 다 덮는 동안은 그리지 않음 (plazaMap.js)
      // 광장 분위기 시안 C·D (src/plazaLook.js): 광장을 그린 프레임에만 plazaSky가 postOn을 켬
      // 🎬 전설/신화 컷신의 전용 무대 (smashCut.js 또는 mythicEmotes/stage.js): 그 프레임만 무대에 나올 것만 보이고 그림 배경
      const stg = world.cutStage || smashCut.stage;
      if (stg) { world.postOn = false; renderStage(stg); }
      else if (world.postOn && world.post) { world.postOn = false; world.post.render(scene, camera); }
      else { if (!plaza?.root.visible) world.gradeArena(); renderer.render(scene, camera); clearGrade(); }
    },
    gradeArena() { if (arena?.grade && arena.root.visible) setGrade(renderer, arena.grade); }, // 이번 그리기에 배경 색감 켜기 (색감 grade가 있는 배경만)
    setArena,
    warmArena,
    warmObjects,
    prepObjects, // 🎒 경기 준비물 가방 (matchPrep.js)
    get prepLeft() { return prepJob.left; },
    smashObjs,
    prepTextures: (texs) => upTex(texs.filter((t) => t?.isTexture)), // 그림을 프레임마다 4ms씩 그래픽 카드에
    loadArenas, // 배경 코드(arenas.js) 미리 받기 — 약속
    get arenaPending() { return pending?.id || null; },
    get arenaBusy() { return !!pending || arenaId !== wantArena; }, // 시킨 배경이 아직 안 지어짐 (로딩 창이 기다림)
    // 🚪 로딩 창 뒤에서 광장을 통째로 미리 준비 (plazaWarm.js) — 경기 배경·탁구대·선수·스매시 소품은 빼고(경기 준비물 가방이 함)
    warmPlaza(opt) {
      const w = warmPlaza({ renderer, scene, camera, skip: [arena?.root, table, ...smashObjs, ...team.flat().map((c) => c.group)], ...opt });
      world.plazaWarmInfo = w.info;
      return w;
    },
    setPlaza,
    // 덮개(뽑기 화면 등)를 걷기 직전: 다음 프레임에 지금 카메라에 보이는 것 중 아직 그림 준비(셰이더)가 안 된 것만 골라
    // 그래픽 카드가 따로 준비하게 하고(warmView), 끝날 때까지 그리지 않는다.
    // 끝나면 isWarm = true (dress.js 뽑기 나가기 — 걷는 순간 🏓 랠리 화면 셰이더를 한꺼번에 만들어 멈칫하던 것, 12/15)
    rewarm() { viewWarm = -4; },
    get isWarm() { return warm && viewWarm === 2; },
    get plazaOn() { return plazaOn; },
    get plaza() { return plaza; },
    get arenaId() { return arenaId; },
    get arena() { return arena; },
  };
  setArena(SOLO ? 'bakery' : null); // 🏓 탁구 입구는 첫 화면이 빵집이라 체육관을 먼저 짓지 않음 (체육관은 경기가 잡힐 때)
  return world;
}

const canvasTex = (w, h, draw) => baseCanvasTex(w, h, draw, 8);

// 기본 배경: 체육관·강당 (배경 하나처럼 { root, sky, fog, far, light, grade }). 모양·그늘 = src/look/rooms/gym/, docs/dev/graphics.md 5-2장
function gymArena(renderer) {
  const { root } = roomLook(renderer, gymRoom, gymLight);
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(3.29, 0.517), new THREE.MeshBasicMaterial({ map: bannerTex(), color: '#d8d0c4' }));
  ban.position.set(0, 7.4, -gymRoom.D / 2 + 1.51); root.add(ban);
  return {
    root, look: true, sky: '#efe3cc', fog: [24, 90], far: 80,
    walls: { x0: -8, x1: 8, z0: -8, z1: 8 }, // 걸을 수 있는 범위 (한 덩어리라 재지 않고 적어 둠, 옛 체육관과 같음)
    light: { hemi: ['#fff6e8', '#c08a5c', 2.0], sun: ['#ffedd0', 1.9, [-1.6, 9, 1.8]], radius: 5 }, // 선수·공에 닿는 빛: 위에서 따뜻하게, 아래에서 마루 빛
    grade: { amt: 0.72, exposure: 1.02, vig: 0.22, shade: '#eef0fb', high: '#fff9ee' }, // 색감: 밝은 곳 따뜻하게 · 그늘 살짝 차갑게
    setFocus(k) { tableU.uDim.value = Math.pow(1 - FOCUS_DARK * k, 2.2); },
  };
}

// 무대 위 현수막
const bannerTex = () => canvasTex(1024, 160, (g, w, h) => {
  g.fillStyle = '#fff8e6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2b4f8a'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('준비하시고, 스매시!', w / 2, h / 2 + 4);
});

// 단순한 흰색 캐릭터 (앞쪽 = -z): 몸통 + 머리 + 떠 있는 탁구채
export function makeCharacter(paddleColor) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const white = new THREE.MeshLambertMaterial({ color: '#f6f5f1' });
  const add = (geo, m, x, y, z, parent = body) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const torso = add(new THREE.CapsuleGeometry(0.18, 0.62, 6, 16), white, 0, 0.5, 0);
  // 몸 꾸미기 (outfits.js의 makeOutfit): 옷을 입으면 흰 몸통을 숨기고 옷이 몸을 새로 만든다
  let outfit = null;
  let curRally = 0, curFirstPerson = false;
  const setOutfit = (o) => {
    if (outfit) {
      body.remove(outfit.group);
      outfit.group.traverse((m) => {
        if (m.isInstancedMesh) m.dispose();
        if (m.geometry && !isShared(m.geometry)) m.geometry.dispose();
        // 옷이 만든 그림(map·normalMap·emissiveMap·alphaMap)은 버린다. 반사 그림(envMap)은 옷끼리 같이 쓰므로 남긴다
        for (const mt of [].concat(m.material || [])) { for (const k of ['map', 'normalMap', 'emissiveMap', 'alphaMap']) if (!isShared(mt[k])) mt[k]?.dispose(); if (!isShared(mt)) mt.dispose(); }
      });
    }
    outfit = o;
    torso.visible = !o;
    head.visible = !o?.hideHead; // 몸 전체가 캐릭터가 되는 옷(병아리 B안 등)은 흰 머리를 숨긴다
    // 머리 아이템 자리: 병아리처럼 머리 모양이 다른 옷은 자리·크기를 옷이 정한다 (outfits.js의 hatAt)
    const at = o?.hatAt;
    hatAt.position.set(0, at?.y ?? 1.17, at?.z ?? 0);
    hatAt.scale.set(at?.s ?? 1, at?.sy ?? at?.s ?? 1, at?.s ?? 1);
    if (o) {
      o.group.traverse((m) => { if (m.isMesh && !m.userData.fx) m.castShadow = true; });
      body.add(o.group);
      o.setFirstPerson?.(curFirstPerson);
      o.setRally?.(curRally);
    }
    syncHat();
    hands?.setOwnArms(!!o?.ownArms); // 팔·날개가 있는 옷이면 떠 있는 손을 숨김 (hands.md)
    if (lastOp) { group.userData.op = null; setOpacity(...lastOp); }
  };
  // 움직이는 옷(전설)·머리·얼굴·악세사리 아이템의 효과: 매 프레임 불러 준다
  const tickOutfit = (t, dt) => { if (outfit?.update) outfit.update(t, dt); if (hat?.update) hat.update(t, dt); if (face?.update) face.update(t, dt); if (acc?.update) acc.update(t, dt); };
  const head = add(new THREE.SphereGeometry(0.16, 32, 24), white, 0, 1.17, 0);
  // 머리 꾸미기 (hats.js의 makeHat): 머리 중심에 붙는 그룹. null이면 없음
  const hatAt = new THREE.Group();
  hatAt.position.copy(head.position);
  body.add(hatAt);
  let hat = null;
  // 머리 아이템을 쓰면 옷의 일부(병아리 삐침 털 등)를 숨긴다. 얼굴·악세사리는 얼굴을 덮는 몸(병아리)·머리(투구·가면)면 숨긴다 (사용자 확정)
  const syncHat = () => {
    for (const m of outfit?.hatHide || []) m.visible = !hat;
    const hideFace = !!(outfit?.hideHead || hat?.hideFace);
    if (face) face.group.visible = !hideFace && !acc?.hideFace; // 얼굴을 가리는 악세사리(지금은 없음 — 🦸 영웅 가면은 12/16부터 얼굴 위에 얹기만)
    if (acc) acc.group.visible = acc.attach === 'body' ? true : !hideFace; // 어깨·등 파츠(attach: 'body')는 얼굴 가림과 무관
    head.visible = !outfit?.hideHead && !(acc?.hideHead && (acc.attach === 'body' || !hideFace)); // 스스로 머리 모양인 악세사리(반죽 얼굴)면 흰 머리를 숨김
  };
  // 얼굴 꾸미기 (faces.js의 makeFace): 흰 머리 앞면에 그린 그림. null이면 얼굴 없음(기본)
  const faceAt = new THREE.Group();
  faceAt.position.copy(head.position);
  body.add(faceAt);
  let face = null;
  // 악세사리 꾸미기 (accs.js의 makeAcc): 기본은 머리 중심(accAt), attach: 'body'면 몸 루트(body)에 부착
  const accAt = new THREE.Group();
  accAt.position.copy(head.position);
  body.add(accAt);
  let acc = null;
  // 전설·신화 옷·머리·얼굴·악세사리의 경기 반응 ('perfect' · 'score' · 'miss' · 'smash' · 'rally' n · 'end') — 보기만
  const react = (kind, n) => { outfit?.react?.(kind, n); hat?.react?.(kind, n); face?.react?.(kind, n); acc?.react?.(kind, n); };
  // 신화 몸 각성(랠리 10·20) 및 1인칭 시야 반투명 훅
  //   신화 탁구채(paddle-myth.md)도 같이. keep = 탁구채는 깨어난 채로 둠(점수 동작 동안). 돌려줌 = 탁구채가 지금 막 깨어났는지
  const setRally = (n, keep = false) => {
    curRally = n || 0; outfit?.setRally?.(curRally); hat?.setRally?.(curRally); acc?.setRally?.(curRally);
    return !keep && !!api.paddleModel?.userData.setRally?.(curRally) && group.visible;
  };
  const setFirstPerson = (isMe) => { curFirstPerson = !!isMe; outfit?.setFirstPerson?.(curFirstPerson); hat?.setFirstPerson?.(curFirstPerson); acc?.setFirstPerson?.(curFirstPerson); };
  const setFace = (f) => {
    if (face) {
      faceAt.remove(face.group);
      face.group.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
      for (const t of face.group.userData.maps || []) t.dispose();
    }
    face = f || null;
    if (face) faceAt.add(face.group);
    syncHat();
    if (lastOp) { group.userData.op = null; setOpacity(...lastOp); }
  };
  const setAcc = (a) => {
    if (acc) {
      acc.group.parent?.remove(acc.group);
      acc.group.traverse((m) => {
        if (m.isInstancedMesh) m.dispose();
        if (m.geometry && !isShared(m.geometry)) m.geometry.dispose();
        for (const mt of [].concat(m.material || [])) { for (const k of ['map', 'bumpMap', 'alphaMap', 'normalMap', 'emissiveMap']) if (!isShared(mt[k])) mt[k]?.dispose(); if (!isShared(mt)) mt.dispose(); }
      });
    }
    acc = a || null;
    if (acc) {
      (acc.attach === 'body' ? body : accAt).add(acc.group);
      acc.setFirstPerson?.(curFirstPerson);
      acc.setRally?.(curRally);
    }
    syncHat();
    if (lastOp) { group.userData.op = null; setOpacity(...lastOp); }
  };
  const setHat = (h) => {
    if (hat) {
      hatAt.remove(hat.group);
      hat.group.traverse((m) => {
        if (m.isInstancedMesh) m.dispose();
        if (m.geometry && !isShared(m.geometry)) m.geometry.dispose();
        for (const mt of [].concat(m.material || [])) { for (const k of ['map', 'bumpMap', 'alphaMap', 'normalMap', 'emissiveMap']) if (!isShared(mt[k])) mt[k]?.dispose(); if (!isShared(mt)) mt.dispose(); }
      });
    }
    hat = h || null;
    if (hat) {
      hatAt.add(hat.group);
      hat.setFirstPerson?.(curFirstPerson);
      hat.setRally?.(curRally);
      // 효과 부품은 setOpacity를 안 받으므로, 그릴 때만 밝기 배수를 곱했다가 되돌린다 (매 프레임 바꾸는 값과 안 섞이게)
      hat.group.traverse((o) => {
        if (!(o.isSprite || (o.isMesh && o.userData.fx))) return;
        o.onBeforeRender = () => { if (hatFxK < 1) { o.userData.op0 = o.material.opacity; o.material.opacity *= hatFxK; if (!o.material.transparent) { o.material.transparent = true; o.userData.tr0 = true; } } };
        o.onAfterRender = () => { if (o.userData.op0 != null) { o.material.opacity = o.userData.op0; o.userData.op0 = null; if (o.userData.tr0) { o.material.transparent = false; o.userData.tr0 = false; } } };
      });
    }
    syncHat();
    if (lastOp) { group.userData.op = null; setOpacity(...lastOp); }
  };
  // 탁구채 (팔 없이 몸 옆에 떠 있음). arm 그룹은 보이지 않는 회전축 역할만 함
  const arm = new THREE.Group();
  arm.position.set(0.19, 0.98, 0);
  body.add(arm);
  const handle = add(new THREE.BoxGeometry(0.025, 0.1, 0.02), new THREE.MeshLambertMaterial({ color: '#c99560' }), 0, 0.05, -0.4, arm);
  const paddleMat = new THREE.MeshLambertMaterial({ color: paddleColor });
  const setPaddleColor = (color) => paddleMat.color.set(color);
  // 꾸미기 (items.js의 applyLook): 색과 빛나는 정도
  const setPaddle = ({ color, emissive = '#000000', glow = 0 }) => {
    paddleMat.color.set(color);
    paddleMat.emissive.set(emissive);
    paddleMat.emissiveIntensity = glow;
  };
  const blade = add(new THREE.CylinderGeometry(0.078, 0.078, 0.012, 20), [paddleMat, paddleMat, new THREE.MeshLambertMaterial({ color: '#222' })], 0, 0.15, -0.4, arm);
  blade.rotation.x = Math.PI / 2;
  // 모양이 다른 탁구채 (items.js의 makePaddle): 판 가운데가 기본 탁구채 판 자리. null이면 기본 탁구채
  const custom = new THREE.Group();
  custom.position.set(0, 0.15, -0.4);
  arm.add(custom);
  let lastOp = null;
  const setPaddleModel = (model) => {
    for (const o of [...custom.children]) {
      custom.remove(o);
      o.traverse((m) => {
        if (m.geometry) m.geometry.dispose();
        for (const mt of [].concat(m.material || [])) { if (mt.map) mt.map.dispose(); mt.dispose(); }
      });
    }
    if (model) {
      model.traverse((m) => { if (m.isMesh && !m.userData.fxKeep) m.castShadow = true; });
      custom.add(model);
    }
    api.paddleModel = model || null;
    api.hands?.syncPaddle(); // 모양마다 쥐는 자리
    handle.visible = blade.visible = !model;
    if (lastOp) { group.userData.op = null; setOpacity(...lastOp); }
  };
  // 머리 아이템 부품인가 (경기 중 내 캐릭터는 머리를 더 투명하게 — 사용자 확정 '가': 큰 모자가 탁구대를 가리지 않게)
  const isHatPart = (o) => { for (let p = o; p; p = p.parent) if (p === hatAt) return true; return false; };
  const HAT_FADE = 0.4; // 몸이 반투명일 때 머리 아이템은 몸 투명도 × 이만큼
  let hatFxK = 1; // 머리 효과(불꽃·후광 등)의 밝기 배수 — 몸이 반투명이면 같이 흐리게
  const isPaddlePart = (o) => {
    for (let p = o; p; p = p.parent) if (p === custom) return true;
    return o === handle || o === blade || o === hands.paddle; // 탁구채 쥔 손도 탁구채처럼 (경기 중 내 몸이 흐려도 손은 보이게)
  };
  const setOpacity = (bodyOp, paddleOp) => {
    lastOp = [bodyOp, paddleOp];
    hatFxK = bodyOp < 1 ? 0.08 : 1; // 경기 중 내 캐릭터: 불꽃·후광 같은 효과도 거의 안 보이게 (탁구대를 가리지 않게)
    const key = bodyOp + '/' + paddleOp;
    if (group.userData.op === key) return;
    group.userData.op = key;
    group.traverse((o) => {
      // keepOp: 대기실 빛 고리, fx: 옷 효과(반짝이 등), fxKeep: 전설 탁구채 효과 부품 — 스스로 투명도를 정한다
      if (!o.isMesh || o.userData.keepOp || o.userData.fx || o.userData.fxKeep) return;
      const isPaddle = isPaddlePart(o);
      const op = isPaddle ? paddleOp : bodyOp < 1 && isHatPart(o) ? bodyOp * HAT_FADE : bodyOp;
      for (const m of [].concat(o.material)) {
        const base = m.userData.baseOp ?? 1; // 원래 반투명한 재질(곰젤리 등)
        m.transparent = op * base < 1;
        m.opacity = op * base;
        // 탁구채는 거의 불투명(0.9)이라 깊이를 써서 부품끼리 앞뒤가 맞게 보이게 한다
        m.depthWrite = op >= 1 || isPaddle;
        m.needsUpdate = true;
      }
    });
  };
  // 머리 위 이름표 (2v2). text가 없으면 숨김, on = true 나 · 'next' 다음에 칠 사람(예전 모양은 둘 다 노란 알약)
  let tag = null;
  // 이름표 (B안: 칭호가 있으면 이름 위에 남색 칭호 알약을 한 줄 더)
  const setTag = (text, on = false, title = '', guest = false) => {
    const key = text ? `${text}/${on}/${title}/${guest}` : '';
    if (group.userData.tag === key) return;
    group.userData.tag = key; group.userData.tagTitle = !!(text && title); // 말풍선이 칭호 위로 비켜 뜨게
    if (!text) { if (tag) tag.visible = false; return; }
    if (!tag) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 224;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      // 거리와 상관없이 화면에서 같은 크기로 보이게 (sizeAttenuation 끔)
      tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
      tag.renderOrder = 20;
      tag.scale.set(0.15, 0.0656, 1);
      tag.center.set(0.5, 0.27); // 이름 알약 가운데가 예전 이름표 자리 (칭호는 그 위)
      tag.position.set(0, 1.52, 0);
      group.add(tag);
      eachTag(() => {}); // 이미 치워진 것 빼기
      ALL_TAGS.add(new WeakRef(tag));
    }
    tag.visible = !tagsOff;
    // 금빛 칭호(🤝 [드림팀] 등)는 빛줄기·별이 움직이므로 그려질 때만 다시 그림 (보통 칭호는 한 번만)
    // 사람이 많을 때 가볍게 (optimization.md 프레임 드랍 6-①): 가까우면(8m 안) 1초에 5번, 멀면 1초에 2번,
    // 한 번 그리는 화면에서 금빛 이름표는 2개까지만 다시 그림 (여럿이 같은 프레임에 몰리지 않게 — 나머지는 다음 프레임에)
    const gold = (title && TITLE_FX_TEXT.get(title)) || ''; // 특별 칭호: 'gold' | 'last' | 'snow' | 'stars'
    tag.userData.draw = () => drawTag(tag, text, on, title, gold, performance.now() / 1000, guest);
    tag.userData.gold = gold;
    tag.onBeforeRender = gold || (QUIET() && seriesTitle(title)?.n === 3) ? // 시리즈 ★★★도 빛이 지나감 (★·★★은 한 번만 그림)
       (r, s, cam) => {
      const t = performance.now();
      const gap = tag.getWorldPosition(goldV).distanceToSquared(cam.position) < 64 ? 200 : 500;
      if (t - (tag.userData.drawnAt || 0) < gap) return;
      const fr = r.info.render.frame;
      if (fr !== goldBudget.frame) { goldBudget.frame = fr; goldBudget.n = 2; }
      if (goldBudget.n <= 0) return;
      goldBudget.n--;
      tag.userData.drawnAt = t;
      tag.userData.draw();
    } : () => {};
    tag.userData.draw();
    if (QUIET()) watchTagFonts(text, title, () => tag.userData.draw());
  };
  // 대기실: 탁구채를 몸 옆에 붙여 들기 (팔이 없어서 멀리 띄우면 어색하다). off면 경기 자세로 되돌린다
  const ARM0 = arm.position.clone();
  const setHold = (on) => {
    if (on) arm.position.set(0.27, 0.8, 0);
    else arm.position.copy(ARM0);
    for (const k of [handle, blade, custom]) k.position.z = on ? -0.17 : -0.4;
    hands.syncPaddle();
    hands.rest.copy(on ? OFF_REST : OFF_MATCH);
    if (!hands.holding) hands.off.position.copy(hands.rest);
  };
  // 대기실: 발밑 빛 고리 (아이템 등급 색). null이면 숨김
  let glow = null;
  const setGlow = (color) => {
    if (!color) { if (glow) glow.visible = false; return; }
    if (!glow) {
      glow = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.38, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false }));
      glow.userData.keepOp = true;
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.012;
      group.add(glow);
    }
    glow.material.color.set(color);
    glow.visible = true;
  };
  const parts = () => ({ outfit, hat, face, acc }); // 지금 입은 옷·모자·얼굴 (charBake.js가 안 움직이는 조각 합치기)
  const api = { parts, opacity: () => lastOp, group, body, arm, head, handle, blade, hands: null, swingT: -1, paddleModel: null, setOpacity, setPaddleColor, setPaddle, setPaddleModel, setTag, setHold, setGlow, setOutfit, tickOutfit, setHat, hatAt, faceAt, setFace, accAt, setAcc, react, setRally, setFirstPerson };
  // 떠 있는 손 (hands.md): 탁구채 손은 arm에, 반대 손은 몸 옆에
  const hands = makeHands(api);
  api.hands = hands;
  hands.rest.copy(OFF_MATCH); hands.off.position.copy(OFF_MATCH);
  return api;
}

// 탁구채 색: 지금은 모두 빨강 (나중에 꾸미기에서 색·모양을 바꿀 수 있게 할 예정)
export const PADDLE_COLOR = { me: '#e0333c', mate: '#e0333c', opp: '#e0333c' };
// 캐릭터가 서는 기본 위치 (테이블 중심에서의 거리)
export const CHAR_Z = HIT_Z + 0.42;

// 라켓이 몸 기준 어디에 오는지 (준비 자세 기준 오프셋)
export const PADDLE_OFFSET = { right: 0.38, fwd: 0.42 };
