// 🔀 랜덤 매칭 짝 정하기 규칙 시험 (src/ui/rmRules.js) — node scripts/rm-rules-test.mjs
import assert from 'node:assert/strict';
import { decideBoat, decidePairs, okNow } from '../src/ui/rmRules.js';

const free = (n = 3) => Array.from({ length: n }, () => ({ free: true, gather: null }));
// 사람: [고른 것, 기다린 초, 실력] → 줄 선 시각은 기다린 시간이 길수록 이름
const ppl = (...a) => a.map(([pref, sec, sk = 0.5], i) => ({ id: 'p' + i, at: 1e6 - sec * 1000, ok: okNow(pref, sec * 1000), sk }));
const run = (q, t = free()) => decidePairs(q, t);
let n = 0;
const ok = (name, f) => { f(); n++; console.log('✓', name); };

ok('아·아·아 → 30초 전엔 없음', () => assert.equal(run(ppl(['any', 20], ['any', 10], ['any', 5])), null));
ok('아·아·아 → 30초 뒤 둘 1대1, 하나 남음', () => {
  const r = run(ppl(['any', 40], ['any', 35], ['any', 31]));
  assert.equal(r.add.length, 2); assert.deepEqual(r.p, ['p0', null, 'p1', null]);
});
ok('아·아·2 → 30초 뒤 아·아 1대1', () => {
  const r = run(ppl(['any', 40], ['2v2', 45], ['any', 31]));
  assert.deepEqual(r.add.sort(), ['p0', 'p2']);
});
ok('2·2·2 → 1분 전엔 없음', () => assert.equal(run(ppl(['2v2', 50], ['2v2', 50], ['2v2', 50])), null));
ok('2·2·2 → 1분 뒤 둘 1대1', () => assert.equal(run(ppl(['2v2', 61], ['2v2', 61], ['2v2', 61])).add.length, 2));
ok('1·2 → 1분 전엔 없음', () => assert.equal(run(ppl(['1v1', 50], ['2v2', 50])), null));
ok('1·2 → 1분 뒤 1대1', () => assert.equal(run(ppl(['1v1', 61], ['2v2', 61])).add.length, 2));
ok('1·1 → 바로', () => assert.equal(run(ppl(['1v1', 0], ['1v1', 0])).add.length, 2));
ok('4명 2대2 OK → 바로 2대2', () => assert.equal(run(ppl(['any', 0], ['2v2', 0], ['any', 0], ['2v2', 0])).add.length, 4));
ok('2대2가 1대1보다 먼저', () => assert.equal(run(ppl(['any', 40], ['any', 40], ['any', 40], ['any', 40])).add.length, 4));
ok('2대2 팀 나누기: (가장 센+가장 약한) vs (중간 둘), 가장 약한 사람이 0칸', () => {
  const r = run(ppl(['any', 4, 0.9], ['any', 3, 0.1], ['any', 2, 0.6], ['any', 1, 0.4]));
  assert.deepEqual(r.p, ['p1', 'p0', 'p2', 'p3']);
});
ok('여럿 중엔 실력 비슷한 사람 먼저 (기준 = 가장 오래 기다린 사람)', () => {
  const r = run(ppl(['1v1', 9, 0.8], ['1v1', 8, 0.1], ['1v1', 7, 0.75]));
  assert.deepEqual(r.add.sort(), ['p0', 'p2']);
});
ok('빈 탁구대 없으면 없음', () => assert.equal(run(ppl(['1v1', 0], ['1v1', 0]), [{ free: false }, { free: false }]), null));
ok('빈 탁구대는 번호 작은 것', () => assert.equal(run(ppl(['1v1', 0], ['1v1', 0]), [{ free: false }, { free: true }, { free: true }]).t, 1));
ok('① 모으는 탁구대 먼저 (2명 서 있음 → 2대2 OK 2명, 오래 기다린 순, 실력 안 봄)', () => {
  const q = ppl(['1v1', 50, 0.5], ['any', 40, 0.9], ['any', 30, 0.1], ['any', 20, 0.5]);
  const r = run(q, [{ free: true }, { free: false, gather: { at: 5, seats: ['h', null, 'x', null] } }]);
  assert.equal(r.t, 1); assert.deepEqual(r.p, ['h', 'p1', 'x', 'p2']);
});
ok('① 먼저 누른 탁구대부터', () => {
  const t = [{ free: false, gather: { at: 9, seats: ['a', 'b', 'c', null] } }, { free: false, gather: { at: 3, seats: ['d', 'e', null, 'f'] } }];
  assert.equal(run(ppl(['any', 1]), t).t, 1);
});
ok('방장 혼자 모으기: 1대1이면 방장 탁구대로, 방장 칸 그대로', () => {
  const q = ppl(['1v1', 5], ['1v1', 3]); q[1].home = { t: 2, s: 1 };
  assert.deepEqual(run(q, [{ free: false }, { free: false }, { free: false }]), { t: 2, p: [null, 'p1', null, 'p0'], add: ['p0'] });
});
ok('방장 혼자 모으기: 2대2 팀은 방장 편이 방장 쪽', () => {
  const q = ppl(['any', 4, 0.9], ['any', 3, 0.1], ['any', 2, 0.6], ['any', 1, 0.4]); q[2].home = { t: 0, s: 3 };
  const r = run(q, [{ free: false }]);
  assert.equal(r.p[3], 'p2'); assert.equal(r.p[2], 'p3'); assert.deepEqual(r.p.slice(0, 2).sort(), ['p0', 'p1']);
  assert.ok(!r.add.includes('p2'));
});
ok('방장 둘은 한 무리에 안 들어감', () => {
  const q = ppl(['1v1', 5], ['1v1', 3]); q[0].home = { t: 0, s: 0 }; q[1].home = { t: 1, s: 0 };
  assert.equal(run(q, [{ free: false }, { free: false }]), null);
});
// 🐋 대어잡이 배 (bigfish.md 8-7 ④)
const dock = (seats = [null, null, null], gather = false) => ({ open: true, seats, gather });
ok('🐋 탁구 칩 사람은 배로 안 감 · 대어잡이 칩은 탁구로 안 감', () => {
  assert.equal(decideBoat(ppl(['any', 90], ['1v1', 90], ['2v2', 90]), dock()), null);
  assert.equal(run(ppl(['bf', 90], ['bf', 90], ['bf', 90], ['bf', 90])), null);
});
ok('🐋 3명 → 바로, 먼저 기다린 사람이 선장(1칸)', () => assert.deepEqual(decideBoat(ppl(['bf', 3], ['bf', 2], ['bf', 1]), dock()), { p: ['p1', 'p0', 'p2'], add: ['p0', 'p1', 'p2'] }));
ok('🐋 2명 → 30초 전엔 없음 · 뒤엔 둘이', () => {
  assert.equal(decideBoat(ppl(['bf', 20], ['bf', 5]), dock()), null);
  assert.deepEqual(decideBoat(ppl(['bf', 31], ['bf', 5]), dock()).p, ['p1', 'p0', null]);
});
ok('🐋 혼자는 없음', () => assert.equal(decideBoat(ppl(['bf', 99]), dock()), null));
ok('🐋 배가 나가 있거나 누가 타 있으면 없음 (모으기 아님)', () => {
  assert.equal(decideBoat(ppl(['bf', 9], ['bf', 9], ['bf', 9]), { open: false }), null);
  assert.equal(decideBoat(ppl(['bf', 9], ['bf', 9], ['bf', 9]), dock([null, 'cap', null])), null);
});
ok('🐋 모으는 배: 1명이라도 바로, 빈자리만큼(예약 자리는 빼고)', () => {
  assert.deepEqual(decideBoat(ppl(['bf', 1]), dock([null, 'cap', null], true)), { p: ['p0', 'cap', null], add: ['p0'] });
  assert.deepEqual(decideBoat(ppl(['bf', 5], ['bf', 4], ['bf', 3]), dock(['rsv', 'cap', null], true)), { p: [null, 'cap', 'p0'], add: ['p0'] });
  assert.equal(decideBoat(ppl(['bf', 5]), dock(['a', 'cap', 'rsv'], true)), null);
});
console.log(`\n${n}개 모두 통과`);
