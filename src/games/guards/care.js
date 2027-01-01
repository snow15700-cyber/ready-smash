// 🦺 차로 사람을 치면 주차 담당이 와서 한마디 (docs/dev/guards.md 3·4장) — 내 화면에만, 벌 없음, 걷기·운전을 안 막음
//  🅿️ 이상한 곳에 세우면: 차를 둘러보고 와서 한마디 + [옮겨 주세요]·[제가 뺄게요], 대답 없이 가면 앞 유리에 쪽지. 잘 세우면 하루 한 번 칭찬. 판정 = park.js
//  친 사람: 호루라기 '삑' → 차를 세우거나 내리면 종종걸음으로 와서 한마디 · 치인 사람: 와서 "괜찮아요?" 하고 눈을 털어 줌. 누가 쳤나 = island/plazaRide.js가 hit()을 부름
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { playUI, playWhistle } from '../../audio.js';
import { bubble } from '../../crowd.js';
import { addon, addons, plazaApi } from '../../ui/plazaAddons.js';
import { hud } from '../../ui/hud.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { snowFight } from '../../xmas/snowball.js';
import { inGame } from '../stealth/plazaStealth.js';
import { loadSays, sayLine } from '../stealth/sound.js';
import { talking } from '../stealth/talk.js';
import { around, judge, spotBy } from './park.js';
import { HURT, MOVE, PARKED, SORRY } from './people.js';

const { hypot, atan2, sin, cos, min, exp, PI } = Math, FAST = new URLSearchParams(location.search).get('guard') === 'fast'; // 🧪 ?guard=fast = 쉬는 시간·하루 횟수 없이 (시험용)
// ⚙️ wait = 치고 나서 이만큼(초) 안에 세워야 옴 · rest = 한마디 사이 쉬는 초 · day = 하루에 친 사람에게 하는 한마디 수 · run·walk = 오고 가는 빠르기 m/s · say = 한 줄 보이는 초 · up = 치인 뒤 일어날 때까지 초 · left = 내려서 이만큼 그대로면 봄 · answer = 대답을 기다리는 초 · away = 이만큼 멀어지면 대답 없이 간 것 m
export const CARE = { wait: 60, rest: FAST ? 0 : 180, day: FAST ? 1e9 : 5, run: 4.4, walk: 1.5, say: 3, up: 1.7, give: 20, left: FAST ? 3 : 8, answer: 12, away: 6 };
const KEY = 'smash-guard-day', today = () => new Date().toDateString(), len = (P, a) => P.reduce((s, q, i) => s + hypot(q[0] - (P[i - 1] || a)[0], q[1] - (P[i - 1] || a)[1]), 0);
const wrap = (a) => atan2(sin(a), cos(a));
let day = null; const count = () => { if (day?.d !== today()) { try { day = JSON.parse(localStorage.getItem(KEY)); } catch { day = null; } if (day?.d !== today() || !(day.n >= 0)) day = { d: today(), n: 0 }; } return day; };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(day)); } catch { /* 저장 못 해도 계속 */ } };

const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.1);
function seen(x, z) { // 지금 화면에 보이는 자리인가 (보이는 데서 갑자기 나타나거나 사라지지 않게)
  const cam = world.camera; fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); ball.center.set(x, PLAZA.heightAt(x, z) + 0.8, z); plazaApi.view.root.localToWorld(ball.center); return fr.intersectsSphere(ball);
}
const calm = () => !inGame() && !talking() && !plazaApi.busy?.() && !plazaApi.seat?.() && !plazaApi.pending?.() && !plazaApi.inBubble?.() && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !document.querySelector('.howto-pop:not(.hidden)') && !addons().some((a) => a.id !== 'iride' && (a.takesOver?.() || a.seated?.()));

