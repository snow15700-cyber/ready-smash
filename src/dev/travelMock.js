// 🏓 광장 → 경기장 넘어가기 시안 (travel-mock.html, docs/dev/cutscene.md 4-6장): ① 탁구대로 이어지기 ② 불 꺼지고 탁구대만 · 비교용 지금 문
// 두 곳 탁구대는 크기가 같으므로 카메라를 '탁구대 기준 자리'로 움직이면, 바꾸는 순간 탁구대가 화면 똑같은 곳에 있음.
// 광장과 경기장을 같이 그리는 프레임은 없음. 점검용 주소: ?v=table|light|door &speed= &sky= &table= &late= &sound= &shot=1
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { PLAZA } from '../arena-plaza.js';
import { initAudio, playCrowd, playGate, playTable } from '../audio.js';
import { HALF_L, HALF_W, TY } from '../physics.js';
import { createPlazaSky, skyHold } from '../plazaSky.js';
import { CHAR_Z, createWorld } from '../scene.js';
import { createArenaDoor, DOOR_T } from '../ui/arenaDoor.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const OPT = {
  v: [['table', '1. 탁구대로'], ['light', '2. 불 꺼짐'], ['door', '지금 문']],
  speed: [['fast', '빠르게'], ['mid', '보통'], ['slow', '느긋하게']],
  sky: [['afternoon', '낮'], ['sunset', '해 질 녘'], ['night', '밤']],
  table: [['blue', '파랑'], ['wood', '원목'], ['purple', '보라']],
  late: [['0', '없음'], ['0.5', '0.5초']],
  sound: [['1', '켬'], ['0', '끔']],
};
const S = { v: 'table', speed: 'mid', sky: 'afternoon', table: 'blue', late: '0', sound: '1' }, K = { fast: 0.75, mid: 1, slow: 1.4 };

// ───── 세상 ─────
const canvas = $('cv'), world = createWorld(canvas), cam = world.camera, T = PLAZA.tables[0];
world.setPlaza(true);
const sky = createPlazaSky(world), groundY = PLAZA.heightAt(T.x, T.z), FOV = 50;
let inArena = false;
// 탁구대 기준 자리 [앞(상대 쪽), 오른쪽, 높이] → 세상 자리. 광장 탁구대는 동서, 경기장은 남북이라 90도 돌림
const put = (v, [f, r, h], arena = inArena) => (arena ? v.set(r, h, -f) : v.set(T.x + f, h + groundY, T.z + r));
function show(arena) {
  inArena = arena; world.setPlaza(!arena); world.setTable(S.table);
  for (const s of [0, 1]) {
    const c = world.team[s][0], m = s ? 1 : -1;
    put(c.group.position, arena ? [m * CHAR_Z, 0, 0] : [m * 2.12, m * 0.5, 0], arena);
    c.group.rotation.y = (s ? Math.PI : 0) - (arena ? 0 : Math.PI / 2); c.group.visible = true;
  }
}

// ───── 카메라 길 ─────  자리 = [카메라, 보는 점]
const POSE = {
  walk: [[-5.6, -0.5, 2.9], [-0.4, -0.15, 0.9]], // 광장에서 걷던 화면
  side: [[-0.6, 6.8, 2.7], [0, 0, 0.9]], // 관전하러 다가온 화면
  vs: [[-0.26, 0.3, 1.35], [CHAR_Z, 0, 1]], // 경기 소개 첫 화면 (ui/intro.js와 같은 자리)
  play: [[-2.82, 0.3, 1.5], [1, 0, 0.86]],
  seat: [[-0.3, 4.4, 1.9], [0, 0, 0.75]],
  top: [[-0.9, 0, 1.17], [-0.64, 0, TY]], // ① 탁구대 반쪽이 화면을 꽉 채움
  topSide: [[-0.69, 0.3, 1.17], [-0.69, 0.1, TY]],
  high: [[-2.55, 0, 3], [0.15, 0, 0.7]], // ② 탁구대만 비추는 자리
  highSide: [[-0.1, 3.3, 2.7], [0, 0, 0.7]],
};
const A = new THREE.Vector3(), B = new THREE.Vector3();
// 길 = [[시각, 자리], …]. 처음·끝은 멈춰 있고 가운데는 안 끊기게 지나감
function along(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], d = t1 - t0, u = Math.min(1, Math.max(0, (t - t0) / d)), uu = u * u, u3 = uu * u;
  const slope = (j, n, k) => (j <= 0 || j >= keys.length - 1 ? 0 : (keys[j + 1][1][n][k] - keys[j - 1][1][n][k]) / (keys[j + 1][0] - keys[j - 1][0]));
  return [0, 1].map((n) => [0, 1, 2].map((k) => a[n][k] * (2 * u3 - 3 * uu + 1) + b[n][k] * (3 * uu - 2 * u3) + d * (slope(i, n, k) * (u3 - 2 * uu + u) + slope(i + 1, n, k) * (u3 - uu))));
}
let pose = POSE.walk;
function aim() { cam.position.copy(put(A, pose[0])); cam.lookAt(put(B, pose[1])); if (cam.fov !== FOV || cam.zoom !== 1) { cam.fov = FOV; cam.zoom = 1; cam.updateProjectionMatrix(); } }

