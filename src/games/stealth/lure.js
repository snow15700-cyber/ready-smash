// 🕵️ 쉿, 낚시 금지 — 광장 쪽 예고 (docs/dev/stealth-fishing.md 2장 '예고'): 바닥 물건 3개 + 관리실 앞 물가를 어슬렁거리는 경비원(말만 함, 쫓아오지 않음)
//  내 화면에만 있음(소식 0건). 작전 중에는 모두 숨김(경비가 둘로 보이지 않게). E 안내는 광장 공용 안내(ui/plazaNearE.js)에 things()로 끼움
import { PLAZA } from '../../arena-plaza.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { createClues, read, reading, shut } from './clues.js';
import { makeGuardFig } from './look.js';
import { chat, inGame, OPEN } from './plazaStealth.js';
import { prog, sync } from './progress.js';
import { EPISODES } from './rules.js';
import { waterYaw } from './sight.js';
import { talking } from './talk.js';

const { hypot, atan2, sin, cos, min, exp } = Math;
const BEAT = [[21.2, -20], [24.2, -19.4], [28.6, -18.4]], SPEED = 0.75, REST = 7, FAR = 48; // 오가는 길 · m/s · 길 끝에서 물 구경(초) · 이보다 멀면 안 그림
// 진행에 따라 달라지는 말 [처음, 그다음부터 돌아가며]. 표정 = pics/guard-<이름>.webp
const g = (guard, say) => ({ guard, say });
const LINES = {
  before: [[g('hello', '안녕하세요. 이 호수는 낚시 금지예요.'), g('angry', '요새 밤마다 누가 몰래 낚시를 한다니까요.'), g('hello', '학생은 그러지 말아 줘요. 부탁할게요.')], [g('hello', '오늘은 아직 조용하네요. 수상한 사람을 보면 꼭 알려 줘요.')], [g('angry', '이상하게 횟집 쪽에서 빈 상자가 자꾸 나온단 말이죠.')]],
  mid: [[g('angry', '어제는 글쎄, 상자가 걸어 다니더라니까요.'), g('hello', '아무도 안 믿어 줘요. 학생은 믿죠?')], [g('angry', '분명히 짐이었는데, 돌아보니 없어졌어요.')], [g('hello', '낚시는 안 돼요. 학생은 그럴 사람 아니죠?')]],
  after: [[g('soft', '...그 회, 맛있었어요.'), g('soft', '이건 비밀이에요.')], [g('soft', '그래도 낚시는 금지예요. 아마도요.')]],
};
let clues = null, man = null, w = null, told = { k: '', n: 0 }, last = 0, synced = false;
const wrap = (a) => atan2(sin(a), cos(a)), stage = () => { const n = prog().stars.length; return n >= EPISODES.length ? 'after' : n ? 'mid' : 'before'; };

function talkTo() {
  const k = stage(); if (told.k !== k) told = { k, n: 0 }; const L = LINES[k], i = told.n ? 1 + ((told.n - 1) % (L.length - 1)) : 0; told.n++;
  w.chat = true; chat('호수 관리실', L[i]);
}
function walk(dt, p) {
  const c = w; c.t += dt; if (c.chat && !talking()) { c.chat = false; c.t = Math.max(c.t, 0); }
  const d = hypot(p[0] - c.x, p[1] - c.z), look = c.chat || d < 1.9; let yaw = c.yaw; c.speed = 0; c.idle = '';
  if (look) yaw = atan2(c.x - p[0], c.z - p[1]); // 가까이 오면 멈춰서 나를 봄
  else if (c.rest > 0) { c.rest -= dt; c.idle = 'view'; yaw = c.water; }
  else {
    const q = BEAT[c.i], dx = q[0] - c.x, dz = q[1] - c.z, l = hypot(dx, dz);
    if (l < 0.08) { if (c.i + c.dir < 0 || c.i + c.dir >= BEAT.length) { c.dir = -c.dir; c.rest = REST; c.water = waterYaw([c.x, c.z]); } c.i += c.dir; }
    else { c.speed = SPEED; const s = min(l, SPEED * dt); c.x += (dx / l) * s; c.z += (dz / l) * s; yaw = atan2(-dx, -dz); }
  }
  c.yaw += wrap(yaw - c.yaw) * (1 - exp(-dt * 6));
}
function frame(now, p) {
  const V = plazaApi.view; if (!V?.root || !p) return; const t = performance.now() / 1000, dt = min(0.1, t - (last || t)); last = t;
  clues ||= createClues(V.root, PLAZA.heightAt, 'plaza'); if (clues.root.parent !== V.root) V.root.add(clues.root);
  const off = inGame(); clues.show(!off); clues.tick(t);
  const see = !off && (!w || hypot(p[0] - w.x, p[1] - w.z) < FAR); if (man) man.group.visible = see; if (!see) return;
  if (!man) { man = makeGuardFig(); man.group.traverse((o) => { o.userData.noBake = true; }); w = { x: BEAT[0][0], z: BEAT[0][1], yaw: 0, st: 'patrol', speed: 0, t: 9, i: 1, dir: 1, rest: 0, idle: '', chat: false }; }
  if (man.group.parent !== V.root) V.root.add(man.group); if (!synced && hypot(p[0] - w.x, p[1] - w.z) < 12) { synced = true; sync().catch(() => {}); } // 다른 기기에서 깬 편도 알게
  walk(dt, p); man.pose(w, t, dt);
}
if (OPEN) registerAddon({
  id: 'lure', order: 82, frame, hidden: shut, nearE: reading, noWalk: reading, noKeys: reading, yieldTo: shut,
  things: () => (inGame() || !clues ? [] : [
    ...clues.list.map(({ id, c }) => ({ id: `clue-${id}`, r: 1.4, txt: c.act, d: (p) => hypot(p[0] - c.at[0], p[1] - c.at[1]), go: () => read(id) })),
    ...(w ? [{ id: 'warden', r: 2, txt: '경비원에게 말 걸기', d: (p) => hypot(p[0] - w.x, p[1] - w.z), go: talkTo }] : []),
  ]),
});
export const lureDebug = { talkTo, LINES, BEAT, get w() { return w; }, get clues() { return clues; } };
