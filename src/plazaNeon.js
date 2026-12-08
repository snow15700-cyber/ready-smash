// 🌃 광장 네온 하늘 (12/6 사용자 요청 — 09시 '네온 출근길' 업데이트 알리기, docs/dev/plaza/sky.md 9-6)
// '하늘 그림만' 덧입힌다: 시간대·날씨 값(state.phase·state.wx·liveWx)·햇빛·그림자·불빛·낚시는 하나도 안 바꿈.
//   - 하늘 색: 네온 출근길 ③ 분홍 노을 밤(public/until09/js/18-neon-city.js NEON_PALETTES[3]) 계열.
//     낮은 밝은 네온, 밤은 진한 네온 — 지금 시간대의 밝기를 따라감(시간 흐름은 그대로 보임).
//   - 날씨: 하늘을 회색으로 덮지 않음(네온 그대로), 비·눈은 원래대로 내림.
//   - 하늘 격자 + 줄무늬 해(해가 보일 때 진짜 해 자리에). 밤엔 원래 달.
// 끄기: 아래 NEON_SKY를 false로(사용자가 '종료해 줘'라고 하면). 시험 ?neon=0 = 원래 하늘과 비교
import * as THREE from 'three';
import { GRADE_MAT, ADD_K } from './plazaGrade.js';

const Q = new URLSearchParams(location.search);
export const NEON_SKY = Q.get('neon') === '1'; // 이벤트 종료(12/8 사용자 확정) — ?neon=1 로만 시험

// 하늘 색 [지평선, 아래 중간, 위 중간, 꼭대기] — 밤은 ③ 그대로, 낮은 같은 색을 밝고 옅게
const NIGHT = ['#ff8ac8', '#c862c8', '#6e40b0', '#2e2280'];
const DAY = ['#ffc0e0', '#e9a0e6', '#a88ae8', '#6e6ad8'];
const cn = NIGHT.map((c) => new THREE.Color(c)), cd = DAY.map((c) => new THREE.Color(c));
const tmp = [0, 1, 2, 3].map(() => new THREE.Color());
const LAV = new THREE.Color('#d8b8f0'); // 비구름도 보랏빛 (회색 대신)

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 하늘 격자: 원래 하늘 공(반지름 90) 바로 안쪽의 공에 위도·경도 선. 지평선 쪽은 흐려짐
function gridDome() {
  // 그림 전체가 꼭대기 ~ 지평선 조금 아래(-8°)까지 붙음 — 카메라 높이보다 낮은 먼 언덕 뒤까지 격자가 이어지게
  const tex = canvasTex(1024, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,200,245,1)';
    g.lineWidth = 2.5;
    for (let x = 0; x <= w; x += w / 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let i = 1; i <= 10; i++) { const y = h * (i / 11); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // 꼭대기는 옅게(선이 모여 빽빽함), 지평선까지 진하게 (12/6 사용자: '격자가 지평선까지 안 내려옴')
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(0,0,0,0.1)');
    fade.addColorStop(0.35, 'rgba(0,0,0,0.75)');
    fade.addColorStop(0.6, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fade; g.fillRect(0, 0, w, h);
  });
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(88, 48, 26, 0, Math.PI * 2, 0, Math.PI / 2 + 0.14),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }),
  );
  m.renderOrder = -9.5;
  m.frustumCulled = false;
  return m;
}

// 줄무늬 해 (신스웨이브) — 09시 18-neon-city.js와 같은 그림
function stripeSunTex() {
  return canvasTex(256, 256, (g, w) => {
    const gr = g.createLinearGradient(0, 0, 0, w);
    gr.addColorStop(0, '#ffe46a'); gr.addColorStop(1, '#ff4fa8');
    g.shadowColor = '#ff6ac0'; g.shadowBlur = 18;
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 22, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const y = w * 0.55 + i * 13; g.fillRect(0, y, w, 2.5 + i * 1.4); }
  });
}

