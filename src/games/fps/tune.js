// FPS 손맛 시안 숫자 (fps.md 8·10장에 같은 숫자를 적어 둠 — 바꾸면 문서도 같이)
// 단위: 미터·초. 캐릭터는 광장 캐릭터(키 약 1.33m)를 CHAR_SCALE배로 키워 씀
export const TUNE = {
  // 움직임 '중간' (사용자 확정 11/28)
  run: 7.0, // 달리기 최고 속도 (m/s) — 참고: 발로란트 6.75, 오버워치 5.5, 에이펙스 전력질주 7.0
  accel: 70, // 땅에서 빨라지는 정도 (m/s²) — 0.1초면 최고 속도
  airAccel: 18, // 공중에서 방향 바꾸는 힘 (땅의 약 1/4)
  gravity: 20, // 중력 (m/s²)
  jump: 6.6, // 점프 처음 속도 → 높이 약 1.1m (상자 0.9m를 넘을 수 있음)
  dashSpeed: 22, // 대시 속도 (m/s)
  dashTime: 0.17, // 대시 시간 → 거리 약 3.7m
  dashCool: 3.0, // 대시 쿨타임 (초)
  padUp: 13.5, // 점프대 위로 튀는 속도 → 높이 약 4.5m
  padFwd: 6, // 점프대가 앞으로 밀어 주는 속도
  eye: 1.62, // 눈 높이
  radius: 0.35, // 내 몸 반지름 (벽에 부딪히는 크기)
  height: 1.8, // 내 키
  // 쏘기 (사용자 확정 11/29 '기초로': 머리·몸 같은 데미지, 기본 샷 + 차지 샷. 둘 다 날아가는 공 = 투사체)
  hp: 100,
  shotGap: 0.25, // 좌클릭 기본 샷: 누를 때마다 한 발, 최대 1초 4발
  shot: { dmg: 10, speed: 60, size: 0.15 }, // 기본 샷 = 차지 0초 (데미지 10 → 10방, 초속 60m, 지름 0.15m)
  charge: { time: 10, dmg: 100, speed: 8, size: 1.5 }, // 우클릭 10초 꽉 차면: 데미지 100(한 방), 초속 8m, 지름 1.5m — 그 사이는 고르게
  chargeWalk: 1.5, // 우클릭 누르는 동안 걷기 (m/s), 점프·대시 막음
  shotRange: 120, // 공이 날아가는 최대 거리 (m)
  respawn: 3.0, // 쓰러지고 다시 나오기까지 (초)
  shield: 1.5, // 나온 직후 무적 (초)
  fov: 72, // 세로 시야각 (16:9 화면에서 가로 약 103°)
};
export const CHAR_SCALE = 1.32; // 캐릭터 키 1.33m → 약 1.75m
// 맞는 범위 = 세운 캡슐 하나 (머리·몸 구별 없음): 발에서 반지름만큼 위 ~ 머리 가운데, 반지름 0.3m
export const HITBOX = { r: 0.3, y0: 0.3, y1: 1.17 * CHAR_SCALE };
// 차지 k(0~1)에 따른 공: 데미지·속도·지름을 고르게 사이값으로
export const shotOf = (k) => ({
  dmg: Math.round(TUNE.shot.dmg + (TUNE.charge.dmg - TUNE.shot.dmg) * k),
  speed: TUNE.shot.speed + (TUNE.charge.speed - TUNE.shot.speed) * k,
  size: TUNE.shot.size + (TUNE.charge.size - TUNE.shot.size) * k,
});
