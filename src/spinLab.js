// 🧪 김제빵 연습 전용 탁구 실험실 (docs/dev/gameplay-spin.md 5장, 12/29 사용자 결정)
// 5방향: 11·12·1시 = 직선 / 9·3시 = 느리고 낮게 깔려 바깥으로 크게 휘는 스핀. 세기는 둘 중 하나: 내 평소보다 빠르게 휘두르면 세게, 아니면 약하게(직선만). 스핀은 늘 같은 공.
// 1대1·2대2와 실제 서비스에는 영향 없음. 손맛이 정해지면 match.js·physics.js·game.js 정식 값으로 옮긴다.

// 내 PC(게임 켜기.bat = localhost)·개발·Vercel 미리보기에서만
export const LAB_ENV = (() => {
  try {
    const env = import.meta.env || {};
    return !!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production') || ['localhost', '127.0.0.1'].includes(location.hostname));
  } catch { return false; }
})();

// 조절값: [처음 값, 최소, 최대, 한 칸, 이름, 단위 표시]
const cm = (v) => `${Math.round(v * 100)}cm`, s = (v) => `${v.toFixed(2)}초`, p = (v) => `${Math.round(v * 100)}%`, deg = (v) => `${v}도`;
const pm = (v) => (Math.abs(v) < 0.005 ? '차이 없음' : `세게 치면 ${v > 0 ? '+' : '-'}${Math.round(Math.abs(v) * 100)}%`);
// 스매시는 가운데 값 ±0.05초에서 매번 다르게. 0.27초보다 빠르면 네트를 못 넘는 자리가 있음
export const smashFly = (v = lab.smashT) => [Math.max(0.27, v - 0.05), v + 0.05];
export const LAB_KNOBS = {
  spinAng: [70, 35, 80, 1, '스핀이 되는 각도 (12시에서 눕힌 정도)', deg],
  spinT: [0.8, 0.5, 1.1, 0.01, '탁구대까지 오는 시간', s],
  spinH: [0.32, 0.15, 0.7, 0.01, '공이 떠오르는 높이', cm],
  bend: [0.8, 0.3, 2.5, 0.05, '휘는 힘', p],
  fastPow: [0.25, -0.3, 0.4, 0.01, '직선: 빠르기', pm],
  smashT: [0.3, 0.3, 0.5, 0.01, '스매시: 날아오는 시간', (v) => `${smashFly(v).map((q) => q.toFixed(2)).join('~')}초`],
  bodyOp: [0.38, 0.1, 1, 0.01, '내 몸 진하기', p],
  padOp: [0.9, 0.1, 1, 0.01, '내 탁구채 진하기', p],
  ring: [0.52, 0, 0.75, 0.01, '타이밍 원이 뜨는 때 (클수록 늦게)', p],
};
export const LAB_DEF = Object.fromEntries(Object.entries(LAB_KNOBS).map(([k, a]) => [k, a[0]]));

const LOOKS = ['bodyOp', 'padOp']; // 보기만 바꾸는 값 (기록에 영향 없음)

const KEY = 'smash-spinlab4', OLD_KEY = 'smash-spinlab3';
// on = 새 규칙 켜기(끄면 원래 김제빵 그대로) · feed = 김제빵이 보낼 공(null·straight·spin·chance·smash)
// flip = 스핀 좌우 뒤집기(9시로 쓸면 오른쪽으로 휨, 실제 탁구처럼) · front = 탁구채를 몸 앞에 두기
const FLAGS = { on: true, flip: true, front: true };
export const lab = { ...FLAGS, ...LAB_DEF, feed: null };
if (LAB_ENV) {
  try {
    let o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!o) { o = JSON.parse(localStorage.getItem(OLD_KEY) || '{}'); if (o.fastPow === 0.15) delete o.fastPow; } // 전에 맞춘 값은 이어받고, 직선 빠르기의 처음 값(15→25%)만 새로
    for (const k of Object.keys(FLAGS)) if (typeof o[k] === 'boolean') lab[k] = o[k];
    for (const [k, [, lo, hi]] of Object.entries(LAB_KNOBS)) if (Number.isFinite(o[k])) lab[k] = Math.max(lo, Math.min(hi, o[k]));
  } catch {}
}
export function saveLab() {
  try { localStorage.setItem(KEY, JSON.stringify({ ...Object.fromEntries(Object.keys(FLAGS).map((k) => [k, lab[k]])), ...Object.fromEntries(Object.keys(LAB_DEF).map((k) => [k, lab[k]])) })); } catch {}
}
export function resetLab() { Object.assign(lab, FLAGS, LAB_DEF, { feed: null }); saveLab(); speeds = {}; saveSpeeds(); }

