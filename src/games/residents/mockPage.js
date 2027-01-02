// 🏘️ AI 주민 0단계 시안 (/residents-mock.html, docs/dev/residents.md 7장) — 여덟 명의 모습·걸음걸이를 보는 페이지. 게임 규칙·서버·AI 없음
// 주소: ?view=all|one|far · ?who=caster… · ?act=walk|a|b|talk · ?place=plaza|village(멀리서) · ?t=12 (그 초에 멈춤) · ?yaw=0.6 · ?shot=1 (아래 줄 숨김)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { TOON } from '../../outfits.js';
import { talkBubble } from '../village/kid.js';
import { RES, RESIDENTS } from './data.js';
import { createResident, moveNames } from './people.js';
import { SONGS, createSinger, lyricAt } from './song.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), { sin, cos, PI, max, min } = Math;
const pick = (v, L, d) => (L.includes(v) ? v : d), st = { view: pick(q.get('view'), ['all', 'one', 'far'], 'all'), who: RES[q.get('who')] ? q.get('who') : 'caster', act: pick(q.get('act'), ['walk', 'a', 'b', 'talk', 'wave'], 'walk'), place: pick(q.get('place'), ['plaza', 'village'], 'plaza'), cmp: pick(q.get('cmp'), ['both', 'new', 'old'], 'new') }, STOP = q.has('t') ? +q.get('t') || 0 : null, yaw0 = +q.get('yaw') || 0;
document.body.classList.toggle('shot', q.has('shot'));

const renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true;
// 선명도: 시간이 거의 다 화면 칠하기에 듦(2배 = 1배의 약 3배) → 1.5배까지만, 그래도 느리면 저절로 한 단계씩 낮춤
const SHARP = [1.5, 1.25, 1, 0.8].filter((v, i) => i > 1 || v <= devicePixelRatio); let sharp = 0; renderer.setPixelRatio(min(SHARP[0], devicePixelRatio));
const GPU = (() => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); return /swiftshader|llvmpipe|basic render/i.test(n) ? '그래픽카드를 못 쓰고 있어요' : (n.match(/(NVIDIA|AMD|Intel|Apple|Radeon|GeForce)[^,(]*(\([^)]*\)[^,(]*)?/i)?.[0] || n).replace(/ Direct3D.*/, '').trim(); })();
let fN = 0, fT = 0; function meter(ms) { if (ms > 1000) return; fN++; fT += ms; if (fT < 1500) return; const f = (fN * 1000) / fT; fN = fT = 0; $('fps').textContent = `초당 ${Math.round(f)}장, ${GPU}`; if (f < 45 && sharp < SHARP.length - 1 && !document.hidden) { renderer.setPixelRatio(SHARP[++sharp]); resize(); } }
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun); sun.position.set(-5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 30 }); sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0004;

