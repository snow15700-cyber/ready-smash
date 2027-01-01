// 🔦 경비 시야 빛 시안 (/sight-mock.html, docs/dev/stealth-fishing.md) — 진짜 밤 광장·진짜 경비에 빛만 바꿔 끼워 비교. 게임·서버와 연결 없음
// 주소: ?v=all|now|torch|beam|ui|best|half · &st=auto|calm|sus|chase · &cam=game|top|back · &t=초(멈춤) · &shot=1(단추 숨김)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PLAZA } from '../../arena-plaza.js';
import { createWorld } from '../../scene.js';
import { clearGrade } from '../../plazaGrade.js';
import { createPlazaSky } from '../../plazaSky.js';
import { litBox, litFig, night } from './night.js';
import { makeBox, makeFan, makeGuardFig } from './look.js';
import { GUARD } from './rules.js';
import { around } from './sight.js';
import { makeSight } from './sightLight.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), pick = (k, L) => (L.includes(q.get(k)) ? q.get(k) : L[0]);
const NAMES = { now: ['지금', '한 가지 색을 덮음'], torch: ['1안', '진짜 손전등 빛'], beam: ['2안', '1안 + 빛줄기와 눈가루'], ui: ['3안', '윤곽선, 물결, 차오르는 빨강'], best: ['추천', '손전등 빛 + 차오르는 빨강 + 빛줄기'] };
const VIEWS = { all: ['now', 'torch', 'beam', 'ui'], half: ['now', 'best'], now: ['now'], torch: ['torch'], beam: ['beam'], ui: ['ui'], best: ['best'] };
const st = { v: pick('v', Object.keys(VIEWS)), st: pick('st', ['auto', 'calm', 'sus', 'chase']), cam: pick('cam', ['game', 'top', 'back']) }; let fix = q.has('t') ? +q.get('t') || 0 : null;
if (q.get('shot') === '1') document.body.classList.add('shot');

const canvas = $('cv'), world = createWorld(canvas), ren = world.renderer, { scene } = world, cam = world.camera; world.setPlaza(true); const sky = createPlazaSky(world); night(true); sky.snap();
const keepOn = new Set([world.plaza.root]); for (const o of scene.children) if (!o.isLight && !keepOn.has(o) && !o.isCamera) o.visible = false; // 탁구 물건 숨김
const SPOT = [+q.get('x') || 2, +q.get('z') || 14.2], YAW = q.has('yaw') ? +q.get('yaw') : 1.95; // 경비가 서는 곳
const man = makeGuardFig(); litFig(man.group); scene.add(man.group); const torch = (() => { let t = null; man.chest.traverse((o) => { if (!t && o.geometry?.type === 'CircleGeometry') t = o.parent; }); return t; })();
const g = { x: SPOT[0], z: SPOT[1], yaw: YAW, st: 'patrol', sus: 0, odd: 0, speed: 0, range: GUARD.range, half: GUARD.half, near: null, idle: '', carry: false, t: 0, peeking: false };
const fans = { now: makeFan() }; for (const k of ['torch', 'beam', 'ui', 'best']) fans[k] = makeSight(k, torch); for (const f of Object.values(fans)) { scene.add(f.mesh); if (f.beam) scene.add(f.beam); }
const ME = [SPOT[0] - Math.sin(YAW + 0.16) * 7.6, SPOT[1] - Math.cos(YAW + 0.16) * 7.6], box = litBox(makeBox()); box.position.set(ME[0], PLAZA.heightAt(...ME), ME[1]); box.rotation.y = Math.atan2(ME[0] - g.x, ME[1] - g.z); scene.add(box); // 나 = 상자