// ⭐ 시간표(초): swap = 세상을 바꾸는 순간, path = 카메라 길, lamp = ② 불이 켜지는 순간들
const over = [[-2.7, -0.2, 2.35], [-0.5, 0, 0.8]];
const PLAN = {
  table: {
    match: { swap: 0.72, path: [[0, POSE.walk], [0.42, over], [0.72, POSE.top], [1.5, POSE.vs]] },
    back: { swap: 0.6, path: [[0, POSE.play], [0.3, [[-2.1, 0.1, 1.95], [-0.2, 0, 0.8]]], [0.6, POSE.top], [0.92, over], [1.4, POSE.walk]] },
    watch: { swap: 0.42, path: [[0, POSE.side], [0.42, POSE.topSide], [0.9, POSE.seat]] },
  },
  light: {
    match: { swap: 0.62, lamp: [0.88, 1.08, 1.28], path: [[0, POSE.walk], [0.62, POSE.high], [0.95, [[-2.1, 0.08, 2.65], [0.5, 0, 0.75]]], [1.75, POSE.vs]] },
    back: { swap: 0.5, lamp: [0.68, 0.84, 1], path: [[0, POSE.play], [0.5, POSE.high], [1.3, POSE.walk]] },
    watch: { swap: 0.36, lamp: [0.5, 0.62, 0.74], path: [[0, POSE.side], [0.36, POSE.highSide], [0.95, POSE.seat]] },
  },
};
const END = { match: POSE.vs, back: POSE.walk, watch: POSE.seat }, START = { match: POSE.walk, back: POSE.play, watch: POSE.side };

// ───── 덮는 것 (옮기기·투명도만) ─────
const ghost = $('ghost'), gx = ghost.getContext('2d'), spot = $('spot'), flash = $('flash'), HOLE = 40;
// ① 바꾸기 직전 화면을 한 장 찍어 잠깐 겹쳐 지움 → 탁구대 색이 달라도 스르르 바뀜
function snap() { ghost.width = Math.round(canvas.width / 2); ghost.height = Math.round(canvas.height / 2); gx.drawImage(canvas, 0, 0, ghost.width, ghost.height); ghost.style.opacity = 1; }
// ② 탁구대가 화면에서 차지한 자리에 둥근 빛 구멍
function aimSpot(grow, dark) {
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  cam.updateMatrixWorld();
  for (const f of [-1, 1]) for (const r of [-1, 1]) { put(A, [f * HALF_L, r * HALF_W, TY]).applyMatrix4(cam.matrixWorldInverse); A.z = Math.min(A.z, -0.35); A.applyMatrix4(cam.projectionMatrix); x0 = Math.min(x0, A.x); x1 = Math.max(x1, A.x); y0 = Math.min(y0, A.y); y1 = Math.max(y1, A.y); }
  const W = innerWidth, H = innerHeight, lim = (v) => Math.max(-1.2, Math.min(1.2, v)); [x0, x1, y0, y1] = [x0, x1, y0, y1].map(lim);
  spot.style.transform = `translate(${((x0 + x1) / 4 + 0.5) * W}px,${(0.5 - (y0 + y1) / 4) * H}px) scale(${(((x1 - x0) / 4) * W * 1.12 * grow) / HOLE},${(((y1 - y0) / 4) * H * 1.3 * grow) / HOLE})`;
  spot.style.opacity = dark;
}