/* ── 작은 배경 둘 (진짜 광장·마을 자리는 1·2단계) ── */
const C = new Map(), mt = (c) => { if (!C.has(c)) C.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: TOON })); return C.get(c); };
const put = (g, geo, c, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mt(c)); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; }, box = (g, w, h, d, c, x, y, z, ry) => put(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, ry), cyl = (g, a, b, h, c, x, y, z, n = 12) => put(g, new THREE.CylinderGeometry(a, b, h, n), c, x, y, z);
const ground = (g, r, c, y = 0, x = 0, z = 0) => { const m = put(g, new THREE.CircleGeometry(r, 56), c, x, y, z); m.rotation.x = -PI / 2; m.castShadow = false; return m; };
const WORLD = {
  plaza: { bg: '#bfe2f7', fog: '#d3eafa', hemi: ['#fffaf0', '#b9b7a0', 1.75], sun: ['#fff1dc', 1.8], build(g) {
    ground(g, 60, '#93c072'); ground(g, 11, '#d5ccbd', 0.01); ground(g, 10.6, '#dfd7c9', 0.014); for (let i = 0; i < 12; i++) { const m = box(g, 0.03, 0.004, 21, '#cbc1b1', 0, 0.016, 0, (i / 12) * PI); m.castShadow = false; }
    for (const [x, z, s] of [[-5.5, -7, 1.2], [-2, -9.5, 1.5], [3, -8.5, 1.25], [7, -6.5, 1.4], [-9, -4, 1.3], [10, -2, 1.2]]) { cyl(g, 0.13 * s, 0.2 * s, 1.7 * s, '#7b5638', x, 0.85 * s, z, 9); for (const [a, b, d, r] of [[0, 2.35, 0, 0.95], [0.62, 1.95, 0.2, 0.66], [-0.6, 2, -0.1, 0.7], [0.1, 3, 0, 0.62]]) put(g, new THREE.IcosahedronGeometry(r * s, 1), s > 1.28 ? '#5fa04e' : '#6bab57', x + a * s, b * s, z + d * s); }
    for (const x of [-4.4, 4.6]) { box(g, 1.8, 0.42, 0.5, '#4a4d55', x, 0.21, -4.6); box(g, 1.8, 0.08, 0.55, '#b07a48', x, 0.46, -4.6); }
    const t = new THREE.Group(); t.position.set(0.2, 0, -5); t.rotation.y = PI / 2; g.add(t); box(t, 1.525, 0.05, 2.74, '#2f6db5', 0, 0.76, 0); for (const x of [-0.75, 0, 0.75]) box(t, 0.02, 0.004, 2.74, '#fff', x, 0.787, 0); for (const z of [-1.355, 1.355]) box(t, 1.525, 0.004, 0.025, '#fff', 0, 0.787, z); box(t, 1.8, 0.15, 0.02, '#e9eef3', 0, 0.86, 0); for (const x of [-0.6, 0.6]) for (const z of [-1, 1]) box(t, 0.06, 0.74, 0.06, '#3a4150', x, 0.37, z); } },
  village: { bg: '#c5dcf0', fog: '#d8e7f5', hemi: ['#f2f6ff', '#cdd8ec', 1.65], sun: ['#fff0d8', 1.6], build(g) {
    ground(g, 60, '#eff5fc'); ground(g, 5.6, '#b9dcef', 0.008, 2.5, -10); for (const [x, z, s] of [[-5.5, -6.5, 1.2], [-2.6, -8.6, 1.6], [7.6, -6.2, 1.5], [-9, -4, 1.4], [10, -3, 1.2], [1, -15, 1.9]]) { cyl(g, 0.12 * s, 0.16 * s, 0.6 * s, '#6b4a33', x, 0.3 * s, z, 8); for (let i = 0; i < 3; i++) { put(g, new THREE.ConeGeometry((1.05 - i * 0.26) * s, 1.1 * s, 9), '#3f7a68', x, (1 + i * 0.68) * s, z); put(g, new THREE.ConeGeometry((0.78 - i * 0.2) * s, 0.62 * s, 9), '#f6faff', x, (1.27 + i * 0.68) * s, z); } }
    const h = new THREE.Group(); h.position.set(-6.2, 0, -9.5); h.rotation.y = 0.5; g.add(h); box(h, 3.4, 2, 2.6, '#c98f5f', 0, 1, 0); for (const s of [-1, 1]) { const r = box(h, 3.9, 0.22, 2.1, '#f6faff', 0, 2.55, s * 0.78); r.rotation.x = s * 0.72; } box(h, 0.7, 1.25, 0.1, '#7b4e30', 0.7, 0.63, 1.3); box(h, 0.75, 0.65, 0.08, '#ffe2a0', -0.75, 1.15, 1.3);
    for (const x of [-3.9, 4.3]) { cyl(g, 0.05, 0.07, 2.2, '#3d4454', x, 1.1, -3.6, 8); put(g, new THREE.BoxGeometry(0.26, 0.32, 0.26), '#ffe2a0', x, 2.3, -3.6); put(g, new THREE.ConeGeometry(0.25, 0.2, 4), '#f6faff', x, 2.56, -3.6, PI / 4); } } },
};
for (const k of Object.keys(WORLD)) { const g = (WORLD[k].g = new THREE.Group()); WORLD[k].build(g); scene.add(g); }
function setWorld(k) { const W = WORLD[k]; for (const j of Object.keys(WORLD)) WORLD[j].g.visible = j === k; scene.background = new THREE.Color(W.bg); scene.fog = new THREE.Fog(W.fog, 16, 60); hemi.color.set(W.hemi[0]); hemi.groundColor.set(W.hemi[1]); hemi.intensity = W.hemi[2]; sun.color.set(W.sun[0]); sun.intensity = W.sun[1]; }

