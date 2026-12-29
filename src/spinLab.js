// 🧪 김제빵 연습 전용 탁구 실험실 (docs/dev/gameplay-spin.md 5장, 12/29 사용자 요청)
// 새 규칙(밀리면 뒤로 · 그은 모양대로 휘기 · 낮은 스핀)과 조절값. 1대1·2대2와 실제 서비스에는 영향 없음.
// 손맛이 정해지면 이 값들을 match.js·physics.js·game.js 정식 값으로 옮긴다.

// 내 PC(게임 켜기.bat = localhost)·개발·Vercel 미리보기에서만
export const LAB_ENV = (() => {
  try {
    const env = import.meta.env || {};
    return !!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production') || ['localhost', '127.0.0.1'].includes(location.hostname));
  } catch { return false; }
})();

// 조절값: [처음 값, 최소, 최대, 한 칸, 이름, 단위 표시]
const m = (v) => `${Math.round(v * 100)}cm`, s = (v) => `${v.toFixed(2)}초`, p = (v) => `${Math.round(v * 100)}%`;
export const LAB_KNOBS = {
  back1: [0.5, 0, 1.2, 0.05, '1단계 물러나는 거리', m],
  back2: [1.0, 0, 2.0, 0.05, '2단계 물러나는 거리', m],
  move: [5, 1.5, 10, 0.5, '앞뒤로 움직이는 빠르기', (v) => String(v)],
  spinT: [0.65, 0.5, 1.0, 0.01, '탁구대까지 오는 시간 (짧을수록 낮음)', s],
  bend: [1, 0.5, 3, 0.05, '휘는 힘', p],
  minSpin: [0.6, 0.2, 1, 0.05, '약하게 휘어 그었을 때 최소 스핀', p],
  cutT: [0.52, 0.46, 0.8, 0.01, '같은 쪽으로 휘게: 오는 시간', s],
  cutBend: [0.6, 0.2, 1.5, 0.05, '같은 쪽으로 휘게: 휘는 정도', p],
  addT: [0.7, 0.5, 1.0, 0.01, '반대쪽으로 휘게: 오는 시간', s],
  addBend: [1.5, 1, 2.5, 0.05, '반대쪽으로 휘게: 휘는 정도', p],
  slow: [0.1, 0, 0.4, 0.01, '2단계에서 친 공이 느려지는 정도', p],
  smash: [0.42, 0.25, 0.8, 0.01, '스매시가 도착하는 시간', s],
  ring: [0.52, 0, 0.75, 0.01, '타이밍 원이 뜨는 때 (클수록 늦게)', p],
};
export const LAB_DEF = Object.fromEntries(Object.entries(LAB_KNOBS).map(([k, a]) => [k, a[0]]));

const KEY = 'smash-spinlab';
// on = 새 규칙 켜기(끄면 지금까지의 김제빵 그대로) · lock = 내 자리 고정(null·0·1·2) · feed = 김제빵이 보낼 공(null·spin·chance·smash)
// counter = 상대 스핀을 받는 법에 따라 다른 공이 나가는 규칙 켜기
export const lab = { on: true, counter: true, ...LAB_DEF, lock: null, feed: null };
if (LAB_ENV) {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k of ['on', 'counter']) if (typeof o[k] === 'boolean') lab[k] = o[k];
    for (const [k, [, lo, hi]] of Object.entries(LAB_KNOBS)) if (Number.isFinite(o[k])) lab[k] = Math.max(lo, Math.min(hi, o[k]));
  } catch {}
}
export function saveLab() {
  try { localStorage.setItem(KEY, JSON.stringify({ on: lab.on, counter: lab.counter, ...Object.fromEntries(Object.keys(LAB_DEF).map((k) => [k, lab[k]])) })); } catch {}
}
export function resetLab() { Object.assign(lab, LAB_DEF, { counter: true, lock: null, feed: null }); saveLab(); }

export const labOn = (mode) => LAB_ENV && mode === 'ai' && lab.on;
// 처음 값과 다르게 치는 중인가 → 그 랠리는 최고 기록·코인을 남기지 않는다
export const labCustom = () => lab.on && (lab.lock != null || !!lab.feed || !lab.counter || Object.keys(LAB_DEF).some((k) => Math.abs(lab[k] - LAB_DEF[k]) > 1e-9));

