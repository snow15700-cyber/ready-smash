// 🐋 대어잡이 순서표 (docs/dev/bigfish.md 3·3-1·6장): 씨앗 숫자 하나 + 막 번호 + TUNE → 그 막의 '누구에게 언제 당길지·언제 !·CPU가 놓칠지'가 모두 미리 정해짐.
// 막 = 따로 한 판(3-1장, 사용자 확정 12/5) → 순서표도 막마다 하나. 같은 씨앗·같은 막·같은 TUNE이면 모든 PC에서 똑같은 표(결정론적)
// → 3단계 온라인에서 방장이 씨앗 + 시작 시각만 보내면 됨. 누가 실수해도 표는 안 바뀜(랠리는 안 멈춤).
// 브라우저 시계·화면과 상관없는 순수 계산 — 노드에서도 돌아감(scripts/bigfish-sched.mjs).
import { rng } from '../../util.js';

// 막 a(0·1·2)의 씨앗 (막마다 다른 순서)
const actSeed = (seed, a) => ((seed >>> 0) ^ Math.imul(a + 1, 0x9e3779b1)) >>> 0;

// tune = TUNE 같은 모양(값 하나 또는 [1막, 2막, 3막]) · act = 막 번호 · lanes = 칸 수 · humans = 사람 칸 번호들('!'은 사람만)
export function makeSchedule(seed, tune, { act = 0, lanes = 3, humans = [1] } = {}) {
  const at = (k) => (Array.isArray(tune[k]) ? tune[k][Math.min(act, tune[k].length - 1)] : tune[k]);
  const rnd = rng(actSeed(seed, act));
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

  // ── 박 시각: 박 0 = 막 시작 (그 전 박 −countIn … −1 = 시작 카운트). 막 길이 = 마디(4박) 단위
  const bpm = at('bpm'), spb = 60 / bpm;
  const total = Math.max(8, Math.round(at('actSec') * (bpm / 60) / 4) * 4); // 막 끝 박
  const timeOf = (b) => b * spb; // 박 b(소수도 됨)의 시각(초, 박 0 = 0)

  // ── 당김·한 방 순서
  const events = [];
  const hum = humans.length ? humans : [0];
  const spikesOf = new Map(hum.map((h) => [h, 0]));
  const recent = []; // 최근 '!' 받은 사람 (한 사람이 연속 3번 받지 않게)
  const pullEvery = Math.max(1, Math.round(at('pullEvery')));
  const gap = () => { const lo = Math.max(1, Math.round(at('spikeMin'))); return int(lo, Math.max(lo, Math.round(at('spikeMax')))); };
  let b = Math.max(2, Math.ceil(at('shrink'))), prev = -1, untilSpike = gap();
  while (b <= total - 1) {
    if (untilSpike <= 0) {
      const press = b + 4; // '!' + 하나(이 박) · 둘 · 셋 · 넷 → 5박째에 한 방
      // 받을 사람 = '!'를 가장 적게 받은 사람 중 방금 당김을 받지 않은 사람. 없으면(혼자인데 방금 내가 받음 등) 보통 당김 한 번 뒤로 미룸
      const least = Math.min(...hum.map((h) => spikesOf.get(h)));
      let pool = hum.filter((h) => spikesOf.get(h) === least && h !== prev);
      if (press <= total - 1 && pool.length) {
        if (recent.length >= 2 && recent[0] === recent[1] && pool.length > 1) pool = pool.filter((h) => h !== recent[0]); // 한 사람이 연속 3번은 안 받게
        const lane = pool[int(0, pool.length - 1)];
        spikesOf.set(lane, spikesOf.get(lane) + 1); recent.unshift(lane); recent.length = Math.min(recent.length, 2);
        events.push({ kind: 'spike', bang: b, beat: press, lane, act });
        prev = lane;
        b = press + pullEvery + Math.round(at('afterSpike') || 0);
        untilSpike = gap();
        continue;
      }
      if (press > total - 1) untilSpike = Infinity; // 막 끝까지 4박이 안 남음 → 더는 '!' 없음
    }
    const choices = [];
    for (let i = 0; i < lanes; i++) if (i !== prev) choices.push(i);
    const lane = choices[int(0, choices.length - 1)];
    // CPU가 이 당김을 받았다면: 놓침 / Perfect / Good (사람 칸도 미리 뽑아 둠 — 사람이 나가면 CPU가 이어받을 때 씀)
    const r = rnd(), off = (rnd() - 0.5) * 0.08;
    const cpu = r < at('cpuMiss') ? 'Miss' : rnd() < 0.55 ? 'Perfect' : 'Good';
    events.push({ kind: 'pull', beat: b, lane, act, cpu, cpuOff: cpu === 'Miss' ? (off < 0 ? -0.2 : 0.2) : cpu === 'Good' ? off + Math.sign(off || 1) * 0.06 : off * 0.4 });
    prev = lane; untilSpike--;
    b += pullEvery;
  }
  return { seed, act, bpm, spb, total, timeOf, events, spikes: events.filter((e) => e.kind === 'spike').length };
}

// 📖 막 앞 연습(튜토리얼, 3-1장 사용자 확정 12/5): 그 막의 새 규칙을 그 막 빠르기로 약 10초 해 보기 · 벌칙 없음 · 다 같이 건너뛰기
// 모양은 makeSchedule과 같음(같은 막 엔진이 그대로 돌림) + tut: true · hints(박마다 안내 글). 씨앗 없이 늘 같은 내용.
// 막마다 새 규칙만: 1막 = 버티기 + '!' 한 방 · 2막(1-2c) = 줄 풀림 꾹 누르기 · 3막(1-2d) = 반격. 내용이 없는 막은 null(연습 없이 바로)
const TUTORIAL = {
  0: (lanes, hum) => {
    // 당김: 사람 칸 → 다른 칸 → 사람 칸 … (2박마다) · 끝에 사람 모두 '!' 한 방 한 번
    const others = [...Array(lanes).keys()].filter((i) => !hum.includes(i));
    const events = [];
    for (let i = 0, prev = -1; i < 4; i++) {
      let lane = i % 2 === 0 ? hum[(i / 2) % hum.length] : others[((i - 1) / 2) % Math.max(1, others.length)];
      if (lane === undefined || lane === prev) lane = [...hum, ...others].find((x) => x !== prev); // 같은 칸 연속은 안 됨
      events.push({ kind: 'pull', beat: 2 + i * 2, lane, cpu: 'Perfect', cpuOff: 0 }); prev = lane;
    }
    for (const lane of hum) events.push({ kind: 'spike', bang: 10, beat: 14, lane });
    const hints = [
      { beat: 0, lane: -1, txt: '줄어드는 원이 닿을 때 눌러 버텨요' },
      { beat: 9, lane: -1, txt: "'!' = 하나·둘·셋·넷 → 다섯에 한 방!" },
    ];
    return { total: 16, events, hints };
  },
};
export const hasTutorial = (act) => !!TUTORIAL[act];
export function makeTutorial(tune, { act = 0, lanes = 3, humans = [1] } = {}) {
  if (!TUTORIAL[act]) return null;
  const at = (k) => (Array.isArray(tune[k]) ? tune[k][Math.min(act, tune[k].length - 1)] : tune[k]);
  const bpm = at('bpm'), spb = 60 / bpm;
  const { total, events, hints } = TUTORIAL[act](lanes, humans.length ? humans : [0]);
  for (const e of events) e.act = act;
  return { seed: 0, act, bpm, spb, total, timeOf: (b) => b * spb, events, hints, tut: true, spikes: events.filter((e) => e.kind === 'spike').length };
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