// plazaSky가 만든 것들(sky 공·해 그림·구름 재질)을 받아 덧입힌다. 꺼져 있으면 아무것도 안 함
export function createNeonSky(root, sunSp, cloudMat) {
  if (!NEON_SKY) return null;
  const grid = gridDome();
  root.add(grid);
  const nSun = new THREE.Sprite(new THREE.SpriteMaterial({ map: stripeSunTex(), transparent: true, depthWrite: false, fog: false }));
  nSun.renderOrder = -8.5; // 하늘·격자 다음, 건물·언덕 뒤 (깊이 검사로 가려짐)
  root.add(nSun);
  const out = { top: new THREE.Color(), hor: new THREE.Color() };
  return {
    // day: 0 밤 ~ 1 낮 (지금 시간대의 하늘빛 세기에서). sky: 하늘 공 메시
    paint(sky, day, cam) {
      // 하늘 공·격자가 카메라를 따라감(카메라가 그리는 거리 안으로) — 로그인 화면처럼 멀리 못 볼 때 하늘이 잘려 다각형이 보이던 것 막기
      const sc = Math.min(1, (cam.far * 0.92) / 90);
      for (const o of [sky, grid]) { o.position.copy(cam.position); o.scale.setScalar(sc); }
      for (let i = 0; i < 4; i++) tmp[i].copy(cn[i]).lerp(cd[i], day);
      const pos = sky.geometry.attributes.position, col = sky.geometry.attributes.color;
      for (let i = 0; i < pos.count; i++) {
        const t = Math.max(0, pos.getY(i) / 90);
        // 0 지평선 → 0.22 → 0.55 → 1 꼭대기
        let a, b, k;
        if (t < 0.22) { a = tmp[0]; b = tmp[1]; k = t / 0.22; }
        else if (t < 0.55) { a = tmp[1]; b = tmp[2]; k = (t - 0.22) / 0.33; }
        else { a = tmp[2]; b = tmp[3]; k = (t - 0.55) / 0.45; }
        col.setXYZ(i, a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k);
      }
      col.needsUpdate = true;
      grid.material.opacity = (0.22 + 0.18 * (1 - day)) * (GRADE_MAT ? ADD_K : 1); // 색보정을 재질 안에서 할 때(기본): 색보정 뒤에 더해져 더 밝게 보여서 줄임 (plazaGrade.js)
      out.hor.copy(tmp[0]); out.top.copy(tmp[3]);
      return out;
    },
    // 줄무늬 해: 진짜 해 방향(가로 방향만)의 지평선에 반쯤 걸쳐 크게 — 광장 카메라는 하늘이 화면 위쪽에 조금만 보여서
    //   높이 뜬 해는 안 보임 + 카메라가 80m까지만 그려서 멀리 둔 해가 각도에 따라 잘렸음(12/6 사용자) → 카메라를 따라다님.
    //   낮·노을에 보이고 밤엔 사라짐(원래 달). 원래 해 그림은 네온 해가 보일 때만 숨김
    sun(dir, cam, day, cov) {
      const k = Math.min(1, Math.max(0, (day - 0.05) / 0.3)) * (1 - cov * 0.35);
      nSun.visible = k > 0.01;
      sunSp.visible = k < 0.5; // 원래 해·달 그림: 네온 해가 또렷하면 숨김 (밤엔 원래 달)
      if (!nSun.visible) return;
      const hx = dir[0], hz = dir[2], hl = Math.hypot(hx, hz) || 1;
      const D = Math.min(78, cam.far * 0.8), el = (1.5 * Math.PI) / 180;
      nSun.position.set(cam.position.x + (hx / hl) * Math.cos(el) * D, cam.position.y + Math.sin(el) * D, cam.position.z + (hz / hl) * Math.cos(el) * D);
      nSun.scale.setScalar(2 * D * Math.tan((11 * Math.PI) / 180));
      nSun.material.opacity = k;
    },
    // 구름은 네온 빛으로 물들임(개수는 날씨 그대로)
    clouds(day) { cloudMat.color.lerp(tmp[1], 0.6 - 0.15 * day); cloudMat.color.lerp(LAV, 0.5); },
  };
}
