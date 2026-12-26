// 지하 주차장(일반): 지하 2층 주차장 통로 한가운데 탁구대.
// 양옆 = 노란 주차선 칸에 세워 둔 차들, 콘크리트 기둥(구역 표시 B2 A-1…), 천장엔 형광등·배관,
// A팀 쪽 끝(-z) = 햇빛 드는 출구 램프·'출구' 표지, B팀 쪽 끝(+z) = 엘리베이터 홀·비상구.
// ★ 몰입 연출(랠리가 길어져 어두워질 때): 탁구대에서 먼 형광등부터 한두 개씩 '딸깍' 깜빡이며 꺼진다.
//    탁구대 위 세 개는 끝까지 켜져 있고, 점수가 나면 형광등이 다시 깜빡깜빡 켜진다.
// 방 모양·차·그늘 = src/look/rooms/parking/ (docs/dev/graphics/parking.md). 여기는 글씨 판과 켜지고 꺼지는 형광등, 빛·색감
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded, canvasTex, textTex } from './arena-kit.js';
import { roomLook } from './look/build.js';
import { room, LIGHTS, COL_X } from './look/rooms/parking/parts.js';
import lightUrl from './look/rooms/parking/light.webp';

const { W, D, H } = room;

export function buildParking({ renderer } = {}) {
  const { root } = roomLook(renderer, room, lightUrl), rnd = seeded(404);
  // 글씨 판: 빛 계산 없이 그 자리 밝기(tone)로
  const plate = (w, h, map, tone, x, y, z, ry = 0, o = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone, ...o }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  const sign = (text, w, h, bg, color, font) => textTex(text, { w, h, bg, color, font });

  // ───── 기둥 구역 글씨 (10개 × 네 면을 그림 한 장·한 덩어리로) ─────
  const labels = canvasTex(512, 800, (g) => {
    g.font = 'bold 70px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 10; i++) { const x = (i % 2) * 256, y = (i >> 1) * 160; g.fillStyle = i % 2 ? '#2f6fb0' : '#d9534f'; g.fillRect(x, y, 256, 160); g.fillStyle = '#ffffff'; g.fillText(`B2 ${i % 2 ? 'B' : 'A'}-${(i >> 1) + 1}`, x + 128, y + 83); }
  });
  const faces = [];
  for (let i = 0; i < 10; i++) for (let f = 0; f < 4; f++) {
    const g = new THREE.PlaneGeometry(0.58, 0.36), uv = g.attributes.uv, a = f * Math.PI / 2;
    for (let k = 0; k < 4; k++) uv.setXY(k, ((i % 2) + uv.getX(k)) / 2, 1 - ((i >> 1) + 1 - uv.getY(k)) / 5);
    g.rotateY(a); g.translate((i % 2 ? COL_X : -COL_X) + Math.sin(a) * 0.311, 1.75, ((i >> 1) - 2) * 5 + Math.cos(a) * 0.311); faces.push(g);
  }
  root.add(new THREE.Mesh(mergeGeometries(faces), new THREE.MeshBasicMaterial({ map: labels, color: '#cfcfc9' })));

  // ───── 바닥 화살표·'천천히' ─────
  const paint = canvasTex(256, 512, (g) => {
    g.clearRect(0, 0, 256, 512); g.fillStyle = '#ffffff';
    g.fillRect(108, 120, 40, 150); g.beginPath(); g.moveTo(60, 130); g.lineTo(196, 130); g.lineTo(128, 30); g.fill();
    g.font = 'bold 76px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('천천히', 128, 390);
    g.globalCompositeOperation = 'destination-out'; const r = seeded(9); for (let i = 0; i < 260; i++) { g.globalAlpha = 0.25 + r() * 0.5; g.fillRect(r() * 256, r() * 512, 2 + r() * 9, 1 + r() * 4); } // 닳은 자국
  });
  for (const [z, ry] of [[-6.4, 0], [7.4, 0]]) {
    const m = plate(1.6, 3.2, paint, '#eef2ee', 0, 0.007, z, 0, { transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.rotation.set(-Math.PI / 2, 0, ry);
  }

  // ───── 출구 램프에 내려앉은 햇빛 (비스듬한 빛 조각 + 나무 그늘). 위로 갈수록 밝게 날아감 ─────
  const sunny = canvasTex(256, 512, (g) => {
    const r = seeded(31), sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#fffdf4'); sky.addColorStop(0.5, '#fbf3e0'); sky.addColorStop(1, '#c9c3b4'); g.fillStyle = sky; g.fillRect(0, 0, 256, 512);
    g.filter = 'blur(5px)'; g.fillStyle = 'rgba(110,108,104,0.5)'; g.beginPath(); g.moveTo(0, 90); g.lineTo(0, 512); g.lineTo(150, 512); g.lineTo(60, 210); g.fill(); // 옹벽 그늘
    g.fillStyle = 'rgba(92,96,84,0.30)'; for (let i = 0; i < 46; i++) { g.beginPath(); g.ellipse(80 + r() * 190, 60 + r() * 330, 6 + r() * 17, 4 + r() * 10, r() * 3, 0, 7); g.fill(); }
  });
  { const z0 = -8.7, z1 = -16.9, y = (z) => 0.024 + ((-8.6 - z) / 8.4) * 2.5, m = plate(4.16, Math.hypot(z0 - z1, y(z1) - y(z0)), sunny, '#ffffff', 0, (y(z0) + y(z1)) / 2, (z0 + z1) / 2); m.rotation.x = -Math.PI / 2 + Math.atan2(y(z1) - y(z0), z0 - z1); }

  // ───── 표지 ─────
  plate(1.86, 0.42, sign('출구 EXIT ↑', 512, 116, '#14a44d', '#ffffff', 'bold 64px sans-serif'), '#ffffff', 0, 2.42, -8.415).userData.noFocus = true;
  plate(1.5, 0.3, sign('높이 제한 2.3m', 512, 104, '#f2c230', '#1f2124', 'bold 60px sans-serif'), '#dad8cf', 0, 2.78, -7.235);
  plate(1.6, 0.4, sign('🛗 엘리베이터', 512, 128, '#2b3a4a', '#ffffff', 'bold 56px sans-serif'), '#d8d8d2', 0, 2.68, D / 2 - 0.158, Math.PI);
  const b2 = sign('B2', 128, 52, '#111', '#ff5a3a', 'bold 40px monospace');
  for (const x of [-0.9, 0.9]) plate(0.32, 0.13, b2, '#ffffff', x, 2.33, D / 2 - 0.208, Math.PI).userData.noFocus = true;
  plate(0.7, 0.25, sign('🏃 비상구', 256, 92, '#14a44d', '#ffffff', 'bold 46px sans-serif'), '#ffffff', 3.5, 2.42, D / 2 - 0.115, Math.PI).userData.noFocus = true;
  const big = sign('B2', 320, 200, '#f2c230', '#1f2124', 'bold 150px sans-serif');
  for (const [s, z] of [[-1, -6], [1, 6], [-1, 6], [1, -6]]) plate(1.6, 1.0, big, '#c4c2b8', s * (W / 2 - 0.115), 1.9, z, -s * Math.PI / 2);

  // ───── 형광등 (몰입 연출 때 먼 것부터 하나둘 꺼짐) ─────
  // 관·천장 불빛·꺼진 자리 바닥 그늘을 저마다 한 덩어리로 만들고, 등마다 꼭짓점 색만 바꿈 (그리기 3번)
  const soft = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const each = (make, k, mat) => {
    const list = LIGHTS.map(([x, z]) => { const g = make(); g.translate(x, 0, z); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * k), k)); return g; });
    const n = list[0].attributes.position.count, m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ vertexColors: true, ...mat }));
    m.userData.noFocus = m.userData.noBake = true; root.add(m);
    return (i, ...c) => { const a = m.geometry.attributes.color; for (let q = 0; q < n; q++) a.array.set(c, (i * n + q) * k); a.needsUpdate = true; };
  };
  const tube = each(() => { const g = new THREE.CylinderGeometry(0.036, 0.036, 1.24, 10); g.rotateX(Math.PI / 2); g.scale(1.3, 1, 1); g.translate(0, H - 0.108, 0); return g; }, 3, {});
  const halo = each(() => { const g = new THREE.PlaneGeometry(1.9, 3); g.rotateX(Math.PI / 2); g.translate(0, H - 0.004, 0); return g; }, 3, { map: soft, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false });
  const gloom = each(() => { const g = new THREE.PlaneGeometry(6, 6.6); g.rotateX(-Math.PI / 2); g.translate(0, 0.011, 0); return g; }, 4, { map: soft, transparent: true, depthWrite: false });
  // 몰입 때 켜진 등 아래에만 남는 동그란 불빛 (평소엔 안 보임)
  const poolMat = { map: soft, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false };
  const pool = each(() => { const g = new THREE.PlaneGeometry(4.6, 5); g.rotateX(-Math.PI / 2); g.translate(0, 0.013, 0); return g; }, 3, poolMat), poolMesh = root.children.at(-1);
  const lights = LIGHTS.map(([x, z], i) => ({ i, d: Math.hypot(x, z) + rnd() * 0.8, want: true, flick: 0, lit: 1 }));
  // 먼 것부터 끈다. 탁구대 위 세 개(가운데 + 양 팀 머리 위)는 끝까지 켜 둔다
  const order = [...lights].sort((a, b) => b.d - a.d);
  const KEEP = 3;
  const broken = order[1]; // 평소에도 가끔 지지직 하는 낡은 형광등 하나
  let brokenT = 4;
  const setLit = (L, v) => {
    L.lit = v;
    tube(L.i, 0.012 + 0.95 * v, 0.014 + 0.97 * v, 0.016 + 0.98 * v); // (선형 색이라 0.01대가 거의 검정)
    halo(L.i, 0.86 * v, 0.95 * v, v); pool(L.i, 0.5 * v, 0.95 * v, 0.72 * v); gloom(L.i, 0.004, 0.012, 0.008, 0.5 * (1 - v));
  };
  for (const L of lights) setLit(L, 1);
  let focus = 0;

  return {
    root, look: true, sky: '#3a3d3b', fog: [30, 80], far: 60,
    walls: { x0: -3.55, x1: 3.55, z0: -7.6, z1: 11.2 }, // 걸을 수 있는 범위 (한 덩어리라 재지 않고 적어 둠): 양옆 기둥·램프·엘리베이터 앞까지
    crowd: [1.9, 2.65], // 관중 앞줄·뒷줄 (탁구대 옆 가장자리에서 m): 기둥·주차된 차보다 앞에 서게 (crowd.js)
    light: { hemi: ['#f3f8f6', '#5c7565', 1.75], sun: ['#f6faff', 1.45, [0.5, 8, -1]], radius: 4 }, // 선수·공에 닿는 빛: 천장 형광등
    grade: { amt: 0.6, exposure: 1.16, vig: 0.22, shade: '#e9f2ee', high: '#fffaf0' },
    setFocus(k) { focus = k; },
    tick(t, dt) {
      poolMesh.material.opacity = 0.28 * focus; // (재질을 따로 기억하지 않기: 물결 효과가 복사본으로 바꿔 끼움)
      // 몰입 정도만큼 먼 형광등부터 끄기 (조금 일찍 시작해서 어두워지는 게 눈에 띄게)
      const nOff = Math.min(order.length - KEEP, Math.floor(Math.min(1, focus * 1.15) * (order.length - KEEP) + 0.001));
      order.forEach((L, i) => {
        const want = i >= nOff;
        if (want !== L.want) { L.want = want; L.flick = want ? 0.5 + i * 0.03 : 0.35; }
        if (L.flick > 0) {
          L.flick -= dt;
          // 꺼질 때: 두세 번 깜빡 후 꺼짐 / 켜질 때: 형광등처럼 지지직 깜빡이다 켜짐
          const v = L.flick <= 0 ? (L.want ? 1 : 0) : (Math.sin(L.flick * 60) > (L.want ? -0.2 : 0.3) ? 1 : 0);
          if (v !== L.lit) setLit(L, v);
        } else if (L.lit !== (L.want ? 1 : 0)) setLit(L, L.want ? 1 : 0);
      });
      // 낡은 형광등: 켜져 있을 때 가끔 지지직
      brokenT -= dt;
      if (brokenT < 0 && broken.want && broken.flick <= 0) { broken.flick = 0.25; brokenT = 5 + rnd() * 6; }
    },
  };
}