// 옆으로 가장 멀리 가서 치는 자리(m). 더 빠지는 공은 그 전에 앞에서 받는다
export const LAB_MAX_X = 1.6;

// 자리 단계 → 탁구대에서 더 물러난 거리(m)
export const labBack = (lv) => (lv >= 2 ? lab.back2 : lv === 1 ? lab.back1 : 0);

// 한 번 친 뒤 두 사람의 자리 단계 [side0, side1]
// 찬스볼을 내줌·스매시를 받아냄 = 한 단계 뒤로, PERFECT = 한 단계 앞으로(스매시를 PERFECT로 받으면 제자리), 찬스볼을 받은 사람은 탁구대 앞으로
export function nextLevels(levels, side, { kind, grade, incoming }) {
  const out = [...levels];
  let d = 0;
  if (kind === 'chance') { d++; out[1 - side] = 0; }
  if (incoming === 'smash' && kind !== 'out') d++;
  if (grade === 'perfect') d--;
  out[side] = Math.max(0, Math.min(2, out[side] + d));
  if (lab.lock != null) out[0] = lab.lock;
  return out;
}

// 상대 스핀 공을 스핀으로 받을 때 (12/29 사용자 아이디어): 화면에서 오던 쪽과
// 같은 쪽으로 휘게 = 'cut' 빠르고 조금 휨(PERFECT만) · 반대쪽으로 휘게 = 'add' 스핀이 더 세져 크게 휘고 조금 늦음(GOOD도)
// 직선 PERFECT는 원래의 FAST!. 배율은 늘 한 번만 곱한다(서로 얹어도 끝없이 세지지 않게). segs = 받는 공, side = 치는 사람
export function counterOf(segs, incoming, side, grade, spin) {
  if (!lab.counter || incoming !== 'spin' || !spin || (grade !== 'perfect' && grade !== 'good')) return null;
  const axIn = segs?.[0]?.ax || segs?.[0]?.serveAx || 0;
  if (!axIn) return null;
  if (axIn * spin * (side === 0 ? 1 : -1) < 0) return 'add';
  return grade === 'perfect' ? 'cut' : null;
}

// 궤적 점들(시간순)과 친 순간 t → 이번 스윙만 남긴 점들
// 앞: 멈춰 있던 곳이나 아래로 뺐던 바닥부터 · 뒤: 가장 높이 올라간 곳까지(치고 나서 되돌리는 움직임은 버림)
export function cutStroke(all, t, restMax = 0.2) {
  if (all.length < 2) return all;
  let c = 0;
  while (c < all.length - 1 && all[c + 1].t <= t) c++;
  // 치기 직전에 잠깐 멈췄으면 그 전 스윙을 본다 (restMax초 넘게 멈췄으면 스윙이 아님)
  let e = c;
  while (e > 0 && Math.hypot(all[e - 1].x - all[c].x, all[e - 1].y - all[c].y) < 4) e--;
  if (all[c].t - all[e].t > restMax) e = c;
  // 뒤로 거슬러 올라가며 스윙이 시작된 곳 찾기
  let a = e, low = e, j = e;
  for (let i = e - 1; i >= 0; i--) {
    if (all[i].y > all[low].y) low = i;
    if (all[i].y < all[low].y - 12) { a = low; break; } // 여기서부터는 아래로 빼던 준비 동작
    a = i;
    while (j - 1 > i && all[j - 1].t - all[i].t >= 0.045) j--;
    if (all[j].t - all[i].t >= 0.045 && Math.hypot(all[j].x - all[i].x, all[j].y - all[i].y) < 4) { a = j; break; } // 멈춰 있었음
  }
  let end = all.length - 1;
  if (all[a].y - all[e].y >= 18) { // 이미 올려 치는 중에 누름 → 누른 뒤에는 꼭대기까지만
    end = e;
    for (let i = e + 1; i < all.length; i++) {
      if (all[i].y <= all[end].y) end = i;
      else if (all[i].y > all[end].y + 8) break;
    }
  } else { // 누르고 나서 올려 침 → 가장 낮은 곳부터 가장 높은 곳까지
    for (let i = a; i < all.length; i++) if (all[i].y > all[a].y) a = i;
    end = a;
    for (let i = a; i < all.length; i++) if (all[i].y <= all[end].y) end = i;
  }
  return all.slice(a, end + 1);
}
