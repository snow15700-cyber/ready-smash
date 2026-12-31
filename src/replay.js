// 🎬 다시 보기 (docs/dev/match-show.md 2장): 랠리 동안 '화면에 보인 그대로'(선수 자세·공)를 적어 두고, 다른 카메라로 되감아 보여 줌
// 영상이 아니라 3D를 다시 그림. 보기만 — 판정·네트워크와 따로 (게임 상태를 읽기만 하고, 끝나면 game.update가 자세를 다시 계산)
//   Recorder: rec.event(ev, game) · rec.frame(game, now) → 랠리가 끝나 다음 서브(또는 경기 끝)가 되면 rec.last에 한 편
//   Replay:   new Replay(game, clip) → r.frame(now) 매 프레임(끝나면 false) · r.stop()
import { Vector3 } from 'three';
import * as A from './audio.js';
import { ballPos, segAt, sideSign } from './physics.js';

const MAX = 1000, GAP = 1 / 72, CH = 23, BALL = 9, HEAD = 4 * CH + BALL; // 적는 최대 장 수(60장/초로 16초) · 가장 촘촘한 간격 · 선수 한 명·공의 숫자 수
const V = { t: 0, x: 1, y: 2, z: 3, on: 4, seg: 5, smash: 6, ax: 7, fast: 8 }; // 공 칸: 공 시각(clip.base 기준)·자리·보임·몇 번째 궤적(-1 = 궤적 아님)
const chars = (w) => [w.team[0][0], w.team[0][1], w.team[1][0], w.team[1][1]];

function writeChar(a, o, c) {
  const g = c.group, b = c.body, r = c.arm, n = c.rig?.now, h = c.hands.off.position;
  a[o] = g.visible ? 1 : 0;
  a[o + 1] = g.position.x; a[o + 2] = g.position.y; a[o + 3] = g.position.z;
  a[o + 4] = b.position.x; a[o + 5] = b.position.y; a[o + 6] = b.position.z;
  a[o + 7] = b.rotation.x; a[o + 8] = b.rotation.y; a[o + 9] = b.rotation.z;
  a[o + 10] = r.position.x; a[o + 11] = r.position.y; a[o + 12] = r.position.z;
  a[o + 13] = r.rotation.x; a[o + 14] = r.rotation.y; a[o + 15] = r.rotation.z;
  a[o + 16] = n?.fwd || 0; a[o + 17] = n?.side || 0; a[o + 18] = n?.twist || 0; a[o + 19] = n?.squash ?? 1;
  a[o + 20] = h.x; a[o + 21] = h.y; a[o + 22] = h.z;
}
function readChar(p, q, o, k, c) {
  const v = (i) => p[o + i] + (q[o + i] - p[o + i]) * k, b = c.body, r = c.arm;
  c.group.position.set(v(1), v(2), v(3));
  b.position.set(v(4), v(5), v(6)); b.rotation.set(v(7), v(8), v(9));
  r.position.set(v(10), v(11), v(12)); r.rotation.order = 'YXZ'; r.rotation.set(v(13), v(14), v(15));
  if (c.rig) { c.rig.set({ fwd: v(16), side: v(17), twist: v(18), squash: v(19), gaze: 1 }); c.rig.update(); }
  if (!c.hands.holding) c.hands.off.position.set(v(20), v(21), v(22));
}

export class Recorder {
  constructor() { this.data = new Float32Array(MAX * HEAD); this.last = null; this.reset(null); }
  reset(base) { this.base = base; this.n = 0; this.segs = []; this.hits = []; this.end = null; this.missed = -1; this.lastT = -1e9; }
  event(ev, game) {
    const now = performance.now() / 1000 + game.offset;
    if (ev.type === 'toss' && !(this.base != null && game.phase === 'toss')) this.reset(now); // 내 토스는 예측·방장 소식 두 번 옴
    if (this.base == null) return;
    if (ev.type === 'shot') this.hits.push({ t: ev.t, t0: ev.t0, side: ev.side, slot: ev.slot ?? 0, p: ev.p, kind: ev.kind, grade: ev.grade, hard: !!ev.hard, rally: ev.rally });
    else if (ev.type === 'miss') this.missed = ev.side;
    else if (ev.type === 'let' || ev.type === 'serveMiss') this.base = null; // 다시 볼 것이 없음
    else if (ev.type === 'point' || ev.type === 'rallyEnd') {
      const h = this.hits.at(-1);
      this.end = { t: now, winner: ev.winner ?? (this.missed >= 0 ? 1 - this.missed : h ? 1 - h.side : 0) }; // 혼자 하기는 점수가 없어 못 받은 쪽으로 정함
    } else if (ev.type === 'serveReady' || ev.type === 'gameOver') this.finish();
  }
  frame(game, now) {
    if (this.base == null || now - this.lastT < GAP) return;
    this.lastT = now;
    const a = this.data, o = (this.n++ % MAX) * HEAD, w = game.w, b = w.ball.position, s = game.segs, seen = s && !game.holdPos;
    for (const [i, c] of chars(w).entries()) writeChar(a, o + i * CH, c);
    if (seen && this.segs.at(-1) !== s) this.segs.push(s);
    const tv = game.wait ? game.wait.at : now, q = o + 4 * CH;
    a[q + V.t] = (seen ? tv : now) - this.base;
    a[q + V.x] = b.x; a[q + V.y] = b.y; a[q + V.z] = b.z; a[q + V.on] = w.ball.visible ? 1 : 0;
    a[q + V.seg] = seen && !(w.smashCharge > 0) ? this.segs.length - 1 : -1;
    a[q + V.smash] = s?.[0]?.smash ? 1 : 0; a[q + V.ax] = seen ? segAt(s, tv)?.ax || 0 : 0; a[q + V.fast] = s?.[0]?.fast ? 1 : 0;
    (this.at ||= new Float64Array(MAX))[(this.n - 1) % MAX] = now;
  }
  finish() {
    if (this.base != null && this.hits.length && this.end && this.n > 20) {
      const n = Math.min(this.n, MAX), from = this.n - n, d = new Float32Array(n * HEAD), at = new Float64Array(n);
      for (let i = 0; i < n; i++) { const j = (from + i) % MAX; d.set(this.data.subarray(j * HEAD, (j + 1) * HEAD), i * HEAD); at[i] = this.at[j]; }
      this.last = { n, d, at, base: this.base, segs: this.segs, hits: this.hits, end: this.end };
    }
    this.base = null;
  }
}

