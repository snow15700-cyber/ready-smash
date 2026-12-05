// 🐋 대어잡이 순서표 (docs/dev/bigfish.md 3·6장): 씨앗 숫자 하나 + TUNE → '누구에게 언제 당길지·언제 !·CPU가 놓칠지'가 모두 미리 정해짐.
// 같은 씨앗·같은 TUNE이면 모든 PC에서 똑같은 표(결정론적) → 3단계 온라인에서 방장이 씨앗 + 시작 시각만 보내면 됨.
// 누가 실수해도 표는 안 바뀜(랠리는 안 멈춤). 브라우저 시계·화면과 상관없는 순수 계산 — 노드에서도 돌아감(scripts/bigfish-sched.mjs).
import { rng } from '../../util.js';

// tune = TUNE 같은 모양(값 하나 또는 [1막, 2막, 3막]) · lanes = 칸 수 · humans = 사람 칸 번호들('!'은 사람만)
export function makeSchedule(seed, tune, { lanes = 3, humans = [1] } = {}) {
  const at = (k, a) => (Array.isArray(tune[k]) ? tune[k][Math.min(a, tune[k].length - 1)] : tune[k]);
  const rnd = rng(seed >>> 0);
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

  // ── 박 시각: 박 0 = 1막 시작. 시작 카운트는 박 −countIn … −1 (1막 빠르기)
  const acts = [];
  let beat = 0;
  for (let a = 0; a < 3; a++) {
    const bpm = at('bpm', a), n = Math.max(8, Math.round((tune.songSec / 3) * (bpm / 60) / 4) * 4); // 막 길이 = 마디(4박) 단위
    acts.push({ a, bpm, spb: 60 / bpm, start: beat, beats: n });
    beat += n;
  }
  const total = beat; // 곡 끝 박
  const times = new Float64Array(total + 1);
  for (const A of acts) for (let i = 0; i < A.beats; i++) times[A.start + i + 1] = times[A.start + i] + A.spb;
  const actOf = (b) => { for (let a = 2; a >= 0; a--) if (b >= acts[a].start) return a; return 0; };
  // 박 b(소수도 됨)의 시각(초, 박 0 = 0)
  const timeOf = (b) => {
    if (b < 0) return b * acts[0].spb;
    if (b >= total) return times[total] + (b - total) * acts[2].spb;
    const i = Math.floor(b); return times[i] + (b - i) * acts[actOf(i)].spb;
  };

  // ── 당김·한 방 순서
  const events = [];
  const hum = humans.length ? humans : [0];
  const spikesOf = new Map(hum.map((h) => [h, 0]));
  const recent = []; // 최근 '!' 받은 사람 (한 사람이 연속 3번 받지 않게)
  const gap = (a) => { const lo = Math.max(1, Math.round(at('spikeMin', a))); return int(lo, Math.max(lo, Math.round(at('spikeMax', a)))); };
  let b = Math.max(2, Math.ceil(at('shrink', 0))), prev = -1, untilSpike = gap(0);
  while (b <= total - 1) {
    const a = actOf(b);
    if (untilSpike <= 0) {
      const press = b + 4; // '!' + 하나(이 박) · 둘 · 셋 · 넷 → 5박째에 한 방
      // 받을 사람 = '!'를 가장 적게 받은 사람 중 방금 당김을 받지 않은 사람. 없으면(혼자인데 방금 내가 받음 등) 보통 당김 한 번 뒤로 미룸
      const least = Math.min(...hum.map((h) => spikesOf.get(h)));
      let pool = hum.filter((h) => spikesOf.get(h) === least && h !== prev);
      if (press <= total - 1 && pool.length) {
        if (recent.length >= 2 && recent[0] === recent[1] && pool.length > 1) pool = pool.filter((h) => h !== recent[0]); // 한 사람이 연속 3번은 안 받게
        const lane = pool[int(0, pool.length - 1)];
        spikesOf.set(lane, spikesOf.get(lane) + 1); recent.unshift(lane); recent.length = Math.min(recent.length, 2);
        events.push({ kind: 'spike', bang: b, beat: press, lane, act: actOf(press) });
        prev = lane;
        b = press + Math.max(1, Math.round(at('pullEvery', actOf(press)))) + Math.round(tune.afterSpike || 0);
        untilSpike = gap(actOf(b));
        continue;
      }
      if (press > total - 1) untilSpike = Infinity; // 곡 끝까지 4박이 안 남음 → 더는 '!' 없음
    }
    const choices = [];
    for (let i = 0; i < lanes; i++) if (i !== prev) choices.push(i);
    const lane = choices[int(0, choices.length - 1)];
    // CPU가 이 당김을 받았다면: 놓침 / Perfect / Good (사람 칸도 미리 뽑아 둠 — 사람이 나가면 CPU가 이어받을 때 씀)
    const r = rnd(), off = (rnd() - 0.5) * 0.08;
    const cpu = r < at('cpuMiss', a) ? 'Miss' : rnd() < 0.55 ? 'Perfect' : 'Good';
    events.push({ kind: 'pull', beat: b, lane, act: a, cpu, cpuOff: cpu === 'Miss' ? (off < 0 ? -0.2 : 0.2) : cpu === 'Good' ? off + Math.sign(off || 1) * 0.06 : off * 0.4 });
    prev = lane; untilSpike--;
    b += Math.max(1, Math.round(at('pullEvery', a)));
  }
  return { seed, acts, total, timeOf, actOf, events, spikes: events.filter((e) => e.kind === 'spike').length };
}
