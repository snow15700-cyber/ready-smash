// 경기 진행 (방장 PC 또는 혼자 모드에서만 실행되는 '기준' 로직)
// 모든 결과는 emit(event)으로 알리고, 화면 쪽은 이벤트만 보고 그린다.
import { simulate, findIdealHit, tossSegs, planShot, planServe, planSmash, planOut, judge, ballPos, rng, WIN, WIN_LATE, winFor, rallyTier, HOLD, cleanSpin, spinAx, G } from './physics.js';
import { blockGrade, labCfg, labOn, labShot, smashFly, LAB_MAX_X } from './spinLab.js';

export const WIN_SCORE = 5;
// 랠리 3회마다 공 속도 4%씩 증가 (최대 10단계 = 40%)
export const SPEED_STEP = 0; // 지금은 속도 증가 없음 (예: 0.04 = 3회마다 4%)
export const SPEED_MAX_LV = 10;

// 찬스볼·스매시 (1v1·2v2·AI 모두)
// 랠리가 CHANCE_RALLY회를 넘은 뒤 BAD로 친 공 = 찬스볼 (받는 사람에게 타이밍 소리를 들려줌)
// 찬스볼을 PERFECT로 받아치면 스매시: 공이 라켓 앞에 잠깐 멈췄다가(멈춤 = 연출) 빠르게 날아간다 (docs/dev/smash.md)
// 스매시를 어설프게(BAD, 또는 GOOD 범위 밖 블록) 받으면 아웃
export const CHANCE_RALLY = 6;
// 💥 멈춤 시간(초): 스매시 연출마다 구간이 조금씩 다름(사용자 확정 12/12 — '보기만 다름'의 예외).
// 모든 연출은 SMASH_PAUSE_LIMIT 안에서만 정한다(차이를 작게). 멈춤 동안 공 소식이 받는 사람에게 도착해서 인터넷이 느려도 끊김 없이 보인다
export const SMASH_PAUSE_LIMIT = [0.7, 1.1];
// 🎬 전설 컷신(12/15 사용자 확정): 평소엔 짧은 버전(SMASH_PAUSE)만. **어느 팀이든 CUT_SCORE점 이상**(매치 포인트·듀스)
// 이거나 **보이는 랠리 CUT_RALLY회 이상**이면 전설 스매시마다 항상 컷신(한 포인트에 한 번 제한 없음) — 최대 4초.
// 연출 id → 컷신 길이(초). 컷신이 아닌 전설 스매시는 SMASH_PAUSE 구간 그대로
export const SMASH_CUT = { winter: 3.2, samurai: 3.2, western: 3.2, bakery: 3.2, fishing: 3.2, neon: 3.2, meteor: 3.2, triangle: 3.2, blackout: 3.2, incursion: 3.2, prism: 3.2 };
export const SMASH_CUT_MAX = 4;
// 연출 id(items.js smash_*의 fx) → [최소, 최대] (사용자 확정 12/12: 번개는 번쩍 빠르게, 만화는 뜸 들이기)
export const SMASH_PAUSE = { basic: [0.8, 1.0], fire: [0.85, 1.05], bolt: [0.7, 0.9], comic: [0.9, 1.1], winter: [1.0, 1.1], samurai: [1.0, 1.1], western: [1.0, 1.1], bakery: [1.0, 1.1], fishing: [1.0, 1.1], neon: [1.0, 1.1], meteor: [1.0, 1.1], triangle: [1.0, 1.1], blackout: [1.0, 1.1], incursion: [1.0, 1.1], prism: [1.0, 1.1] };
// 💥 날아가는 시간(초): 공 출발 → 받는 사람이 칠 이상적인 순간. 연출과 상관없이 모두 같음(사용자 확정 12/12)
export const SMASH_FLY = [0.35, 0.5];
// 테스트 버전·개발 중에만: 주소 끝 ?smashpause=0.8,1.0&smashfly=0.35,0.5&smashcut=1 로 바꿔 보기 (두 창 모두 같은 주소로)
const TUNE = (() => {
  try {
    const env = import.meta.env || {};
    if (!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production'))) return {};
    const q = new URLSearchParams(location.search);
    const pair = (k, lo, hi) => {
      const a = (q.get(k) || '').split(',').map(Number);
      if (a.length !== 2 || !a.every(Number.isFinite)) return null;
      const r = a.map((x) => Math.max(lo, Math.min(hi, x)));
      return r[0] <= r[1] ? r : null;
    };
    return { pause: pair('smashpause', 0.5, 2), fly: pair('smashfly', 0.2, 1), cut: q.get('smashcut') === '1' }; // ?smashcut=1 = 전설 스매시마다 컷신(시험용)
  } catch { return {}; }
})();
// 스매시 하나의 멈춤·날아가는 시간 (seed로 정해서 모든 PC가 같은 값). fx = 친 사람의 스매시 연출 id, cut = 🎬 컷신으로 멈추나
export function smashTiming(s, fx = 'basic', cut = false, flyOf = null) {
  const r = rng((s ^ 0x5bd1e995) >>> 0);
  const [p0, p1] = TUNE.pause || SMASH_PAUSE[fx] || SMASH_PAUSE.basic;
  const [f0, f1] = flyOf || TUNE.fly || SMASH_FLY; // flyOf = 🧪 김제빵 실험실 값
  const pause = p0 + r() * (p1 - p0), fly = f0 + r() * (f1 - f0);
  return { pause: cut && SMASH_CUT[fx] ? Math.min(SMASH_CUT_MAX, SMASH_CUT[fx]) : pause, fly };
}
// 🎬 이 스매시에 컷신을 붙이나: 컷신이 있는 연출 + (어느 쪽이든 CUT_SCORE점 이상 또는 랠리 CUT_RALLY회 이상)
// score는 이번 포인트가 시작될 때 점수(포인트 중엔 안 바뀜) — 방장 match.score와 상대 PC game.score가 같아서 예측도 같다
export const CUT_SCORE = 4;
export const CUT_RALLY = 30;
export const smashCut = (fx, score, shown) => !!SMASH_CUT[fx] && (TUNE.cut || (score?.[0] ?? 0) >= CUT_SCORE || (score?.[1] ?? 0) >= CUT_SCORE || shown >= CUT_RALLY);
export const SMASH_OUT = true;

// 테스트 버전·개발 중에만: ?spin=0 · ?ringsync=0 · ?fast=0 · ?spint=0.55~1.20 · ?ringlate=0~0.75 로 바꿔 보기
const SPIN_TUNE = (() => {
  try {
    const env = import.meta.env || {};
    if (!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production'))) return {};
    const q = new URLSearchParams(location.search);
    const out = {};
    if (q.get('spin') === '0') out.spin = false;
    if (q.get('ringsync') === '0') out.ringSync = false;
    if (q.get('fast') === '0') out.fast = false;
    const rawSpinT = q.get('spint');
    if (rawSpinT !== null && rawSpinT !== '') {
      const spint = Number(rawSpinT);
      if (Number.isFinite(spint)) out.spinT = Math.max(0.55, Math.min(1.20, spint));
    }
    const rawRingLate = q.get('ringlate');
    if (rawRingLate !== null && rawRingLate !== '') {
      const rl = Number(rawRingLate);
      if (Number.isFinite(rl)) out.ringLate = Math.max(0, Math.min(0.75, rl));
    }
    return out;
  } catch { return {}; }
})();
export const SPIN_CFG = { spin: SPIN_TUNE.spin ?? true, ringSync: SPIN_TUNE.ringSync ?? true, fast: SPIN_TUNE.fast ?? true, spinT: SPIN_TUNE.spinT ?? 0.84, ringLate: SPIN_TUNE.ringLate ?? 0.52 };

// 인터넷 지연: 네트워크 너머 선수의 타격이 방장에게 늦게 도착하면, 공이 이미 그만큼 날아간 것으로 계산돼
// 받는 사람 화면에 공이 '날아오지도 않았는데' 놓침이 될 수 있다. 그래서 늦게 온 타격은 공이 라켓에 조금 더
// 머물다 출발하게 해서, 도착한 시점에 공이 날아가 있던 시간이 LATE_OK초를 넘지 않게 한다.
export const LATE_OK = 0.15;
// 반대 방향(방장이 계산한 공이 받는 사람 PC에 늦게 도착)도 같은 방법: 받는 사람이 네트워크 너머에 있으면
// 그 사람의 연결 지연(편도, 참가자 PC가 재서 ping에 실어 보냄)만큼 공이 라켓에 더 머물다 출발한다. 최대 RECV_LAG_MAX초
export const RECV_LAG_MAX = 0.2;
// 네트워크 렛: 받는 사람 PC가 공 소식을 LET_LATE초 넘게 늦게 받았다고 알려 왔고 그 공을 놓쳤으면
// 실점 대신 점수 없이 다시 서브. 선수마다 한 경기에 LET_MAX번까지 (그다음부터는 원래대로 실점)
export const LET_LATE = 0.3;
export const LET_MAX = 3;
// ⏱️ 자동 서브 (사용자 확정 12/17): 1대1·2대2에서 서브할 사람이 SERVE_AUTO초 동안 토스하지 않으면 방장이 대신 서브.
// 마지막 SERVE_CD초는 모든 화면에 3·2·1 카운트다운. 서브 헛스윙으로 다시 서브할 땐 시간을 새로 주지 않음(카운트다운은 다 보이게)
export const SERVE_AUTO = 10;
export const SERVE_CD = 3;

// 한 번의 타격 결과 계산. 방장과 상대 PC가 같은 입력이면 똑같은 결과가 나온다 (상대 PC의 예측용)
// incoming: 지금 받는 공의 종류 ('chance' | 'smash' | null), dt: 이상적인 타격 시각과의 차이
// fx: 친 사람의 스매시 연출 id (멈춤 시간 구간이 연출마다 조금 다름, SMASH_PAUSE)
export function computeShot({ mode, seed, shotIdx, rally, segs, serve, side, t, grade, dir, hold, incoming = null, dt = 0, fx = 'basic', score = null, spin = 0, spinScale = 1, power = 0.5, feed = null, lab = labOn(mode) }) {
  const L = lab, cfg = labCfg(mode); // 🧪 김제빵 실험실 규칙 (spinLab.js). power = 0 느리게 · 1 빠르게 휘두름, feed = 김제빵이 보낼 공 고정
  const from = ballPos(segs, t);
  const d = dir > 0.3 ? 1 : dir < -0.3 ? -1 : 0;
  const sp = (SPIN_CFG.spin && grade !== 'block' && !(L && grade === 'bad')) ? cleanSpin(spin) : 0; // 🧪 BAD면 안 휘는 약한 공
  const hasSpin = Math.abs(sp) > 0;
  const s = (seed + shotIdx * 7919) >>> 0;
  // 랠리 수: AI 모드는 내가 친 횟수, 1v1은 양쪽 합계
  const rallyNow = rally + 1;
  const shown = mode === 'ai' ? Math.ceil(rallyNow / 2) : rallyNow;
  const speedLv = SPEED_STEP > 0 ? Math.min(SPEED_MAX_LV, Math.floor(shown / 3)) : 0;
  const tier = rallyTier(mode, rally); // 랠리 단계 (physics.js TIER_RALLY)
  let kind = null;
  if (!serve) {
    const looseBlock = grade === 'block' && Math.abs(dt) > winFor(dt, tier).good;
    const poor = grade === 'bad' || looseBlock;
    // 블록도 찬스볼이 되는 경우: 1단계부터 GOOD 범위 밖 블록, 2단계부터 모든 블록
    const weak = grade === 'bad' || (grade === 'block' && (tier >= 2 || (tier >= 1 && looseBlock)));
    if (incoming === 'smash' && SMASH_OUT && poor) kind = 'out';
    else if (incoming === 'chance' && grade === 'perfect') kind = 'smash';
    else if (weak && rallyNow > CHANCE_RALLY) kind = 'chance';
    else if (SPIN_CFG.fast && !L && incoming === 'spin' && grade === 'perfect' && !hasSpin) kind = 'fast'; // 초고속 역습 직선
    else if (hasSpin && (grade === 'perfect' || grade === 'good')) kind = 'spin';
  } else if (hasSpin && (grade === 'perfect' || grade === 'good')) {
    kind = 'spin';
  }
  // 🧪 실험실 블록: PERFECT만 살아남는다(느리고 높은 공). GOOD·BAD = 찬스볼, 스매시를 BAD로 막으면 네트에 걸리거나 나감(스윙 BAD와 같음). 랠리 단계와 상관없이 늘 같음, 아직 찬스볼이 안 나오는 초반의 GOOD·BAD는 느리고 높은 공
  let pg = grade; // 공을 보낼 때 쓰는 등급
  if (L && !serve && grade === 'block') {
    const bq = blockGrade(dt, winFor(dt, tier));
    kind = bq === 'bad' && incoming === 'smash' && SMASH_OUT ? 'out' : bq !== 'perfect' && rallyNow > CHANCE_RALLY ? 'chance' : null;
    pg = kind === 'chance' ? 'bad' : 'block';
  }
  if (feed === 'chance' || feed === 'smash') kind = serve ? kind : feed;
  const lb = L ? labShot(pg, kind === 'spin', power, cfg) : null;
  const speed = (1 + speedLv * SPEED_STEP) * (lb ? lb.speed : 1);
  const cut = kind === 'smash' && smashCut(fx, score, shown);
  const sm = kind === 'smash' ? smashTiming(s, fx, cut, L ? smashFly(cfg.smashT) : null) : null;
  const ax = (SPIN_CFG.spin && hasSpin && kind !== 'smash' && kind !== 'out' && kind !== 'fast') ? spinAx(side, grade, sp, spinScale * (lb?.bend ?? 1), d) : 0;
  const spPlan = serve ? planServe(from, side, grade, d, s, ax, sp) : null; // 서브: 내 쪽에 한 번 튀고 넘어감
  const ps = sm ? planSmash(from, side, d, s, sm.fly) : null; // 스매시: 속도 + 회전(중력 sg)
  // 스매시를 어설프게 받음: 일찍 쳤거나 블록이면 네트, 늦게 쳤으면 길게·하늘로 (physics.js planOut)
  const po = kind === 'out' ? planOut(from, side, d, s, (grade === 'block' && !L) || dt < 0) : null;
  const v = spPlan ? spPlan.v : ps ? ps.v : po ? po.v : kind === 'fast' ? planShot(from, side, 'fast', d, s, false, speed, G, null, 0, 0) : planShot(from, side, pg, d, s, false, speed, lb?.g ?? G, null, ax, sp, lb ? lb.T ?? null : grade === 'perfect' ? SPIN_CFG.spinT : null);
  const sg = ps ? ps.g : !serve && lb?.g ? lb.g : null; // 🧪 스핀은 중력을 약하게 해서 느려도 낮게
  const sv = spPlan ? spPlan.sv : null;
  const outAx = (!serve && !sm && kind !== 'out' && kind !== 'fast' && ax) ? ax : null;
  const serveAx = spPlan?.serveAx || null;
  // 스매시: 멈춤 시간 동안 라켓 앞에 머문다. 인터넷 지연 때문에 늘어난 hold(LATE_OK·RECV_LAG_MAX)는 멈춤 안에 흡수
  const t0 = t + (sm ? Math.max(hold, sm.pause) : hold);
  const out = simulate(from, v, t0, 'hit', {
    side, grade, smash: kind === 'smash', serve: sv,
    ...(sg ? { g: sg } : null),
    ...(outAx ? { ax: outAx } : null),
    ...(serveAx ? { serveAx } : null),
  });
  return { from, v, sv, sg, ax: outAx, serveAx, spin: kind === 'spin' ? sp : 0, fx, cut, t0, segs: out, speedLv, shotIdx, kind, outType: po ? po.type : undefined, next: findIdealHit(out, 1 - side, L ? LAB_MAX_X : undefined), ...(L ? { lab: true, hard: !serve && power === 1 && kind !== 'spin' && kind !== 'smash' && kind !== 'chance' && (grade === 'perfect' || grade === 'good') } : null) };
}

// AI(탁구왕 김제빵): 연습 상대라서 절대 실수하지 않는다 (헛스윙·아웃 없음, 스매시도 다 받아냄)
// 공이 올 때마다 아래 확률로 어떻게 칠지 정한다. 가끔 BAD(약한 공)를 줘서 찬스볼 연습이 되게
// smash = 내 찬스볼이 오면 스매시로 받아칠 확률, dir = 왼쪽/가운데/오른쪽으로 보낼 확률
export const AI_NAME = '탁구왕 김제빵';
export const AI_LOOK = { paddle: 'paddle_pan', head: 'head_npc_baker', body: 'body_npc_baker', face: 'face_mustache' }; // 김제빵 꾸미기 (프라이팬 + '제빵 명장' 옷 = 숨은 단골 보상과 같은 옷, npc.md 6장)
export const KIM_ID = 'kim'; // 광장 2대2에서 김제빵이 선 자리의 선수 id (방장 PC의 AI)
export const AI = { perfect: 0.44, good: 0.36, block: 0.10, bad: 0.10, smash: 0.75, dir: [0.42, 0.16, 0.42] };
const AI_DT = { perfect: [0, 0.018], good: [0.045, 0.064], bad: [0.085, 0.100], block: [0, 0.035] };

function aiPlan(incoming, rally = 0, mode = 'ai') {
  const shown = mode === 'ai' ? Math.ceil(rally / 2) : rally;
  const cfg = (shown <= 3 && AI.bad < 0.9)
    ? { perfect: 0.26, good: 0.44, block: 0.15, bad: 0.15, dir: [0.38, 0.24, 0.38], smash: 0.6 }
    : AI;
  let grade;
  if (incoming === 'chance' && Math.random() < cfg.smash) grade = 'perfect';
  else {
    let r = Math.random() * (cfg.perfect + cfg.good + cfg.block + cfg.bad);
    for (const g of ['perfect', 'good', 'block', 'bad']) {
      grade = g;
      if ((r -= cfg[g]) < 0) break;
    }
  }
  if (incoming === 'smash' && grade === 'bad') grade = 'good'; // 스매시를 BAD로 받으면 아웃이 되므로
  const [a, b] = AI_DT[grade];
  const dt = (a + Math.random() * (b - a)) * (Math.random() < 0.5 ? -1 : 1);
  const rd = Math.random();
  const dir = rd < cfg.dir[0] ? -1 : rd < cfg.dir[0] + cfg.dir[1] ? 0 : 1;
  let spin = 0, spinScale = 1;
  if (grade === 'perfect' || grade === 'good') {
    if (shown <= 3) {
      if (Math.random() < 0.30) {
        spin = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.20);
        spinScale = 0.8;
      }
    } else if (incoming === 'spin' && shown >= 7 && grade === 'perfect' && Math.random() < 0.45) {
      spin = 0; // 상대 스핀에 역습 직선(FAST!) 반격
    } else if (Math.random() >= 0.45) {
      const mag = 0.65 + Math.random() * 0.35;
      const sign = dir !== 0 ? (Math.random() < 0.65 ? Math.sign(dir) : -Math.sign(dir)) : (Math.random() < 0.5 ? -1 : 1);
      spin = sign * mag;
      spinScale = 1.0;
    }
  }
  return { grade, dt, dir, spin, spinScale };
}

// 치는 순서 (선수 = {side, slot}). 1v1·AI는 두 명이 번갈아.
// 2v2는 1점마다 받는 짝이 바뀜(12/16 사용자 요청): 짝수 점 A1 → B1 → A2 → B2 / 홀수 점 A1 → B2 → A2 → B1.
// 서브는 turn = (점수 합) % 4 → A1 · B2 · A2 · B1 순으로 네 명 모두 한 번씩 (받는 사람도 B1 · A2 · B2 · A1 모두 한 번씩)
// points = 지금까지 난 점수의 합 (방장과 모든 화면이 같은 점수로 같은 순서를 만든다)
export function hitOrder(mode, points = 0) {
  if (mode !== '2v2') return [{ side: 0, slot: 0 }, { side: 1, slot: 0 }];
  const b = points % 2 ? [1, 0] : [0, 1];
  return [{ side: 0, slot: 0 }, { side: 1, slot: b[0] }, { side: 0, slot: 1 }, { side: 1, slot: b[1] }];
}

export class Match {
  // isRemote(side, slot): 네트워크 너머에 있는 선수인지 (입력이 늦게 도착하므로 판정 대기 시간을 늘림)
  // lagOf(side, slot): 그 선수 PC까지 방장 소식이 가는 데 걸리는 시간(초, 편도). 이 PC 선수는 0
  // bots: 김제빵이 대신 치는 자리 [{side, slot}] (광장 2대2에 3명일 때 김제빵 부르기, docs/dev/plaza.md 4장). 방장 PC가 AI로 친다
  // fxOf(side, slot): 그 선수의 스매시 연출 키 (smashLook.js smashLookId — 멈춤 시간이 연출마다 조금 다름)
  constructor({ mode, emit, seed = (Math.random() * 1e9) | 0, isRemote = () => false, lagOf = () => 0, bots = [], fxOf = () => 'basic', lab = null }) {
    this.rule = lab; // 새 규칙(spinLab.js)으로 하나. null = 혼자 하기의 조절판 스위치대로
    this.isRemote = isRemote;
    this.fxOf = fxOf;
    this.bots = new Set(bots.map((b) => `${b.side}:${b.slot || 0}`));
    this.lagOf = lagOf;
    this.lets = {}; // 선수('side:slot')별 네트워크 렛 횟수
    this.late = null; // 받는 사람이 '늦게 받았어요'라고 알려 온 공 {side, slot, idx}
    this.missed = null; // 방금 놓친 공 (점수가 나기 전까지, 늦은 알림이 뒤따라오면 렛으로 바꾼다)
    this.mode = mode; // 'ai' | '1v1' | '2v2'
    this.order = hitOrder(mode);
    this.turn = 0; // 다음에 칠 사람 (order의 번호)
    this.emit = emit;
    this.seed = seed;
    this.shotIdx = 0;
    this.score = [0, 0];
    this.server = 0;
    this.phase = 'idle';
    this.segs = null;
    this.expect = null;
    this.rally = 0;
    this.incoming = null; // 지금 날아가는 공의 종류 ('chance' | 'smash' | null)
    this.pending = null; // 예약된 다음 동작 {t, fn}
    this.autoAt = null; // ⏱️ 자동 서브 시각 (사람이 서브할 차례일 때만)
  }

  get L() { return this.rule ?? labOn(this.mode); }
  isBot(side, slot = 0) { return this.bots.has(`${side}:${slot}`); }

  start(now) {
    this.emit({ type: 'start', mode: this.mode, seed: this.seed, score: [...this.score], server: this.server, shotIdx: this.shotIdx, order: this.order.map((o) => ({ ...o })) });
    this.readyServe(now);
  }

  // again = 서브 헛스윙 뒤 다시 서브 (⏱️ 자동 서브 시간을 새로 주지 않음)
  readyServe(now, again = false) {
    if (this.mode === 'ai') this.turn = 0; // AI 모드는 항상 내가 서브
    this.phase = 'serve';
    // 김제빵 차례면 잠깐 뒤 스스로 토스
    const who = this.order[this.turn];
    const bot = this.isBot(who.side, who.slot);
    if (bot) this.pending = { t: now + 1.3, fn: (n) => this.toss(who.side, n, (Math.random() - 0.5) * 0.4, who.slot) };
    // ⏱️ 사람이 서브할 차례면 SERVE_AUTO초 뒤 자동 서브 (혼자 하기는 기다리는 사람이 없어서 안 함)
    this.autoAt = this.mode === 'ai' || bot ? null : again && this.autoAt ? Math.max(this.autoAt, now + SERVE_CD) : now + SERVE_AUTO;
    this.segs = null;
    this.expect = null;
    this.rally = 0;
    this.incoming = null;
    this.late = null;
    this.missed = null;
    // order: 치는 순서를 방장이 직접 알려 줌 (12/16 — 화면마다 자기 코드로 계산하면, 업데이트 전 창을 연 사람은 순서가 달라 서브할 사람이 안 나타났다)
    // auto = ⏱️ 자동 서브까지 남은 초 (받은 화면이 자기 시계로 카운트다운)
    this.emit({ type: 'serveReady', server: this.server, turn: this.turn, score: [...this.score], order: this.order.map((o) => ({ ...o })), ...(this.autoAt ? { auto: +(this.autoAt - now).toFixed(2) } : null) });
  }

  // 서버가 클릭: 토스 (auto = ⏱️ 시간이 지나 방장이 대신 하는 서브)
  toss(side, t, x = 0, slot = 0, auto = false) {
    const who = this.order[this.turn];
    if (this.phase !== 'serve' || side !== who.side || slot !== who.slot) return;
    const { segs, ideal } = tossSegs(side, t, x);
    this.phase = 'toss';
    this.segs = segs;
    this.expect = { ...ideal, slot, whiffed: false };
    if (this.isBot(side, slot)) { const pl = aiPlan(null); this.expect.ai = { ...pl, grade: pl.grade === 'perfect' ? 'perfect' : 'good' }; } // 김제빵 서브는 늘 들어감
    // ⏱️ 자동 서브: 가운데로 GOOD, 늘 들어감. 사람이 이 공을 치는 건 받지 않음 (화면마다 결과가 달라지지 않게)
    if (auto) this.expect.ai = { grade: 'good', dt: 0, dir: 0, auto: true };
    this.emit({ type: 'toss', side, slot, t, x, ...(auto ? { auto: true } : null) });
  }

  // 스윙 입력 (t = 클릭 시각, dir = 화면 좌우 -1~1, isSwing = 위로 올리며 클릭, spin = 궤적 곡률 -1~1)
  // now = 네트워크로 받은 입력이 방장에게 도착한 시각 (주면 늦게 온 만큼 공 출발을 늦춘다, LATE_OK 참고)
  swing(side, t, dir, isSwing, slot = 0, now = null, spin = 0, power = 0.5) {
    const ex = this.expect;
    if (!ex || ex.side !== side || ex.slot !== slot || ex.whiffed || ex.ai?.auto) return;
    if (this.phase !== 'toss' && this.phase !== 'rally') return;
    const d = dir > 0.3 ? 1 : dir < -0.3 ? -1 : 0;
    const sp = (isSwing && SPIN_CFG.spin) ? cleanSpin(spin) : 0;
    power = power === 0 || power === 1 ? power : 0.5; // 상대 PC가 보낸 값도 셋 중 하나로만
    const grade = judge(t - ex.t, isSwing, rallyTier(this.mode, this.rally));
    if (grade === 'early') return;
    if (grade === 'miss') {
      if (t < ex.t) {
        ex.whiffed = true;
        this.emit({ type: 'whiff', side, slot, t });
      }
      return;
    }
    const hold = now === null ? HOLD : Math.max(HOLD, now - LATE_OK - t);
    this.hit(side, t, grade, d, hold, slot, t - ex.t, false, sp, 1, power);
  }

  // hold: 사람이 친 공은 방향을 읽는 동안 잠깐 라켓에 머문 뒤 출발
  hit(side, t, grade, dir, hold = 0, slot = 0, dt = 0, auto = false, spin = 0, spinScale = 1, power = 0.5) {
    // 받는 사람이 네트워크 너머면 소식이 도착할 시간만큼 출발을 늦춘다 (RECV_LAG_MAX 참고)
    const recv = this.order[(this.turn + 1) % this.order.length];
    hold += Math.min(RECV_LAG_MAX, Math.max(0, this.lagOf(recv.side, recv.slot) || 0));
    this.late = null;
    this.missed = null;
    let feed = null;
    if (this.L) {
      if ((side === 1 && this.mode === 'ai') || (this.isBot(side, slot) && !auto)) { // 🧪 김제빵도 같은 5방향으로 (스핀이면 그 쪽 코스로 끝까지)
        feed = labCfg(this.mode).feed;
        if (feed) grade = feed === 'chance' ? 'bad' : 'perfect';
        if (feed === 'spin' && !cleanSpin(spin)) spin = dir || (Math.random() < 0.5 ? -1 : 1);
        else if (feed && feed !== 'spin') spin = 0;
        spinScale = 1;
        power = Math.random() < 0.5 ? 0 : 1;
        if (grade === 'block') dt = Math.sign(dt || 1) * [0.02, 0.02, 0.055][Math.floor(Math.random() * 3)]; // 블록도 가끔 어설프게(찬스볼). BAD는 스매시를 받을 때 아웃이라 안 냄
      }
      if (cleanSpin(spin)) dir = spin = Math.sign(dir || spin);
    }
    const shot = computeShot({
      mode: this.mode, seed: this.seed, shotIdx: this.shotIdx, rally: this.rally,
      segs: this.segs, serve: this.phase === 'toss', side, t, grade, dir, hold, incoming: this.incoming, dt, fx: this.fxOf(side, slot), score: this.score, spin, spinScale, power, feed, lab: this.L,
    });
    this.incoming = shot.kind === 'out' ? null : shot.kind;
    this.shotIdx++;
    this.segs = shot.segs;
    this.phase = 'rally';
    this.rally++;
    this.turn = (this.turn + 1) % this.order.length;
    const nextSlot = this.order[this.turn].slot;
    this.expect = shot.next ? { ...shot.next, slot: nextSlot, whiffed: false } : null;
    // AI 차례면 이번 공을 어떻게 칠지 미리 정해 둔다
    if (this.expect && ((this.mode === 'ai' && this.expect.side === 1) || this.isBot(this.expect.side, this.expect.slot))) this.expect.ai = aiPlan(this.incoming, this.rally, this.mode);
    this.emit({ type: 'shot', side, slot, turn: this.turn, t, t0: shot.t0, p: shot.from, v: shot.v, sv: shot.sv, sg: shot.sg, ...(shot.ax ? { ax: shot.ax } : null), ...(shot.serveAx ? { serveAx: shot.serveAx } : null), ...(shot.spin ? { spin: shot.spin } : null), fx: shot.kind === 'smash' ? shot.fx : undefined, cut: shot.cut || undefined, grade, rally: this.rally, speedLv: shot.speedLv, idx: shot.shotIdx, kind: shot.kind, ...(shot.lab ? { lab: true } : null), ...(shot.hard ? { hard: true } : null), ...(auto ? { auto: true } : null) });
    if (!shot.next) {
      // 스매시 실패가 하늘로 솟으면 떨어질 때까지 기다렸다 점수 (처음 닿는 때 + 0.15초)
      const land = shot.kind === 'out' ? shot.segs.find((g, i) => i > 0 && g.ev !== 'net') : null;
      this.pointTo(1 - side, Math.max(shot.t0 + 0.8, land ? land.t0 + 0.15 : 0), 'fault');
    }
  }

  pointTo(winner, at, reason) {
    this.phase = 'point';
    this.expect = null;
    this.pending = {
      t: at,
      fn: (now) => {
        this.missed = null; // 점수가 났으면 더는 렛으로 못 바꿈
        if (this.mode === 'ai') {
          this.emit({ type: 'rallyEnd', rally: this.rally });
          this.pending = { t: now + 1.0, fn: (n) => this.readyServe(n) };
          return;
        }
        this.score[winner]++;
        const [a, b] = this.score;
        const done = (a >= WIN_SCORE || b >= WIN_SCORE) && Math.abs(a - b) >= 2;
        this.emit({ type: 'point', winner, score: [...this.score], reason, deuce: a >= 4 && b >= 4 && a === b });
        if (done) {
          this.phase = 'over';
          this.pending = { t: now + 1.2, fn: () => this.emit({ type: 'gameOver', winner: a > b ? 0 : 1, score: [...this.score] }) };
          return;
        }
        // 1점마다 서브 교대 (2v2는 받는 짝도 바뀜, hitOrder)
        this.order = hitOrder(this.mode, a + b);
        this.turn = (a + b) % this.order.length;
        this.server = this.order[this.turn].side;
        this.pending = { t: now + 1.4, fn: (n) => this.readyServe(n) };
      },
    };
  }

  // 받는 사람 PC가 '공 소식(idx번 공)을 늦게 받았어요'라고 알려 옴
  reportLate(side, slot, idx, now) {
    if (this.mode === 'ai' || idx !== this.shotIdx - 1) return;
    if ((this.lets[`${side}:${slot}`] || 0) >= LET_MAX) return;
    this.late = { side, slot, idx };
    const m = this.missed;
    if (m && m.idx === idx && m.side === side && m.slot === slot) this.netLet(side, slot, now); // 놓친 뒤에 알림이 도착
  }

  // 네트워크 렛: 점수 없이 같은 서버가 다시 서브
  netLet(side, slot, now) {
    const key = `${side}:${slot}`;
    this.lets[key] = (this.lets[key] || 0) + 1;
    this.late = null;
    this.missed = null;
    this.phase = 'point';
    this.expect = null;
    const [a, b] = this.score;
    this.order = hitOrder(this.mode, a + b);
    this.turn = (a + b) % this.order.length;
    this.server = this.order[this.turn].side;
    this.emit({ type: 'let', side, slot, left: LET_MAX - this.lets[key] });
    this.pending = { t: now + 1.6, fn: (n) => this.readyServe(n) };
  }

  update(now) {
    if (this.pending && now >= this.pending.t) {
      const p = this.pending;
      this.pending = null;
      p.fn(now);
    }
    // ⏱️ 서브할 사람이 SERVE_AUTO초 동안 토스하지 않음 → 대신 서브
    if (this.phase === 'serve' && this.autoAt && now >= this.autoAt) {
      const who = this.order[this.turn];
      this.toss(who.side, now, 0, who.slot, true);
    }
    const ex = this.expect;
    if (!ex) return;
    // AI가 받아침 (항상 받아냄)
    if (ex.ai && now >= ex.t + ex.ai.dt) {
      this.hit(ex.side, ex.t + ex.ai.dt, ex.ai.grade, ex.ai.dir, 0, ex.slot || 0, ex.ai.dt, !!ex.ai.auto, ex.ai.spin || 0, ex.ai.spinScale ?? 1);
      return;
    }
    const margin = this.isRemote(ex.side, ex.slot) ? 0.45 : 0.12; // 네트워크 지연 여유
    if (now > ex.t + WIN_LATE.bad + HOLD + margin) {
      if (this.phase === 'toss') {
        // 서브 헛스윙은 실점 없이 다시 토스
        this.phase = 'point';
        this.expect = null;
        this.emit({ type: 'serveMiss', side: ex.side, slot: ex.slot });
        this.pending = { t: now + 1.1, fn: (n) => this.readyServe(n, true) };
      } else {
        const idx = this.shotIdx - 1, L = this.late;
        if (L && L.idx === idx && L.side === ex.side && L.slot === ex.slot) { this.netLet(ex.side, ex.slot, now); return; }
        this.emit({ type: 'miss', side: ex.side, slot: ex.slot, t: now });
        this.pointTo(1 - ex.side, now + 0.9, 'miss');
        this.missed = { side: ex.side, slot: ex.slot, idx };
      }
    }
  }
}
