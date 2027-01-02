// 🚶 집 안 걷기 소식 아끼기 (docs/dev/home.md 5단계, village.md 14장 ②, 12/22)
// 예전: 걷는 동안 0.35초마다 내 자리. 지금: 광장처럼 '갈 길'만 한 번 → 받는 쪽이 그 길을 알아서 걸어감.
//  · 클릭 걷기 = 꺾이는 점까지 한 번에 1건 (끝까지 가면 더 안 보냄)
//  · WASD = 앞으로 1.6초 갈 길 → 방향이 꽤 바뀌거나 거의 다 갔을 때만 새로 (0.5초에 한 번까지) · 떼면 멈춘 자리 1건
//  · 서서 고개만 돌리면 다 돌린 뒤 1건 · 집에 나 혼자면 아무것도 안 보냄 (누가 오면 plazaHome이 바로 지금 자리를 보냄)
// 메시지: 'w' { s:[x, z], p:[[x, z]…], u?:1 } = s에서 p를 차례로 (u = 🏃 마을에서 Shift로 달리는 중, 걷기의 RUN배) · 'p' { x, z, y } = 여기 섬. 모두 cm 정수
const AHEAD = 1.6, REFRESH = 0.6, ANGLE = 0.15, GAP = 500, TURN = 0.15;
export const HOME_SPEED = 3.4; // 집 안 걷기 빠르기 m/s
export const RUN = 1.3; // 🏃 달리기 = 걷기의 몇 배 (광장·마을 같이, 1/1 사용자)
export const MAX_PTS = 40;
const cm = (v) => Math.round(v * 100);
const adiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// send(메시지) · speed = 걷는 빠르기(m/s) → { tick(info, ahead, now ms), reset() }
//  info = homeView walkInfo(): { x, z, yaw, moving, path, pathId, head } · ahead(각, 거리) → 곧게 갈 수 있는 끝점 [x, z]
export function createWalkSender(send, speed) {
  let mode = '', pathId = -1, end = null, head = 0, sentT = -9e9, pose = null, lastYaw = null, run = false; // pose = 다른 사람 화면에서 내가 (곧) 서 있을 자리
  const put = (q, now) => { pose = { x: q.x, z: q.z, yaw: q.yaw }; mode = ''; end = null; sentT = now; send({ k: 'p', x: cm(q.x), z: cm(q.z), y: Math.round(q.yaw * 100) / 100 }); };
  const walk = (q, pts, now) => {
    const P = pts.slice(0, MAX_PTS), n = P.length, a = n > 1 ? P[n - 2] : [q.x, q.z], b = P[n - 1];
    end = b; sentT = now; pose = { x: b[0], z: b[1], yaw: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) };
    send({ k: 'w', s: [cm(q.x), cm(q.z)], p: P.map(([x, z]) => [cm(x), cm(z)]), ...(run ? { u: 1 } : {}) });
  };
  return {
    reset() { mode = ''; pathId = -1; pose = null; end = null; },
    tick(q, ahead, now) {
      const turning = lastYaw != null && adiff(q.yaw, lastYaw) > 0.03; lastYaw = q.yaw;
      const turn = q.moving && !!q.run !== run, sp = speed * (q.run ? RUN : 1); if (q.moving) run = !!q.run; // turn = 걷다가 달리거나 그 반대 → 바로 알림
      if (q.moving && q.path.length) {
        if (turn || mode !== 'path' || pathId !== q.pathId) { mode = 'path'; pathId = q.pathId; walk(q, q.path, now); }
        return;
      }
      if (q.moving) {
        const left = end ? Math.hypot(end[0] - q.x, end[1] - q.z) : 0, first = mode !== 'keys';
        if (!first && !turn && (now - sentT < GAP || (adiff(q.head, head) < ANGLE && left > REFRESH * sp))) return;
        const to = ahead(q.head, AHEAD * sp);
        if (!first && !turn && end && Math.hypot(to[0] - end[0], to[1] - end[1]) < 0.15) return; // 벽 앞이라 끝점이 그대로
        if (Math.hypot(to[0] - q.x, to[1] - q.z) < 0.05) return;
        mode = 'keys'; head = q.head; walk(q, [to], now);
        return;
      }
      if (!pose || Math.hypot(pose.x - q.x, pose.z - q.z) > 0.06) { put(q, now); return; } // 멈춤 (길 끝까지 간 것이면 이미 앎)
      mode = '';
      if (!turning && adiff(pose.yaw, q.yaw) > TURN && now - sentT > GAP) put(q, now);
    },
  };
}
// 길 [[x, z]…]를 처음부터 L m 걸은 자리 → { x, z, yaw(걷는 쪽), done }
export function alongPath(P, L) {
  let yaw = 0;
  for (let i = 1; i < P.length; i++) {
    const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], d = Math.hypot(dx, dz);
    if (d < 1e-6) continue;
    yaw = Math.atan2(-dx, -dz);
    if (L < d) return { x: P[i - 1][0] + dx * L / d, z: P[i - 1][1] + dz * L / d, yaw, done: false };
    L -= d;
  }
  const e = P[P.length - 1];
  return { x: e[0], z: e[1], yaw, done: true };
}
// 받은 'w' → { s:[x, z], p:[[x, z]…], run } (m) | null · max = 자리 끝(cm)
export function cleanWalkMsg(m, max = 3000) {
  const pt = (v) => (Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && Math.abs(n) <= max) ? [v[0] / 100, v[1] / 100] : null);
  const s = pt(m.s), p = Array.isArray(m.p) && m.p.length >= 1 && m.p.length <= MAX_PTS ? m.p.map(pt) : null;
  return s && p && p.every(Boolean) ? { s, p, run: m.u === 1 } : null;
}
// 길을 L m 걸은 뒤 남은 꺾이는 점들
export function restPath(P, L) {
  for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (L < d) return P.slice(i); L -= d; }
  return [];
}
