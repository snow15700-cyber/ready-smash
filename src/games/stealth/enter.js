// 🎬 자연스러운 시작 (docs/dev/stealth-fishing.md 9장 2단계)
//  peek  = 횟집 옆 상자에 말 걸기: 다가감 → 달싹 → 구멍에서 눈이 빼꼼 "쉿." → 작전 창 (처음만 길게)
//  enter = 이야기가 끝난 뒤: 밤이 되며 가로등이 꺼짐 → 상자를 뒤집어씀 → 구멍으로 내다봄 → 등 뒤로 빠지며 바로 조작 (처음만 길게)
//  카메라는 광장의 camera() 갈고리로만(plazaWinCam.js). 시각은 진짜 시계로 재서 느린 PC에서도 길이가 같음
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { PEEK } from './talk.js';
import { BOX } from './look.js';
import { START, START_YAW } from './rules.js';
import { sayBusy, sayLine, sfx } from './sound.js';

const KEY = 'smash-stealth-seen', { sin, cos, abs, max, min } = Math, now = () => performance.now() / 1000;
let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* 저장 못 해도 */ }
export const first = (k) => { if (seen[k]) return false; seen[k] = 1; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* */ } return true; };
const Y = () => PLAZA.heightAt(...START), at = (fwd, side, up, yaw) => [START[0] - sin(yaw) * fwd + cos(yaw) * side, Y() + up, START[1] - cos(yaw) * fwd - sin(yaw) * side];
export const PROP_YAW = -1.4; // 횟집 옆 상자가 놓인 방향: 구멍이 서쪽(트인 쪽)을 봄 → 카메라 앞에 기둥이 없음
const PEEK_YAW = PROP_YAW - Math.PI;

/* 상자 구멍 안의 눈 두 개 */
function makeEyes() {
  const g = new THREE.Group(), dot = (r, c, x, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, 0, z); return m; };
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.x = s * 0.075; e.add(dot(0.04, '#fff6de', 0, 0), dot(0.02, '#1c1320', 0, 0.002)); g.add(e); }
  g.position.set(0, BOX.h * 0.68 + 0.01, BOX.d / 2 + 0.006); g.visible = false; return g;
}

/* ───── 상자에 말 걸기 ───── */
// ⚙️ 몇 초에 무엇: move 다가감 · shake 달싹 · eyes 눈 · say 둘째 말 · end 작전 창
const LONG = { shake: 1.2, eyes: 1.9, say: 2.9, end: 5 }, SHORT = { shake: 0.35, eyes: 0.7, say: 9, end: 1.5 };
export function makePeek(prop, me, text, done) {
  // 내 캐릭터가 카메라를 가리면 옆에서 봄
  const clear = (q) => min(...[1, 1.7, 2.4, 3.1].map((d) => { const c = at(d, 0, 0, q); return Math.hypot(c[0] - me[0], c[2] - me[1]); })), YAW = [0, 0.55, -0.55, 0.9].map((d) => PEEK_YAW + d).find((q) => clear(q) > 0.75) ?? PEEK_YAW;
  const T = first('box') ? LONG : SHORT, t0 = now(), did = {}, eyes = prop.userData.eyes ||= makeEyes(); if (!eyes.parent) prop.add(eyes); let over = false;
  const once = (k, t, fn) => { if (t >= T[k] && !did[k]) { did[k] = 1; fn(); } };
  const P = {
    cam: () => { const t = now() - t0, close = T === SHORT || t > T.shake - 0.5; return { pos: at(close ? 1.75 : 3.1, close ? 0.25 : 0.9, close ? 0.72 : 1.5, YAW), look: at(0, 0, close ? 0.52 : 0.45, YAW), rate: 3.2, dur: T === SHORT ? 0.5 : 0.9 }; },
    tick() {
      const t = now() - t0, k = t - T.shake, wob = k > 0 && t < T.eyes ? sin(k * 46) * 0.06 : 0; prop.rotation.z = wob; prop.position.y = Y() + (k > 0 && t < T.eyes ? abs(sin(k * 14)) * 0.07 : 0);
      if (!over) {
        once('shake', t, () => sfx('box')); once('eyes', t, () => { eyes.visible = true; text('쉿.'); sfx('hush'); }); once('say', t, () => { text(PEEK[0]); sayLine(PEEK[0]); }); if (t >= T.end && !(sayBusy() && t < T.end + 1.5)) P.skip();
      }
      if (eyes.visible) { const b = (t - T.eyes) % 2.3, look = T === LONG && t > T.say && t < T.say + 1.3 ? sin((t - T.say) * 4.8) * 0.016 : 0; for (const e of eyes.children) { e.scale.y = min(1, max(0.08, (t - T.eyes) / 0.12)) * (b > 2.15 ? 0.1 : 1); e.children[1].position.x = look; } }
    },
    skip() { if (over) return; over = true; eyes.visible = true; text(''); done(); },
    get over() { return over; },
    free() { over = true; text(''); eyes.visible = false; prop.rotation.z = 0; prop.position.y = Y(); },
  };
  return P;
}

/* ───── 놀이로 들어가기 ───── */
// ⚙️ wear 상자를 뒤집어씀 · eye 구멍으로 내다봄 · out 등 뒤로 빠짐 · end 조작 시작
const FULL = { night: 1.7, wear: 2.1, eye: 2.75, out: 3.5, end: 4.1 }, QUICK = { night: 0.6, wear: 0.75, eye: 1.3, out: 1.75, end: 2.25 };
/* lit = false: 이미 밤('다음 작전') → 가로등 장면 없이 상자부터 */
export function makeEnter({ lit = true, dark, wear, slit, done }) {
  const T = first('enter') ? FULL : QUICK, t0 = now() - (lit ? 0 : T.night), did = {}; let over = false, open = -1; dark(lit ? T.night : 0);
  const once = (k, t, fn) => { if (t >= T[k] && !did[k]) { did[k] = 1; fn(); } };
  const E = {
    cam() {
      const t = now() - t0; if (over || t >= T.out) return null;
      if (t < T.night) return { pos: at(-7, 7, 10.5, START_YAW), look: [3, 1, 14], rate: 4, dur: 0.7 }; // 섬이 내려다보이는 높은 곳
      if (t < T.eye) return { pos: at(-2.5, 0.75, 1.15, START_YAW), look: at(0.3, 0, 0.8, START_YAW), rate: 9, dur: 0.6 }; // 내 등 뒤 낮은 곳
      return { pos: at(0.1, 0, 0.62, START_YAW), look: at(6, 0, 0.72, START_YAW), rate: 16, dur: 0.6 }; // 상자 안
    },
    tick() {
      if (over) return; const t = now() - t0; once('wear', t, () => wear(true)); once('eye', t, () => { E.inside = now(); }); if (E.inside && now() - E.inside > 0.14 && open < 0) { open = 0; slit(0); }
      if (t >= T.out) { open = min(1, (t - T.out) / (T.end - T.out)); slit(open); } if (t >= T.end) E.skip();
    },
    skip() { if (over) return; over = true; slit(-1); wear(true, true); dark(0); done(); },
    get over() { return over; },
  };
  return E;
}