// ───── 재생 ─────
let run = null, last = 0, tail = null;
const door = createArenaDoor(document.body); door.prepare();
const snd = () => S.sound === '1', cheer = (v, n) => snd() && playCrowd('roar', v, null, n, false);
const stall = () => { const e = performance.now() + +S.late * 1000; while (performance.now() < e); }; // 일부러 멈춤 = 느린 노트북 흉내
const clear = () => { ghost.style.opacity = spot.style.opacity = flash.style.opacity = 0; };
function go(kind) {
  if (run) return run.done;
  if (snd()) initAudio();
  const to = kind !== 'back'; tail = null;
  if (inArena === to) show(!to);
  pose = START[kind]; $('lab').classList.add('busy');
  let ok; const done = new Promise((r) => { ok = r; });
  run = { kind, v: S.v, k: K[S.speed], t: -0.45, to, swapped: false, lit: 0, gaps: [], done, ok }; // 0.45초 = 출발 화면을 잠깐 보여 줌
  return done;
}
function finish() {
  const r = run, g = r.gaps.length ? r.gaps : [0]; run = null; clear(); pose = END[r.kind];
  $('lab').classList.remove('busy');
  $('msg').innerHTML = `길이 <b>${(r.len ?? 0).toFixed(2)}초</b>, 가장 긴 멈춤 <b>${Math.round(Math.max(...g))}ms</b>, 평균 <b>${Math.round(1000 / (g.reduce((a, b) => a + b, 0) / g.length))}fps</b>`;
  if (r.kind === 'match') tail = { t: -0.9 }; // 소개 자리에서 잠깐 머문 뒤 치는 자리로 (시안에서만)
  r.ok(r);
}
async function runDoor(r) {
  const D = DOOR_T[r.kind], t = Object.fromEntries(Object.entries(D).map(([k, v]) => [k, v * r.k])), t0 = performance.now();
  await door.run({ t, swap: () => { stall(); show(r.to); pose = END[r.kind]; r.hold = false; }, on: (e) => {
    if (e === 'shut') { r.hold = true; if (snd()) playGate(false); if (r.to) cheer(0.18, 6); }
    if (e === 'open') { if (snd()) playGate(true); if (r.to) cheer(0.6, 8); }
  } });
  r.len = (performance.now() - t0) / 1000; finish();
}
// 한 프레임의 연출. 바꾸는 프레임: 마지막 광장을 이미 그린 뒤 → 바꾸고 → 같은 자리에서 경기장을 그림
function step(r, dt, gap) {
  const was = r.t; r.t += dt;
  if (r.t < 0) return;
  if (was >= 0) r.gaps.push(gap);
  if (r.v === 'door') { if (!r.on) { r.on = true; runDoor(r); } return; }
  const P = PLAN[r.v][r.kind], len = P.path.at(-1)[0];
  if (was < 0) r.t = 0;
  let t = r.t / r.k;
  if (!r.swapped && t >= P.swap) { // 꼭 맞는 자리에서 바꿈
    if (!r.met) { r.met = true; t = P.swap; } else {
      snap(); if (r.v === 'table' && snd()) playTable(3.2, null);
      stall(); show(r.to); r.swapped = true; r.cut = r.t = P.swap * r.k; t = P.swap; if (r.to) cheer(0.18, 6);
    }
    r.t = P.swap * r.k;
  }
  pose = along(P.path, t); aim();
  if (r.swapped) ghost.style.opacity = Math.max(0, 1 - (r.t - r.cut) / (0.17 * r.k));
  if (r.v === 'table') {
    if (r.swapped) { if (!r.lit && t > P.swap + 0.3) { r.lit = 1; if (r.to) cheer(0.6, 8); } }
  } else {
    while (r.lit < 3 && t >= P.lamp[r.lit]) { r.lit++; r.lampAt = t; if (snd()) playGate(false); if (r.lit === 3 && r.to) cheer(0.6, 8); }
    const u = Math.min(1, t / (P.swap * 0.85)), e = u * u * (3 - 2 * u), since = r.lit ? t - r.lampAt : 9;
    aimSpot([1 + (1 - e) * 1.6, 1.75, 3, 5][r.lit], r.lit === 3 ? Math.max(0, 0.45 * (1 - since / 0.16)) : [e, 0.94, 0.78][r.lit]);
    flash.style.opacity = r.lit ? Math.max(0, 0.13 * (1 - since / 0.14)) : 0;
  }
  if (t >= len) { r.len = r.gaps.reduce((x, y) => x + y, 0) / 1000; finish(); }
}
function frame(ms) {
  requestAnimationFrame(frame);
  const gap = ms - last, dt = Math.min(0.1, gap / 1000 || 0.016); last = ms;
  if (run) step(run, dt, gap);
  else if (tail) { tail.t += dt; if (tail.t > 0) pose = along([[0, POSE.vs], [0.5, [[-1.7, 0.35, 1.75], [1.6, 0, 0.95]]], [1.1, POSE.play]], tail.t); if (tail.t > 1.1) tail = null; }
  aim();
  if (run?.hold) return; // 문이 닫힌 동안은 3D를 안 그림 (게임과 같음)
  if (!inArena) sky.update(ms / 1000);
  world.setBall([0, -5, 0], false); world.render();
  window.__travel.frames++;
}

