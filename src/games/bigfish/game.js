// 🐋 대어잡이 한 판 (1단계 시안: 나 + CPU 2) — docs/dev/bigfish.md 3장
//  시작 카운트 → 초대어가 순서표(schedule.js)대로 칸을 당김 → 그 칸에 타이밍 원 → 박자에 눌러 버티기
//  가끔 사람 칸에 '!' + 긴장 4박(하나·둘·셋·넷) → 5박째 한 방(Perfect만 성공) → 수심 300 → 200 → 100 → 수면 = 잡음 / 곡 끝 = 줄 끊김
//  버티기 실수는 그 칸만 휘청, 랠리는 안 멈춤. 시계·박자 맞추기·음악은 혼자 낚시와 같음(fishing/sound.js·rhythm.js·syncCal.js 값)
import { TUNE, at } from './tune.js';
import { makeSchedule } from './schedule.js';
import { audioCtx, audioLag, clockOff, initSound, snd, tone } from '../fishing/sound.js';
import { makeSong, playBeat, playMelody } from '../fishing/rhythm.js';
import { rng } from '../../util.js';
import { bangHit, bangHold, countTick, initVoice, lineSnap, sayCount, tenseBeat } from './sound.js';

const nowS = () => performance.now() / 1000;
const GRADES = ['common', 'rare', 'legend']; // 막마다 음악 분위기 (혼자 낚시 일반·희귀·전설 음악)
export const DEPTHS = ['300m', '200m', '100m', '수면'];
// 순서표를 바꾸는 값 — ⚙️에서 바꾸면 새 판으로 (나머지 원 크기·판정 폭 등은 바로 적용)
export const SCHED_KEYS = ['bpm', 'songSec', 'pullEvery', 'spikeMin', 'spikeMax', 'afterSpike', 'cpuMiss', 'countIn'];

