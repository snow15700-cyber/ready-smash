// 🐋 대어잡이 순서표 (docs/dev/bigfish.md 3·3-1·6장): 씨앗 숫자 하나 + 막 번호 + TUNE → 그 막의 '누구에게 언제 당길지·언제 !·CPU가 놓칠지'가 모두 미리 정해짐.
// 막 = 따로 한 판(3-1장, 사용자 확정 12/5) → 순서표도 막마다 하나. 같은 씨앗·같은 막·같은 TUNE이면 모든 PC에서 똑같은 표(결정론적)
// → 3단계 온라인에서 방장이 씨앗 + 시작 시각만 보내면 됨. 누가 실수해도 표는 안 바뀜(랠리는 안 멈춤).
// 브라우저 시계·화면과 상관없는 순수 계산 — 노드에서도 돌아감(scripts/bigfish-sched.mjs).
import { rng } from '../../util.js';

// 막 a(0·1·2)의 씨앗 (막마다 다른 순서)
const actSeed = (seed, a) => ((seed >>> 0) ^ Math.imul(a + 1, 0x9e3779b1)) >>> 0;

// tune = TUNE 같은 모양(값 하나 또는 [1막, 2막, 3막]) · act = 막 번호 · lanes = 칸 수 · humans = 사람 칸 번호들('!'은 사람만)
// ⚡ 잘하면 '!' 앞당기기(사용자 확정 12/5): 당김마다 판정 점수(Perfect earnP · Good earnG · Miss earnM)가 쌓여 '!' 간격(점수)을 채움.
//  순서표는 '모두 Miss'(당김 하나 = earnM점)로 미리 셈 → 실제 판정이 나오면 그 차이(bonus)만큼 더 빨리 채워짐. 최소 간격(spikeMin)은 그대로.
//  꾹 = 시작·끝 반씩, 반격 = 세 칸 평균(반격은 원래 간격에 안 셈 → 잘 막은 만큼만 보탬). 연습엔 안 씀(game.js)
export const earnBonus = (tune, res) => { const m = tune.earnM > 0 ? tune.earnM : 1; return ((res === 'Perfect' ? tune.earnP : res === 'Good' ? tune.earnG : m) - m) / m; }; // 당김 몇 번어치
const atAct = (tune, k, a) => (Array.isArray(tune[k]) ? tune[k][Math.min(a, tune[k].length - 1)] : tune[k]);
// 원 하나의 판정 → '!'까지 남은 당김을 얼마나 줄이나(+ 앞당김 / − 늦춤). 게임(game.js)·점검(makeSchedule·scripts)이 같이 씀
//  kind: pull · reel(꾹 시작) · tail(꾹 끝) · counter·heave(세 칸 평균) · relay(릴레이 전체 = 당김 한 번어치, n = 릴레이 원 수)
//  🎯 보통 원(당김·꾹) Miss = missLate 당김어치 늦게(사용자 확정 12/8, 꾹은 시작·끝 반씩 · 1막 0)
export function ringBonus(tune, act, kind, res, { lanes = 3, n = lanes } = {}) {
  const share = kind === 'reel' || kind === 'tail' ? 0.5 : kind === 'counter' || kind === 'heave' ? 1 / lanes : kind === 'relay' ? 1 / Math.max(1, n) : 1;
  let x = tune.earn ? share * earnBonus(tune, res) : 0;
  if (res === 'Miss' && (kind === 'pull' || kind === 'reel' || kind === 'tail')) x -= share * (atAct(tune, 'missLate', act) || 0);
  return x;
}
// 🌊💪 릴레이·영차 묶음 결과: 모두 성공 = relayBonus·heaveBonus 앞당김 · 한 명이라도 놓침 = coopMiss 늦게(사용자 확정 12/8, 1막 0)
export function groupBonus(tune, act, kind, results) {
  if (results.every((r) => r !== 'Miss')) return tune.earn ? (atAct(tune, kind === 'relay' ? 'relayBonus' : 'heaveBonus', act) ?? 1.5) : 0;
  return -(atAct(tune, 'coopMiss', act) || 0);
}

