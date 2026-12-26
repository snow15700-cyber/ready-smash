// ❄️ 겨울 마을 1단계 시안 (village-mock.html, docs/dev/village.md 7장) — 게임과 연결 없음
// 🪩 얼음 클럽(iceclub.md): 호수를 돌아다니며 춤추는 펭귄 두 무리 + DJ 자리·미러볼·노래 네 곡(서버 시계로 모두 같은 곳) (?v=rink · &move=step|flap|twirl|tail|wave|jump · &beat=숫자 = 그 박에 멈춤)
// 주소: ?v=all|lake|plaza|up|top|rink|sled|park|deck|steps|gate|cart|one|two|three (구도) · &shot=1 (단추 숨김) · &snow=0 · &time=day|night · ?pair=1 (부동산 집과 나란히)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { makeHomeCar } from '../home/homeCars.js';
import { buildWinterVillage, snowfall } from './build.js';
import { makeSky } from './sky.js';
import { createClub } from './club.js';
import { createClubMusic } from './clubMusic.js';
import { srvNow, syncServerClock } from '../../account.js';
import { LIST, nowPlaying, beatAt, secAt, moveAt, MOVE_NAMES } from './clubDance.js';
import { walkY, driveRoute, shoreZ, nearRoad } from './map.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
if (q.get('shot') === '1') document.body.classList.add('shot');
const canvas = $('cv'), ren = new THREE.WebGLRenderer({ canvas, antialias: true });
const PR = Math.min(devicePixelRatio, 2); ren.setPixelRatio(PR); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.3, 900), sky = makeSky(scene, ['day', 'night', 'dusk'].includes(q.get('time')) ? q.get('time') : q.get('v') === 'rink' ? 'night' : 'dusk'), { sun } = sky, snow = snowfall(); scene.add(snow); snow.visible = q.get('snow') !== '0';
const orbit = new OrbitControls(cam, canvas); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.485; orbit.minDistance = 4; orbit.maxDistance = 260;
const VIEWS = { // [이름, 카메라, 보는 곳]
  all: ['전체', [62, 58, 104], [0, 2, -36]], lake: ['호숫가', [9, 2.3, 27.5], [-16, 3.6, -40]], plaza: ['광장 쪽', [-7, 12.5, -62], [18, 0, 90]], shops: ['가게 둘', [0, 9, -4], [0, 1.5, 40]], furn: ['가구점', [-10, 4.2, 19], [-22.2, 3, 33.5]], real: ['부동산', [16, 3.4, 20], [25.2, 2.3, 30.2]], one: ['원룸 줄', [2.5, 3.6, -25.5], [20, 2, -40]], two: ['투룸 줄', [9, 6.4, -51], [27, 4.4, -73]], three: ['쓰리룸 줄', [11, 9.6, -83], [32, 7, -104]], rink: ['🪩 얼음 클럽', [2.2, 3.4, 8.4], [-0.2, 1.5, -3]], sled: ['🛷 눈썰매 언덕', [-42, 9, 58], [-68, 2.4, 37]], park: ['🏓 탁구 쉼터', [32, 4.6, 6], [43, 1.2, 10]], deck: ['🔭 전망대', [8.5, 9.6, -109], [0, 6.6, -121]], steps: ['🪜 돌계단', [3.5, 3, -40], [-0.6, 2, -54]], gate: ['⛩️ 마을 문', [1.6, 2.6, 71], [1.8, 3.4, 56]], cart: ['🐟 붕어빵 수레', [3.2, 2.5, 48.6], [9, 1.6, 52]], up: ['맨 위에서', [2, 8.8, -114], [6, -1, 30]], top: ['위에서 보기', [0, 235, 22], [0, 0, 20]],
};
let mode = 'orbit', view = 'all', world = null; const keys = new Set(); let hold = false;
const me = makeCharacter('#e0333c'), body = me.root || me.group || me; const st = { x: 4, z: 44, yaw: Math.PI, cy: 0, cp: 0.24, dist: 6.5 }; body.visible = false; scene.add(body);
const car = makeHomeCar('roadster', { parked: true }); car.visible = false; scene.add(car); const route = driveRoute(); let dist = 0, lap = false;
const cum = (p, closed) => { const c = [0], n = p.length; for (let i = 1; i < n + (closed ? 1 : 0); i++) c.push(c[i - 1] + Math.hypot(p[i % n][0] - p[i - 1][0], p[i % n][1] - p[i - 1][1])); return c; };
const LEN = { intro: cum(route.intro, false), loop: cum(route.loop, true) };
const along = (s) => { const L0 = LEN.intro.at(-1); let p = route.intro, c = LEN.intro, closed = false; if (s >= L0) { p = route.loop; c = LEN.loop; closed = true; s = (s - L0) % c.at(-1); } s = Math.max(0, s); let a = 0, b = c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (c[m] <= s) a = m; else b = m; } const A = p[a], B = p[closed ? (a + 1) % p.length : a + 1], f = (s - c[a]) / (c[a + 1] - c[a] || 1); return new THREE.Vector3(A[0] + (B[0] - A[0]) * f, A[2] + (B[2] - A[2]) * f, A[1] + (B[1] - A[1]) * f); };