// 🏓 1대1·2대2: 방장이 LAB_ENV면 새 규칙으로 열고 'go'에 실어 알린다(room.js) → 두 화면이 늘 같은 규칙. 조절판 값은 안 쓰고 정해진 값(LAB_FIX)만
export const roomLab = (mode) => LAB_ENV && (mode === '1v1' || mode === '2v2');
export const LAB_FIX = { ...FLAGS, on: true, ...LAB_DEF, feed: null };
export const labCfg = (mode) => (mode === 'ai' ? lab : LAB_FIX);
export const labOn = (mode) => LAB_ENV && mode === 'ai' && lab.on;
// 처음 값과 다르게 치는 중인가 → 그 랠리는 최고 기록·코인을 남기지 않는다
export const labCustom = () => lab.on && (!!lab.feed || Object.keys(LAB_DEF).some((k) => !LOOKS.includes(k) && Math.abs(lab[k] - LAB_DEF[k]) > 1e-9));

// 내 평소 속도: 최근 랠리 스윙 40번에서 느린 편과 빠른 편의 한가운데(at)를 넘으면 '빠르게'. 마우스 감도·습관이 달라도 똑같이 갈린다.
// 한 가지 빠르기로만 치면(느린 편·빠른 편이 비슷하면) 전에 배운 기준을 그대로 둔다 → 계속 빠르게 쳐도 '느리게'로 바뀌지 않음
const SPEED_KEY = 'smash-myspeed', SPEED_N = 40, SPLIT = 1.6;
let speeds = {};
try { speeds = JSON.parse(localStorage.getItem(SPEED_KEY) || '{}') || {}; } catch {}
const saveSpeeds = () => { try { localStorage.setItem(SPEED_KEY, JSON.stringify(speeds)); } catch {} };
export function mySpeed(touch = false) {
  const k = touch ? 'touch' : 'mouse', o = speeds[k];
  if (!o || !Array.isArray(o.v) || !(o.at > 0)) speeds[k] = { v: [], at: touch ? 1.8 : 11, known: false };
  return speeds[k];
}
export function learnSpeed(vel, touch = false) {
  if (!(vel > 0)) return;
  const o = mySpeed(touch);
  o.v = [...o.v, +vel.toFixed(2)].slice(-SPEED_N);
  if (o.v.length >= 5) {
    const q = [...o.v].sort((a, b) => a - b), n = q.length - 1;
    const lo = q[Math.floor(n * 0.15)], hi = q[Math.ceil(n * 0.85)];
    if (hi / lo >= SPLIT) { o.at = Math.sqrt(lo * hi); o.known = true; }
    else if (!o.known) o.at = q[Math.round(n / 2)] * 1.25; // 아직 빠르게 친 적이 없음: 평소보다 이만큼 빠르면
  }
  saveSpeeds();
}

// 옆으로 가장 멀리 가서 치는 자리(m). 더 빠지는 공은 그 전에 앞에서 받는다
export const LAB_MAX_X = 1.6;
const HALF_G = 8; // g = 8 × 떠오르는 높이 ÷ 시간² → 느려져도 같은 높이로 낮게

// 이번 공의 빠르기·스핀 (power 0 = 약하게 ~ 1 = 세게, 0.5 = 보통)
export function labShot(grade, isSpin, power, c = lab) {
  const w = Math.max(0, Math.min(1, power)) * 2 - 1; // -1 ~ 1
  if (!isSpin) return { speed: grade === 'perfect' || grade === 'good' ? 1 + c.fastPow * w : 1 };
  const T = c.spinT + (grade === 'good' ? 0.06 : 0);
  return { speed: 1, T, g: (HALF_G * c.spinH) / (T * T), bend: c.bend };
}