// 📣 '!' 응원하기(예전 이름 '우정 충전', 사용자 12/8 이름 바꿈) 발동 판정 — '!'를 안 받은 칸만 응원(둘·셋 박 원 2개씩):
//  - 응원하는 칸 하나(2명 '!'): 2번 중 1번 = 1(📣 응원 성공), 2번 = 2(🔥 초강력 응원) · 3명 '!'면 응원 없음
//  - 응원하는 칸 둘 — 3인: 4번 중 2번↑ = 1, 3~4번 = 2 · 2인+사장님: 사람 동료 1번↑이면 발동(합 3~4번이면 2) · 혼자 연습: 사장님 2번↑ = 1, 3~4번 = 2
export function cheerEval(hits, humanAllyHits, hCount, total = 4) {
  if (total <= 2) return hits >= 2 ? 2 : hits >= 1 ? 1 : 0;
  if (hCount === 2) return humanAllyHits >= 1 ? (hits >= 3 ? 2 : 1) : 0;
  return hits >= 3 ? 2 : hits >= 2 ? 1 : 0;
}
// 결정론적 사장님(CPU) 응원 판정 (약 70% 확률) — 모든 PC가 같은 결과
export function cpuCheerHit(seed, act, bang, gSeat, ci, prob = 0.7) {
  let x = ((seed >>> 0) ^ Math.imul(act + 11, 0x9e3779b1) ^ Math.imul(bang * 7 + gSeat * 3 + ci + 1, 0x85ebca6b)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x27d4eb2d) >>> 0;
  x ^= x >>> 13;
  return ((x >>> 0) / 4294967296) < prob;
}

// 💪 '끌어올려!!' 연타 결과(사용자 확정 12/8): taps = 칸마다 누른 수(사장님 칸 = mashCpu) → 게이지 = 합 ÷ (mashGoal × 칸 수), 1 넘으면 1
//  행운 주사위: 가득 +1 · mashHi(70%)↑ 0 · mashLo(40%)↑ −1 · 그 아래 −2 (최소 1개는 game.js fishSize). 못 채워도 잡음 — 크기만 달라짐
export function mashResult(tune, taps) {
  const goal = Math.max(1, tune.mashGoal ?? 15) * taps.length, sum = taps.reduce((x, y) => x + Math.max(0, y || 0), 0);
  const gauge = Math.min(1, sum / goal);
  const adj = gauge >= 1 ? 1 : gauge >= (tune.mashHi ?? 0.7) ? 0 : gauge >= (tune.mashLo ?? 0.4) ? -1 : -2;
  return { gauge, adj, sum, goal };
}

// 순서표 한 막 전체를 한 번에 (점검 스크립트·옛 방식). judge(e) = 그 원의 판정(흉내) → lag박 뒤에 점수 보탬 (게임과 같은 늦음)
export function makeSchedule(seed, tune, opt = {}) {
  const S = scheduler(seed, tune, opt), { judge, lag = 4 } = opt;
  if (!judge) return S.until(Infinity);
  let i = 0, dep = 0;
  const grps = new Map();
  while (!S.done) {
    S.step();
    for (; i < S.events.length && S.events[i].beat <= S.b - lag; i++) {
      const e = S.events[i];
      if (e.kind === 'spike') { // 여러 명 '!' = 모두 Perfect여야 수심 ▲ (사용자 확정 12/8 B)
        const key = `s:${e.bang}`, arr = grps.get(key) || []; arr.push(judge(e)); grps.set(key, arr);
        if (arr.length === (e.sn || 1) && arr.every((x) => x === 'Perfect')) { dep++; S.depth(1, e.beat); }
        continue;
      }
      const r = judge(e), act = opt.act || 0;
      if (e.kind === 'counter') { const key = `c:${e.grp}`, arr = grps.get(key) || []; arr.push(r); grps.set(key, arr); if (arr.length === lanesOf(opt) && arr.some((x) => x === 'Miss') && dep > 0) { dep--; S.depth(-1, e.beat); } }
      S.bonus(ringBonus(tune, act, e.kind, r, { lanes: lanesOf(opt), n: e.rn }));
      if (e.kind === 'reel' && r !== 'Miss') S.bonus(ringBonus(tune, act, 'tail', judge({ ...e, tail: true })));
      if (e.kind === 'relay' || e.kind === 'heave') {
        const key = `${e.kind}:${e.grp}`, arr = grps.get(key) || [];
        arr.push(r); grps.set(key, arr);
        if (arr.length === (e.kind === 'relay' ? e.rn : lanesOf(opt))) S.bonus(groupBonus(tune, act, e.kind, arr));
      }
    }
  }
  return S;
}
const lanesOf = (opt) => opt.lanes || 3;