function setView(v) { mode = 'orbit'; view = v; const [, c, t] = VIEWS[v]; cam.fov = 50; cam.position.set(...c); orbit.target.set(...t); orbit.enabled = true; ui(); }
function setMode(m) { mode = m; orbit.enabled = false; cam.fov = m === 'drive' ? 58 : 55; if (m === 'walk') Object.assign(st, { x: 4, z: 44, yaw: Math.PI, cy: 0 }); else dist = 0; ui(); }
function ui() {
  bar.hidden = !club || !(mode === 'walk' || (mode === 'orbit' && view === 'rink')); body.visible = mode === 'walk'; car.visible = mode === 'drive'; cam.updateProjectionMatrix(); $('fwd').hidden = mode !== 'walk';
  for (const b of document.querySelectorAll('nav button[data-k]')) b.classList.toggle('on', b.dataset.k === (mode === 'orbit' ? view : mode) || b.dataset.k === 't-' + sky.kind); $('snow').classList.toggle('on', snow.visible); pick.value = mode === 'orbit' && NEAR.includes(view) ? view : ''; pick.classList.toggle('on', !!pick.value);
  $('hint').textContent = mode === 'walk' ? 'WASD·화살표로 걷기 · 끌어서 둘러보기 · 휠로 멀리/가까이' : mode === 'drive' ? '차가 저절로 길을 한 바퀴 돌아요' : '끌어서 돌리기 · 휠(두 손가락)로 멀리/가까이';
}
/* 🐧 얼음 클럽: 서버 시계로 정한 '지금 모두가 듣는 곳' — 노래를 꺼 둬도 펭귄은 그 박자로 춤 */
let shift = 0, only = MOVE_NAMES[q.get('move')] ? q.get('move') : null, fixed = q.has('beat') ? +q.get('beat') : null; // shift = 터지는 곳을 미리 들으려고 나만 옮긴 만큼(ms)
const club = createClub(scene), bar = $('club'), clock = () => srvNow() + shift, music = createClubMusic(clock);
const clubNow = () => { const p = nowPlaying(clock()); return { ...p, beat: fixed ?? beatAt(p.song, p.sec) }; };
if (club) {
  syncServerClock().catch(() => {}); // 서버가 없으면(내 컴퓨터에서 열 때) PC 시계로
  const add = (t, f, m) => { const b = document.createElement('button'); b.textContent = t; if (m !== undefined) b.dataset.m = m; b.onclick = f; bar.append(b); return b; }, mark = () => { for (const b of bar.querySelectorAll('[data-m]')) b.classList.toggle('on', b.dataset.m === (only || (shift ? '-' : ''))); };
  const play = async () => { const b = $('song'); b.disabled = true; b.textContent = '노래 받는 중'; try { await music.start(); b.textContent = '⏸ 노래 끄기'; } catch { b.textContent = '노래를 못 받았어요. 다시 누르기'; } b.disabled = false; b.classList.toggle('on', music.on); };
  add('▶ 노래 켜기', () => { if (!music.on) return play(); music.stop(); $('song').textContent = '▶ 노래 켜기'; $('song').classList.remove('on'); }).id = 'song';
  add('🌐 모두와 같은 때', () => { only = null; shift = 0; mark(); }, ''); add('🎉 터지는 곳 듣기', () => { only = null; const { song, sec } = nowPlaying(clock()); const b = beatAt(song, sec), d = song.drops.find((q) => q > b + 12) ?? song.drops[0]; shift += (secAt(song, d - 10) - sec) * 1000; mark(); play(); }, '-');
  add('⏭ 다음 곡', () => { only = null; const { song, sec } = nowPlaying(clock()); shift += (song.len - sec + 0.2) * 1000; mark(); play(); });
  for (const [k, n] of Object.entries(MOVE_NAMES)) add(n, () => { only = k; mark(); }, k); mark();
}
const nav = $('nav'), btn = (t, k, f) => { const b = document.createElement('button'); b.textContent = t; if (k) b.dataset.k = k; b.onclick = f; nav.append(b); return b; };
const NEAR = ['shops', 'furn', 'real', 'rink', 'sled', 'park', 'deck', 'steps', 'gate', 'cart', 'one', 'two', 'three'], pick = document.createElement('select'); pick.setAttribute('aria-label', '자세히 볼 곳'); pick.innerHTML = '<option value="">📍 자세히 볼 곳</option>' + NEAR.map((k) => `<option value="${k}">${VIEWS[k][0]}</option>`).join(''); pick.onchange = () => { if (pick.value) setView(pick.value); pick.blur(); };
nav.append(pick); for (const [k, v] of Object.entries(VIEWS)) if (!NEAR.includes(k)) btn(v[0], k, () => setView(k)); btn('🚶 걸어 보기', 'walk', () => setMode('walk')); btn('🚗 차로 한 바퀴', 'drive', () => setMode('drive')); for (const [k, t] of [['day', '☀️ 낮'], ['dusk', '🌇 해 질 무렵'], ['night', '🌙 밤']]) btn(t, 't-' + k, () => { sky.setTime(k); ui(); }); btn('🌨️ 눈', '', () => { snow.visible = !snow.visible; ui(); }).id = 'snow';
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null; canvas.addEventListener('pointerdown', (e) => { if (mode === 'walk') { drag = [e.pointerId, e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (!drag || drag[0] !== e.pointerId) return; st.cy -= (e.clientX - drag[1]) * 0.005; st.cp = Math.max(-0.12, Math.min(1.2, st.cp + (e.clientY - drag[2]) * 0.004)); drag = [e.pointerId, e.clientX, e.clientY]; });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = null; }); canvas.addEventListener('wheel', (e) => { if (mode === 'walk') { e.preventDefault(); st.dist = Math.max(3, Math.min(16, st.dist * Math.exp(e.deltaY * 0.001))); } }, { passive: false });
const fwd = $('fwd'); fwd.onpointerdown = (e) => { hold = true; fwd.setPointerCapture(e.pointerId); }; fwd.onpointerup = fwd.onpointercancel = () => { hold = false; }; fwd.oncontextmenu = (e) => e.preventDefault();