/* c = 주차 담당 (plazaGuards.js의 men 하나). tick()이 true면 여기서 움직이는 중 */
export function createCare(c) {
  let spot = null, ask = null, note = null; // 🅿️ 세워 둔 자리 { x, z, t, done } · 대답 단추 · 앞 유리 쪽지
  let owe = null, job = null, bub = null, still = 0, last = { did: -1e9, hurt: -1e9 }, blew = -9, hurtN = 0; // owe = 가야 할 일 { kind, from, until } · job = 가는 중·말하는 중·돌아가는 중
  const now = () => performance.now() / 1000, car = () => addon('iride')?.mine?.() || null, left = () => addon('iride')?.parked?.() || null;
  const way = (to) => { const P = PLAZA.nav.plan([c.x, c.z], to), b = left(); return b ? around(b, [c.x, c.z], P) : P; }; // 세워 둔 차는 돌아서
  const hush = () => { sayLine(''); if (bub) bub.visible = false; c.idle = ''; c.rush = false; ask?.show(false); };
  function home() { hush(); job = null; c.x = c.who.beat[0][0]; c.z = c.who.beat[0][1]; c.i = 1; c.dir = 1; c.rest = 0; c.speed = 0; }
  function cancel() { owe = null; if (job) home(); }
  /* kind: 'did' = 내가 직접 몰다가 사람을 침 · 'hurt' = 내가 치임 */
  function hit(kind) {
    const t = now(); if (kind === 'did' && t - blew > 2) { blew = t; playWhistle(0.8); }
    if (job || t - last[kind] < CARE.rest || (kind === 'did' && count().n >= CARE.day)) return; if (!owe || owe.kind !== 'hurt') owe = { kind, from: kind === 'hurt' ? t + CARE.up : t + 0.6, until: t + (kind === 'hurt' ? 10 : CARE.wait) };
  }
  const goal = (p, m) => { if (job ? job.car : owe?.car) return (job || owe).loop[0]; if (!m) return p; const s = sin(m.yaw), k = cos(m.yaw), w = m.half + 0.95; return [m.x - k * w - s * 0.5, m.z + s * w - k * 0.5]; }; // 차 안이면 운전석(왼쪽) 창 옆
  function start(p, m) {
    const nav = PLAZA.nav, G = goal(p, m), here = [c.x, c.z]; let path = null; if (!nav) return false;
    if (hypot(here[0] - G[0], here[1] - G[1]) < (c.man?.group.visible && seen(...here) ? 40 : 14)) path = way(G); // 보이거나 가까우면 그 자리에서 걸어옴
    else { // 안 보이는 가까운 곳에서 나타남 (카메라 뒤쪽부터)
      const d = world.camera.getWorldDirection(new THREE.Vector3()), back = atan2(-d.x, -d.z); let tries = 0;
      out: for (const r of [11, 14, 8]) for (let i = 0; i < 12; i++) {
        const a = back + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (PI / 6), x = G[0] + sin(a) * r, z = G[1] + cos(a) * r; if (nav.solid(x, z) || seen(x, z)) continue;
        const P = nav.plan([x, z], G); if (len(P, [x, z]) < 24) { c.x = x; c.z = z; path = way(G); break out; } if (++tries > 7) break out;
      }
    }
    if (!path) return false; job = { kind: owe.kind, car: owe.car, loop: owe.loop, st: 'run', path, k: 0, t: 0, G, lines: linesOf(owe.kind, owe.car), i: -1, next: 0, puff: 0 }; loadSays(job.car ? [...job.lines, MOVE.yes, MOVE.no, MOVE.gone] : job.lines); owe = null; return true; // 🎙️ 오는 동안 목소리를 받아 둠
  }
  const linesOf = (kind, car) => { if (car) return PARKED[kind]; if (kind === 'hurt') return HURT[hurtN++ % HURT.length]; const n = count().n; return n < 2 ? SORRY[n] : SORRY[2 + ((n - 2) % (SORRY.length - 2))]; };
  function step(dt, v) { // 길 따라 한 걸음. 다 가면 true
    const q = job.path[job.k]; c.speed = 0; if (!q) return true; const dx = q[0] - c.x, dz = q[1] - c.z, l = hypot(dx, dz), s = min(l, v * dt); if (l > 1e-4) { c.x += (dx / l) * s; c.z += (dz / l) * s; c.speed = v; c.aim = atan2(-dx, -dz); } if (l - s < 0.05) job.k++; return job.k >= job.path.length;
  }
  function say(t) {
    const text = job.lines[++job.i]; if (text == null) return false; tell(text, t); return true;
  }
  function tell(text, t) {
    if (!bub) { bub = bubble(); bub.scale.multiplyScalar(1.7); bub.position.y = 1.66; bub.userData.noBake = true; }
    if (bub.parent !== c.man.group) c.man.group.add(bub); bub.draw(text); bub.visible = true; sayLine(text); job.next = t + Math.max(CARE.say, 0.8 + text.length * 0.15); // 말이 끝날 때까지
  }
  function arrive(t) {
    job.st = 'talk'; c.rush = false; c.speed = 0; last[job.car ? 'did' : job.kind] = t;
    if (job.car) { c.idle = 'soothe'; if (job.kind === 'neat') count().p = 1; else count().n++; keep(); say(t); return; }
    if (job.kind === 'hurt') c.idle = 'dust'; else { count().n++; keep(); c.idle = 'soothe'; } say(t);
  }
  /* p = 내 자리(차에 탔으면 차) */
  function tick(dt, p) {
    const t = now(), m = car(); still = m && Math.abs(m.v) < 0.4 ? still + dt : 0;
    watch(t, p, dt); if (owe && (t > owe.until || (owe.car && !left()))) owe = null;
    if (owe && !job && t > owe.from && (owe.kind === 'hurt' || owe.car ? !m : !m || still > 0.7) && calm() && !start(p, m)) owe.from = t + 2; // 갈 길이 없으면 조금 뒤 다시
    if (!job) return false; if (!calm()) { cancel(); return false; }
    job.t += dt; c.t += dt; let yaw = c.yaw; const far = hypot(p[0] - c.x, p[1] - c.z);
    if (job.car && !left() && job.st !== 'back') { const m0 = job.st === 'talk'; leave(); if (m0) { tell(MOVE.gone, t); job.bye = t + 2; } }
    if (job.car && job.st !== 'back') { const q = parkStep(dt, p, t, far); if (q == null) return !!job; yaw = q; }
    else if (job.st === 'run') {
      c.rush = true; const G = goal(p, m); if (hypot(G[0] - job.G[0], G[1] - job.G[1]) > 0.8 && job.t > (job.re || 0)) { job.re = job.t + 0.5; job.G = G; job.path = PLAZA.nav.plan([c.x, c.z], G); job.k = 0; }
      if (job.t > CARE.give || far > 45 || (m && Math.abs(m.v) > 3)) leave(); // 다시 달려가 버리면 그냥 돌아감
      else if ((!m && far < 1.3) || step(dt, CARE.run)) { if (c.man) arrive(t); } else yaw = c.aim;
    } else if (job.st === 'talk') {
      yaw = atan2(c.x - p[0], c.z - p[1]);
      if (c.idle === 'dust' && far < 2.2 && t > job.puff) { job.puff = t + 0.45; snowFight.puff?.(p[0] + (Math.random() - 0.5) * 0.3, PLAZA.heightAt(p[0], p[1]) + 0.55 + Math.random() * 0.4, p[1], 5); }
      if (t > job.next) { if (job.i >= 0) c.idle = job.kind === 'hurt' ? 'soothe' : c.idle; if (!say(t)) leave(); }
    } else {
      if (bub?.visible && t > job.bye) bub.visible = false; if (far > 6 && !seen(c.x, c.z)) { home(); return false; } // 안 보이면 바로 제자리로
      if (step(dt, CARE.walk)) { hush(); job = null; c.i = 1; c.dir = 1; c.speed = 0; return false; } yaw = c.aim;
    }
    c.yaw += wrap(yaw - c.yaw) * (1 - exp(-dt * 9)); return true;
  }
  function leave() { hush(); job.st = 'back'; job.path = way(c.who.beat[0]); job.k = 0; }
  /* 🅿️ 세워 둔 차를 지켜봄: 내려서 그대로 두면 할 일로 적음 */
  function watch(t, p, dt) {
    const b = left(); if (note && !b) { if (car()) hud.toast(MOVE.note, 3600); note.removeFromParent(); note = null; } // 다시 타면 쪽지를 읽음
    if (!b) { spot = null; return; } if (!spot || hypot(spot.x - b.x, spot.z - b.z) > 0.3) spot = { x: b.x, z: b.z, t: 0, done: false };
    if (spot.done || owe || job || !calm()) return; if ((spot.t += dt) < CARE.left) return;
    const kind = judge(b.x, b.z, b.yaw), d = count(), far = hypot(p[0] - b.x, p[1] - b.z); if (!kind || (kind === 'neat' ? d.p && !FAST : d.n >= CARE.day)) { spot.done = true; return; }
    if (t - last.did < CARE.rest) return; if (far > 26) { if (!seen(b.x, b.z)) { spot.done = true; if (kind !== 'neat') { last.did = t; d.n++; keep(); pinNote(b); } } return; } // 벌써 멀리 감: 안 보일 때 쪽지만
    const L = p[0] * cos(b.yaw) - p[1] * sin(b.yaw) > b.x * cos(b.yaw) - b.z * sin(b.yaw) ? 1 : -1, w = b.half + 0.75, n = b.nose + 0.75, N = PLAZA.nav, all = [[-L * w, 0], [-L * w, n], [L * w, n], [L * w, 0]].map(([s, a]) => spotBy(b, s, a)); // 건너편 → 앞 → 내 쪽
    const ok = [...all.slice().reverse(), spotBy(b, 0, n), spotBy(b, 0, -n)].filter((q) => !N.solid(...q)); if (!ok.length) { spot.done = true; return; }
    owe = { kind, car: true, loop: ok.length === 6 ? all : [ok[0]], from: t, until: t + 30 };
  }
  const facing = () => { const b = left(); return atan2(c.x - b.x, c.z - b.z); }, go = (st, to) => { c.idle = ''; job.st = st; job.t = job.k = job.wait = 0; job.path = way(to); };
  function parkStep(dt, p, t, far) { // 볼 쪽(yaw)을 돌려줌 · null = 일이 끝남
    const b = left(), d = hypot(p[0] - b.x, p[1] - b.z);
    if (job.st === 'run') {
      c.rush = true; if (job.t > CARE.give || far > 45) { leave(); return c.yaw; } if (!step(dt, CARE.run)) return c.aim; if (!c.man) return c.yaw;
      c.rush = false; spot.done = true; job.st = 'look'; job.path = job.loop.slice(1); job.k = job.t = 0; job.wait = 0.9;
    }
    if (job.st === 'look') { // 이마에 손을 얹고 한 바퀴 둘러봄
      if (far < 1.25) { arrive(t); return c.yaw; } if (job.wait > 0) { job.wait -= dt; c.idle = 'view'; c.speed = 0; return facing(); } c.idle = '';
      if (job.k < job.path.length) { const k = job.k; step(dt, 2); if (job.k !== k && job.k === 2) job.wait = 0.9; return c.aim; }
      if (d > 14) { if (job.kind === 'neat') leave(); else go('note', job.loop.at(-1)); return c.yaw; } go('come', p); job.G = [...p];
    }
    if (job.st === 'come') {
      if (far < 1.5) { arrive(t); return c.yaw; } if (job.t > 9 || d > 14) { if (job.kind === 'neat') leave(); else go('note', job.loop.at(-1)); return c.yaw; }
      if (hypot(p[0] - job.G[0], p[1] - job.G[1]) > 0.8 && t > (job.re || 0)) { job.re = t + 0.5; job.G = [...p]; job.path = way(p); job.k = 0; } step(dt, 2.6); return c.aim;
    }
    if (job.st === 'talk') {
      if (job.kind === 'neat') { if (t > job.next) leave(); return atan2(c.x - p[0], c.z - p[1]); }
      (ask ||= makeAsk(answer)).show(true, c, p); if (far > CARE.away) { hush(); go('note', job.loop.at(-1)); return c.yaw; }
      if (t > job.next && job.i < job.lines.length - 1) say(t); else if (t > job.next + CARE.answer) { hush(); go('note', job.loop.at(-1)); } return atan2(c.x - p[0], c.z - p[1]);
    }
    if (!step(dt, job.st === 'tow' ? 2.6 : CARE.walk) && job.t < 15) return c.aim; c.speed = 0; if (bub?.visible && t > job.next) bub.visible = false;
    if (job.st === 'tow') { // 옮겨 줌: 눈가루 속에 차와 함께 사라짐
      if (t < job.next - 0.6) return facing(); for (let i = 0; i < 6; i++) snowFight.puff?.(b.x + (Math.random() - 0.5) * 1.4, PLAZA.heightAt(b.x, b.z) + 0.4 + Math.random() * 0.6, b.z + (Math.random() - 0.5) * 1.4, 8);
      playUI('clunk'); addon('iride').stow(); hud.toast(MOVE.done, 2600); home(); return null;
    }
    if ((job.wait += dt) < 0.8) { c.idle = 'dust'; return facing(); } pinNote(b); leave(); return c.yaw; // 쪽지
  }
  function answer(yes) { if (job?.st !== 'talk' || !job.car || job.kind === 'neat') return; const t = now(); hush(); playUI('click'); if (yes) go('tow', job.loop.at(-1)); else { leave(); job.bye = t + 2.4; } tell(yes ? MOVE.yes : MOVE.no, t); }
  function pinNote(b) { // 앞 유리에 종이 한 장 (차에 붙여서 같이 움직이고 같이 숨음)
    note?.removeFromParent(); const root = plazaApi.view.root, ray = new THREE.Raycaster(), P = new THREE.Vector3(), N = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0); let hit = null; b.body.updateWorldMatrix(true, true);
    for (let a = 0.8; a > -0.1; a -= 0.06) { const [x, z] = spotBy(b, 0.18, b.nose * a); root.localToWorld(P.set(x, PLAZA.heightAt(x, z) + 4, z)); ray.set(P, down); const h = ray.intersectObject(b.body, true).find((q) => q.face && q.object.visible); if (!h) continue; N.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (N.y > 0.2 && N.y < 0.9) { hit = h; break; } if (!hit && N.y >= 0.9) hit = h; }
    if (!hit) return; N.copy(hit.face.normal).transformDirection(hit.object.matrixWorld); note = noteMesh(); note.position.copy(hit.point).addScaledVector(N, 0.02); note.up.set(-sin(b.yaw), 0, -cos(b.yaw)).negate(); note.lookAt(P.copy(note.position).add(N)); world.scene.add(note); b.body.attach(note);
  }
  return { hit, tick, cancel, get job() { return job; }, get owe() { return owe; }, get asking() { return !!ask?.on; }, get note() { return note; }, answer };
}