// 블록의 판정 (12/29 사용자 확정): 스윙과 같은 타이밍 범위. perfect = 느리고 높은 공 · good·bad = 상대 찬스볼, 스매시를 bad로 막으면 네트·아웃(스윙 BAD와 같음)
export const blockGrade = (dt, w) => (Math.abs(dt) <= w.perfect ? 'perfect' : Math.abs(dt) <= w.good ? 'good' : 'bad');

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 궤적 점들(시간순)과 친 순간 t → 이번 스윙의 점들(시작~끝). 스윙이 없으면 null
// 되돌아온 곳(뒤로 뺀 준비 동작·치고 나서 되돌리기)과 멈춘 곳에서 자른다. restMax초 넘게 멈췄다 누르면 스윙이 아님
export function findStroke(all, t, min = 18, restMax = 0.2) {
  if (all.length < 2) return null;
  let c = 0;
  while (c < all.length - 1 && all[c + 1].t <= t) c++;
  let e = c;
  while (e > 0 && dist(all[e - 1], all[c]) < 4) e--;
  if (all[c].t - all[e].t > restMax) e = c;
  // 누르기 전: 끝점에서 멀어지는 동안만 거슬러 올라간다
  let a = e, j = e;
  for (let i = e - 1; i >= 0; i--) {
    const d = dist(all[i], all[e]);
    if (d >= dist(all[a], all[e])) a = i;
    else if (d < dist(all[a], all[e]) - 12) break;
    while (j - 1 > i && all[j - 1].t - all[i].t >= 0.045) j--;
    if (all[j].t - all[i].t >= 0.045 && dist(all[j], all[i]) < 4) break; // 멈춰 있었음
  }
  const dx = all[e].x - all[a].x, dy = all[e].y - all[a].y;
  // 아래로 빼는 중이었으면 준비 동작 → 누른 뒤의 움직임을 본다
  if (Math.hypot(dx, dy) < min || dy > Math.abs(dx) * 0.6) {
    a = e;
    for (let i = e; i < all.length; i++) if (all[i].y > all[a].y) a = i;
    if (dist(all[a], all[e]) < 4) a = e;
  }
  let end = Math.max(a, e);
  for (let i = end + 1; i < all.length; i++) {
    const d = dist(all[i], all[a]), m = dist(all[end], all[a]);
    if (d >= m) end = i;
    else if (d < m - 8) break;
  }
  return dist(all[a], all[end]) >= min ? all.slice(a, end + 1) : null;
}

// 스윙에서 가장 빨랐던 0.05초의 평균 속도(px/초). 한순간 튀는 값과 화면 버벅임을 줄인다
export function strokeSpeed(pts, win = 0.05) {
  let best = 0;
  for (let i = 0, k = 0; k < pts.length; k++) {
    while (i < k && pts[k].t - pts[i + 1].t >= win) i++;
    best = Math.max(best, dist(pts[i], pts[k]) / Math.max(win, pts[k].t - pts[i].t));
  }
  return best;
}

// 스윙 → { dir: -1|0|1, up: 스윙인가, spin: 9시 -1 · 3시 1 · 나머지 0, power: 0(느리게)·1(빠르게, 내 평소보다)·0.5(스핀), vel: 잰 속도(1초에 화면 높이의 몇 배), mx·my: 민 방향(위가 +) }
// dir·spin은 공이 가는 쪽. lab.flip이면 9시·3시는 민 쪽의 반대
// touch = 휴대폰: 떼기 직전 TOUCH.win초만 재고(그어 놓고 기다리면 약한 공), 손가락은 마우스보다 느려서 TOUCH.k배로 맞춘다. 화면 방향과 상관없게 800px 기준
const TOUCH = { win: 0.15, px: 800, k: 2.4 };
export function readFive(all, t, height, touch = false, c = lab) {
  const st = findStroke(all, t, 18, touch ? 1 : undefined);
  if (!st) return { dir: 0, up: false, spin: 0, power: 0.5 };
  const dx = st[st.length - 1].x - st[0].x, dy = st[st.length - 1].y - st[0].y;
  const ang = (Math.atan2(Math.abs(dx), -dy) * 180) / Math.PI; // 0 = 12시, 90 = 3시·9시
  if (ang > 110) return { dir: 0, up: false, spin: 0, power: 0.5 }; // 아래로 그음 = 블록
  const side = Math.sign(dx);
  const vel = touch ? (strokeSpeed(st.filter((q) => q.t >= t - TOUCH.win)) / TOUCH.px) * TOUCH.k : strokeSpeed(st) / height;
  const L = Math.hypot(dx, dy), isSpin = ang >= c.spinAng;
  const at = mySpeed(touch).at, power = isSpin ? 0.5 : vel >= at ? 1 : 0; // at = 이번에 견준 기준(화면 표시용). 스핀은 빠르기와 상관없음
  const to = isSpin && c.flip ? -side : side;
  return { dir: ang >= 17 ? to : 0, up: true, spin: isSpin ? to : 0, power, vel, at, touch, mx: dx / L, my: -dy / L };
}