// ── 되감기
const LEN = 4.8, SLOW = 0.3, AFTER = 0.85, PRE = 0.3, TAIL = 0.45; // 화면 길이 목표(초) · 결정타 때 빠르기 · 그 뒤 빠르기 · 첫 치기 전 여유 · 공을 놓친 뒤 더 보여 주는 시간
const cl = (v) => Math.max(0, Math.min(1, v)), ease = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
const FOV = 45;

// 무엇을 어디부터 어떤 빠르기로: { key 결정타, from, to, speed(t) }
export function planReplay(clip) {
  const H = clip.hits, last = H.at(-1), key = last.side === clip.end.winner || H.length < 2 ? last : H.at(-2);
  const t0 = clip.at[0], t1 = clip.at[clip.n - 1];
  const a = (key.kind === 'smash' ? key.t0 : key.t) - 0.16, b = key.t0 + 0.14; // 스매시는 원래 멈춤 연출이 있으니 출발할 때만 느리게
  const speed = (t) => { const s = ease((t - a + 0.1) / 0.1) * (1 - ease((t - b) / 0.18)), base = t > b ? AFTER : 1; return base + (SLOW - base) * s; };
  // 공이 진 쪽을 지나간(또는 네트에 걸린) 조금 뒤까지
  const dead = clip.segs.at(-1)?.find((s) => s.t0 > last.t0 && (s.ev === 'floor' || s.ev === 'net'));
  const to = Math.min(t1, Math.max(last.t0 + 0.6, Math.min(clip.end.t, dead ? dead.t0 : 1e18)) + TAIL);
  const span = (f) => { let s = 0; for (let t = f; t < to; t += 0.01) s += 0.01 / speed(t); return s; };
  let from = Math.max(t0, key.t - PRE); // 바로 앞 치기는 늘 넣고, 더 앞은 길이가 되는 만큼
  for (let i = H.indexOf(key) - 1; i >= 0; i--) { const f = Math.max(t0, H[i].t - PRE); if (i < H.indexOf(key) - 1 && span(f) > LEN) break; from = f; }
  if (H.indexOf(key) === 0) from = Math.max(t0, key.t - 0.9); // 서브로 끝남: 토스부터
  return { key, from, to, speed, len: span(from) };
}