// 순서표 만들기 (조금씩): step() = 다음 원 하나(또는 '!'·반격·릴레이·영차 묶음) · until(박) = 그 박까지 · bonus(x) = 다음 '!'까지 남은 당김을 x만큼 줄임
// 게임은 지금 박 + 몇 박 앞까지만 만들어 두고(game.js), 판정이 나올 때마다 bonus → 잘하는 팀은 '!'가 빨리 옴. 같은 씨앗 + 같은 판정이면 같은 표.
// 판정 점수가 '!' 순서에 들어가는 늦춤(박) — 남의 판정이 네트워크로 오는 동안 기다림 (만드는 앞섬 6박 + 여유 2박)
// 16박 = 게임이 미리 만들어 두는 박(지금 + 6~7박)보다 9박쯤 뒤 → 남의 판정·협동 보너스가 4초쯤 늦어도 모든 PC가 같은 박에 넣음
export const BONUS_LAG = 16;
export function scheduler(seed, tune, { act = 0, lanes = 3, humans = [1] } = {}) {
  const at = (k) => (Array.isArray(tune[k]) ? tune[k][Math.min(act, tune[k].length - 1)] : tune[k]);
  const rnd = rng(actSeed(seed, act));
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

  // ── 박 시각: 박 0 = 막 시작 (그 전 박 −countIn … −1 = 시작 카운트). 막 길이 = 마디(4박) 단위
  const bpm = at('bpm'), spb = 60 / bpm;
  let total = Math.max(8, Math.round(at('actSec') * (bpm / 60) / 4) * 4); // 막 끝 박
  const timeOf = (b) => b * spb; // 박 b(소수도 됨)의 시각(초, 박 0 = 0)

  // ── 당김·한 방 순서
  const events = [];
  let hum = humans.length ? humans : [0];
  const spikesOf = new Map([0, 1, 2].map((h) => [h, 0]));
  // 🌐 온라인(여럿이, bigfish.md 6장): 모든 PC가 같은 표를 만들게 — 판정 점수(bonus)는 '그 판정이 나온 박 + BONUS_LAG' 박을 만들 때 넣고,
  //  사람 바뀜(누가 나감)은 정해진 박부터. 남의 판정이 늦게 와도(0.5초쯤) 표는 같음
  const pend = [], humAt = [];
  const recent = []; // 최근 '!' 받은 사람 (한 사람이 연속 3번 받지 않게)
  const pullEvery = Math.max(1, Math.round(at('pullEvery')));
  const gap = () => { const lo = Math.max(1, Math.round(at('spikeMin'))); return int(lo, Math.max(lo, Math.round(at('spikeMax')))); };
  // 쉬는 제약(2막부터, 3-1장 사용자 확정): 한 방 친 사람은 바로 다음 당김 못 받음(= 아래 '방금 받은 칸엔 다시 안 감'으로 늘 지켜짐)
  //  · 꾹 버틴(줄 풀림) 사람은 바로 다음 '!' 못 받음 → 그 뒤 당김 coolPulls번 동안 '!' 후보에서 뺌. rests = 화면에 '💤 쉬는 중' 띄울 구간
  const cool = !!at('cool'), coolPulls = Math.max(1, Math.round(at('coolPulls'))), coolLeft = new Map(), rests = [], openRest = new Map();
  const reelP = at('reel') || 0, reelLen = Math.max(1, Math.round(at('reelLen')));
  // 🤝 3단계 협동 패턴: 1막·3막 🌊 릴레이 패스 · 2막·3막 💪 다 같이 영차!
  const relayLen = Math.max(0, Math.round(at('relayLen') ?? lanes)), relayP = relayLen >= 2 ? at('relay') || 0 : 0, heaveP = at('heave') || 0, heaveLead = Math.max(1, Math.round(at('heaveLead') || 2));
  const tickCool = (b) => { for (const [h, n] of coolLeft) { if (n <= 1) { coolLeft.delete(h); const o = openRest.get(h); if (o) { o.to = b; openRest.delete(h); } } else coolLeft.set(h, n - 1); } };
  // 반격(3막 새 규칙, 사용자 확정): 예고 '⚠️ 반격!' → counterLead박 뒤 세 칸 모두 동시 원. 한 명이라도 놓치면 수심 한 칸 뒤로(game.js)
  const counterOn = !!at('counter'), lead = Math.max(1, Math.round(at('counterLead')));
  const cgap = () => { const lo = Math.max(1, Math.round(at('counterMin'))); return int(lo, Math.max(lo, Math.round(at('counterMax')))); };
  // 안전장치: 막 끝까지 남은 박으로 '!'를 need번 못 채울 것 같으면 다음 '!'를 앞당김 (간격 숫자가 커도 못 잡는 판은 없게)
  const need = Math.max(1, Math.round(at('need') || 1)), perSpike = 4 + pullEvery * 3 + (Math.max(1, Math.round(at('burstMax') || 1)) - 1) * 2 + Math.round(at('afterSpike') || 0) + Math.max(0, Math.round(at('reelLen') || 0)) + (counterOn ? lead + pullEvery : 0) + (heaveP > 0 ? heaveLead + 2 : 0) + (relayP > 0 ? relayLen : 0); // '!' 하나에 드는 박(꾹·반격·영차·릴레이 끼는 것까지 넉넉히)
  const minGap = Math.max(1, Math.round(at('spikeMin')));
  // 👥 여러 명 '!'(사용자 확정 12/8): 2막 = 2명 multi2 · 3막 = 2명 multi2 · 3명 multi3 (사람 수까지만, '!'는 사람만) · lastAll = 그 막 마지막 '!'는 사람 모두
  //  '마지막' = 수심이 need−1일 때(추가시간 '!'도). 수심 바뀜은 game.js가 S.depth(+1·−1, 박)으로 알려 주고 BONUS_LAG박 뒤에 들어감(모든 PC 같게)
  //  → lastAll 막에선 '!' 뒤 BONUS_LAG박 동안 다음 '!'를 만들지 않음(앞 '!' 결과를 알고 나서 정함)
  const m2 = at('multi2') || 0, m3 = at('multi3') || 0, lastAll = !!at('lastAll');
  let depthK = 0, lastPress = -Infinity;
  const dpend = [];
  // 🥁 리듬 묶음 (사용자 확정 12/7): 당김 한 번 = 같은 칸에 원 burstMin~burstMax개(1막 1~2 · 2막 1~3 · 3막 2~4). 한 사람이 다 받고 다음 사람.
  //  원 사이 = 1박, burstHalf 확률로 반 박(8분음표 '따다', 3막). 다음 당김은 마지막 원 + pullEvery박 뒤 정박에서. '!'·반격 간격은 원 개수로 셈
  const bMin = Math.max(1, Math.round(at('burstMin') || 1)), bMax = Math.max(bMin, Math.round(at('burstMax') || 1)), bHalf = at('burstHalf') || 0;
  let b = Math.max(2, Math.ceil(at('shrink'))), prev = -1, untilSpike = gap(), sinceSpike = 0, untilCounter = counterOn ? cgap() : Infinity;
  let lastB = -Infinity; // 마지막으로 만든 박 (점수·사람 바뀜은 '그 박 이상인 첫 박'을 만들 때 들어감 → 그 박을 이미 만들었으면 늦음)
  const pickCpu = () => {
    const r = rnd(), off = (rnd() - 0.5) * 0.08;
    const cpu = r < at('cpuMiss') ? 'Miss' : rnd() < 0.55 ? 'Perfect' : 'Good';
    const cpuOff = cpu === 'Miss' ? (off < 0 ? -0.2 : 0.2) : cpu === 'Good' ? off + Math.sign(off || 1) * 0.06 : off * 0.4;
    return { cpu, cpuOff };
  };
  const S = {
    seed, act, bpm, spb, timeOf, events, rests, done: false, ot: false,
    get total() { return total; },
    get b() { return b; },
    get counters() { return events.filter((e) => e.kind === 'counter').length / lanes; },
    get relays() { return new Set(events.filter((e) => e.kind === 'relay').map((e) => e.grp)).size; },
    get heaves() { return events.filter((e) => e.kind === 'heave').length / lanes; },
    get spikes() { return new Set(events.filter((e) => e.kind === 'spike').map((e) => e.bang)).size; }, // '!' 기회 수(여러 명 '!'는 한 번)
    depth(dx, rb) { if (rb + BONUS_LAG <= lastB) S.late++; dpend.push([rb + BONUS_LAG, dx]); }, // 수심 바뀜(+1 '!' 성공 · −1 반격에 밀림) — 더하기라 소식 순서가 달라도 같음
    bonus(x, rb = null) { if (rb == null) untilSpike -= x; else { if (rb + BONUS_LAG <= lastB) S.late++; pend.push([rb + BONUS_LAG, x]); } },
    setHumans(list, from) { if (from <= lastB) S.late++; humAt.push([from, list.slice()]); },
    late: 0, // 🌐 너무 늦게 와서(이미 만든 박) 다른 PC와 표가 어긋났을 수 있는 소식 수 — game.js가 콘솔에 알림
    get humans() { return hum; },
    until(beat) { while (!S.done && b <= beat) step(); return S; },
    step,
    // ⏱️ 추가시간 (사용자 12/5): 막 끝에 '마지막 한 방'만 남았으면 game.js가 부름 → 2박 뒤 '!' 하나를 꼭 넣고 그 한 방 2박 뒤 막 끝
    overtime() { b = Math.max(b, total) + 2; total = b + 4 + pullEvery * 3 + 8; S.ot = true; S.done = false; untilSpike = 0; },
  };
  return S;
  function step() {
    lastB = b;
    for (let i = pend.length - 1; i >= 0; i--) if (pend[i][0] <= b) { untilSpike -= pend[i][1]; pend.splice(i, 1); }
    for (let i = humAt.length - 1; i >= 0; i--) if (humAt[i][0] <= b) { hum = humAt[i][1].length ? humAt[i][1] : [0]; humAt.splice(i, 1); }
    for (let i = dpend.length - 1; i >= 0; i--) if (dpend[i][0] <= b) { depthK = Math.max(0, depthK + dpend[i][1]); dpend.splice(i, 1); }
    if (b > total - 1) { S.done = true; return; }
    const left = need - S.spikes;
    const tight = S.ot || (left > 0 && total - b <= left * perSpike); // 빠듯함: '!'를 앞당기고 반격·꾹·협동 패턴은 쉼
    if (tight && untilSpike > 0) untilSpike = 0;
    if (untilSpike <= 0 && (tight || sinceSpike >= minGap) && (!lastAll || b >= lastPress + BONUS_LAG)) { // 점수가 다 찼어도 최소 간격은 지킴
      const press = b + 4; // '!' + 하나(이 박) · 둘 · 셋 · 넷 → 5박째에 한 방
      // 👥 몇 명에게: 마지막 '!'(lastAll) = 사람 모두 · 아니면 multi3·multi2 확률 (사람 2명↑일 때만 주사위)
      const isLast = lastAll && (S.ot || depthK >= need - 1);
      let k = 1;
      if (isLast) k = hum.length;
      else if ((m2 > 0 || m3 > 0) && hum.length >= 2) { const r = rnd(); k = Math.min(hum.length, r < m3 ? 3 : r < m3 + m2 ? 2 : 1); }
      if (k > 1 && press <= total - 1) {
        let ls = null;
        if (isLast || k === hum.length) ls = hum.slice(); // 사람 모두
        else { // '!'를 적게 받은 사람부터, 쉬는 사람은 빼고 (모자라면 그만큼만) — 여러 명 '!'는 '방금 당김 받은 사람'도 받음
          const el = hum.filter((h) => !coolLeft.has(h)).sort((x, y) => spikesOf.get(x) - spikesOf.get(y) || x - y);
          const lo = Math.min(...hum.map((h) => spikesOf.get(h)));
          if (el.length >= 2 && !hum.some((h) => spikesOf.get(h) === lo && coolLeft.has(h))) ls = el.slice(0, k); // '!'가 가장 적은 사람이 쉬는 중이면 여러 명 '!'도 기다림(고르게)
        }
        if (ls) {
          ls.sort((x, y) => x - y);
          for (const lane of ls) {
            spikesOf.set(lane, spikesOf.get(lane) + 1);
            events.push({ kind: 'spike', bang: b, beat: press, lane, act, sn: ls.length, ...(isLast ? { all: 1 } : {}) });
            if (cool) rests.push({ lane, from: press, to: press + pullEvery + Math.round(at('afterSpike') || 0), why: 'spike' });
          }
          recent.length = 0; prev = -1; lastPress = press;
          b = press + pullEvery + Math.round(at('afterSpike') || 0);
          untilSpike = gap(); sinceSpike = 0;
          if (S.ot) { S.ot = false; untilSpike = Infinity; total = press + 2; b = Math.max(b, total); }
          return;
        }
      }
      // 받을 사람 = '!'를 가장 적게 받은 사람 중 방금 당김을 받지 않은 사람(+ 쉬는 중 아닌 사람). 없으면(혼자인데 방금 내가 받음 등) 보통 당김 한 번 뒤로 미룸
      const least = Math.min(...hum.map((h) => spikesOf.get(h)));
      let pool = hum.filter((h) => spikesOf.get(h) === least && h !== prev && !coolLeft.has(h)); // 쉬는 사람 차례면 다른 사람에게 주지 않고 기다림('!' 고르게)
      if (press <= total - 1 && pool.length) {
        if (recent.length >= 2 && recent[0] === recent[1] && pool.length > 1) pool = pool.filter((h) => h !== recent[0]); // 한 사람이 연속 3번은 안 받게
        const lane = pool[int(0, pool.length - 1)];
        spikesOf.set(lane, spikesOf.get(lane) + 1); recent.unshift(lane); recent.length = Math.min(recent.length, 2);
        events.push({ kind: 'spike', bang: b, beat: press, lane, act, ...(isLast && hum.length === 1 ? { all: 1 } : {}) });
        if (cool) rests.push({ lane, from: press, to: press + pullEvery + Math.round(at('afterSpike') || 0), why: 'spike' }); // 다음 당김은 다른 칸
        prev = lane; lastPress = press;
        b = press + pullEvery + Math.round(at('afterSpike') || 0);
        untilSpike = gap(); sinceSpike = 0;
        if (S.ot) { S.ot = false; untilSpike = Infinity; total = press + 2; b = Math.max(b, total); } // 추가시간 '!' 하나뿐 → 한 방 2박 뒤 끝
        return;
      }
      if (press > total - 1) untilSpike = Infinity; // 막 끝까지 4박이 안 남음 → 더는 '!' 없음
    }
    if (untilCounter <= 0 && !tight && b + lead <= total - 1) {
      const hit = b + lead;
      for (let i = 0; i < lanes; i++) {
        const { cpu, cpuOff } = pickCpu();
        events.push({ kind: 'counter', warn: b, beat: hit, grp: hit, lane: i, act, cpu, cpuOff });
      }
      prev = -1; untilCounter = cgap();
      b = hit + pullEvery;
      return;
    }
    // 💪 2막·3막 다 같이 영차!(공격형 동시 박자): 예고 heaveLead박 뒤 세 칸 동시 원, 놓쳐도 수심 후퇴 없음
    if (heaveP > 0 && !tight && b + heaveLead <= total - 1 && rnd() < heaveP) {
      tickCool(b);
      const hit = b + heaveLead;
      for (let i = 0; i < lanes; i++) {
        const { cpu, cpuOff } = pickCpu();
        events.push({ kind: 'heave', warn: b, beat: hit, grp: hit, lane: i, act, cpu, cpuOff });
      }
      prev = -1; untilSpike -= lanes; sinceSpike += lanes; untilCounter -= lanes;
      b = hit + pullEvery;
      return;
    }
    // 🌊 1막·3막 릴레이 패스(사용자 확정 12/8 '길게'): 1박마다 세 칸 중 아무 칸(사장님 칸 포함)으로 바통 — 방금 받은 칸만 빼고(나 → 남 → 나 가능).
    //  길이 relayLen(1막 6 · 3막 8). 누가 놓쳐도 끝까지 이어지고 그 릴레이는 실패(game.js). 원 하나 = 당김 한 번으로 셈
    if (relayP > 0 && !tight && b + relayLen - 1 <= total - 1 && rnd() < relayP) {
      tickCool(b);
      let last = prev;
      for (let i = 0; i < relayLen; i++) {
        const pool = []; for (let l = 0; l < lanes; l++) if (l !== last) pool.push(l);
        const lane = pool[int(0, pool.length - 1)];
        const { cpu, cpuOff } = pickCpu();
        events.push({ kind: 'relay', warn: b - 1, beat: b + i, grp: b, ri: i, rn: relayLen, lane, act, cpu, cpuOff });
        last = lane;
      }
      prev = last; untilSpike -= relayLen; sinceSpike += relayLen; untilCounter -= relayLen;
      b += relayLen - 1 + pullEvery;
      return;
    }
    const choices = [];
    for (let i = 0; i < lanes; i++) if (i !== prev) choices.push(i);
    const lane = choices[int(0, choices.length - 1)];
    // CPU가 이 당김을 받았다면: 놓침 / Perfect / Good (사람 칸도 미리 뽑아 둠 — 사람이 나가면 CPU가 이어받을 때 씀)
    const { cpu, cpuOff } = pickCpu();
    tickCool(b);
    // 줄 풀림(2막 새 규칙): 시작 원에 누르고 꾹 → reelLen박 뒤 끝 원에서 떼기. 그동안 다른 당김 없음 (1막은 reel 0이라 뽑지도 않음 → 1막 순서표 그대로)
    if (reelP > 0 && rnd() < reelP && !tight && b + reelLen <= total - 1) {
      const tr = rnd();
      events.push({ kind: 'reel', beat: b, len: reelLen, end: b + reelLen, lane, act, cpu, cpuOff, cpuTail: tr < 0.6 ? 'Perfect' : 'Good', cpuTailOff: (tr - 0.5) * 0.06 });
      if (cool && hum.includes(lane)) { coolLeft.set(lane, coolPulls + 1); const o = { lane, from: b + reelLen, to: total, why: 'reel' }; rests.push(o); openRest.set(lane, o); }
      prev = lane; untilSpike--; sinceSpike++; untilCounter--;
      b += reelLen + pullEvery;
      return;
    }
    // 🥁 리듬 묶음: 첫 원은 위에서 뽑은 CPU 판정 그대로(묶음 1개면 예전과 같음) · 나머지 원은 따로 뽑음. 막 끝을 넘으면 거기까지만
    const n = bMin + (bMax > bMin ? int(0, bMax - bMin) : 0);
    let bt = b, k = 0;
    for (; k < n && bt <= total - 1; k++) {
      let c = cpu, co = cpuOff;
      if (k) { const p2 = pickCpu(); c = p2.cpu; co = p2.cpuOff; }
      events.push({ kind: 'pull', beat: bt, lane, act, cpu: c, cpuOff: co, ...(n > 1 ? { bi: k, bn: n } : {}) });
      if (k < n - 1) bt += bHalf > 0 && rnd() < bHalf ? 0.5 : 1;
    }
    prev = lane; untilSpike -= k; sinceSpike += k; untilCounter -= k;
    b = Math.ceil(bt - 1e-9) + pullEvery; // 반 박으로 끝나도 다음 당김은 정박
  }
}

