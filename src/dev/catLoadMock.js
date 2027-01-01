// 🐱 고양이 부하 시험 (cat-load-mock.html, docs/dev/cats.md '새 고양이' 2단계): 20명이 고양이를 줄줄이 데리고 다니는 장면에서 지금 방식 ↔ 새 방식 재기
// 주소: ?n=120 · ?m=new|old · ?view=top · ?auto=1(바로 재기)
import * as THREE from 'three';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { CAT_IDS, makeCat, setCatWear } from '../games/cats/models.js';
import { POSES } from '../games/cats/newCat.js';
import { herdStats, makeHerd } from '../games/cats/catHerd.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const S = { n: +(Q.get('n') || 120), wear: Q.get('wear') !== '0', m: Q.get('m') === 'old' ? 'old' : 'new', top: Q.get('view') === 'top', yaw: 0.5, pitch: 0.3, dist: 6 };
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }); R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.info.autoReset = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe3ee'); scene.fog = new THREE.Fog('#cfe3ee', 40, 90);
scene.add(new THREE.HemisphereLight('#fff7ea', '#b98f62', 1.7)); const sun = new THREE.DirectionalLight('#fff1dc', 1.7); sun.position.set(-2, 5, 3); scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 60), new THREE.MeshLambertMaterial({ color: '#d9c29c' })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const ring = new THREE.Mesh(new THREE.RingGeometry(6.6, 7, 60), new THREE.MeshLambertMaterial({ color: '#c4a878' })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; scene.add(ring);
const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);

