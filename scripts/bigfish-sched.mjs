// 🐋 대어잡이 순서표 점검 (docs/dev/bigfish.md): 막마다 — 같은 씨앗 = 같은 표 · 같은 칸 연속 없음 · 사람 여럿이면 '!' 고르게 · 막 하나에 '!' 몇 번
// + 2막부터 줄 풀림(꾹): 그동안 다른 당김 없음 · 쉬는 제약(꾹 버틴 사람은 바로 다음 '!' 못 받음)
// + 🎰 룰렛: 같은 표 = 같은 칸 · 표 = 확률 · 아무도 안 내면 돌아가기
// 실행: node scripts/bigfish-sched.mjs
import { BONUS_LAG, cheerEval, cpuCheerHit, groupBonus, makeSchedule, mashResult, ringBonus, makeTutorial, rouletteStop, scheduler } from '../src/games/bigfish/schedule.js';
import { DEFAULTS } from '../src/games/bigfish/tune.js';

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; if (bad < 20) console.log('✗', m); } };
// 반격 점검: 3막만 · 세 칸 모두 같은 박 · 예고~반격 사이에 다른 원 없음 · 막 안
function checkCounter(S, act, s) {
  const cs = S.events.filter((e) => e.kind === 'counter');
  if (act < 2) return ok(!cs.length, `${act + 1}막에 반격 (씨앗 ${s})`);
  const grps = new Map(); for (const e of cs) grps.set(e.grp, (grps.get(e.grp) || []).concat(e));
  for (const [g, es] of grps) {
    ok(es.length === 3 && new Set(es.map((e) => e.lane)).size === 3, `3막 씨앗 ${s}: 반격이 세 칸이 아님`);
    ok(g <= S.total - 1, `3막 씨앗 ${s}: 반격이 막 끝을 넘음`);
    ok(!S.events.some((x) => x.kind !== 'counter' && (x.kind === 'reel' ? x.end : x.beat) >= es[0].warn - 0.5 && (x.kind === 'spike' ? x.bang : x.beat) <= g), `3막 씨앗 ${s}: 반격 예고 중 다른 원`);
  }
}
// 🤝 협동 패턴 점검: 🌊 릴레이(1·3막, 1박마다 아무 칸 — 방금 받은 칸만 빼고, 길이 relayLen 1막 6 · 3막 8, 12/8) · 💪 다 같이 영차(2·3막, 3칸 동시)
const relayLenOf = (act) => (Array.isArray(DEFAULTS.relayLen) ? DEFAULTS.relayLen[act] : DEFAULTS.relayLen);
const relaySeen = [new Set(), new Set(), new Set()]; // 릴레이에서 같은 칸이 한 칸 건너 다시 나오는지(나 → 남 → 나)
function checkCoop(S, act, s) {
  const rels = S.events.filter((e) => e.kind === 'relay');
  if (act === 1) ok(!rels.length, `2막에 릴레이 (씨앗 ${s})`);
  const rg = new Map(); for (const e of rels) rg.set(e.grp, (rg.get(e.grp) || []).concat(e));
  for (const [g, es] of rg) {
    const n = relayLenOf(act);
    ok(es.length === n && es.every((e) => e.rn === n), `${act + 1}막 씨앗 ${s}: 릴레이가 ${n}번이 아님 (${es.length})`);
    ok(es.every((e, i) => e.beat === g + i && e.ri === i), `${act + 1}막 씨앗 ${s}: 릴레이가 1박 간격이 아님`);
    ok(es.every((e, i) => !i || e.lane !== es[i - 1].lane), `${act + 1}막 씨앗 ${s}: 릴레이가 같은 칸으로 연속`);
    ok(es.at(-1).beat <= S.total - 1, `${act + 1}막 씨앗 ${s}: 릴레이가 막 끝을 넘음`);
    for (let i = 2; i < es.length; i++) if (es[i].lane === es[i - 2].lane) relaySeen[act].add('aba');
    if (new Set(es.map((e) => e.lane)).size === 3) relaySeen[act].add('all3');
  }
  const hvs = S.events.filter((e) => e.kind === 'heave');
  if (act === 0) ok(!hvs.length, `1막에 다 같이 영차 (씨앗 ${s})`);
  const hg = new Map(); for (const e of hvs) hg.set(e.grp, (hg.get(e.grp) || []).concat(e));
  for (const [g, es] of hg) {
    ok(es.length === 3 && new Set(es.map((e) => e.lane)).size === 3, `${act + 1}막 씨앗 ${s}: 영차가 세 칸이 아님`);
    ok(g <= S.total - 1, `${act + 1}막 씨앗 ${s}: 영차가 막 끝을 넘음`);
    ok(!S.events.some((x) => x.kind !== 'heave' && (x.kind === 'reel' ? x.end : x.beat) >= es[0].warn - 0.5 && (x.kind === 'spike' ? x.bang : x.beat) <= g), `${act + 1}막 씨앗 ${s}: 영차 예고 중 다른 원`);
  }
}
// 줄 풀림·쉬는 제약 점검
function checkCool(S, act, s) {
  const reels = S.events.filter((e) => e.kind === 'reel');
  if (act === 0) ok(!reels.length, `1막에 꾹이 있음 (씨앗 ${s})`);
  for (const e of reels) {
    ok(e.end <= S.total - 1, `${act + 1}막 씨앗 ${s}: 꾹이 막 끝을 넘음`);
    ok(!S.events.some((x) => x !== e && x.beat > e.beat - 1 && (x.kind === 'spike' ? x.bang : x.beat) <= e.end), `${act + 1}막 씨앗 ${s}: 꾹 하는 동안 다른 원`);
    const next = S.events.find((x) => x.kind === 'spike' && x.bang > e.beat && !x.all && (x.sn || 1) === 1); // 마지막 '!'(사람 모두)·여러 명 '!'는 쉬는 제약 예외
    if (next && S.rests.some((r) => r.lane === e.lane && r.why === 'reel')) ok(next.lane !== e.lane || S.events.filter((x) => x.kind !== 'spike' && x.beat > e.beat && x.beat < next.bang).length >= 2, `${act + 1}막 씨앗 ${s}: 꾹 버틴 사람이 바로 다음 '!'`);
  }
}
const isSimult = (k) => k === 'counter' || k === 'heave' || k === 'spike';
// 👥 여러 명 '!'(12/8): 1막 없음 · 2막 2명까지 · 3막 3명까지 · 사람만 · 같은 묶음은 같은 박·다른 칸 · sn = 묶음 크기
const multiSeen = [new Map(), new Map(), new Map()];
function checkMulti(S, act, s, nh) {
  const g = new Map(); for (const e of S.events) if (e.kind === 'spike') g.set(e.bang, (g.get(e.bang) || []).concat(e));
  const max = [1, 2, 3][act];
  for (const [, es] of g) {
    const n = es.length; multiSeen[act].set(n, (multiSeen[act].get(n) || 0) + 1);
    ok(es.every((e) => (e.sn || 1) === n && e.beat === es[0].beat), `${act + 1}막 씨앗 ${s}: '!' 묶음 크기·박이 안 맞음`);
    ok(new Set(es.map((e) => e.lane)).size === n, `${act + 1}막 씨앗 ${s}: '!' 묶음에 같은 칸 두 번`);
    ok(n <= Math.min(nh, es[0].all ? 3 : max), `${act + 1}막 씨앗 ${s}: '!' ${n}명 (최대 ${max})`);
  }
}
for (let act = 0; act < 3; act++) {
  const A = makeSchedule(1234, DEFAULTS, { act }), B = makeSchedule(1234, DEFAULTS, { act }), C = makeSchedule(999, DEFAULTS, { act });
  ok(JSON.stringify(A.events) === JSON.stringify(B.events), `${act + 1}막: 같은 씨앗인데 표가 다름`);
  ok(JSON.stringify(A.events) !== JSON.stringify(C.events), `${act + 1}막: 다른 씨앗인데 표가 같음`);
  const counts = [];
  let relayTot = 0, heaveTot = 0;
  for (let s = 1; s <= 300; s++) {
    const S = makeSchedule(s, DEFAULTS, { act, humans: [1] });
    counts.push(S.spikes); relayTot += S.relays; heaveTot += S.heaves;
    for (let i = 1; i < S.events.length; i++) { const x = S.events[i], y = S.events[i - 1]; if (!isSimult(x.kind) && !isSimult(y.kind) && !x.bi) ok(x.lane !== y.lane, `${act + 1}막 씨앗 ${s}: 같은 칸 연속`); }
    checkCounter(S, act, s); checkCoop(S, act, s);
    for (const e of S.events) ok(e.kind !== 'spike' || e.lane === 1, '사람 아닌 칸에 !');
    const S2 = makeSchedule(s, DEFAULTS, { act, humans: [0, 1, 2] });
    for (const S3 of [S, S2]) checkCool(S3, act, s);
    const per = [0, 1, 2].map((h) => S2.events.filter((e) => e.kind === 'spike' && e.lane === h).length);
    ok(Math.max(...per) - Math.min(...per) <= (act ? 2 : 1), `${act + 1}막 씨앗 ${s}: 사람 셋 '!'가 고르지 않음 ${per}`); // 2·3막은 여러 명 '!'가 있어 2까지
    checkMulti(S2, act, s, 3); checkMulti(makeSchedule(s, DEFAULTS, { act, humans: [0, 2] }), act, s, 2);
  }
  const need = Array.isArray(DEFAULTS.need) ? DEFAULTS.need[act] : DEFAULTS.need;
  console.log(`${act + 1}막: ${A.bpm} BPM ${A.total}박 = ${A.timeOf(A.total).toFixed(0)}초 · 당김 ${A.events.filter((e) => e.kind === 'pull').length} · 꾹 ${A.events.filter((e) => e.kind === 'reel').length} · 릴레이 평균 ${(relayTot / 300).toFixed(1)} · 영차 평균 ${(heaveTot / 300).toFixed(1)} · '!' 최소 ${Math.min(...counts)} · 평균 ${(counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(1)} (필요 ${need})`);
  ok(Math.min(...counts) >= need, `${act + 1}막: '!' 기회가 필요한 수(${need})보다 적은 판이 있음 (못 잡는 판)`);
  if (act === 0) ok(relayTot > 100, '1막 릴레이가 너무 적음');
  if (act !== 1) ok(relaySeen[act].has('aba') && relaySeen[act].has('all3'), `${act + 1}막 릴레이가 '아무 칸'으로 안 감 (나 → 남 → 나 / 세 칸 모두)`);
  if (act === 1) ok(heaveTot > 100, '2막 다 같이 영차가 너무 적음');
  if (act === 2) { ok(relayTot > 50 && heaveTot > 50, '3막에 릴레이·영차가 섞이지 않음'); console.log(`   3막 반격: ${A.counters}번 (씨앗 1234)`); }
}
for (let act = 0; act < 3; act++) console.log(`👥 ${act + 1}막 '!' 몇 명(사람 셋): ${[...multiSeen[act]].sort().map(([n, c]) => `${n}명 ${c}`).join(' · ')}`);
ok(!multiSeen[0].has(2) && multiSeen[1].has(2) && !multiSeen[1].has(3) && multiSeen[2].has(3), '여러 명 \'!\' 막별 규칙');
// 👥 3막 마지막 '!' = 사람 모두: 판정 흉내(모두 Perfect)로 수심을 알려 주면, 수심 need−1에서 만든 '!'는 사람 수만큼
{
  let lastOk = 0, n = 0;
  for (let s = 1; s <= 200; s++) for (const humans of [[0, 1, 2], [0, 1], [1]]) {
    const S = makeSchedule(s, DEFAULTS, { act: 2, humans, judge: () => 'Perfect', lag: 4 });
    const bangs = [...new Set(S.events.filter((e) => e.kind === 'spike').map((e) => e.bang))].sort((x, y) => x - y);
    const need = DEFAULTS.need[2]; if (bangs.length < need) continue;
    const last = S.events.filter((e) => e.kind === 'spike' && e.bang === bangs[need - 1]);
    n++; if (last.length === humans.length && last.every((e) => e.all)) lastOk++;
    else ok(false, `👥 3막 씨앗 ${s} 사람 ${humans.length}: 마지막 '!'가 ${last.length}명`);
  }
  console.log(`👥 3막 마지막 '!' = 사람 모두: ${lastOk}/${n}판`);
}
// ⚡ 잘하면 '!' 앞당기기: 모두 Miss = 예전 표와 똑같음 · 잘할수록 '!' 기회 늘어남 · 규칙(같은 칸·꾹·반격·협동)은 그대로
{
  const at = (k, act) => (Array.isArray(DEFAULTS[k]) ? DEFAULTS[k][act] : DEFAULTS[k]);
  for (let act = 0; act < 3; act++) {
    const row = [];
    for (const [name, judge] of [['모두 Miss', () => 'Miss'], ['모두 Good', () => 'Good'], ['반반', (e) => ((e.beat * 7 + e.lane) % 2 ? 'Perfect' : 'Good')], ['모두 Perfect', () => 'Perfect']]) {
      const counts = [];
      for (let s = 1; s <= 200; s++) {
        const S = makeSchedule(s, DEFAULTS, { act, humans: [1], judge });
        if (name === '모두 Miss' && act === 0) ok(JSON.stringify(S.events) === JSON.stringify(makeSchedule(s, DEFAULTS, { act, humans: [1] }).events), `${act + 1}막 씨앗 ${s}: 모두 Miss인데 예전 표와 다름`);
        for (let i = 1; i < S.events.length; i++) { const x = S.events[i], y = S.events[i - 1]; if (!isSimult(x.kind) && !isSimult(y.kind) && !x.bi) ok(x.lane !== y.lane, `⚡ ${act + 1}막 씨앗 ${s}: 같은 칸 연속`); }
        checkCounter(S, act, s); checkCoop(S, act, s); checkCool(S, act, s);
        const S3 = makeSchedule(s, DEFAULTS, { act, humans: [0, 1, 2], judge }); checkCool(S3, act, s);
        const sp = S.events.filter((e, i, a) => e.kind === 'spike' && a.findIndex((x) => x.kind === 'spike' && x.bang === e.bang) === i); // 여러 명 '!'는 한 번
        for (let i = 0; i < sp.length; i++) {
          const from = i ? sp[i - 1].beat : -1, n = S.events.filter((e) => (e.kind === 'pull' || e.kind === 'reel' || e.kind === 'relay' || e.kind === 'heave') && e.beat > from && e.beat < sp[i].bang).length;
          if (name !== '모두 Miss') ok(n >= at('spikeMin', act) || S.total - sp[i].bang <= (at('need', act) - i) * 44, `⚡ ${act + 1}막 씨앗 ${s}: 최소 간격보다 빠른 '!' (${n})`);
        }
        counts.push(S.spikes);
      }
      ok(Math.min(...counts) >= at('need', act), `⚡ ${act + 1}막 ${name}: 못 잡는 판`);
      row.push(`${name} ${(counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(1)}(${Math.min(...counts)}~${Math.max(...counts)})`);
    }
    console.log(`⚡ ${act + 1}막 '!' 기회 평균: ${row.join(' · ')}`);
  }
}
// 🌐 온라인(여럿이) 같은 표: PC 셋이 같은 씨앗으로 표를 조금씩 만들고(지금 + 6박), 판정 점수(릴레이·영차 전원 보너스 포함)가 PC마다 다르게 늦게 도착
function onlineRun(seed, act, maxLag, judgeSeed) {
  const AHEAD = 6, J = ['Perfect', 'Good', 'Miss'];
  const jr = (e, tail) => J[(Math.imul(seed ^ (e.beat * 31 + e.lane * 7 + (tail ? 5 : 0) + judgeSeed), 2654435761) >>> 29) % 3];
  const pcs = [0, 1, 2].map((p) => ({ p, S: scheduler(seed, DEFAULTS, { act, lanes: 3, humans: [0, 1, 2] }), done: new Set(), grps: new Map(), lag: (k) => (k % 3 === p ? 0 : (Math.imul(k * 13 + p * 101 + seed, 2246822519) >>> 0) % (maxLag + 1)) }));
  const leave = { at: 40, lane: 2, from: null };
  for (let t = -4; t < 400; t++) {
    for (const P of pcs) {
      if (t === leave.at && P.p === 2) leave.from = t + AHEAD + 6;
      if (leave.from != null && !P.left && t >= leave.at + P.lag(999)) { P.left = true; P.S.setHumans([0, 1], leave.from); }
      P.S.until(t + AHEAD);
      for (const e of P.S.events) {
        if (e.kind === 'spike') { // 👥 '!' 묶음 모두 Perfect = 수심 +1 (반격에 밀리면 −1) → 순서표의 '마지막 !'(3막 사람 모두)
          const key = `s${e.beat}/${e.lane}`;
          if (!P.done.has(key) && t >= e.beat + P.lag(e.beat * 3 + e.lane)) {
            P.done.add(key); const gk = `spike:${e.bang}`, arr = P.grps.get(gk) || []; arr.push(jr(e) === 'Miss' ? 'Miss' : 'Perfect'); P.grps.set(gk, arr);
            if (arr.length === (e.sn || 1) && arr.every((x) => x === 'Perfect')) { P.dep = (P.dep || 0) + 1; P.S.depth(1, e.beat); }
          }
          continue;
        }
        const key = `${e.beat}/${e.lane}`, r = jr(e);
        if (!P.done.has(key) && t >= e.beat + P.lag(e.beat * 3 + e.lane)) {
          P.done.add(key); P.S.bonus(ringBonus(DEFAULTS, act, e.kind, r, { n: e.rn }), e.beat);
          if (e.kind === 'counter') { const gk = `counter:${e.grp}`, arr = P.grps.get(gk) || []; arr.push(r); P.grps.set(gk, arr); if (arr.length === 3 && arr.includes('Miss') && (P.dep || 0) > 0) { P.dep--; P.S.depth(-1, e.beat); } }
          if (e.kind === 'relay' || e.kind === 'heave') {
            const gk = `${e.kind}:${e.grp}`, arr = P.grps.get(gk) || [];
            arr.push({ r, b: e.beat }); P.grps.set(gk, arr);
            if (arr.length === (e.kind === 'relay' ? e.rn : 3)) { const x = groupBonus(DEFAULTS, act, e.kind, arr.map((y) => y.r)); if (x) P.S.bonus(x, Math.max(...arr.map((y) => y.b))); }
          }
        }
        if (e.kind === 'reel' && r !== 'Miss' && !P.done.has(key + 't') && t >= e.end + P.lag(e.end * 3 + e.lane)) { P.done.add(key + 't'); P.S.bonus(ringBonus(DEFAULTS, act, 'tail', jr(e, 1)), e.end); }
      }
    }
    if (pcs.every((P) => P.S.done)) break;
  }
  return pcs;
}
{
  let same = 0, n = 0, caught = 0;
  for (let act = 0; act < 3; act++) for (let s = 1; s <= 60; s++) {
    const [A, B, C] = onlineRun(s * 7919, act, 4, s);
    n++; const ja = JSON.stringify(A.S.events);
    if (ja === JSON.stringify(B.S.events) && ja === JSON.stringify(C.S.events) && !A.S.late && !B.S.late && !C.S.late) same++;
    else ok(false, `🌐 ${act + 1}막 씨앗 ${s * 7919}: 판정이 0~4박 늦게 와도 세 PC 표가 달라짐`);
    const late = onlineRun(s * 7919, act, BONUS_LAG + 4, s);
    if (late.some((P) => P.S.late) || late.every((P) => JSON.stringify(P.S.events) === JSON.stringify(late[0].S.events))) caught++;
    else ok(false, `🌐 ${act + 1}막 씨앗 ${s * 7919}: 너무 늦은 소식으로 표가 달라졌는데 못 알아챔`);
  }
  console.log(`🌐 온라인 같은 표: 판정 0~4박 늦게 + 판 도중 한 명 빠짐 → ${same}/${n}판 세 PC 똑같음 · 너무 늦은 소식 알아챔 ${caught}/${n}`);
}
// 🤝 3단계 '!' 힘 보태기('우정의 끌어올리기') 규칙 점검
{
  ok(cheerEval(1, 1, 3) === 0 && cheerEval(2, 2, 3) === 1 && cheerEval(3, 3, 3) === 2 && cheerEval(4, 4, 3) === 2, '3인 힘 보태기 기준(2회↑ 충전, 3~4회 초강력)');
  ok(cheerEval(2, 0, 2) === 0 && cheerEval(1, 1, 2) === 1 && cheerEval(2, 1, 2) === 1 && cheerEval(3, 1, 2) === 2, '2인+사장님 힘 보태기 기준(사람 동료 1회↑)');
  ok(cheerEval(1, 0, 1) === 0 && cheerEval(2, 0, 1) === 1 && cheerEval(3, 0, 1) === 2, '혼자 연습 힘 보태기 기준');
  ok(cheerEval(0, 0, 3, 2) === 0 && cheerEval(1, 1, 3, 2) === 1 && cheerEval(2, 2, 3, 2) === 2, '📣 응원하는 칸 하나(2명 \'!\') 기준: 1번 = 성공 · 2번 = 초강력');
  let cpuYes = 0;
  const cc = Array.isArray(DEFAULTS.cpuCheer) ? DEFAULTS.cpuCheer[0] : DEFAULTS.cpuCheer; // 1막 값으로 확률 점검
  for (let i = 0; i < 1000; i++) {
    const a = cpuCheerHit(i * 13 + 7, i % 3, 10 + (i % 40), i % 3, i % 2, cc);
    ok(a === cpuCheerHit(i * 13 + 7, i % 3, 10 + (i % 40), i % 3, i % 2, cc), '사장님 힘 보태기가 결정론적이지 않음');
    if (a) cpuYes++;
  }
  ok(Math.abs(cpuYes / 1000 - cc) < 0.06, `사장님 힘 보태기 확률 이상 (${cpuYes / 10}%)`);
  console.log(`📣 응원하기: 3인·2인+사장님·혼자·응원 칸 하나 기준 통과 · 사장님 확률 ${(cpuYes / 10).toFixed(1)}% (기대 ${cc * 100}%)`);
}
// 💪 '끌어올려!!' 연타: 세 칸 합 45번이 가득 · 가득 +1 · 70%↑ 0 · 40%↑ −1 · 그 아래 −2
{
  const m = (t) => mashResult(DEFAULTS, t).adj;
  ok(m([15, 12, 18]) === 1 && m([20, 12, 12]) === 0 && m([8, 12, 12]) === 0 && m([0, 12, 12]) === -1 && m([0, 0, 12]) === -2 && m([0, 0, 0]) === -2, '연타 게이지 → 주사위 기준');
  ok(mashResult(DEFAULTS, [99, 99, 99]).gauge === 1, '연타 게이지가 1을 넘음');
  console.log(`💪 연타: 혼자 + 사장님 둘 = 사장님 ${DEFAULTS.mashCpu * 2}번 + 나 → 가득 ${DEFAULTS.mashGoal * 3 - DEFAULTS.mashCpu * 2}번 · 70% ${Math.ceil(DEFAULTS.mashGoal * 3 * DEFAULTS.mashHi) - DEFAULTS.mashCpu * 2}번 · 40% 사장님만으로 넘음(${(DEFAULTS.mashCpu * 2 / (DEFAULTS.mashGoal * 3) * 100).toFixed(0)}%)`);
}
// 룰렛
ok(rouletteStop(5, 0, [null, null, null]).go === false && rouletteStop(5, 0, [null, null, null]).lane === -1, '아무도 안 냄 → 돌아가기');
ok(rouletteStop(5, 0, [null, 'go', null]).lane === 1, '한 명만 냄 → 그 사람');
let go = 0;
for (let s = 0; s < 3000; s++) { const r = rouletteStop(s, s % 2, ['go', 'back', 'go']); ok(r.lane === rouletteStop(s, s % 2, ['go', 'back', 'go']).lane, '같은 씨앗인데 다른 칸'); if (r.go) go++; }
console.log(`🎰 룰렛 (🌊 2 · 🎣 1): 🌊 ${(go / 30).toFixed(1)}% (기대 66.7%)`);
ok(Math.abs(go / 3000 - 2 / 3) < 0.04, '룰렛 확률이 표 수와 안 맞음');
// 📖 막 앞 연습: 1막(당김·릴레이·'!'·힘 보태기) · 2막(꾹 2번·다 같이 영차!) · 3막(반격 2번)
for (const humans of [[1], [0, 1], [0, 1, 2]]) {
  const t = makeTutorial(DEFAULTS, { act: 0, lanes: 3, humans });
  const sec = t.timeOf(t.total + DEFAULTS.countIn);
  ok(sec >= 8 && sec <= 17, `1막 연습 길이 ${sec.toFixed(1)}초`);
  for (const h of humans) ok(t.events.some((e) => e.kind === 'spike' && e.lane === h), `연습에서 ${h}칸 '!' 없음`);
  const tr = t.events.filter((e) => e.kind === 'relay');
  ok(tr.length === relayLenOf(0) && tr.every((e, i) => !i || e.lane !== tr[i - 1].lane) && tr.some((e) => humans.includes(e.lane)), '1막 연습 릴레이가 진짜와 같은 모양(6번·같은 칸 연속 없음)이 아님');
  const pulls = t.events.filter((e) => e.kind === 'pull');
  for (let i = 1; i < pulls.length; i++) ok(pulls[i].bi || pulls[i].lane !== pulls[i - 1].lane, '연습: 같은 칸 연속 당김');
  if (humans.length === 1) console.log(`📖 1막 연습: ${sec.toFixed(1)}초 (카운트 포함) · 당김 ${pulls.length} · 릴레이 1 · 한 방 ${t.spikes}`);
}
for (const humans of [[1], [0, 1, 2]]) {
  const t = makeTutorial(DEFAULTS, { act: 1, lanes: 3, humans });
  const sec = t.timeOf(t.total + DEFAULTS.countIn);
  ok(sec >= 8 && sec <= 14, `2막 연습 길이 ${sec.toFixed(1)}초`);
  for (const h of humans) ok(t.events.filter((e) => e.kind === 'reel' && e.lane === h).length === 2, `2막 연습에서 ${h}칸 꾹 두 번 아님`);
  ok(t.events.filter((e) => e.kind === 'heave').length === 3, '2막 연습 다 같이 영차 없음');
  if (humans.length === 1) console.log(`📖 2막 연습: ${sec.toFixed(1)}초 (카운트 포함) · 꾹 ${t.events.filter((e) => e.kind === 'reel').length} · 영차 1`);
}
for (const humans of [[1], [0, 1, 2]]) {
  const t = makeTutorial(DEFAULTS, { act: 2, lanes: 3, humans });
  const sec = t.timeOf(t.total + DEFAULTS.countIn);
  ok(sec >= 7 && sec <= 14, `3막 연습 길이 ${sec.toFixed(1)}초`);
  ok(t.events.filter((e) => e.kind === 'counter').length === 6, '3막 연습 반격 두 번(세 칸씩) 아님');
  if (humans.length === 1) console.log(`📖 3막 연습: ${sec.toFixed(1)}초 (카운트 포함) · 반격 2번`);
}
console.log(bad ? `✗ ${bad}개 문제` : '✓ 순서표·협동 패턴·여러 명 !·응원하기·룰렛·연습 점검 통과');
process.exit(bad ? 1 : 0);