function blocked(x, z) {
  const n = nearRoad(x, z); if (z > shoreZ(x) - 4 && !(n && n.d < 4.6)) return true; if (Math.hypot(x, z) > 128 && !(n && n.d < 4.6)) return true;
  for (const b of world.boxes) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if (lx > b.x0 - 0.35 && lx < b.x1 + 0.35 && lz > b.z0 - 0.35 && lz < b.z1 + 0.35) return true; } return false;
}
const T = new THREE.Vector3(), W = new THREE.Vector3();
function step(dt) {
  if (mode === 'orbit') { orbit.update(); const y = walkY(cam.position.x, cam.position.z) + 1; if (cam.position.y < y) cam.position.y = y; }
  if (mode === 'walk') {
    const on = (...k) => k.some((c) => keys.has(c)) ? 1 : 0, f = Math.max(on('KeyW', 'ArrowUp'), hold ? 1 : 0) - on('KeyS', 'ArrowDown'), r = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
    if (f || r) { const l = Math.hypot(f, r), sx = Math.sin(st.cy), cx = Math.cos(st.cy), v = (5 * dt) / l, dx = (-sx * f + cx * r) * v, dz = (-cx * f - sx * r) * v; if (!blocked(st.x + dx, st.z)) st.x += dx; if (!blocked(st.x, st.z + dz)) st.z += dz; const a = Math.atan2(dx, dz); st.yaw += Math.atan2(Math.sin(a - st.yaw), Math.cos(a - st.yaw)) * Math.min(1, dt * 12); st.bob = (st.bob || 0) + dt * 11; } else st.bob = 0;
    const y = walkY(st.x, st.z); st.y = st.y === undefined ? y : st.y + (y - st.y) * Math.min(1, dt * 14); body.position.set(st.x, st.y + Math.abs(Math.sin(st.bob)) * 0.06, st.z); body.rotation.y = st.yaw;
    T.set(st.x, st.y + 1.25, st.z); W.set(Math.sin(st.cy) * Math.cos(st.cp), Math.sin(st.cp), Math.cos(st.cy) * Math.cos(st.cp)).multiplyScalar(st.dist).add(T); W.y = Math.max(W.y, walkY(W.x, W.z) + 0.5); cam.position.copy(W); cam.lookAt(T);
  }
  if (mode === 'drive') { dist += dt * 11; const p = along(dist), a = along(dist + 2.4), b = along(dist - 7.5), l = along(dist + 9); car.position.copy(p); car.rotation.set(Math.atan2(a.y - p.y, 2.4), Math.atan2(a.x - p.x, a.z - p.z) + Math.PI, 0, 'YXZ'); W.copy(b); W.y += 3.3; cam.position.lerp(W, dist < 0.5 ? 1 : Math.min(1, dt * 6)); cam.lookAt(l.x, l.y + 1.4, l.z); }
}
let last = 0, acc = 0, fr = 0; const stat = $('stat');
function loop(ms) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); acc += (ms - last) || 0; last = ms; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  if (canvas.width !== Math.floor(w * PR) || canvas.height !== Math.floor(h * PR)) { ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  if (world) { step(dt); if (club) { const p = clubNow(); club.tick(p.song, p.beat, { seed: p.seed, only, dt, t: ms / 1000, night: world.halo.visible ? world.halo.material.opacity : 0, px: PR * (h / 700), near: mode === 'walk' ? [{ x: st.x, z: st.z, r: 0.5 }] : [] }); music.tick(); } world.smoke.tick(ms / 1000, PR * (h / 700)); } sky.tick(dt, ms / 1000); snow.tick(ms / 1000, cam, PR * (h / 700)); ren.render(scene, cam);
  if (++fr && acc > 1000) { stat.textContent = `${Math.round((fr * 1000) / acc)}fps · 그리기 ${ren.info.render.calls}번 · 삼각형 ${(ren.info.render.triangles / 10000).toFixed(1)}만`; fr = 0; acc = 0; }
}
// 나눠 짓기: 한 화면에 한 조각씩 (?pair=1 = 부동산 집과 나란히 보기, comparePage.js)
if (q.get('pair')) import('./comparePage.js').then((m) => m.run({ scene, cam, orbit, ren, sun, snow, nav: $('nav') })); else { const job = buildWinterVillage(scene, null, new Map()), log = []; const next = () => { const t = performance.now(), r = job.next(); log.push([r.done ? '끝' : r.value, +(performance.now() - t).toFixed(1)]); if (!r.done) return requestAnimationFrame(next); world = r.value; world.bake(ren); sky.bind(world); $('load').hidden = true; let tri = 0, n = 0; world.root.traverse((o) => { if (o.isMesh) { const g = o.geometry; tri += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.count ?? 1); n++; } }); window.__village = { sky, log, tri: Math.round(tri), meshes: n, cam, orbit, st, ren, scene, setMode, setView, world, club, step, keys, music, now: clubNow, setBeat: (b, m = null) => { fixed = b; only = m; }, get mode() { return mode; }, drive: (d) => { dist = d; } }; }; next(); }
if (!q.get('pair')) setView(VIEWS[q.get('v')] ? q.get('v') : 'all'); requestAnimationFrame(loop);