// 사람 20명: 13명은 걷고(뒤로 고양이 줄), 7명은 서 있음(둘레에서 고양이들이 저마다 딴짓)
const PEOPLE = 20, white = new THREE.MeshLambertMaterial({ color: '#f1ebe0' });
const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 18), white, PEOPLE), head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 20, 14), white, PEOPLE); scene.add(body, head); body.frustumCulled = head.frustumCulled = false;
const walks = (k) => k % 3 !== 2;
function where(k, t) { // 사람 k가 t초에 있는 곳
  const a = k * 2.4, r = 3 + (k % 7) * 1.7;
  if (!walks(k)) return [Math.cos(a) * (r + 2), Math.sin(a) * (r + 2)];
  const w = 1.5 / r * (k % 2 ? 1 : -1), q = a + t * w; return [Math.cos(q) * r + Math.sin(q * 2 + k) * 0.8, Math.sin(q) * r + Math.cos(q * 3 + k) * 0.5];
}
const IDLE = POSES.map((p) => p[0]).filter((n) => !['walk', 'come', 'climb', 'hop', 'hunt', 'eat', 'claw', 'rub'].includes(n));
function catAt(i, t) { // 고양이 i: 자리·방향·동작
  const k = i % PEOPLE, j = Math.floor(i / PEOPLE);
  if (walks(k)) { const d = t - 0.6 - j * 0.5, [x, z] = where(k, d), [x2, z2] = where(k, d + 0.05); return [x, z, Math.atan2(x2 - x, z2 - z), j % 2 ? 'walk' : 'come']; }
  const [x, z] = where(k, 0), a = (j / 6) * Math.PI * 2 + k, r = 0.95 + Math.floor(j / 6) * 0.7; return [x + Math.cos(a) * r, z + Math.sin(a) * r, Math.PI / 2 - a + 0.4, IDLE[(i * 7 + Math.floor((t + i * 1.3) / 5)) % IDLE.length]];
}
const wearOf = (i) => ({ bell: i % 2 === 0, ribbon: i % 3 === 0, hat: i % 5 === 1 }); // 섞어 입힘
let herd = null, buildMs = 0; const olds = [];
const OLDP = { walk: 'walk', come: 'walk', loaf: 'loaf', sleep: 'loaf', belly: 'belly', tap: 'tap' };
async function setup() { // 고른 방식·마릿수로 맞추기
  if (S.m === 'new') {
    if (!herd) { const t0 = performance.now(); herd = makeHerd(300); for (const id of CAT_IDS) herd.remove(herd.add(id)); buildMs = performance.now() - t0; scene.add(herd.group); }
    while (herd.cats.length < S.n) herd.add(CAT_IDS[herd.cats.length % 6]);
    herd.cats.forEach((c, i) => { c.wear = S.wear ? wearOf(i) : {}; }); while (herd.cats.length > S.n) herd.remove(herd.cats.at(-1));
  } else while (olds.length < S.n) { // 한 마리씩 만드느라 시간이 걸림
    const g = makeCat(CAT_IDS[olds.length % 6]); g.scale.setScalar(0.75); g.visible = false; scene.add(g); olds.push(g); $('msg').textContent = `지금 방식 고양이 만드는 중 ${olds.length} / ${S.n}`; await new Promise((r) => setTimeout(r));
  }
  olds.forEach((g, i) => setCatWear(g, S.wear ? wearOf(i) : {}));
  $('msg').textContent = '';
}
// 재기
const gl = R.getContext(), tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'), pend = []; let clock = 20, last = performance.now(), rec = null, live = { n: 0, t: 0 };
const fresh = () => ({ n: 0, ms: 0, worst: 0, js: 0, gpu: 0, gn: 0 });
function frame(now) {
  requestAnimationFrame(frame); const raw = now - last; last = now; clock += Math.max(0, Math.min(0.05, raw / 1000)); const t = clock;
  const w = $('c').clientWidth, h = $('c').clientHeight; if (frame.w !== w || frame.h !== h) { R.setSize((frame.w = w), (frame.h = h), false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const js0 = performance.now(), M = new THREE.Matrix4();
  for (let k = 0; k < PEOPLE; k++) { const [x, z] = where(k, t); body.setMatrixAt(k, M.makeTranslation(x, 0.48, z)); head.setMatrixAt(k, M.makeTranslation(x, 1.18, z)); } body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  const [mx, mz] = S.top ? [0, 0] : where(0, t - 0.8), d = S.top ? S.dist * 3.6 : S.dist, p = S.top ? Math.max(S.pitch, 0.62) : S.pitch;
  cam.position.set(mx + Math.sin(S.yaw) * Math.cos(p) * d, 0.7 + Math.sin(p) * d, mz + Math.cos(S.yaw) * Math.cos(p) * d); cam.lookAt(mx, 0.7, mz); cam.updateMatrixWorld();
  if (herd) { herd.group.visible = S.m === 'new'; if (S.m === 'new') { herd.cats.forEach((c, i) => { const [x, z, yaw, pose] = catAt(i, t); c.x = x; c.z = z; c.yaw = yaw; c.play(pose, t); }); herd.update(t, cam); } }
  olds.forEach((g, i) => { g.visible = S.m === 'old' && i < S.n; if (!g.visible) return; const [x, z, yaw, pose] = catAt(i, t); g.position.set(x, 0, z); g.rotation.y = yaw; g.userData.fx.tailUp = pose === 'come' ? 1 : 0; g.userData.anim(t + i, OLDP[pose] || 'sit'); });
  let q = null; if (tq && pend.length < 8) { q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); }
  R.info.reset(); R.render(scene, cam); if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); pend.push({ q, rec }); }
  const js = performance.now() - js0;
  while (pend.length && gl.getQueryParameter(pend[0].q, gl.QUERY_RESULT_AVAILABLE)) { const e = pend.shift(), v = gl.getQueryParameter(e.q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(e.q); if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) { for (const r of [e.rec, live.rec]) if (r) { r.gpu += v; r.gn++; } } }
  for (const r of [rec, (live.rec ||= fresh())]) if (r) { r.n++; r.ms += raw; r.worst = Math.max(r.worst, raw); r.js += js; r.calls = R.info.render.calls; r.tris = R.info.render.triangles; }
  if (live.rec.ms > 700) { $('now').textContent = text(live.rec); live.rec = null; }
}
const sum = (r) => ({ fps: Math.round((1000 * r.n) / r.ms), worst: Math.round(r.worst), js: (r.js / r.n).toFixed(1), gpu: r.gn ? (r.gpu / r.gn).toFixed(1) : '–', calls: r.calls, tris: Math.round(r.tris / 1000) });
const text = (r) => { const v = sum(r); return `초당 ${v.fps}장 · 그래픽카드 ${v.gpu}ms · 계산 ${v.js}ms · 그리기 ${v.calls}번 · 면 ${v.tris}천`; };
// 자동 재기: 장면마다 1초 쉬었다가 4초 평균
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let busy = false, out = '';
const PLAN = [['고양이 없음', 'new', 0], ['지금 방식 20마리', 'old', 20], ['지금 방식 120마리', 'old', 120], ['새 방식 20마리', 'new', 20], ['새 방식 120마리', 'new', 120], ['새 방식 240마리', 'new', 240], ['새 방식 120마리, 내 뒤에서', 'new', 120, 1]];
async function auto(plan = PLAN, rest = 1000, span = 4000) {
  if (busy) return; busy = true; bar(); const keep = { ...S }, rows = []; S.top = true; S.yaw = 0.5; S.pitch = 0.62; S.dist = 6; $('result').hidden = true;
  for (const [name, m, n, near] of plan) { S.top = !near; S.pitch = near ? 0.3 : 0.62; S.m = m; S.n = n; await setup(); bar(); $('msg').textContent = `재는 중: ${name}`; await wait(rest); rec = fresh(); await wait(span); const r = rec; rec = null; rows.push([name, sum(r)]); }
  Object.assign(S, keep); await setup(); busy = false; bar();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?';
  out = [`고양이 부하 시험 · ${innerWidth}×${innerHeight} (×${devicePixelRatio}) · ${gpu} · 새 방식 준비 ${Math.round(buildMs)}ms`, ...rows.map(([n, v]) => `${n}: 초당 ${v.fps}장 · 가장 느린 장면 ${v.worst}ms · 그래픽카드 ${v.gpu}ms · 계산 ${v.js}ms · 그리기 ${v.calls}번 · 면 ${v.tris}천`)].join('\n');
  const tb = $('rows'); tb.replaceChildren(...rows.map(([n, v]) => { const tr = document.createElement('tr'); for (const c of [n, v.fps, v.worst, v.gpu, v.js, v.calls]) tr.append(Object.assign(document.createElement('td'), { textContent: c })); return tr; })); $('result').hidden = false; return rows;
}
function bar() {
  const b = (label, on, fn) => { const e = document.createElement('button'); e.textContent = label; e.className = on ? 'on' : ''; e.disabled = busy; e.onclick = async () => { fn(); bar(); await setup(); }; return e; }, line = () => document.createElement('i');
  $('bar').replaceChildren(...[['new', '새 방식'], ['old', '지금 방식']].map(([k, n]) => b(n, S.m === k, () => { S.m = k; })), line(), ...[20, 60, 120, 240].map((n) => b(`${n}마리`, S.n === n, () => { S.n = n; })), line(), b('내 뒤에서 보기', !S.top, () => { S.top = false; }), b('전체 보기', S.top, () => { S.top = true; }), line(), b('옷 입히기', S.wear, () => { S.wear = !S.wear; }));
  $('go').disabled = busy; $('go').textContent = busy ? '재는 중이에요' : '자동으로 재기';
}
$('go').onclick = () => auto(); $('close').onclick = () => { $('result').hidden = true; };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(out); $('copy').textContent = '복사했어요'; } catch { $('copy').textContent = '복사가 안 돼요. 화면을 찍어 주세요'; } setTimeout(() => { $('copy').textContent = '결과 복사'; }, 2000); };
let drag = null; const cv = $('c'); cv.onpointerdown = (e) => { drag = [e.clientX, e.clientY, S.yaw, S.pitch]; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = (e) => { if (drag && !busy) { S.yaw = drag[2] - (e.clientX - drag[0]) * 0.008; S.pitch = Math.max(0.05, Math.min(1.4, drag[3] + (e.clientY - drag[1]) * 0.005)); } }; cv.onpointerup = cv.onpointercancel = () => { drag = null; };
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (!busy) S.dist = Math.max(1.8, Math.min(14, S.dist * Math.exp(e.deltaY * 0.001))); }, { passive: false });
bar(); setup().then(() => { requestAnimationFrame(frame); window.ready = 1; if (Q.get('auto') === '1') auto(); });
window.__load = { S, auto, setup, bar, herdStats, get buildMs() { return buildMs; }, get herd() { return herd; }, scene, cam, R };
