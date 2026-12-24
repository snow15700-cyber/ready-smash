// ⚔️ 검 강화 규칙 (docs/dev/sword.md 3장) — 화면·로컬 가짜 서버가 같이 씀. 진짜 서버(SQL)를 만들면 숫자를 똑같이 맞춘다.
//  - 판정(성공·웃긴 검 종류)은 서버가 정함. 지금 시안(sword-mock.html)만 이 파일의 forge()를 브라우저에서 부름.

// LEVELS[n] = +n 검. rate·cost = '+(n-1) → +n' 도전의 성공률·비용 · sell = 파는 값
export const LEVELS = [
  { name: '연습용 목검', rate: 1, cost: 0, sell: 0 },
  { name: '녹슨 단검', rate: 1, cost: 100, sell: 50 },
  { name: '쇠 단검', rate: 1, cost: 200, sell: 150 },
  { name: '곧은 검', rate: 0.95, cost: 400, sell: 400 },
  { name: '기사 검', rate: 0.9, cost: 800, sell: 1000 },
  { name: '넓은 검', rate: 0.8, cost: 1500, sell: 2500 },
  { name: '톱니 대검', rate: 0.7, cost: 3000, sell: 8000 },
  { name: '보석 대검', rate: 0.6, cost: 6000, sell: 20000 },
  { name: '날개 대검', rate: 0.5, cost: 12000, sell: 50000 },
  { name: '번개 대검', rate: 0.4, cost: 25000, sell: 140000 },
  { name: '스매시 대검', rate: 0.3, cost: 50000, sell: 400000 },
];
export const MAX = LEVELS.length - 1;
export const DANGER = 6; // → +6부터 실패하면 웃긴 검 + 1단계 내려감

// 웃긴 검 6종 — 힘은 같은 단계 검과 같고 재주만 다름(재주는 사냥·대형 몬스터에서)
export const FUNNY = {
  leek: { name: '대파', josa: '로', perk: '가벼워서 빨리 휘두름' },
  fish: { name: '고등어', josa: '로', perk: '미끄러워서 구르기가 멀리 감' },
  toy: { name: '뿅망치', josa: '로', perk: '맞은 몬스터가 빙글빙글 어지러움' },
  bread: { name: '바게트', josa: '로', perk: '길어서 멀리 닿음' },
  ruler: { name: '30cm 자', josa: '로', perk: '튕겨서 몬스터가 멀리 날아감' },
  brolly: { name: '우산', josa: '으로', perk: '가끔 펴져서 한 번 막아 줌' },
};
export const FUNNY_IDS = Object.keys(FUNNY);

export const swordName = (lv, funny) => (funny ? FUNNY[funny].name : LEVELS[lv].name);
export const fullName = (lv, funny) => `${swordName(lv, funny)} +${lv}`;

// 한 번 강화: { lv, funny } → { ok, lv, funny, changed } · changed = 웃긴 검으로 변함
export function forge({ lv, funny }, rnd = Math.random) {
  if (lv >= MAX) return null;
  const next = LEVELS[lv + 1];
  if (rnd() < next.rate) return { ok: true, lv: lv + 1, funny: null, changed: false };
  if (lv + 1 < DANGER) return { ok: false, lv, funny, changed: false };
  const pool = FUNNY_IDS.filter((f) => f !== funny); // 이미 웃긴 검이면 다른 걸로
  return { ok: false, lv: lv - 1, funny: pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))], changed: true };
}
