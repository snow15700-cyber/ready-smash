// 🏛️ 역사관이 설 광장 자리 후보 (docs/dev/museum.md 3장). yaw = 앞(문)이 보는 쪽. clear = 그 자리에 있는 나무·벤치·가로등
const near = (x0, x1, z0, z1) => (o) => ['tree', 'lamp', 'bench', 'bush', 'flower', 'trash'].includes(o.userData.prop) && o.position.x > x0 && o.position.x < x1 && o.position.z > z0 && o.position.z < z1;
export const SITES = {
  1: { name: '주차 빌딩 옆 (09시 게임 바로 옆)', x: -28.6, z: 11.4, yaw: Math.PI / 2, clear: near(-34, -22.8, 6.4, 16.6) },
  2: { name: '시계탑 뒤 쉼터 (광장 동쪽)', x: 22, z: -5.2, yaw: -Math.PI / 2, clear: near(17, 26, -10, 0) },
};
