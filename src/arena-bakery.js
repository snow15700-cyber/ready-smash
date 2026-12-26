// 빵집: 갓 구운 빵 냄새 나는 동네 빵집 한가운데 탁구대.
// A팀 쪽 벽(-z) = 벽돌 화덕(불꽃이 일렁임)·빵 바구니 선반·칠판 메뉴판·작업대, B팀 쪽 벽(+z) = 진열장·계산대·출입문,
// 왼쪽 벽(-x) = 빵 진열 선반·안쪽 창, 오른쪽 벽(+x) = 햇빛 드는 창가 카페 자리. 천장엔 들보와 초록 갓등, 빵 위로 모락모락 김
// 방 모양·그늘 = src/look/rooms/bakery/ (docs/dev/graphics.md 5-4장). 여기는 글씨가 있는 판과 움직이는 것(불꽃·김·밀가루), 빛·색감
import * as THREE from 'three';
import { seeded, canvasTex, glowSprite, makeDrift, dotTex, textTex } from './arena-kit.js';
import { roomLook } from './look/build.js';
import { OVEN, room } from './look/rooms/bakery/parts.js';
import lightUrl from './look/rooms/bakery/light.webp';

const { W, D, H } = room;

export function buildBakery({ renderer } = {}) {
  const { root } = roomLook(renderer, room, lightUrl), rnd = seeded(52);
  // 글씨 판: 빛 계산 없이 그 자리 밝기(tone)로
  const plate = (w, h, map, tone, x, y, z, ry = 0, o = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone, ...o }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  plate(1.9, 1.2, canvasTex(512, 324, (g, w, h) => { // 칠판 메뉴판 (바탕은 방 모양에 있음)
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff6dc'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('🥐 오늘의 빵', 256, 58);
    g.font = 'bold 32px sans-serif'; g.textAlign = 'left';
    [['소금빵', '2,800'], ['우유 식빵', '4,500'], ['크루아상', '3,200'], ['단팥빵', '2,000'], ['탁구공 마카롱', '1,500']].forEach(([n, p], i) => {
      g.fillStyle = '#fff6dc'; g.fillText(n, 46, 118 + i * 43);
      g.fillStyle = '#ffd84a'; g.textAlign = 'right'; g.fillText(p, 466, 118 + i * 43); g.textAlign = 'left';
    });
  }), '#dcd4c4', 2.0, 2.02, -D / 2 + 0.136, 0, { transparent: true, depthWrite: false });
  plate(2.4, 0.46, textTex('🥖 스매시 베이커리', { w: 640, h: 122, bg: '#7a4a26', color: '#fff3d6', font: 'bold 64px sans-serif' }), '#d8cdb8', -1.2, 3.02, D / 2 - 0.17, Math.PI);
  plate(0.46, 0.18, textTex('OPEN', { w: 200, h: 80, bg: '#d0383c', color: '#fff', font: 'bold 54px sans-serif' }), '#e8ddca', 3.6, 1.8, D / 2 - 0.245, Math.PI);

  // 화덕 불꽃: 물방울 모양 불길을 바깥(주황)·안(노랑) 두 겹으로
  const flames = [], shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(0.11, 0, 0.13, 0.13, 0.06, 0.24); shape.bezierCurveTo(0.03, 0.29, 0.02, 0.33, 0, 0.4); shape.bezierCurveTo(-0.02, 0.32, -0.05, 0.28, -0.075, 0.22); shape.bezierCurveTo(-0.13, 0.11, -0.1, 0, 0, 0);
  const fg = new THREE.ShapeGeometry(shape, 8), fire = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), out = fire('#ff7a1c'), inn = fire('#ffd65a');
  for (let i = 0; i < 10; i++) {
    const a = i < 5, k = i % 5, f = new THREE.Mesh(fg, a ? out : inn), s = (a ? 1.15 : 0.7) * (1 - Math.abs(k - 2) * 0.17);
    f.position.set(OVEN.x + (k - 2) * 0.12, 1.15, OVEN.z - (a ? 0.36 : 0.33) - (k % 2) * 0.008); f.userData = { noFocus: true, s }; root.add(f); flames.push(f);
  }
  const glowF = glowSprite(0xff9a3a, 2.2, 0.5); glowF.position.set(OVEN.x, 1.42, OVEN.z + 0.12); root.add(glowF);
  // 갓등 불빛 번짐
  const lamps = [[-2.7, -4.2], [2.7, -4.2], [-2.7, 3.9], [2.7, 3.9], [0.9, -6.6], [0, 6.6]].map(([x, z]) => { const g = glowSprite(0xffd28a, 0.9, 0.32); g.position.set(x, H - 1.12, z); root.add(g); return g; });

  // 김·밀가루 먼지
  const steamMat = new THREE.SpriteMaterial({ map: dotTex(), color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
  const steam = [];
  for (const p of [[5.35, 0.86, -5], [5.35, 0.86, 2.7], [3.2, 1.05, -D / 2 + 0.65], [-1.0, 1.65, D / 2 - 1.4]]) for (let k = 0; k < 6; k++) {
    const s = new THREE.Sprite(steamMat.clone()); s.userData = { base: new THREE.Vector3(...p), age: k * 0.45, dx: (rnd() - 0.5) * 0.2, noFocus: true }; root.add(s); steam.push(s);
  }
  const flour = makeDrift(rnd, 110, [-W / 2 + 0.5, W / 2 - 0.5, 0.2, H - 0.5, -D / 2 + 0.5, D / 2 - 0.5], { px: 2, opacity: 0.4, fall: 0.05, sway: 0.15, colors: ['#fff6e0'], additive: true });
  root.add(flour.pts);

  return {
    root, look: true, sky: '#e9d9bd', fog: [30, 80], far: 100,
    walls: { x0: -5.3, x1: 4.3, z0: -6.4, z1: 6.1 }, // 걸을 수 있는 범위 (한 덩어리라 재지 않고 적어 둠): 선반·탁자·작업대 앞까지
    light: { hemi: ['#fff2df', '#c08a62', 1.85], sun: ['#ffe8c4', 1.8, [3.2, 8, 1.5]], radius: 4 }, // 선수·공에 닿는 빛
    grade: { amt: 0.72, exposure: 1.02, vig: 0.22, shade: '#f0f0f8', high: '#fff7ea' },
    tick(t, dt) {
      const fl = 0.75 + Math.sin(t * 11) * 0.12 + Math.sin(t * 7.3) * 0.1;
      glowF.scale.setScalar(2.0 + fl * 0.4);
      flames.forEach((f, i) => { const k = f.userData.s; f.scale.set(k * 1.25, k * (0.78 + Math.abs(Math.sin(t * (4 + (i % 5) * 0.6) + i * 1.7)) * 0.38), 1); f.rotation.z = Math.sin(t * 3.4 + i * 2) * 0.12; });
      for (const s of steam) {
        s.userData.age = (s.userData.age + dt) % 2.7;
        const a = s.userData.age;
        s.position.set(s.userData.base.x + s.userData.dx + Math.sin(t * 2 + a * 3) * 0.04, s.userData.base.y + a * 0.28, s.userData.base.z);
        s.scale.setScalar(0.1 + a * 0.16);
        s.material.opacity = 0.28 * Math.sin((a / 2.7) * Math.PI);
      }
      flour.tick(t, dt);
      lamps.forEach((l, i) => l.scale.setScalar(0.9 + Math.sin(t * 1.3 + i) * 0.04));
    },
  };
}