const p1 = new Vector3(), l1 = new Vector3();
export class Replay {
  constructor(game, clip) {
    Object.assign(this, { game, clip, plan: planReplay(clip), i: 0, last: null, t: 0, cut: 0, done: new Set(), pos: new Vector3(), look: new Vector3() });
    this.t = this.plan.from;
    const w = game.w, k = this.plan.key;
    this.op = chars(w).map((c) => c.opacity());
    for (const c of chars(w)) { c.setOpacity(1, 1); c.setTag(null); }
    w.clearTrail(); w.chanceFx(null); w.ring.visible = w.aim.visible = false; w.timeScale = 1;
    game.endSmash(); w.smashLook.clear(); w.smashFinish.stop(); game.smashFly = null;
    for (const h of clip.hits) if (h.t0 < this.t) this.done.add(h);
    const kc = clip.d, o = this.index(k.t) * HEAD + (k.side * 2 + k.slot) * CH;
    this.hit = { x: kc[o + 1], z: kc[o + 3] }; // 결정타를 친 사람 자리
    this.sx = Math.abs(this.hit.x) > 0.15 ? Math.sign(this.hit.x) : sideSign(k.side); // 카메라 쪽: 친 사람이 있는 쪽(2대2에서 팀원에게 안 가리게), 가운데면 채 든 쪽
  }
  index(t) { const a = this.clip.at; let i = this.i || 0; if (a[i] > t) i = 0; while (i < this.clip.n - 2 && a[i + 1] <= t) i++; return i; }
  frame(now) {
    const dt = this.last == null ? 0 : Math.min(0.05, now - this.last), P = this.plan, { clip, game } = this, w = game.w;
    this.last = now;
    const prev = this.t; this.t += dt * P.speed(this.t);
    if (this.t >= P.to) { this.stop(); return false; }
    const t = this.t, i = (this.i = this.index(t)), a = clip.d.subarray(i * HEAD, (i + 1) * HEAD), b = clip.d.subarray((i + 1) * HEAD, (i + 2) * HEAD);
    const k = cl((t - clip.at[i]) / Math.max(1e-4, clip.at[i + 1] - clip.at[i]));
    chars(w).forEach((c, j) => { c.group.visible = a[j * CH] > 0; if (c.group.visible) readChar(a, b, j * CH, k, c); });
    // 공: 같은 궤적 안이면 정확한 자리(느리게 봐도 튀는 점이 안 뭉개짐), 아니면 두 장 사이
    const q = 4 * CH, s = a[q + V.seg], same = s >= 0 && s === b[q + V.seg], ball = [0, 1, 2].map((n) => a[q + V.x + n] + (b[q + V.x + n] - a[q + V.x + n]) * k);
    if (same) { const at = ballPos(clip.segs[s], clip.base + a[q + V.t] + (b[q + V.t] - a[q + V.t]) * k); for (let n = 0; n < 3; n++) ball[n] = at[n]; }
    else if (Math.hypot(b[q + V.x] - a[q + V.x], b[q + V.y] - a[q + V.y], b[q + V.z] - a[q + V.z]) > 0.8) for (let n = 0; n < 3; n++) ball[n] = a[q + V.x + n];
    w.setBall(ball, a[q + V.on] > 0, a[q + V.smash] > 0, a[q + V.ax], a[q + V.fast] > 0);
    this.sounds(prev, t, s);
    w.setFocus(0); A.setEcho(0);
    this.camera(t, dt, ball);
    return true;
  }
  sounds(t0, t1, s) {
    for (const h of this.clip.hits) if (!this.done.has(h) && h.t0 <= t1) {
      this.done.add(h);
      const c = this.game.charOf(h.side, h.slot);
      A.playHit(h.kind === 'smash' ? 'perfect' : h.hard ? 'hard' : h.grade, h.p, undefined, c.sound);
      this.game.w.hitFx(c, h.p, h.grade);
    }
    if (s < 0) return;
    for (const g of this.clip.segs[s]) if (g.t0 > t0 && g.t0 <= t1) {
      if (g.ev === 'table') A.playTable(g.speed, g.p, undefined, this.game.w.ballSound);
      else if (g.ev === 'floor') A.playFloor(g.speed, g.p, undefined, this.game.w.ballSound);
      else if (g.ev === 'net') A.playNet(g.p);
      else continue;
      if (g.ev !== 'net') this.game.w.ballBounce(0, g.p, false, g.ev === 'floor');
    }
  }
  // 낮은 옆 카메라 → 결정타 때 친 사람 가까이 → 공을 따라 진 쪽으로
  camera(t, dt, ball) {
    const { key } = this.plan, m = sideSign(key.side), sx = this.sx, cam = this.game.w.camera, h = this.hit;
    const near = ease((t - (key.t - 0.75)) / 0.6), away = ease((t - (key.t0 + 0.05)) / 0.55);
    p1.set(sx * 3.7, 1.25, 0).lerp(l1.set(h.x + sx * 1.6, 1.2, h.z - m * 1.85), near).lerp(l1.set(sx * 2.45, 1.35, m * 0.05), away);
    const bz = Math.max(-2.6, Math.min(2.6, ball[2])), bx = Math.max(-1.6, Math.min(1.6, ball[0]));
    const L = [[0, 0.88, bz * 0.12], [h.x * 0.75 + bx * 0.25, 1.06, h.z * 0.8 + bz * 0.2], [bx * 0.5, 0.88, -m * 1.35 + bz * 0.22]];
    l1.set(...L[0].map((v, n) => { const u = v + (L[1][n] - v) * near; return u + (L[2][n] - u) * away; }));
    if (!dt) { this.pos.copy(p1); this.look.copy(l1); } else { this.pos.lerp(p1, 1 - Math.exp(-dt * 7)); this.look.lerp(l1, 1 - Math.exp(-dt * 8)); }
    cam.position.copy(this.pos); cam.lookAt(this.look);
    if (cam.fov !== FOV) { cam.fov = FOV; cam.updateProjectionMatrix(); }
    A.setListener(this.pos.toArray(), [0, 0, -sx]); // 옆에서 보니까 오른쪽 = 앞뒤 방향
  }
  stop() {
    const w = this.game.w;
    chars(w).forEach((c, j) => { if (this.op[j]) c.setOpacity(...this.op[j]); });
    if (this.game.mode === 'ai') w.team[1][0].setTag(this.game.names[1]); // 이름표는 다른 모드에선 매 프레임 다시 붙음
    w.clearTrail();
  }
}
