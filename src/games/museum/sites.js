// 🏛️ 역사관 자리: 시계탑 뒤 쉼터 (docs/dev/museum.md 3장, 12/26 사용자 확정 '자리 2'). 문 = 남쪽(+z) · 차고 = 서쪽(분수 쪽)
// clear = 그 자리에 있는 나무·가로등·덤불
// span = 이 자리 위를 지나던 광장 줄전구 (건물 2층에 걸려서 뺌)
export const SITE = {
  x: 20.45, z: -5.5, yaw: 0,
  span: (a, b) => (a[0] > 20 && a[2] === -6 && b[2] === 6) || (a[0] === 15.2 && b[2] === -6),
  clear: (o) => ['tree', 'lamp', 'bush', 'flower'].includes(o.userData.prop) && o.position.x > 14.9 && o.position.x < 26.6 && o.position.z > -10.4 && o.position.z < 0.1,
};