const P = Object.fromEntries(RESIDENTS.map((r) => [r.id, createResident(r.id)])), OLD = {}, bub = talkBubble(), old1 = (id) => { if (!OLD[id]) scene.add((OLD[id] = createResident(id, undefined, false)).root); return OLD[id]; }; // 전 모습은 비교할 때만 만듦
 scene.add(bub.s); for (const r of RESIDENTS) scene.add(P[r.id].root);
// 둥근 길(가로 a, 세로 b)을 자기 빠르기로 걷기: s = 걸은 거리 비슷한 각
const PATH = {}; function walk(id, dt, a, b, x0 = 0, z0 = 0) { const w = (PATH[id] ||= { u: RESIDENTS.findIndex((r) => r.id === id) * 0.9 }), dx = -a * sin(w.u), dz = b * cos(w.u); w.u += (dt * RES[id].v * P[id].speed) / Math.hypot(dx, dz); const r = P[id].root; r.position.set(x0 + a * cos(w.u), 0, z0 + b * sin(w.u)); r.rotation.y = Math.atan2(-a * sin(w.u), b * cos(w.u)); }
const now = () => ({ here: st.view === 'all' ? RESIDENTS : st.view === 'one' ? [RES[st.who]] : RESIDENTS.filter((r) => r.place === st.place) });

/* ── 아래 줄 ── */
const tab = (k, v, t, on) => `<button type="button" data-${k}="${v}" class="${on ? 'on' : ''}">${t}</button>`, NOTE = { all: '사람을 누르면 가까이 봅니다. 끌면 돌려 볼 수 있어요.', one: '걷기와 하는 일을 눌러 보세요.', far: '게임에서 보이는 거리입니다. 움직임만 보고도 누군지 알 수 있는지 봐 주세요.' };
let line = 0, lineT = 0, spin = yaw0;
function draw() {
  const r = RES[st.who], one = st.view === 'one'; setWorld(st.view === 'one' ? r.place : st.view === 'far' ? st.place : 'plaza');
  $('note').textContent = NOTE[st.view]; $('r-view').innerHTML = `<span>보기</span>${tab('view', 'all', '모두 보기', st.view === 'all')}${tab('view', 'one', '한 명씩', one)}${tab('view', 'far', '게임 거리에서', st.view === 'far')}${st.view === 'far' ? `<span class="in">곳</span>${tab('place', 'plaza', '광장', st.place === 'plaza')}${tab('place', 'village', '마을', st.place === 'village')}` : ''}`;
  $('r-who').hidden = $('r-act').hidden = !one;
  $('r-who').innerHTML = ['plaza', 'village'].map((p, i) => `<span class="${i ? 'in' : ''}">${i ? '마을' : '광장'}</span>${RESIDENTS.filter((x) => x.place === p).map((x) => tab('who', x.id, x.name, st.who === x.id)).join('')}`).join('');
  $('r-act').innerHTML = `<span>움직임</span>${Object.entries(moveNames(st.who)).map(([k, t]) => tab('act', k, t, st.act === k)).join('')}${st.who === 'singer' ? `<span class="in">노래 듣기</span>${SONGS.map((s, i) => tab('song', i, s.name, tune === i)).join('')}` : ''}`;
  const two = one; $('r-cmp').hidden = !two; $('r-cmp').innerHTML = `<span>비교</span>${[['new', '새 모습만'], ['both', '나란히'], ['old', '전 모습만']].map(([k, t]) => tab('cmp', k, t, st.cmp === k)).join('')}`; for (const id of Object.keys(OLD)) OLD[id].root.visible = false; if (two && st.cmp !== 'new') old1(st.who).root.visible = true;
  const L = now().here; for (const x of RESIDENTS) P[x.id].root.visible = L.includes(x); if (st.view === 'all') RESIDENTS.forEach((x, i) => P[x.id].root.position.set((i - 3.5) * 1.02, 0, 0));
  if (two && st.cmp === 'old') P[st.who].root.visible = false;
  $('tags').innerHTML = st.view === 'one' ? (two && st.cmp === 'both' ? '<div class="nm" data-side="-1">전 모습</div><div class="nm" data-side="1">새 모습</div>' : '') : L.map((x) => `<div class="nm" data-id="${x.id}">${x.name}<small>${x.job}</small></div>`).join(''); bub.s.visible = false; line = 0; lineT = 0; if (one && st.act === 'talk') bub.set(r.lines[0]); resize();
}
// 🎸 기타등등 노래 듣기 (song.js): 누르면 공연 동작을 처음부터 + 그 노래
let AC = null, lyr = '', tune = -1, sung = 0; const singer = createSinger(() => AC && { ctx: AC, out: AC.destination });
$('bar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.song) { AC ||= new AudioContext(); AC.resume(); tune = tune === +d.song ? -1 : +d.song; sung = -1; d.act = 'a'; } else if (d.who || d.act || d.view) tune = -1; if (tune < 0) singer.rest();
  for (const k of ['view', 'who', 'act', 'place', 'cmp']) if (d[k]) st[k] = d[k]; if (d.who) spin = yaw0; draw(); });
