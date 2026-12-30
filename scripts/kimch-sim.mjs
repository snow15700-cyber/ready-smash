// 🍞 김제빵을 이겨라 난이도 재기: node scripts/kimch-sim.mjs [판 수] [단계들, 예 8,9,10]
// 진짜 경기 코드(match.js)에 '타이밍이 이만큼 흔들리는 가상 선수'를 넣어 단계별 승률을 잰다 (화면·시계 없이 빨리 감기).
// σ = 보통 공을 칠 때 흔들림(초). 스핀·빠른 공·톡·스매시는 더 흔들림. 진짜 교육생 실력은 모르므로 짐작값 — 테스트 뒤 고칠 것
import { Match } from '../src/match.js';
import { STAGES, stageBrain } from '../src/games/kimch/brain.js';
const N = +process.argv[2] || 150, ONLY = process.argv[3]?.split(',').map(Number);
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const HARD = { spin: 1.25, smash: 1.7, chance: 0.85 };
function play(st, sig, easy, info) {
  let now = 0, over = null, plan = null, last = null;
  const m = new Match({ mode: '1v1', bots: [{ side: 1, slot: 0 }], brain: stageBrain(st, { easy }), emit: (e) => { if (e.type === 'gameOver') over = e; if (e.type === 'shot') { last = e; if (e.kind === 'smash') info.sm[e.side]++; if (e.side === 0 && e.rally === 1) info.sv[0]++; } if (e.type === 'whiff' && e.side === 1 && m.rally === 1) info.sv[1]++; if (e.type === 'point') { info.pts++; info.ral += m.rally; } } });
  m.start(0);
  for (let i = 0; i < 2e5 && !over; i++) {
    now += 1 / 60;
    if (m.phase === 'serve' && m.order[m.turn].side === 0) { m.toss(0, now); plan = null; }
    const ex = m.expect;
    if (ex && ex.side === 0 && !ex.whiffed) {
      if (plan?.ex !== ex) {
        const k = m.phase === 'toss' ? 0.8 : HARD[m.incoming] || (last?.hard ? 1.15 : 1);
        const spin = Math.random() < 0.3, dir = Math.floor(Math.random() * 3) - 1;
        plan = { ex, t: ex.t + 0.004 + gauss() * sig * k, dir: spin ? dir || 1 : dir, spin: spin ? dir || 1 : 0, power: Math.random() < 0.5 ? 0 : 1 };
      }
      if (now >= plan.t) { m.swing(0, plan.t, plan.dir, true, 0, null, plan.spin, spin01(plan)); }
    }
    m.update(now);
  }
  info.time += now; info.lost += over?.score[1] || 0;
  return over?.winner === 0;
}
const spin01 = (p) => (p.spin ? 0.5 : p.power);
const SIG = [0.03, 0.037, 0.045, 0.055, 0.068, 0.085];
console.log('단계  ' + SIG.map((s) => `σ${Math.round(s * 1000)}ms`.padStart(7)).join('') + '   | 한 점 랠리 · 한 판 초 · 스매시(나/김) · 내 서브를 놓침 | 내준 점수(σ 차례로)');
for (const easy of [false, true]) for (const st of STAGES) {
  if ((easy && st.dark) || (ONLY && !ONLY.includes(st.n))) continue;
  const info = { pts: 0, ral: 0, time: 0, sm: [0, 0], sv: [0, 0], lost: 0 }, lost = [];
  const row = SIG.map((s) => { let w = 0; for (let i = 0; i < N; i++) w += play(st, s, easy, info); lost.push((info.lost / N).toFixed(1)); info.lost = 0; return `${Math.round((w / N) * 100)}%`.padStart(7); });
  const g = N * SIG.length;
  console.log(`${easy ? '살살' : '    '}${String(st.n).padStart(2)}  ${row.join('')}   | ${(info.ral / info.pts).toFixed(1)} · ${(info.time / g).toFixed(0)} · ${(info.sm[0] / g).toFixed(1)}/${(info.sm[1] / g).toFixed(1)} · ${Math.round((info.sv[1] / info.sv[0]) * 100)}% | ${lost.join(' ')}`);
}