const orbit = new OrbitControls(cam, canvas); orbit.maxPolarAngle = 1.5; orbit.minDistance = 2; orbit.maxDistance = 40;
function setCam() {
  const fx = -Math.sin(YAW), fz = -Math.cos(YAW), y = PLAZA.heightAt(...SPOT), at = (f, r, h) => [SPOT[0] + fx * f - fz * r, y + h, SPOT[1] + fz * f + fx * r];
  const [c, t] = { game: [at(11.4, 2.2, 3.5), at(4.6, 0, 0.5)], top: [at(5.2, 0.2, 17), at(5, 0, 0)], back: [at(-4.6, 2.2, 3.1), at(4, -0.2, 0.3)] }[st.cam]; cam.position.set(...c); orbit.target.set(...t); cam.fov = 50; orbit.update();
}
/* 평소 4초 → 의심 2.6초 → 추격 3초 (자동) */
function play(now) {
  const T = now % 9.6, s = st.st === 'auto' ? (T < 4 ? 'calm' : T < 6.6 ? 'sus' : 'chase') : st.st, u = st.st === 'sus' ? Math.min(1, (now % 3.4) / 2.8) : (T - 4) / 2.6;
  const was = g.st; g.st = s === 'chase' ? 'chase' : s === 'sus' ? 'ask' : 'patrol'; g.sus = s === 'chase' ? 1 : s === 'sus' ? u : 0; if (was !== g.st) born = now; g.t = now - born; g.speed = 0;
  const hot = s === 'chase' ? 1 : 0; ease += (hot - ease) * (fix == null ? 0.12 : 1); g.range = GUARD.range + (GUARD.chaseRange - GUARD.range) * ease; g.half = GUARD.half + (GUARD.chaseHalf - GUARD.half) * ease;
  g.yaw = YAW + (s === 'calm' ? Math.sin(now * 0.7) * 0.3 : 0.1); g.near = around([g.x, g.z], GUARD.chaseRange);
}
let born = 0, ease = 0, last = 0, cpu = {}, fr = 0, acc = 0, dirty = true;
function layout() {
  const L = VIEWS[st.v], w = canvas.clientWidth, h = canvas.clientHeight, C = L.length > 1 ? 2 : 1, R = Math.ceil(L.length / C); $('tags').replaceChildren(...L.map((k, i) => { const b = document.createElement('b'); b.style.left = `${((i % C) / C) * 100}%`; b.style.top = `${(Math.floor(i / C) / R) * 100}%`; b.textContent = NAMES[k][0]; const s = document.createElement('small'); s.textContent = NAMES[k][1]; b.append(s); return b; }));
  ren.setPixelRatio(L.length > 2 ? 1 : Math.min(devicePixelRatio, 2)); ren.setSize(w, h, false); cam.aspect = w / C / (h / R); cam.updateProjectionMatrix(); dirty = false; return { L, w, h, C, R };
}
let lay = null;
function frame(ms) {
  requestAnimationFrame(frame); if (!canvas.clientWidth) return; if (dirty || !lay || lay.w !== canvas.clientWidth || lay.h !== canvas.clientHeight) lay = layout();
  const dt = Math.min(0.05, (ms - last) / 1000 || 0.016), now = fix ?? ms / 1000; acc += ms - last; last = ms; play(now); man.pose(g, now, fix == null ? dt : 0.5); man.mark.set(g.sus, g.st === 'chase'); orbit.update(); cam.updateMatrixWorld();
  const { L, w, h, C, R } = lay; for (const k of L) { const t = performance.now(); fans[k].update(g, now); cpu[k] = (cpu[k] ?? 0) * 0.95 + (performance.now() - t) * 0.05; }
  sky.update(ms / 1000); ren.setScissorTest(L.length > 1); let calls = 0;
  L.forEach((k, i) => { const x = ((i % C) * w) / C, y = h - ((Math.floor(i / C) + 1) * h) / R; ren.setViewport(x, y, w / C, h / R); ren.setScissor(x + (i % C ? 1 : 0), y + (i < L.length - C ? 1 : 0), w / C, h / R); for (const [n, f] of Object.entries(fans)) { f.mesh.visible = n === k; if (f.beam) f.beam.visible = n === k; } ren.render(scene, cam); calls = ren.info.render.calls; }); clearGrade();
  if (++fr && acc > 1000) { $('stat').textContent = `${Math.round((fr * 1000) / acc)}fps${L.length > 1 ? ` (화면 ${L.length}개를 한꺼번에 그려서 느린 것이 정상)` : ` · 그리기 ${calls}번`}`; fr = 0; acc = 0; }
  window.__sight.frames++;
}
function ui() {
  const group = (name, key, list) => { const d = document.createElement('div'); d.className = 'g'; const s = document.createElement('span'); s.textContent = name; d.append(s); for (const [k, t] of list) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = st[key] === k ? 'on' : ''; b.setAttribute('aria-pressed', st[key] === k); b.onclick = () => { st[key] = k; if (key === 'cam') setCam(); dirty = true; const u = new URL(location.href); u.searchParams.set(key, k); history.replaceState(null, '', u); ui(); }; d.append(b); } return d; };
  $('nav').replaceChildren(group('보기', 'v', [['all', '넷 나란히'], ['half', '지금과 추천'], ['now', '지금'], ['torch', '1안'], ['beam', '2안'], ['ui', '3안'], ['best', '추천']]), group('경비', 'st', [['auto', '자동'], ['calm', '평소'], ['sus', '의심'], ['chase', '추격']]), group('카메라', 'cam', [['game', '놀이 시점'], ['top', '위에서'], ['back', '경비 뒤']]));
}
window.__sight = { frames: 0, cpu, fans, g, world, cam, orbit, st, set(o, t = fix) { Object.assign(st, o); fix = t; if (o.cam) setCam(); dirty = true; ui(); window.__sight.frames = 0; } };
setCam(); ui(); await world.plaza.ready; $('load').hidden = true; document.body.dataset.ready = '1'; requestAnimationFrame(frame);