// 📖 막 앞 연습(튜토리얼, 3-1장 사용자 확정 12/5 + 3단계 협동 패턴·응원하기 맛보기): 그 막 빠르기로 약 10~15초 · 벌칙 없음 · 다 같이 건너뛰기
const TUTORIAL = {
  0: (lanes, hum) => {
    // 1막 연습: 버티기 → 묶음(2개) → 🌊 릴레이 패스(3칸 순차) → '!' 한 방 + 📣 응원하기 맛보기
    const others = [...Array(lanes).keys()].filter((i) => !hum.includes(i));
    const events = [];
    const l0 = hum[0], l1 = others[0] ?? hum[1 % hum.length];
    events.push({ kind: 'pull', beat: 2, lane: l0, cpu: 'Perfect', cpuOff: 0 });
    events.push({ kind: 'pull', beat: 4, lane: l1 !== l0 ? l1 : (l0 + 1) % lanes, cpu: 'Perfect', cpuOff: 0, bi: 0, bn: 2 });
    events.push({ kind: 'pull', beat: 5, lane: l1 !== l0 ? l1 : (l0 + 1) % lanes, cpu: 'Perfect', cpuOff: 0, bi: 1, bn: 2 });
    // 🌊 릴레이 패스 맛보기 (진짜와 같은 모양, 사용자 12/8): 1박마다 6번, 아무 칸이나(방금 받은 칸만 빼고) — 나 → 남 → 나도 나옴
    const pl = l1 !== l0 ? l1 : (l0 + 1) % lanes, o2 = [0, 1, 2].find((l) => l !== l0 && l !== pl);
    const rOrder = [l0, o2, l0, pl, o2, l0], RL = rOrder.length;
    rOrder.forEach((lane, i) => events.push({ kind: 'relay', warn: 6, beat: 7 + i, grp: 7, ri: i, rn: RL, lane, cpu: 'Perfect', cpuOff: 0 }));
    // '!' 한 방 + 📣 응원하기 (2~3명이면 돌아가며 한 번씩 주자 & 응원 체험!)
    const sb = 7 + RL + 1;
    events.push({ kind: 'spike', bang: sb, beat: sb + 4, lane: hum[0] });
    let total = sb + 6;
    if (hum.length >= 2) {
      for (const h of hum.slice(1)) events.push({ kind: 'spike', bang: sb + 6, beat: sb + 10, lane: h });
      total = sb + 12;
    }
    const hints = [
      { beat: 0, lane: -1, len: 5, txt: '🟠 주황 원이 가운데 원에 닿을 때 눌러요' },
      { beat: 5, lane: -1, len: 7, txt: '🔵 파란 원 = 릴레이! 숫자 차례로 1박마다 — 내 칸 숫자에 눌러요' },
      { beat: sb - 1, lane: -1, len: 6, txt: "🟡 '!' = 하나·둘·셋·넷 → 다섯에 한 방! (옆 사람은 둘·셋에 📣 응원하기)" },
    ];
    return { total, events, hints };
  },
  1: (lanes, hum) => {
    // 2막 연습: 줄 풀림(꾹 누르고 끝 원에서 떼기) 2번 + 💪 다 같이 영차! 맛보기
    const others = [...Array(lanes).keys()].filter((i) => !hum.includes(i));
    const o = (i) => others[i % Math.max(1, others.length)] ?? hum[(i + 1) % hum.length];
    const events = [], rests = [];
    hum.forEach((h, i) => {
      events.push({ kind: 'reel', beat: 2, len: 2, end: 4, lane: h, cpu: 'Perfect', cpuOff: 0, cpuTail: 'Perfect', cpuTailOff: 0 });
      events.push({ kind: 'reel', beat: 12, len: 2, end: 14, lane: h, cpu: 'Perfect', cpuOff: 0, cpuTail: 'Perfect', cpuTailOff: 0 });
      rests.push({ lane: h, from: 4, to: 10, why: 'reel' });
      if (!i && !hum.includes(o(0))) events.push({ kind: 'pull', beat: 6, lane: o(0), cpu: 'Perfect', cpuOff: 0 });
    });
    // 💪 다 같이 영차! 맛보기 (예고 8 → 동시 10)
    for (let i = 0; i < lanes; i++) events.push({ kind: 'heave', warn: 8, beat: 10, grp: 10, lane: i, cpu: 'Perfect', cpuOff: 0 });
    const hints = [
      { beat: 0, lane: -1, len: 6, txt: '🟣 보라 띠 = 원에 맞춰 꾹 누르고 → 점선 끝 원에서 떼요' },
      { beat: 7, lane: -1, len: 4, txt: "🟢 초록 원 '영차!' = 세 칸 다 같이 눌러요 · 다 맞으면 '!' 빨리 ⚡" },
      { beat: 11, lane: -1, len: 5, txt: "2막부터 '!'가 2명에게 동시에도 — 모두 Perfect여야 ▲ · 놓치면 '!' 늦어져요 ⏳" },
    ];
    return { total: 16, events, hints, rests };
  },
  2: (lanes, hum) => {
    // 3막 새 규칙: 반격 두 번 — '⚠️ 반격!' 예고 → 3박 뒤 세 칸 모두 동시 원 (사장님들은 연습에선 늘 막음)
    const events = [];
    const ctr = (warn, hit) => { for (let i = 0; i < lanes; i++) events.push({ kind: 'counter', warn, beat: hit, grp: hit, lane: i, cpu: 'Perfect', cpuOff: 0 }); };
    events.push({ kind: 'pull', beat: 1, lane: hum[0], cpu: 'Perfect', cpuOff: 0 });
    ctr(3, 6);
    events.push({ kind: 'pull', beat: 8, lane: (hum[0] + 1) % lanes, cpu: 'Perfect', cpuOff: 0 });
    ctr(10, 13);
    const hints = [
      { beat: 2, lane: -1, len: 5, txt: '🔴 빨간 원 = 반격! 세 칸 모두 원 — 다 같이 막아요' },
      { beat: 8, lane: -1, len: 6, txt: "반격을 놓치면 수심 ▼ · '!'는 3명까지 동시, 마지막 '!'는 다 같이!" },
    ];
    return { total: 15, events, hints };
  },
};
export function makeTutorial(tune, { act = 0, lanes = 3, humans = [1] } = {}) {
  if (!TUTORIAL[act]) return null;
  const at = (k) => (Array.isArray(tune[k]) ? tune[k][Math.min(act, tune[k].length - 1)] : tune[k]);
  const bpm = at('bpm'), spb = 60 / bpm;
  const { total, events, hints, rests = [] } = TUTORIAL[act](lanes, humans.length ? humans : [0]);
  for (const e of events) e.act = act;
  events.sort((x, y) => x.beat - y.beat);
  return { seed: 0, act, bpm, spb, total, timeOf: (b) => b * spb, events, hints, rests, tut: true, spikes: events.filter((e) => e.kind === 'spike').length };
}

// 🎰 룰렛 (3-1장, 사용자 확정): 표 = 확률. votes[칸] = 'go' | 'back' | null(안 냄·CPU → 룰렛에서 뺌)
// 멈출 칸은 씨앗 + 막 번호로 정함 → 모든 PC가 같은 칸에 멈춤. 아무도 안 냈으면 돌아가기(사용자 확정)
export function rouletteStop(seed, act, votes) {
  const lanes = votes.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  if (!lanes.length) return { lane: -1, go: false, lanes };
  const r = rng(actSeed(seed, act + 100))();
  const lane = lanes[Math.floor(r * lanes.length)];
  return { lane, go: votes[lane] === 'go', lanes };
}
