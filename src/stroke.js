// 🏓 치는 방법 (docs/dev/gameplay-spin.md): 마우스·손가락의 움직임 → 직선/스핀·세기, 그리고 그 공의 빠르기. 모든 값은 12/29 사용자 확정
export const SHOT_CFG = {
  spinAng: 70,   // 12시에서 이만큼(도) 넘게 눕혀 밀면 스핀
  spinT: 0.8,    // 스핀이 탁구대까지 오는 시간(초), GOOD은 +0.06
  spinH: 0.32,   // 스핀 공이 떠오르는 높이(m)
  bend: 0.8,     // 스핀이 휘는 힘 (physics.js SHOT.spin의 배수)
  fast: 0.25,    // 직선: 팡! = 이만큼 빠르게, 톡 = 이만큼 느리게
};

// 내 평소 속도: 최근 랠리 스윙 40번에서 느린 편과 빠른 편의 한가운데(at)를 넘으면 '빠르게'. 마우스 감도·습관이 달라도 똑같이 갈린다.
// 한 가지 빠르기로만 치면(느린 편·빠른 편이 비슷하면) 전에 배운 기준을 그대로 둔다 → 계속 빠르게 쳐도 '느리게'로 바뀌지 않음
const SPEED_KEY = 'smash-myspeed', SPEED_N = 40, SPLIT = 1.6;
let speeds = {};
try { speeds = JSON.parse(localStorage.getItem(SPEED_KEY) || '{}') || {}; } catch {}
const saveSpeeds = () => { try { localStorage.setItem(SPEED_KEY, JSON.stringify(speeds)); } catch {} };
export function mySpeed(touch = false) {
  const k = touch ? 'touch-' + touch : 'mouse', o = speeds[k]; // 휴대폰은 치는 방법마다 따로 배움 (touchHand.js)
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
export const MAX_X = 1.6;
const HALF_G = 8; // g = 8 × 떠오르는 높이 ÷ 시간² → 느려져도 같은 높이로 낮게

// 이번 공의 빠르기·스핀. power: 0 = 톡 · 1 = 팡! · 0.5 = 그 사이(서브·블록·BAD)
export function shotOf(grade, isSpin, power) {
  if (!isSpin) return { speed: grade === 'perfect' || grade === 'good' ? 1 + SHOT_CFG.fast * (power * 2 - 1) : 1 };
  const T = SHOT_CFG.spinT + (grade === 'good' ? 0.06 : 0);
  return { speed: 1, T, g: (HALF_G * SHOT_CFG.spinH) / (T * T), bend: SHOT_CFG.bend };
}

// 블록의 판정 (12/29 사용자 확정): 스윙과 같은 타이밍 범위. perfect = 느리고 높은 공 · good·bad = 상대 찬스볼, 스매시를 bad로 막으면 네트·아웃(스윙 BAD와 같음)
export const blockGrade = (dt, w) => (Math.abs(dt) <= w.perfect ? 'perfect' : Math.abs(dt) <= w.good ? 'good' : 'bad');

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 궤적 점들(시간순)과 친 순간 t → 이번 스윙의 점들(시작~끝). 스윙이 없으면 null
// 되돌아온 곳(뒤로 뺀 준비 동작·치고 나서 되돌리기)과 멈춘 곳에서 자른다. restMax초 넘게 멈췄다 누르면 스윙이 아님
// touch = 손가락: 옆으로 긋다 조금 처진 것은 준비 동작이 아님 (가파르게 내린 것만)
export function findStroke(all, t, min = 18, restMax = 0.2, touch = false) {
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
    for (let i = e; i < all.length; i++) if (all[i].y > all[a].y && (!touch || all[i].y - all[a].y > Math.abs(all[i].x - all[a].x))) a = i;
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
// dir·spin은 공이 가는 쪽. 9시·3시(스핀)는 민 쪽의 반대로 휜다(실제 탁구처럼)
// touch = 휴대폰(치는 방법 이름 'down'·'swipe', touchHand.js): 친 순간 TOUCH.win초 앞부터만 재고, 옆으로 그은 것이 조금 처져도(135도까지) 스핀, 손가락은 마우스보다 느려서 TOUCH.k배로 맞춘다. 화면 방향과 상관없게 800px 기준
const TOUCH = { win: 0.15, px: 800, k: 2.4 };
export function readFive(all, t, height, touch = false, min = 18) {
  const st = findStroke(all, t, min, touch ? 1 : undefined, !!touch);
  if (!st) return { dir: 0, up: false, spin: 0, power: 0.5 };
  const dx = st[st.length - 1].x - st[0].x, dy = st[st.length - 1].y - st[0].y;
  const ang = (Math.atan2(Math.abs(dx), -dy) * 180) / Math.PI; // 0 = 12시, 90 = 3시·9시
  if (ang > (touch ? 135 : 110)) return { dir: 0, up: false, spin: 0, power: 0.5 }; // 아래로 그음 = 블록
  const side = Math.sign(dx);
  const vel = touch ? (strokeSpeed(st.filter((q) => q.t >= t - TOUCH.win)) / TOUCH.px) * TOUCH.k : strokeSpeed(st) / height;
  const L = Math.hypot(dx, dy), isSpin = ang >= SHOT_CFG.spinAng;
  const at = mySpeed(touch).at, power = isSpin ? 0.5 : vel >= at ? 1 : 0; // at = 이번에 견준 기준(화면 표시용). 스핀은 빠르기와 상관없음
  const to = isSpin ? -side : side;
  return { dir: ang >= 17 ? to : 0, up: true, spin: isSpin ? to : 0, power, vel, at, touch, mx: dx / L, my: -dy / L };
}
