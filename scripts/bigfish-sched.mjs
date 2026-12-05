// 🐋 대어잡이 순서표 점검 (docs/dev/bigfish.md): 같은 씨앗 = 같은 표 · 한 판에 '!' 몇 번 · 같은 칸 연속 없음
// 실행: node scripts/bigfish-sched.mjs
import { makeSchedule } from '../src/games/bigfish/schedule.js';
import { DEFAULTS } from '../src/games/bigfish/tune.js';

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('✗', m); } };
const A = makeSchedule(1234, DEFAULTS), B = makeSchedule(1234, DEFAULTS), C = makeSchedule(999, DEFAULTS);
ok(JSON.stringify(A.events) === JSON.stringify(B.events), '같은 씨앗인데 표가 다름');
ok(JSON.stringify(A.events) !== JSON.stringify(C.events), '다른 씨앗인데 표가 같음');
const counts = [];
for (let s = 1; s <= 300; s++) {
  const S = makeSchedule(s, DEFAULTS, { humans: [1] });
  counts.push(S.spikes);
  for (let i = 1; i < S.events.length; i++) ok(S.events[i].lane !== S.events[i - 1].lane, `씨앗 ${s}: 같은 칸 연속`);
  for (const e of S.events) if (e.kind === 'spike') ok(e.lane === 1, '사람 아닌 칸에 !');
  const S2 = makeSchedule(s, DEFAULTS, { humans: [0, 1, 2] });
  const per = [0, 1, 2].map((h) => S2.events.filter((e) => e.kind === 'spike' && e.lane === h).length);
  ok(Math.max(...per) - Math.min(...per) <= 1, `씨앗 ${s}: 사람 셋 '!'가 고르지 않음 ${per}`);
}
const S = makeSchedule(1, DEFAULTS);
console.log(`곡 ${S.timeOf(S.total).toFixed(1)}초 · 막 ${S.acts.map((a) => `${a.bpm}BPM ${a.beats}박`).join(' / ')} · 당김 ${S.events.filter((e) => e.kind === 'pull').length}번`);
console.log(`'!' 한 판에 최소 ${Math.min(...counts)} · 평균 ${(counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(1)} · 최대 ${Math.max(...counts)} (씨앗 300개)`);
console.log(bad ? `✗ ${bad}개 문제` : '✓ 순서표 점검 통과');
process.exit(bad ? 1 : 0);
