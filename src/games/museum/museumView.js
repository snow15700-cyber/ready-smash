// 🏛️ 역사관 안 (docs/dev/museum.md 5장) — 광장 3D는 쉬고(body.cover-on) 이 방만 따로 그림. 혼자 걷는 곳이라 소식(네트워크) 0건
// 시점·걷기 = 광장과 같게: WASD(화면 기준)·누르면 걸어감 · 끌어서 돌리기 · 휠(두 손가락) 가까이/멀리 · 전시물 가까이에서 E
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { camInvert } from '../../camPrefs.js';
import { BRIGHT, ROOMS, WAY } from './rooms.js';
import { roomWalk } from './roomWalk.js';
import { openOld } from './oldGame.js';

const SPEED = 3.4, KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }, SLOP = 8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);

/* o = { look 내 꾸미기, onOut() 나가는 문을 다 지남, light(켜기) 문 앞 빛 } */
export function createMuseum(o) {
  const el = document.createElement('div'); el.id = 'museum-cover';
  el.innerHTML = '<canvas></canvas><div class="mz-top"><small>역사관</small><b></b></div><button type="button" class="mz-out">광장으로</button><button type="button" class="npc-pin mz-pin"><kbd>E</kbd><span></span></button><div class="mz-cap"><b></b><p></p><small></small></div><p class="mz-help"></p>';
  const $ = (s) => el.querySelector(s), canvas = $('canvas'), pin = $('.mz-pin'), cap = $('.mz-cap'), help = $('.mz-help'), touch = matchMedia('(pointer: coarse)').matches;
  if (touch) $('kbd').remove(); help.textContent = touch ? '바닥을 누르면 걸어가요. 끌면 둘러봐요' : 'WASD로 걷고, 끌어서 둘러봐요';
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true }); let dpr = Math.min(devicePixelRatio, 1.75); ren.setPixelRatio(dpr); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 80); scene.background = new THREE.Color('#2a2438'); // 집 안과 같은 둘레 색
  const sun = new THREE.DirectionalLight('#ffe9c8', 1.35); sun.position.set(-4, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); const hemi = new THREE.HemisphereLight('#fff3e0', '#b9a58c', 1.35); scene.add(hemi, sun);
  let no = 0, R = null, room = null, W = null, hits = []; const made = new Map(); // 지금 방 번호 · 정보 · 모양 · 걷기 · 누르는 상자, made = 지어 둔 방(돌아가면 바로)
  const me = makeCharacter('#e0333c'); applyLook(me, o.look); me.setTag?.(null); scene.add(me.group);
  function open(n) { // 방 바꾸기 (빛 뒤에서)
    no = n; R = ROOMS[n][0]; if (room) room.group.visible = false; let m = made.get(n);
    if (!m) { m = { room: ROOMS[n][1]({ front: true }), W: roomWalk(R), hits: R.spots.map((s) => { const [a, b, c, d, e, f] = s.hit, q = new THREE.Mesh(new THREE.BoxGeometry(b - a, d - c, f - e), new THREE.MeshBasicMaterial()); q.position.set((a + b) / 2, (c + d) / 2, (e + f) / 2); q.userData.spot = s; q.updateMatrixWorld(); return q; }) }; made.set(n, m); scene.add(m.room.group); } // hits는 장면에 안 넣음(누르기 계산만)
    ({ room, W, hits } = m); room.group.visible = true; hemi.intensity = 1.35 * BRIGHT[n]; sun.intensity = 1.35 * (1 + (BRIGHT[n] - 1) * 0.6); $('.mz-top b').textContent = R.title; if (ren.shadowMap.enabled) ren.shadowMap.needsUpdate = true;
  }
  open(Math.max(0, Math.min(ROOMS.length - 1, o.room || 0)));

  const st = { x: WAY.left[0][0], z: WAY.left[0][1], yaw: -Math.PI / 2, path: [WAY.left[1]], then: null, auto: true }, C = { yaw: -1.05, pitch: 0.5, dist: 6.4 }, down = new Set(), ptrs = new Map();
  let going = false, near = null, focus = null, fk = 0, playing = false, dead = false, raf = 0, last = performance.now(), ph = 0, walked = 0, leaving = false, slow = 0, noteT = 0, hold = false;
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), ray = new THREE.Raycaster(), fpos = new THREE.Vector3(), flook = new THREE.Vector3(); let first = true;

  const setFocus = (s) => { focus = s; el.classList.toggle('look', !!s); if (s) { st.path = []; st.then = null; down.clear(); const c = s.cam; fpos.fromArray(c[0]); flook.fromArray(c[1]); $('.mz-cap b').textContent = s.t; $('.mz-cap p').textContent = s.d; $('.mz-cap small').textContent = touch ? '아무 데나 누르면 돌아가요' : 'E를 누르면 돌아가요'; } };
  const note = (t) => { help.textContent = t; help.classList.remove('off'); noteT = performance.now(); };
  function use(s) {
    if (leaving || playing || going) return; if (s.id === 'out') { leave(); return; }
    if (s.id === 'next') { go(no + 1); return; } if (s.id === 'prev') { go(no - 1); return; }
    if (s.id === 'old') { playing = true; down.clear(); st.path = []; openOld(s.old, () => { playing = false; last = performance.now(); }); return; }
    setFocus(s);
  }
  const goSpot = (s) => { if (Math.hypot(st.x - s.at[0], st.z - s.at[1]) < s.r) { use(s); return; } st.path = W.path([st.x, st.z], s.at); st.then = () => use(s); };
  const nearDoor = (x) => Math.hypot(st.x - x * 0.8, st.z - WAY.left[0][1]) < 2.2;
  async function go(n) { // 문을 지나 옆방으로: 걸어 나감 → 빛 → 새 방 → 걸어 들어옴
    if (going || leaving || !ROOMS[n]) return; going = true; setFocus(null); down.clear(); const on = n > no, out = on ? WAY.right : WAY.left, into = on ? WAY.left : WAY.right; st.then = null; st.auto = true; st.path = nearDoor(out[0][0]) ? [out[0]] : [];
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)); await wait(st.path.length ? 180 : 0); if (dead) return; o.light(true); await wait(340); if (dead) return;
    open(n); Object.assign(st, { x: into[0][0], z: into[0][1], yaw: on ? -Math.PI / 2 : Math.PI / 2, path: [], then: null, auto: true }); Object.assign(C, { yaw: on ? -1.05 : 1.05, pitch: 0.5 }); first = true; fk = 0; hold = true; await prep(); if (dead) return;
    hold = false; last = performance.now(); st.path = [into[1]]; going = false; o.light(false); note(R.title);
  }
  function leave() { if (leaving || going) return; leaving = true; setFocus(null); down.clear(); el.classList.add('leaving'); const a = R.spots.find((s) => s.id === 'out'); st.path = a && Math.hypot(st.x - a.at[0], st.z - a.at[1]) < 2.2 ? [(a.at[0] < 0 ? WAY.left : WAY.right)[0]] : []; st.auto = true; st.then = null; setTimeout(() => o.light(true), st.path.length ? 180 : 0); setTimeout(() => { if (!dead) o.onOut(); }, st.path.length ? 620 : 380); }

  /* 입력 */
  const key = (e) => {
    if (playing || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code];
    if (e.type === 'keyup') { if (k) { down.delete(k); e.stopImmediatePropagation(); } return; }
    if (k) { e.preventDefault(); e.stopImmediatePropagation(); if (leaving || going) return; if (focus) setFocus(null); if (!st.auto) down.add(k); }
    else if (e.code === 'KeyE') { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (focus) setFocus(null); else if (near && !going) use(near); }
    else if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (focus) setFocus(null); else leave(); }
  };
  const blur = () => down.clear();
  const ndc = (e) => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); };
  const pick = (e) => { ray.setFromCamera(ndc(e), cam); const h = ray.intersectObjects(hits, false)[0]; if (h) return { s: h.object.userData.spot }; const t = -ray.ray.origin.y / ray.ray.direction.y; if (!(t > 0)) return null; v.copy(ray.ray.origin).addScaledVector(ray.ray.direction, t); return Math.abs(v.x) < R.half[0] + 0.3 && Math.abs(v.z) < R.half[1] + 0.3 ? { p: [v.x, v.z] } : null; };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, drag: ptrs.size > 0 || e.button !== 0 }); });
  el.addEventListener('contextmenu', (e) => e.preventDefault()); // 오른쪽 단추 = 화면 돌리기만 (광장과 같게, 브라우저 메뉴 안 뜸)
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) { if (!touch) canvas.style.cursor = focus || pick(e)?.s ? 'pointer' : ''; return; }
    if (ptrs.size === 2) { const q = [...ptrs.values()].find((k) => k !== p), a = Math.hypot(p.x - q.x, p.y - q.y), b = Math.hypot(e.clientX - q.x, e.clientY - q.y); C.dist = clamp((C.dist * a) / Math.max(20, b), 2.6, 9.5); p.drag = q.drag = true; }
    else { if (!p.drag && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > SLOP) p.drag = true; if (p.drag && !focus) { const inv = camInvert(); C.yaw += (e.clientX - p.x) * 0.006 * (inv.x ? -1 : 1); C.pitch = clamp(C.pitch - (e.clientY - p.y) * 0.004 * (inv.y ? -1 : 1), 0.12, 1.25); } }
    p.x = e.clientX; p.y = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => { const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); if (!p || p.drag || leaving || playing || st.auto) return; if (focus) { setFocus(null); return; } const h = pick(e); if (h?.s) goSpot(h.s); else if (h) { st.path = W.path([st.x, st.z], h.p); st.then = null; } });
  canvas.addEventListener('pointercancel', (e) => ptrs.delete(e.pointerId));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); C.dist = clamp(C.dist * Math.exp(e.deltaY * 0.0011), 2.6, 9.5); }, { passive: false });
  addEventListener('keydown', key, true); addEventListener('keyup', key, true); addEventListener('blur', blur);
  pin.onclick = () => near && use(near); $('.mz-out').onclick = leave;

  function step(dt) {
    let mv = false, want = st.yaw; const s = SPEED * dt, fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
    const f = (down.has('f') ? 1 : 0) - (down.has('b') ? 1 : 0), r = (down.has('r') ? 1 : 0) - (down.has('l') ? 1 : 0);
    if ((f || r) && !st.auto) {
      st.path = []; st.then = null; const n = Math.hypot(f, r), a = Math.atan2((fx * f - fz * r) / n, (fz * f + fx * r) / n);
      for (const d of [0, 0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(d), nx = st.x + Math.sin(a + d) * s * c, nz = st.z + Math.cos(a + d) * s * c; if (W.free(nx, nz)) { st.x = nx; st.z = nz; mv = true; break; } } // 막히면 벽을 따라 미끄러짐
      want = a + Math.PI;
    } else if (st.path.length) {
      let left = s; mv = true;
      while (left > 0 && st.path.length) { const [x, z] = st.path[0], dx = x - st.x, dz = z - st.z, d = Math.hypot(dx, dz); if (d > 0.01) want = Math.atan2(-dx, -dz); if (d <= left) { st.x = x; st.z = z; left -= d; st.path.shift(); } else { st.x += (dx / d) * left; st.z += (dz / d) * left; left = 0; } }
      if (!st.path.length) { if (!leaving && !going) st.auto = false; const t = st.then; st.then = null; t?.(); }
    }
    if (mv) walked += s; st.yaw = turn(st.yaw, want, 1 - Math.exp(-dt * 14)); ph += dt * 11 * (mv ? 1 : 0); const k = (step.k = (step.k || 0) + ((mv ? 1 : 0) - (step.k || 0)) * (1 - Math.exp(-dt * 12)));
    me.group.position.set(st.x, 0.02, st.z); me.group.rotation.y = st.yaw; me.body.position.y = k * Math.abs(Math.sin(ph)) * 0.07; me.body.rotation.x = -0.13 * k; me.body.rotation.z = k * Math.sin(ph) * 0.05; me.hands?.sway?.(performance.now() / 1000, k, ph);
  }
  function camera(dt) {
    fk = clamp(fk + (focus ? dt : -dt) / 0.55, 0, 1); const k = ss(fk), h = Math.cos(C.pitch) * C.dist, a = 1 - Math.exp(-dt * 10);
    v.set(st.x + Math.sin(C.yaw) * h, 1.0 + Math.sin(C.pitch) * C.dist, st.z + Math.cos(C.yaw) * h); w.set(st.x, 1.05, st.z); if (first) { eye.copy(v); aim.copy(w); first = false; } else { eye.lerp(v, a); aim.lerp(w, a); }
    const wide = clamp(1.5 / cam.aspect, 1, 2.1), fov = (cam.aspect < 1 ? 62 : 50) * (1 - k) + (Math.atan(Math.tan(0.436) * wide) * 360 / Math.PI) * k; // 세로 화면이면 전시물을 볼 때 더 넓게 (물러나면 자동차가 가림)
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.position.copy(eye).lerp(fpos, k); w.copy(aim).lerp(flook, k); cam.lookAt(w); me.group.visible = k < 0.45;
    for (const [g, x, z, nx, nz] of room.walls) g.visible = (cam.position.x - x) * nx + (cam.position.z - z) * nz > 0.12; // 카메라가 벽 밖이면 그 벽은 안 그림
  }
  function ui(now) {
    near = null; if (!focus && !leaving && !going && !st.auto) { let bd = 1e9; for (const s of R.spots) { const d = Math.hypot(st.x - s.at[0], st.z - s.at[1]); if (d < s.r && d < bd) { bd = d; near = s; } } }
    pin.classList.toggle('on', !!near); if (near) { const t = pin.querySelector('span'); if (t.textContent !== near.act) t.textContent = near.act; v.fromArray(near.pin).project(cam); const ok = v.z < 1, W0 = pin.offsetWidth; pin.style.transform = `translate(${clamp((ok ? v.x * 0.5 + 0.5 : 0.5) * innerWidth - W0 / 2, 16, innerWidth - W0 - 16).toFixed(1)}px, ${clamp((ok ? 0.5 - v.y * 0.5 : 0.6) * innerHeight, 110, innerHeight - 190).toFixed(1)}px)`; }
    if (noteT ? now - noteT > 2600 : walked > 3) { help.classList.add('off'); }
  }
  function size() { const W0 = innerWidth, H0 = innerHeight; ren.setSize(W0, H0, false); cam.aspect = W0 / H0; cam.fov = cam.aspect < 1 ? 62 : 50; cam.updateProjectionMatrix(); el.style.setProperty('--s', clamp(Math.min(W0 / 1600, H0 / 900), 0.62, 1.4).toFixed(3)); pin.style.setProperty('--s', clamp(Math.min(W0 / 1600, H0 / 900), 0.72, 1.4).toFixed(3)); }
  addEventListener('resize', size); size();
  function draw(now) {
    raf = requestAnimationFrame(draw); const ms = now - last; last = now; if (playing || hold) return; const dt = clamp(ms / 1000, 0, 0.1);
    step(dt); camera(dt); ui(now); room.tick(now / 1000); me.tickOutfit?.(now / 1000, dt); ren.render(scene, cam);
    slow = ms > 34 && ms < 500 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 45 && dpr > 1) { slow = 0; dpr = 1; ren.setPixelRatio(1); size(); } else if (slow > 45 && ren.shadowMap.autoUpdate) { slow = 0; ren.shadowMap.autoUpdate = false; } // 느린 PC: 선명도 → 그림자 순서로 줄임
  }
  async function prep() { step(0); camera(0); try { await Promise.race([ren.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 2500))]); } catch { /* 그냥 그림 */ } if (!dead) ren.render(scene, cam); }
  return {
    el, st, C, get near() { return near?.id || null; }, get focus() { return focus?.id || null; }, use: (id) => use(R.spots.find((s) => s.id === id)), goTo: (id) => goSpot(R.spots.find((s) => s.id === id)), go, get room() { return no; }, get R() { return R; }, get W() { return W; }, leave, info: () => ({ calls: ren.info.render.calls, tris: ren.info.render.triangles }),
    // 빛 뒤에서 미리: 셰이더 준비 → 첫 장
    ready: prep,
    start() { last = performance.now(); raf = requestAnimationFrame(draw); },
    dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); removeEventListener('keydown', key, true); removeEventListener('keyup', key, true); removeEventListener('blur', blur); removeEventListener('resize', size); document.querySelector('.og button')?.click(); ren.dispose(); ren.forceContextLoss(); el.remove(); },
  };
}