export function createGame({ world, me = 1, names = ['사장님', '나', '사장님'] }) {
  const G = { mode: 'idle', R: null, me, names, msgs: [], pressFx: 0, auto: false };
  const say = (lane, txt, o = {}) => (o.tag && (G.msgs = G.msgs.filter((m) => m.tag !== o.tag)), G.msgs.push({ tag: o.tag, lane, txt, t: 0, life: o.life ?? 0.7, size: o.size ?? 30, color: o.color ?? '#fff', y: o.y ?? 0.34, rise: o.rise ?? 24 }));

  function start(seed = (Math.random() * 1e9) >>> 0) {
    initSound(); initVoice();
    const sch = makeSchedule(seed, TUNE, { lanes: 3, humans: [me] });
    const C = Math.round(TUNE.countIn);
    const rnd = rng(seed ^ 0x5eed);
    const songs = GRADES.map((grade, a) => makeSong({ grade, bpm: sch.acts[a].bpm, genre: null }, rnd));
    const R = {
      seed, sch, C, songs, base: 0, aOff: 0, sched: -C, lastBeat: -C - 1, pulse: 0, accent: false, act: 0,
      depth: 0, done: false, endAt: 0, hitstop: 0, flash: 0, said: new Set(),
      evs: sch.events.map((e) => ({ ...e, t: sch.timeOf(e.beat), warnT: sch.timeOf(e.kind === 'spike' ? e.bang : e.beat - 1), res: null, at: 0, d: 0, warned: false })),
      stats: { P: 0, G: 0, M: 0, chances: 0, bangP: 0, bangG: 0, bangM: 0 },
      laneFx: [0, 1, 2].map(() => ({ flash: 0, col: '255,210,60' })),
    };
    R.base = nowS() + 0.6 - sch.timeOf(-C);
    if (audioCtx()) R.aOff = clockOff();
    G.R = R; G.mode = 'play'; G.msgs.length = 0;
    world.fishTo(1);
    return R;
  }
  const rtNow = () => nowS() - G.R.base;
  const spikeAt = (b) => G.R.evs.find((e) => e.kind === 'spike' && b >= e.bang && b < e.beat); // 긴장 4박 중인 '!'

  // 박 b의 소리 (when = 오디오 시각)
  function playAt(b, when) {
    const R = G.R, S = R.sch;
    if (b < 0) { const k = b + R.C; countTick(k >= R.C - 1 ? 3 : 0, when); return; }
    if (b >= S.total) return;
    const sp = spikeAt(b);
    if (sp) { tenseBeat(b - sp.bang, when, 60 / S.acts[S.actOf(b)].bpm); return; }
    const a = S.actOf(b), A = S.acts[a];
    if (R.evs.some((e) => e.kind === 'spike' && e.beat === b)) { tone(150, 40, 0.3, { gain: 0.5, at: Math.max(0, when - audioCtx().currentTime) }); return; } // 한 방 박: 쿵 하나 (결과 소리는 누른 뒤)
    playBeat(R.songs[a], b - A.start, when, A.spb, Math.min(3, a + Math.min(1, R.depth)));
  }

  function press() {
    G.pressFx = 1;
    const R = G.R;
    if (!R || G.mode !== 'play') return;
    const rt = rtNow();
    let near = null, bd = 1e9;
    for (const e of R.evs) if (e.lane === me && !e.res) { const d = Math.abs(rt - e.t); if (d < bd) { bd = d; near = e; } }
    if (!near || bd > 0.25) { snd.tap(); return; } // 원이 멀면 무시 (마구 눌러도 손해·이득 없음)
    const a = near.act, P = at(near.kind === 'spike' ? 'spikeMs' : 'perfectMs', a) / 1000, Gd = at('goodMs', a) / 1000;
    resolve(near, bd <= P ? 'Perfect' : bd <= Gd ? 'Good' : 'Miss', rt - near.t);
  }

  function resolve(e, res, d = 0) {
    const R = G.R, mine = e.lane === me, S = R.sch;
    e.res = res; e.at = rtNow(); e.d = d;
    const fx = R.laneFx[e.lane];
    if (e.kind === 'pull') {
      if (mine) R.stats[res[0]]++;
      if (res === 'Miss') {
        world.wobble(e.lane); snd.noteMiss(); snd.splash(0.6);
        say(e.lane, '휘청!', { color: '#c9d3e0', size: 30 });
        fx.flash = 0.6; fx.col = '120,150,190';
        return;
      }
      world.hold(e.lane, res === 'Perfect');
      playMelody(R.songs[e.act], e.beat - S.acts[e.act].start, res === 'Perfect'); // 누가 버티든 랠리가 멜로디가 됨
      say(e.lane, res === 'Perfect' ? '영차!' : '영차', { color: res === 'Perfect' ? '#ffd23a' : '#ffffff', size: res === 'Perfect' ? 32 : 26 });
      return;
    }
    // 한 방
    R.stats.chances++;
    if (res === 'Perfect') {
      R.stats.bangP++;
      R.depth++;
      const last = R.depth >= TUNE.need;
      world.jump(e.lane, last); bangHit(last);
      R.hitstop = 0.14; R.flash = 1; fx.flash = 1; fx.col = '255,215,70';
      say(e.lane, '헉!', { size: 44, color: '#ffffff', y: 0.2, life: 1.1, rise: 10 });
      say(e.lane, last ? '수면이다!!' : `▲ ${DEPTHS[R.depth]}`, { size: 34, color: '#ffd23a', y: 0.46, life: 1.3 });
      if (last) { R.done = true; R.endAt = rtNow() + 1.8; snd.win(true); }
      return;
    }
    if (res === 'Good') { R.stats.bangG++; bangHold(); say(e.lane, '버텼다… Perfect만 끌어올려요!', { size: 20, color: '#7fe3a0', y: 0.46, life: 1.3 }); }
    else { R.stats.bangM++; snd.miss(); say(e.lane, '놓쳤다…', { size: 28, color: '#c9d3e0', y: 0.46, life: 1.1 }); }
  }

  // 매 프레임: rdt = 진짜 지난 시간 → 3D 연출에 쓸 시간을 돌려줌 (한 방 성공 때 잠깐 멈춤)
  function frame(rdt) {
    G.pressFx = Math.max(0, G.pressFx - rdt / 0.18);
    for (const m of G.msgs) m.t += rdt;
    G.msgs = G.msgs.filter((m) => m.t < m.life);
    const R = G.R;
    if (!R || G.mode !== 'play') return rdt;
    const S = R.sch, rt = rtNow();
    // 음악: 0.25초 앞까지 미리 (소리가 늦게 들리는 만큼 먼저 — 혼자 낚시와 같은 방식)
    const lag = audioLag();
    if (!R.done) while (R.sched <= S.total && S.timeOf(R.sched) < rt + 0.25 + lag) { if (audioCtx()) playAt(R.sched, R.aOff + R.base + S.timeOf(R.sched) - lag); R.sched++; }
    // 박이 바뀜: 원 두근 · 시작 카운트 글자 · 막 바뀜 · 하나·둘·셋·넷
    const b = Math.floor(beatAt(rt) + 1e-6);
    if (b !== R.lastBeat && b >= -R.C && b <= S.total) {
      R.lastBeat = b; R.pulse = 1;
      const a = S.actOf(Math.max(0, b)); R.accent = b >= 0 && (b - S.acts[a].start) % 4 === 0;
      if (b < 0) { const k = b + R.C, left = R.C - 1 - k; say(-1, left === 0 ? '시작!' : String(left), { size: left === 0 ? 64 : 72, y: 0.3, life: S.acts[0].spb * 0.95, rise: 0, tag: 'count' }); }
      if (b > 0 && b === S.acts[a].start && a > 0 && !R.done) say(-1, `${a + 1}막 · 빨라진다!`, { size: 42, color: '#ffd23a', y: 0.84, life: 1.8, rise: 0 });
      const sp = spikeAt(b);
      if (sp && !R.done) say(sp.lane, ['하나', '둘', '셋', '넷'][b - sp.bang], { size: 58, y: 0.31, life: S.acts[S.actOf(b)].spb * 0.9, rise: 0, color: '#ffd23a', tag: 'count' });
      if (!R.done && b === S.total) { R.done = true; R.endAt = rt + 0.4; }
    }
    R.pulse = Math.max(0, R.pulse - rdt / (S.acts[R.act].spb * 0.5));
    R.act = S.actOf(Math.max(0, R.lastBeat));
    // 목소리: 소리가 늦게 나오는 만큼 조금 일찍
    if (TUNE.voice) for (const e of R.evs) {
      if (e.kind !== 'spike' || e.res) continue;
      for (let k = 0; k < 4; k++) { const key = e.beat * 10 + k; if (!R.said.has(key) && rt >= S.timeOf(e.bang + k) - lag - 0.12 && rt < S.timeOf(e.bang + k) + 0.2) { R.said.add(key); sayCount(k); } }
    }
    // 예고: 초대어가 그 칸으로 휙 + 줄을 당김 · '!'
    for (const e of R.evs) {
      if (e.warned || rt < e.warnT) continue;
      e.warned = true;
      if (R.done) continue;
      world.fishTo(e.lane); world.tug(e.lane); snd.tok();
      if (e.kind === 'spike') { snd.alert(); R.laneFx[e.lane].flash = 1.2; R.laneFx[e.lane].col = '255,210,60'; }
    }
    // CPU: 순서표에 미리 정해진 대로 (사람 칸이 아니면)
    if (!R.done) {
      for (const e of R.evs) if (!e.res && e.lane !== me && e.kind === 'pull' && rt >= e.t + e.cpuOff) resolve(e, e.cpu, e.cpuOff);
      // 나: 지나간 원은 놓침
      for (const e of R.evs) if (!e.res && e.lane === me && rt > e.t + at('goodMs', e.act) / 1000) resolve(e, 'Miss', 0.3);
      // 자동 누르기 (?auto=1 — 시안 점검용: 한 판이 끝까지 도는지)
      if (G.auto) for (const e of R.evs) if (!e.res && e.lane === me && rt >= e.t - 0.006) press();
    }
    for (const f of R.laneFx) f.flash = Math.max(0, f.flash - rdt * 1.6);
    R.flash = Math.max(0, R.flash - rdt * 2.5);
    // 끝: 잡음 / 곡 끝 줄 끊김
    if (R.done && rt >= R.endAt) {
      G.mode = 'result';
      G.result = { caught: R.depth >= TUNE.need, depth: R.depth, stats: R.stats, seed: R.seed };
      if (!G.result.caught) lineSnap();
    }
    if (R.hitstop > 0) { R.hitstop -= rdt; return rdt * 0.08; }
    return rdt;
  }
  // 시각 rt(초)가 몇째 박인지 (소수 포함)
  function beatAt(rt) {
    const S = G.R.sch;
    if (rt < 0) return rt / S.acts[0].spb;
    let lo = 0, hi = S.total;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S.timeOf(m) <= rt + 1e-6) lo = m; else hi = m - 1; }
    return lo + (lo < S.total ? (rt - S.timeOf(lo)) / S.acts[S.actOf(lo)].spb : (rt - S.timeOf(S.total)) / S.acts[2].spb);
  }

  Object.assign(G, { start, press, frame, rtNow, beatAt, stop() { G.mode = 'idle'; G.R = null; } });
  return G;
}