let paper = null;
function noteMesh() { // 크림색 종이 + 글 줄 세 개
  if (!paper) { const k = document.createElement('canvas'); k.width = 96; k.height = 72; const g = k.getContext('2d'); g.fillStyle = '#fff3d8'; g.fillRect(0, 0, 96, 72); g.fillStyle = '#3a2c3f'; for (const [y, w] of [[16, 66], [32, 72], [48, 40]]) g.fillRect(12, y, w, 5); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; paper = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, color: 0xd8d2cc })); paper.userData.noBake = true; }
  return paper.clone();
}
/* 대답 단추 둘 (경비원 옆 글자, E·R). 화면도 걷기도 안 잡음 */
function makeAsk(pick) {
  const el = document.createElement('div'), v = new THREE.Vector3(); el.id = 'guard-ask'; el.style.cssText = 'position:fixed;left:0;top:0;z-index:4;display:none;flex-direction:column;gap:10px'; document.body.append(el);
  MOVE.ask.forEach((t, i) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin on', innerHTML: `${IS_MOBILE ? '' : `<kbd>${'ER'[i]}</kbd>`}<span>${t}</span>` }); b.style.position = 'static'; b.onclick = () => { b.blur(); pick(!i); }; el.append(b); });
  const o = { on: false, show(on, c) {
    if (on !== o.on) { o.on = on; el.style.display = on ? 'flex' : 'none'; } if (!on) return;
    const s = Math.max(0.62, min(1.4, innerWidth / 1600, innerHeight / 900)); el.style.setProperty('--s', s.toFixed(3)); v.set(c.x, PLAZA.heightAt(c.x, c.z) + 0.95, c.z); plazaApi.view.root.localToWorld(v).project(world.camera);
    const ok = v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95, x = ok ? (v.x * 0.5 + 0.5) * innerWidth + 50 * s : (innerWidth - el.offsetWidth) / 2, y = ok ? (0.5 - v.y * 0.5) * innerHeight : innerHeight * 0.6; el.style.transform = `translate(${Math.max(16, min(innerWidth - el.offsetWidth - 16, x)).toFixed(1)}px, ${Math.max(110 * s, min(innerHeight - 220 * s, y)).toFixed(1)}px)`;
  } };
  addEventListener('keydown', (e) => { if (!o.on || (e.code !== 'KeyE' && e.code !== 'KeyR') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable))) return; e.preventDefault(); e.stopPropagation(); pick(e.code === 'KeyE'); }, true);
  return o;
}