// ───── 단추 ─────
function pick(k, v) { S[k] = v; for (const b of document.querySelectorAll(`[data-k=${k}] button`)) b.classList.toggle('on', b.dataset.v === v); if (k === 'sky') skyHold(v); if (k === 'table') world.setTable(v); }
for (const k in OPT) {
  const row = document.querySelector(`[data-k=${k}]`);
  for (const [v, name] of OPT[k]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.dataset.v = v; b.onclick = () => pick(k, v); row.append(b); }
  pick(k, OPT[k].some(([v]) => v === Q.get(k)) ? Q.get(k) : S[k]);
}
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => go(b.dataset.go);
$('fold').onclick = () => { $('fold').textContent = $('lab').classList.toggle('hide') ? '펴기' : '접기'; };
addEventListener('keydown', (e) => {
  if (e.repeat || run || !$('load').hidden) return;
  const n = { Digit1: 'table', Digit2: 'light', Digit3: 'door' }[e.code]; if (n) pick('v', n);
  if (e.code === 'Space') { e.preventDefault(); document.activeElement?.blur?.(); go(inArena ? 'back' : 'match'); }
});
if (Q.get('shot') === '1') $('lab').style.display = 'none';
window.__travel = { world, S, go, pick, show, frames: 0, get run() { return run; }, get inArena() { return inArena; }, PLAN,
  // 사진용: 연출의 t초 모습에 멈춤
  at(v, kind, t) { clear(); const P = PLAN[v][kind], r = { v, kind, k: 1, to: kind !== 'back', swapped: false, lit: 0, gaps: [], ok() {} }; show(!r.to); if (t >= P.swap) { show(r.to); r.swapped = true; r.cut = P.swap; } r.t = t; if (v === 'light') { const [a, b, c] = P.lamp; r.lit = t >= c ? 3 : t >= b ? 2 : t >= a ? 1 : 0; r.lampAt = [0, a, b, c][r.lit]; } run = null; tail = null; step(r, 0, 0); } };

// ───── 준비: 경기장을 광장 뒤에서 미리 (게임의 경기 준비와 같은 방법) ─────
await PLAZA.ready; await world.plaza.ready;
for (let i = 0; i < 400 && (world.arenaBusy || !world.arena); i++) await new Promise((r) => setTimeout(r, 50));
show(false); aim(); requestAnimationFrame(frame);
world.warmArena(); await Promise.race([world.prepObjects([world.arena.root, ...world.team.map((t) => t[0].group)]), new Promise((r) => setTimeout(r, 15000))]);
// 첫 번째만 느린 것을 없애려고 덮개 아래에서 한 번씩 그려 봄
for (const a of [true, false]) { show(a); pose = a ? POSE.play : POSE.walk; const n = window.__travel.frames; for (let i = 0; i < 400 && window.__travel.frames < n + 3; i++) await new Promise((r) => setTimeout(r, 50)); }
$('load').hidden = true; document.body.dataset.ready = '1';
