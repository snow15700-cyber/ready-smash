// 👮 광장 경비원 셋 — 어슬렁거리다 가까이 가면 멈춰서 보고, E로 말을 걸면 대답함 (docs/dev/guards.md). 자리와 말 = people.js
//  내 화면에만 있음(소식 0건). '쉿, 낚시 금지' 작전 중에는 모두 숨김(경비가 둘로 보이지 않게). E 안내는 광장 공용 안내(ui/plazaNearE.js)에 things()로 끼움
import { PLAZA } from '../../arena-plaza.js';
import { snap } from '../../items.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { makeGuardFig } from '../stealth/look.js';
import { chat, inGame, OPEN } from '../stealth/plazaStealth.js';
import { prog, sync } from '../stealth/progress.js';
import { EPISODES } from '../stealth/rules.js';
import { waterYaw } from '../stealth/sight.js';
import { talking } from '../stealth/talk.js';
import { GUARDS, linesOf } from './people.js';

const { hypot, atan2, sin, cos, min, exp, PI } = Math, FAR = 48, NEAR = 1.9; // 이보다 멀면 안 그림 · 이만큼 가까우면 멈춰서 나를 봄 (m)
const wrap = (a) => atan2(sin(a), cos(a)), face = (x, z, q) => atan2(x - q[0], z - q[1]), dist = (p, q) => hypot(p[0] - q.x, p[1] - q.z);
const stage = () => { const n = prog().stars.length; return n >= EPISODES.length ? 'after' : n ? 'mid' : 'before'; };
// 한 명 = 자리와 하던 일. i = 다음에 갈 점 · dir = 가는 쪽 · told = 몇 번 말했나 · man = 모습(가까이 가면 만듦)
const men = GUARDS.map((who) => ({ who, man: null, x: who.beat[0][0], z: who.beat[0][1], yaw: 0, st: 'patrol', speed: 0, t: 9, i: 1, dir: 1, rest: 0, idle: '', gaze: 0, chat: false, told: { k: '', n: 0 } }));
let last = 0, synced = false, shot = '';

/* 얼굴 그림이 없는 사람은 3D 모습을 찍어서 씀 */
function portrait(kind) {
  if (shot) return shot; try { const m = makeGuardFig(kind); m.pose({ x: 0, z: 0, yaw: PI - 0.3, st: 'patrol', speed: 0, t: 9 }, 0, 1); m.group.position.set(0, 0, 0); shot = snap(m.group, 640, 0.98, 1.0); m.group.removeFromParent(); m.free(); } catch (e) { console.warn('[경비원] 얼굴 그림', e); }
  return shot;
}
function talkTo(c) {
  const k = stage(), L = linesOf(c.who, k), t = c.told.k === k ? c.told : (c.told = { k, n: 0 }), i = t.n ? 1 + ((t.n - 1) % (L.length - 1)) : 0;
  const say = c.who.kind ? L[i].map((q) => ({ ...q, pic: portrait(c.who.kind) })) : L[i];
  chat(c.who.name, say); if (talking()) { c.chat = true; t.n++; }
}
function restAt(c) { // 길 끝: 볼 쪽을 정하고 쉼
  const { look } = c.who, P = [c.x, c.z]; c.rest = c.who.rest;
  if (look === 'water') c.gaze = waterYaw(P); else if (look !== 'table') c.gaze = face(c.x, c.z, look);
  else { let best = 1e9; for (const { rect: R } of PLAZA.tables) { const q = [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2], d = hypot(q[0] - P[0], q[1] - P[1]); if (d < best) { best = d; c.gaze = face(c.x, c.z, q); } } }
}
function walk(c, dt, p) {
  c.t += dt; if (c.chat && !talking()) c.chat = false; const B = c.who.beat; let yaw = c.yaw; c.speed = 0; c.idle = '';
  if (c.chat || dist(p, c) < NEAR) yaw = face(c.x, c.z, p);
  else if (c.rest > 0) { c.rest -= dt; c.idle = 'view'; yaw = c.gaze; }
  else {
    const q = B[c.i], dx = q[0] - c.x, dz = q[1] - c.z, l = hypot(dx, dz);
    if (l < 0.08) { if (c.i + c.dir < 0 || c.i + c.dir >= B.length) { c.dir = -c.dir; restAt(c); } c.i += c.dir; }
    else { const s = min(l, c.who.speed * dt); c.speed = c.who.speed; c.x += (dx / l) * s; c.z += (dz / l) * s; yaw = face(c.x, c.z, q); }
  }
  c.yaw += wrap(yaw - c.yaw) * (1 - exp(-dt * 6));
}
function frame(now, p) {
  const root = plazaApi.view?.root; if (!root || !p) return; const t = performance.now() / 1000, dt = min(0.1, t - (last || t)), off = inGame(); last = t; let made = false;
  for (const c of men) {
    const d = dist(p, c), see = !off && d < FAR && (c.man || !made); if (c.man) c.man.group.visible = see; if (!see) continue;
    if (!c.man) { made = true; c.man = makeGuardFig(c.who.kind); c.man.group.traverse((o) => { o.userData.noBake = true; }); } // 한 장면에 한 명씩만 만듦
    if (c.man.group.parent !== root) root.add(c.man.group);
    if (!synced && d < 12) { synced = true; sync().catch(() => {}); } // 다른 기기에서 깬 편도 알게
    walk(c, dt, p); c.man.pose(c, t, dt);
  }
}
if (OPEN) registerAddon({ id: 'guards', order: 83, frame, things: () => (inGame() ? [] : men.filter((c) => c.man).map((c) => ({ id: `guard-${c.who.id}`, r: 2, txt: '경비원에게 말 걸기', d: (p) => dist(p, c), go: () => talkTo(c) }))) });
export const guardsDebug = { men, talkTo: (id) => talkTo(men.find((c) => c.who.id === id)), portrait };