let drag = null; const cv = renderer.domElement, v = new THREE.Vector3(); cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, m: 0 }; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (!drag) return; const d = e.clientX - drag.x; drag.x = e.clientX; drag.m += Math.abs(d); spin += d * 0.008; });
cv.addEventListener('pointerup', (e) => { if (drag?.m < 5 && st.view !== 'one') { let best = null, bd = 70; for (const r of now().here) { v.copy(P[r.id].root.position).setY(0.7).project(cam); const d = Math.abs((v.x * 0.5 + 0.5) * innerWidth - e.clientX); if (d < bd) { bd = d; best = r.id; } } if (best) { st.who = best; st.view = 'one'; spin = yaw0; draw(); } } drag = null; });
let W = 1, Hh = 1; function resize() { W = innerWidth; Hh = innerHeight - (q.has('shot') ? 0 : $('bar').offsetHeight); renderer.setSize(W, Hh); cam.aspect = W / Hh; cam.updateProjectionMatrix(); } addEventListener('resize', resize);

let last = performance.now(), T = STOP ?? 0;
function step(dt, snap) {
  const wide = max(1, 1.9 / cam.aspect);
  if (st.view === 'all') { cam.fov = 26; cam.position.set(0, 1.25, 8.9 * wide); cam.lookAt(0, 0.5, 0); } else if (st.view === 'one') { cam.fov = 30; const far = st.act === 'walk'; cam.position.set(0, far ? 1.9 : 1.35, far ? 6.2 : 4.3); cam.lookAt(0, far ? 0.5 : 0.7, 0); } else { cam.fov = 40; cam.position.set(0, 3.5, 9.8); cam.lookAt(0, 0.95, -1); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  now().here.forEach((r, i) => {
    const p = P[r.id], o = p.root;
    if (st.view === 'all') { o.rotation.y = -(i - 3.5) * 0.05 + spin; p.tick(T + i * 1.3, dt, 'idle', snap); }
    else if (st.view === 'one') { p.tick(T, dt, st.act, snap); if (st.act === 'walk') { walk(r.id, snap ? 0 : dt, 1.5, 0.95); if (snap) { PATH[r.id].u = T * 0.5; walk(r.id, 0, 1.5, 0.95); } } else { o.position.set(0, 0, 0); o.rotation.y = -0.3 + spin; } }
    else { const n = 9, k = Math.floor((T + i * 2.7) / n), m = ['walk', 'a', 'walk', 'b'][k % 4]; p.tick(T + i * 2.7, dt, m, snap); if (m === 'walk') walk(r.id, dt, 1.05, 0.8, [-4, -1.3, 1.5, 4.1][i], i % 2 ? -1.6 : 0.3); else if (!PATH[r.id]) walk(r.id, 0, 1.05, 0.8, [-4, -1.3, 1.5, 4.1][i], i % 2 ? -1.6 : 0.3); }
    const old = st.view === 'one' && OLD[r.id]; if (old && old.root.visible) { const both = st.cmp === 'both', w = st.act === 'walk' ? 1.75 : 0.72; old.tick(T, dt, st.act, snap); if (both) o.position.x += w; old.root.position.copy(o.position); old.root.rotation.copy(o.rotation); if (both) old.root.position.x -= w * 2; for (const t of $('tags').children) { v.set(+t.dataset.side * w, -0.06, st.act === 'walk' ? 1.1 : 0.2).project(cam); t.style.left = `${(v.x * 0.5 + 0.5) * W}px`; t.style.top = `${min(Hh - 34, (0.5 - v.y * 0.5) * Hh)}px`; } }
    const tag = $('tags').querySelector(`[data-id="${r.id}"]`); if (tag) { v.copy(o.position).setY(st.view === 'all' ? -0.1 : p.h + 0.12).project(cam); tag.style.left = `${(v.x * 0.5 + 0.5) * W}px`; tag.style.top = `${(0.5 - v.y * 0.5) * Hh}px`; tag.classList.toggle('up', st.view === 'far'); }
  });
  if (bub.s.visible && !lyr) { lineT += dt; if (lineT > 4) { lineT = 0; bub.set(RES[st.who].lines[(line = (line + 1) % 3)]); } bub.s.position.set(st.cmp === 'both' ? 0.72 : 0, P[st.who].h + 0.08, 0); bub.fit(cam, snap ? 1 : dt); bub.s.scale.multiplyScalar((1.3 * innerHeight) / Hh); } // 아래 줄 때문에 그림이 낮아진 만큼 글자를 키움
  if (tune >= 0) { if (sung < 0 && !singer.ready[tune]) singer.prep(tune); else { if (sung < 0) { sung = 0; T = 0; } else sung += dt; if (sung > 24) { tune = -1; singer.rest(); draw(); } else singer.play(tune, sung, 0.8); } }
  const ly = tune >= 0 && sung >= 0 ? lyricAt(tune, sung) : ''; if (ly !== lyr) { lyr = ly; bub.s.visible = !!ly; if (ly) bub.set(ly); } if (ly) { bub.s.position.set(st.cmp === 'both' ? 0.72 : 0, P.singer.h + 0.2, 0); bub.fit(cam, dt); }
  renderer.render(scene, cam);
}
function frame(n) { meter(n - last); const dt = min(0.05, (n - last) / 1000); last = n; if (STOP == null) { T += dt; step(dt, false); } if (!window.__stop) requestAnimationFrame(frame); }
draw(); step(0, STOP != null); requestAnimationFrame(frame);
// 점검용: 그 초의 자세를 바로 그리기 · 한 사람이 그리는 횟수(그림자 빼고)
window.__res = { st, P, OLD, renderer, draw, at(t, o = {}) { window.__stop = true; Object.assign(st, o); if (o.spin != null) spin = o.spin; draw(); T = t; step(0, true); }, old1, calls(id, L = P) { const s = new THREE.Scene(); const p = L[id].root, par = p.parent; s.add(p); p.visible = true; renderer.shadowMap.enabled = false; renderer.render(s, cam); const r = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; renderer.shadowMap.enabled = true; par.add(p); return r; } };
