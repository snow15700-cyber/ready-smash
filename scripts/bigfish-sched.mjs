// 🐋 대어잡이 순서표 점검 (docs/dev/bigfish.md): 막마다 — 같은 씨앗 = 같은 표 · 같은 칸 연속 없음 · 사람 여럿이면 '!' 고르게 · 막 하나에 '!' 몇 번
// + 2막부터 줄 풀림(꾹): 그동안 다른 당김 없음 · 쉬는 제약(꾹 버틴 사람은 바로 다음 '!' 못 받음)
// + 🎰 룰렛: 같은 표 = 같은 칸 · 표 = 확률 · 아무도 안 내면 돌아가기
// 실행: node scripts/bigfish-sched.mjs
import { BONUS_LAG, earnBonus, makeSchedule, makeTutorial, rouletteStop, scheduler } from '../src/games/bigfish/schedule.js';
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
// 줄 풀림·쉬는 제약 점검
function checkCool(S, act, s) {
  const reels = S.events.filter((e) => e.kind === 'reel');
  if (act === 0) ok(!reels.length, `1막에 꾹이 있음 (씨앗 ${s})`);
  for (const e of reels) {
    ok(e.end <= S.total - 1, `${act + 1}막 씨앗 ${s}: 꾹이 막 끝을 넘음`);
    ok(!S.events.some((x) => x !== e && x.beat > e.beat - 1 && (x.kind === 'spike' ? x.bang : x.beat) <= e.end), `${act + 1}막 씨앗 ${s}: 꾹 하는 동안 다른 원`);
    const next = S.events.find((x) => x.kind === 'spike' && x.bang > e.beat);
    if (next && S.rests.some((r) => r.lane === e.lane && r.why === 'reel')) ok(next.lane !== e.lane || S.events.filter((x) => x.kind !== 'spike' && x.beat > e.beat && x.beat < next.bang).length >= 2, `${act + 1}막 씨앗 ${s}: 꾹 버틴 사람이 바로 다음 '!'`);
  }
}
for (let act = 0; act < 3; act++) {
  const A = makeSchedule(1234, DEFAULTS, { act }), B = makeSchedule(1234, DEFAULTS, { act }), C = makeSchedule(999, DEFAULTS, { act });
  ok(JSON.stringify(A.events) === JSON.stringify(B.events), `${act + 1}막: 같은 씨앗인데 표가 다름`);
  ok(JSON.stringify(A.events) !== JSON.stringify(C.events), `${act + 1}막: 다른 씨앗인데 표가 같음`);
  const counts = [];
  for (let s = 1; s <= 300; s++) {
    const S = makeSchedule(s, DEFAULTS, { act, humans: [1] });
    counts.push(S.spikes);
    for (let i = 1; i < S.events.length; i++) { const x = S.events[i], y = S.events[i - 1]; if (x.kind !== 'counter' && y.kind !== 'counter' && !x.bi) ok(x.lane !== y.lane, `${act + 1}막 씨앗 ${s}: 같은 칸 연속`); } // 반격(세 칸 모두) 사이는 빼고
    checkCounter(S, act, s);
    for (const e of S.events) ok(e.kind !== 'spike' || e.lane === 1, '사람 아닌 칸에 !');
    const S2 = makeSchedule(s, DEFAULTS, { act, humans: [0, 1, 2] });
    for (const S3 of [S, S2]) checkCool(S3, act, s);
    const per = [0, 1, 2].map((h) => S2.events.filter((e) => e.kind === 'spike' && e.lane === h).length);
    ok(Math.max(...per) - Math.min(...per) <= 1, `${act + 1}막 씨앗 ${s}: 사람 셋 '!'가 고르지 않음 ${per}`);
  }
  const need = Array.isArray(DEFAULTS.need) ? DEFAULTS.need[act] : DEFAULTS.need;
  console.log(`${act + 1}막: ${A.bpm} BPM ${A.total}박 = ${A.timeOf(A.total).toFixed(0)}초 · 당김 ${A.events.filter((e) => e.kind === 'pull').length}번 · 꾹 ${A.events.filter((e) => e.kind === 'reel').length}번 · '!' 최소 ${Math.min(...counts)} · 평균 ${(counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(1)} · 최대 ${Math.max(...counts)} (필요 ${need}번)`);
  ok(Math.min(...counts) >= need, `${act + 1}막: '!' 기회가 필요한 수(${need})보다 적은 판이 있음 (못 잡는 판)`);
  if (act === 2) console.log(`   3막 반격: ${A.counters}번 (씨앗 1234)`);
}
// ⚡ 잘하면 '!' 앞당기기: 모두 Miss = 예전 표와 똑같음 · 잘할수록 '!' 기회 늘어남 · 규칙(같은 칸·꾹·반격)은 그대로
{
  const at = (k, act) => (Array.isArray(DEFAULTS[k]) ? DEFAULTS[k][act] : DEFAULTS[k]);
  for (let act = 0; act < 3; act++) {
    const row = [];
    for (const [name, judge] of [['모두 Miss', () => 'Miss'], ['모두 Good', () => 'Good'], ['반반', (e) => ((e.beat * 7 + e.lane) % 2 ? 'Perfect' : 'Good')], ['모두 Perfect', () => 'Perfect']]) {
      const counts = [];
      for (let s = 1; s <= 200; s++) {
        const S = makeSchedule(s, DEFAULTS, { act, humans: [1], judge });
        if (name === '모두 Miss') ok(JSON.stringify(S.events) === JSON.stringify(makeSchedule(s, DEFAULTS, { act, humans: [1] }).events), `${act + 1}막 씨앗 ${s}: 모두 Miss인데 예전 표와 다름`);
        for (let i = 1; i < S.events.length; i++) { const x = S.events[i], y = S.events[i - 1]; if (x.kind !== 'counter' && y.kind !== 'counter' && !x.bi) ok(x.lane !== y.lane, `⚡ ${act + 1}막 씨앗 ${s}: 같은 칸 연속`); }
        checkCounter(S, act, s); checkCool(S, act, s);
        const S3 = makeSchedule(s, DEFAULTS, { act, humans: [0, 1, 2], judge }); checkCool(S3, act, s);
        // 최소 간격: '!' 사이 당김(꾹 포함) ≥ spikeMin (막 끝 안전장치로 당긴 것 빼고 — 모두 Perfect도 안전장치는 거의 안 씀)
        const sp = S.events.filter((e) => e.kind === 'spike');
        for (let i = 0; i < sp.length; i++) {
          const from = i ? sp[i - 1].beat : -1, n = S.events.filter((e) => (e.kind === 'pull' || e.kind === 'reel') && e.beat > from && e.beat < sp[i].bang).length;
          if (name !== '모두 Miss') ok(n >= at('spikeMin', act) || S.total - sp[i].bang <= (at('need', act) - i) * 40, `⚡ ${act + 1}막 씨앗 ${s}: 최소 간격보다 빠른 '!' (${n})`);
        }
        counts.push(S.spikes);
      }
      ok(Math.min(...counts) >= at('need', act), `⚡ ${act + 1}막 ${name}: 못 잡는 판`);
      row.push(`${name} ${(counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(1)}(${Math.min(...counts)}~${Math.max(...counts)})`);
    }
    console.log(`⚡ ${act + 1}막 '!' 기회 평균: ${row.join(' · ')}`);
  }
}
// 🌐 온라인(여럿이) 같은 표: PC 셋이 같은 씨앗으로 표를 조금씩 만들고(지금 + 6박), 판정 점수는 PC마다 다르게 늦게 도착(내 칸 0박 · 남의 칸 0~maxLag박)
//  + 판 도중 한 사람이 빠짐(박 N부터 사장님) → maxLag가 '여유' 안이면 세 PC 표가 똑같아야 함 · 너무 늦으면 late로 알아채야 함 (game.js와 같은 규칙)
function onlineRun(seed, act, maxLag, judgeSeed) {
  const AHEAD = 6, J = ['Perfect', 'Good', 'Miss'];
  const jr = (e, tail) => J[(Math.imul(seed ^ (e.beat * 31 + e.lane * 7 + (tail ? 5 : 0) + judgeSeed), 2654435761) >>> 29) % 3];
  const pcs = [0, 1, 2].map((p) => ({ p, S: scheduler(seed, DEFAULTS, { act, lanes: 3, humans: [0, 1, 2] }), done: new Set(), lag: (k) => (k % 3 === p ? 0 : (Math.imul(k * 13 + p * 101 + seed, 2246822519) >>> 0) % (maxLag + 1)) }));
  const leave = { at: 40, lane: 2, from: null }; // 박 40에 자리 2가 빠짐 → from = 40 + AHEAD + 6 (game.js beatNow)
  for (let t = -4; t < 400; t++) {
    for (const P of pcs) {
      if (t === leave.at && P.p === 2) leave.from = t + AHEAD + 6;
      if (leave.from != null && !P.left && t >= leave.at + P.lag(999)) { P.left = true; P.S.setHumans([0, 1], leave.from); }
      P.S.until(t + AHEAD);
      for (const e of P.S.events) {
        if (e.kind === 'spike') continue;
        const k = e.kind === 'counter' ? 1 / 3 : e.kind === 'reel' ? 0.5 : 1;
        const key = `${e.beat}/${e.lane}`, r = jr(e);
        if (!P.done.has(key) && t >= e.beat + P.lag(e.beat * 3 + e.lane)) { P.done.add(key); P.S.bonus(k * earnBonus(DEFAULTS, r), e.beat); }
        if (e.kind === 'reel' && r !== 'Miss' && !P.done.has(key + 't') && t >= e.end + P.lag(e.end * 3 + e.lane)) { P.done.add(key + 't'); P.S.bonus(0.5 * earnBonus(DEFAULTS, jr(e, 1)), e.end); }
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
// 룰렛
ok(rouletteStop(5, 0, [null, null, null]).go === false && rouletteStop(5, 0, [null, null, null]).lane === -1, '아무도 안 냄 → 돌아가기');
ok(rouletteStop(5, 0, [null, 'go', null]).lane === 1, '한 명만 냄 → 그 사람');
let go = 0;
for (let s = 0; s < 3000; s++) { const r = rouletteStop(s, s % 2, ['go', 'back', 'go']); ok(r.lane === rouletteStop(s, s % 2, ['go', 'back', 'go']).lane, '같은 씨앗인데 다른 칸'); if (r.go) go++; }
console.log(`🎰 룰렛 (🌊 2 · 🎣 1): 🌊 ${(go / 30).toFixed(1)}% (기대 66.7%)`);
ok(Math.abs(go / 3000 - 2 / 3) < 0.04, '룰렛 확률이 표 수와 안 맞음');
// 📖 막 앞 연습: 1막만 내용(2·3막은 1-2c·1-2d에서), 약 10초, 사람마다 '!' 한 번, 같은 칸 연속 당김 없음
for (const humans of [[1], [0, 1], [0, 1, 2]]) {
  const t = makeTutorial(DEFAULTS, { act: 0, lanes: 3, humans });
  const sec = t.timeOf(t.total + DEFAULTS.countIn);
  ok(sec >= 8 && sec <= 14, `연습 길이 ${sec.toFixed(1)}초`);
  for (const h of humans) ok(t.events.some((e) => e.kind === 'spike' && e.lane === h), `연습에서 ${h}칸 '!' 없음`);
  const pulls = t.events.filter((e) => e.kind === 'pull');
  for (let i = 1; i < pulls.length; i++) ok(pulls[i].bi || pulls[i].lane !== pulls[i - 1].lane, '연습: 같은 칸 연속 당김');
  if (humans.length === 1) console.log(`📖 1막 연습: ${sec.toFixed(1)}초 (카운트 포함) · 당김 ${pulls.length} · 한 방 ${t.spikes}`);
}
for (const humans of [[1], [0, 1, 2]]) {
  const t = makeTutorial(DEFAULTS, { act: 1, lanes: 3, humans });
  const sec = t.timeOf(t.total + DEFAULTS.countIn);
  ok(sec >= 8 && sec <= 14, `2막 연습 길이 ${sec.toFixed(1)}초`);
  for (const h of humans) ok(t.events.filter((e) => e.kind === 'reel' && e.lane === h).length === 2, `2막 연습에서 ${h}칸 꾹 두 번 아님`);
  if (humans.length === 1) console.log(`📖 2막 연습: ${sec.toFixed(1)}초 (카운트 포함) · 꾹 ${t.events.filter((e) => e.kind === 'reel').length} · 당김 ${t.events.filter((e) => e.kind === 'pull').length}`);
}
for (const humans of [[1], [0, 1, 2]]) {
  const t = makeTutorial(DEFAULTS, { act: 2, lanes: 3, humans });
  const sec = t.timeOf(t.total + DEFAULTS.countIn);
  ok(sec >= 7 && sec <= 14, `3막 연습 길이 ${sec.toFixed(1)}초`);
  ok(t.events.filter((e) => e.kind === 'counter').length === 6, '3막 연습 반격 두 번(세 칸씩) 아님');
  if (humans.length === 1) console.log(`📖 3막 연습: ${sec.toFixed(1)}초 (카운트 포함) · 반격 2번`);
}
console.log(bad ? `✗ ${bad}개 문제` : '✓ 순서표·룰렛·연습 점검 통과');
process.exit(bad ? 1 : 0);
