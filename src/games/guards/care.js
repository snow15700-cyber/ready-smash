// 🦺 차로 사람을 치면 주차 담당이 와서 한마디 (docs/dev/guards.md 3·4장) — 내 화면에만, 벌 없음, 걷기·운전을 안 막음
//  친 사람: 호루라기 '삑' → 차를 세우거나 내리면 종종걸음으로 와서 한마디 · 치인 사람: 와서 "괜찮아요?" 하고 눈을 털어 줌. 누가 쳤나 = island/plazaRide.js가 hit()을 부름
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { playWhistle } from '../../audio.js';
import { bubble } from '../../crowd.js';
import { addon, addons, plazaApi } from '../../ui/plazaAddons.js';
import { world } from '../../ui/state.js';
import { snowFight } from '../../xmas/snowball.js';
import { inGame } from '../stealth/plazaStealth.js';
import { talking } from '../stealth/talk.js';
import { HURT, SORRY } from './people.js';

const { hypot, atan2, sin, cos, min, exp, PI } = Math, FAST = new URLSearchParams(location.search).get('guard') === 'fast'; // 🧪 ?guard=fast = 쉬는 시간·하루 횟수 없이 (시험용)
// ⚙️ wait = 치고 나서 이만큼(초) 안에 세워야 옴 · rest = 한마디 사이 쉬는 초 · day = 하루에 친 사람에게 하는 한마디 수 · run·walk = 오고 가는 빠르기 m/s · say = 한 줄 보이는 초 · up = 치인 뒤 일어날 때까지 초
export const CARE = { wait: 60, rest: FAST ? 0 : 180, day: FAST ? 1e9 : 5, run: 4.4, walk: 1.5, say: 3, up: 1.7, give: 20 };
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
  let owe = null, job = null, bub = null, still = 0, last = { did: -1e9, hurt: -1e9 }, blew = -9, hurtN = 0; // owe = 가야 할 일 { kind, from, until } · job = 가는 중·말하는 중·돌아가는 중
  const now = () => performance.now() / 1000, car = () => addon('iride')?.mine?.() || null;
  const hush = () => { if (bub) bub.visible = false; c.idle = ''; c.rush = false; };
  function home() { hush(); job = null; c.x = c.who.beat[0][0]; c.z = c.who.beat[0][1]; c.i = 1; c.dir = 1; c.rest = 0; c.speed = 0; }
  function cancel() { owe = null; if (job) home(); }
  /* kind: 'did' = 내가 직접 몰다가 사람을 침 · 'hurt' = 내가 치임 */
  function hit(kind) {
    const t = now(); if (kind === 'did' && t - blew > 2) { blew = t; playWhistle(0.8); }
    if (job || t - last[kind] < CARE.rest || (kind === 'did' && count().n >= CARE.day)) return; if (!owe || owe.kind !== 'hurt') owe = { kind, from: kind === 'hurt' ? t + CARE.up : t + 0.6, until: t + (kind === 'hurt' ? 10 : CARE.wait) };
  }
  const goal = (p, m) => { if (!m) return p; const s = sin(m.yaw), k = cos(m.yaw), w = m.half + 0.95; return [m.x - k * w - s * 0.5, m.z + s * w - k * 0.5]; }; // 차 안이면 운전석(왼쪽) 창 옆
  function start(p, m) {
    const nav = PLAZA.nav, G = goal(p, m), here = [c.x, c.z]; let path = null; if (!nav) return false;
    if (hypot(here[0] - G[0], here[1] - G[1]) < (c.man?.group.visible && seen(...here) ? 40 : 14)) path = nav.plan(here, G); // 보이거나 가까우면 그 자리에서 걸어옴
    else { // 안 보이는 가까운 곳에서 나타남 (카메라 뒤쪽부터)
      const d = world.camera.getWorldDirection(new THREE.Vector3()), back = atan2(-d.x, -d.z); let tries = 0;
      out: for (const r of [11, 14, 8]) for (let i = 0; i < 12; i++) {
        const a = back + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (PI / 6), x = p[0] + sin(a) * r, z = p[1] + cos(a) * r; if (nav.solid(x, z) || seen(x, z)) continue;
        const P = nav.plan([x, z], G); if (len(P, [x, z]) < 24) { path = P; c.x = x; c.z = z; break out; } if (++tries > 7) break out;
      }
    }
    if (!path) return false; job = { kind: owe.kind, st: 'run', path, k: 0, t: 0, G, lines: null, i: -1, next: 0, puff: 0 }; owe = null; return true;
  }
  function step(dt, v) { // 길 따라 한 걸음. 다 가면 true
    const q = job.path[job.k]; c.speed = 0; if (!q) return true; const dx = q[0] - c.x, dz = q[1] - c.z, l = hypot(dx, dz), s = min(l, v * dt); if (l > 1e-4) { c.x += (dx / l) * s; c.z += (dz / l) * s; c.speed = v; c.aim = atan2(-dx, -dz); } if (l - s < 0.05) job.k++; return job.k >= job.path.length;
  }
  function say(t) {
    const text = job.lines[++job.i]; if (text == null) return false; if (!bub) { bub = bubble(); bub.scale.multiplyScalar(1.7); bub.position.y = 1.66; bub.userData.noBake = true; }
    if (bub.parent !== c.man.group) c.man.group.add(bub); bub.draw(text); bub.visible = true; job.next = t + CARE.say; return true;
  }
  function arrive(t) {
    job.st = 'talk'; c.rush = false; c.speed = 0; last[job.kind] = t;
    if (job.kind === 'hurt') { job.lines = HURT[hurtN++ % HURT.length]; c.idle = 'dust'; } else { const n = count().n++; keep(); job.lines = n < 2 ? SORRY[n] : SORRY[2 + ((n - 2) % (SORRY.length - 2))]; c.idle = 'soothe'; } say(t);
  }
  /* p = 내 자리(차에 탔으면 차) */
  function tick(dt, p) {
    const t = now(), m = car(); still = m && Math.abs(m.v) < 0.4 ? still + dt : 0;
    if (owe && t > owe.until) owe = null;
    if (owe && !job && t > owe.from && (owe.kind === 'hurt' ? !m : !m || still > 0.7) && calm() && !start(p, m)) owe.from = t + 2; // 갈 길이 없으면 조금 뒤 다시
    if (!job) return false; if (!calm()) { cancel(); return false; }
    job.t += dt; c.t += dt; let yaw = c.yaw; const far = hypot(p[0] - c.x, p[1] - c.z);
    if (job.st === 'run') {
      c.rush = true; const G = goal(p, m); if (hypot(G[0] - job.G[0], G[1] - job.G[1]) > 0.8 && job.t > (job.re || 0)) { job.re = job.t + 0.5; job.G = G; job.path = PLAZA.nav.plan([c.x, c.z], G); job.k = 0; }
      if (job.t > CARE.give || far > 45 || (m && Math.abs(m.v) > 3)) leave(); // 다시 달려가 버리면 그냥 돌아감
      else if ((!m && far < 1.3) || step(dt, CARE.run)) { if (c.man) arrive(t); } else yaw = c.aim;
    } else if (job.st === 'talk') {
      yaw = atan2(c.x - p[0], c.z - p[1]);
      if (c.idle === 'dust' && far < 2.2 && t > job.puff) { job.puff = t + 0.45; snowFight.puff?.(p[0] + (Math.random() - 0.5) * 0.3, PLAZA.heightAt(p[0], p[1]) + 0.55 + Math.random() * 0.4, p[1], 5); }
      if (t > job.next) { if (job.i >= 0) c.idle = job.kind === 'hurt' ? 'soothe' : c.idle; if (!say(t)) leave(); }
    } else {
      if (far > 6 && !seen(c.x, c.z)) { home(); return false; } // 안 보이면 바로 제자리로
      if (step(dt, CARE.walk)) { hush(); job = null; c.i = 1; c.dir = 1; c.speed = 0; return false; } yaw = c.aim;
    }
    c.yaw += wrap(yaw - c.yaw) * (1 - exp(-dt * 9)); return true;
  }
  function leave() { hush(); job.st = 'back'; job.path = PLAZA.nav.plan([c.x, c.z], c.who.beat[0]); job.k = 0; }
  return { hit, tick, cancel, get job() { return job; }, get owe() { return owe; } };
}
