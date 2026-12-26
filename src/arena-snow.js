// 눈 오는 밤 (전설): 낮은 폴리곤 눈 마을의 크리스마스 밤 — '마을 큰길' (12/12 사용자 확정, 시안 3개 중 ①)
// 휘어지는 젖은 돌길(가로등·가게 불빛이 비침) 위 탁구대, 왼쪽 돌기둥 울타리 공원·오른쪽 상점 거리, 길 끝(A팀 쪽) 큰 트리,
// B팀 쪽 끝 눈사람·간판. 하늘: 남색 밤하늘·초승달·별·은하수 + 오로라(호수 시안에서 가져옴)
// 눈 덮인 둥근 나무(낮은 폴리곤) + 따뜻한 전구, 빅토리아풍 가로등, 펑펑 눈, 눈밭 반짝이
// 마을 모양·그늘 = src/look/rooms/snow/ (docs/dev/graphics/snow.md). 여기는 하늘·전구·눈·글씨 판·썰매와 스매시 연출, 빛·색감
import * as THREE from 'three';
import { want as wantMusic } from './music.js';
import { seeded, canvasTex, glowSprite, std, addBox, skyDome, makeDrift, dotTex, textTex } from './arena-kit.js';
import { roomLook } from './look/build.js';
import { COOL, cx, fx as SPOT, room } from './look/rooms/snow/parts.js';
import lightUrl from './look/rooms/snow/light.webp';

// 색
const P = { sky: [[0, '#5a4a8a'], [0.08, '#3a3f7a'], [0.3, '#1d2652'], [0.7, '#111a3c'], [1, '#0a1030']], fog: '#2a2f60', hemi: ['#b4c4f0', '#4a4a80', 1.6] };

const flat = (c, o = {}) => std(c, { flatShading: true, ...o });

// ---------- 전구 (모든 전구를 Points 하나로: 반짝임은 색으로) ----------
function makeBulbs() {
  const pos = [], base = [], ph = [], wires = SPOT.wires, c = new THREE.Color();
  for (const [x, y, z, col, phase] of SPOT.bulbs) { pos.push(x, y, z); c.set(col); base.push(c.r, c.g, c.b); ph.push(phase); }
  const api = {
    build(size = 0.2) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const col = new Float32Array(base);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      // 심: 보통 섞기라 하얀 눈 위에서도 노랗게 보임 / 번짐: 더하기로 은은한 빛
      const core = new THREE.Points(geo, new THREE.PointsMaterial({ size: size * 0.9, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.05 }));
      const halo = new THREE.Points(geo, new THREE.PointsMaterial({ size: size * 2.6, map: dotTex(), vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
      const g = new THREE.Group();
      for (const pts of [halo, core]) { pts.userData.noFocus = true; pts.frustumCulled = false; g.add(pts); }
      if (wires.length) {
        const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
        g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1a1e2a })));
      }
      return {
        group: g,
        // lv(i, z): 이 전구의 밝기 배수 (스매시 득점 연출: 꺼짐·물결·트리 점등). 없으면 1
        tick(t, lv) {
          for (let i = 0; i < ph.length; i++) {
            const k = (0.62 + 0.38 * Math.sin(t * 2.1 + ph[i])) * (lv ? lv(i, pos[i * 3 + 2]) : 1);
            col[i * 3] = base[i * 3] * k; col[i * 3 + 1] = base[i * 3 + 1] * k; col[i * 3 + 2] = base[i * 3 + 2] * k;
          }
          geo.attributes.color.needsUpdate = true;
        },
      };
    },
  };
  return api;
}

// ---------- 하늘 ----------
function moonTex() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(128, 128, 100, 0, 7); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(172, 104, 96, 0, 7); g.fill();
  });
}
function addSky(root, rnd, P, { stars = 1100, milky = false, moonAt = [60, 120, -200] } = {}) {
  root.add(skyDome(P.sky, 320));
  // 별: 크기 3가지 (작은 별 많이, 큰 별 조금) + 은하수 띠
  const make = (n, size, op, band) => {
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let az = rnd() * 6.28, el = 0.08 + Math.asin(rnd()) * 1.2;
      if (band) { az = rnd() * 6.28; el = 0.25 + Math.abs(Math.sin(az * 0.5 + 0.6)) * 0.9 + (rnd() - 0.5) * 0.22 * (1 + rnd()); }
      const r = 300;
      a.set([Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size, map: dotTex(), transparent: true, opacity: op, depthWrite: false, fog: false }));
    pts.userData.noFocus = true; root.add(pts);
    return pts;
  };
  make(stars, 1.3, 0.75); const mid = make(Math.round(stars * 0.25), 2.2, 0.9); const big = make(40, 3.6, 1);
  if (milky) { make(2600, 1.0, 0.45, true); make(700, 1.8, 0.35, true); }
  // 반짝 별 (✦ 모양 큰 별 몇 개)
  const sparkT = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 10); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(32, 0); g.lineTo(35, 29); g.lineTo(64, 32); g.lineTo(35, 35); g.lineTo(32, 64); g.lineTo(29, 35); g.lineTo(0, 32); g.lineTo(29, 29); g.closePath(); g.fill();
  });
  const sparks = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkT, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const az = rnd() * 6.28, el = 0.25 + rnd() * 0.9;
    s.position.set(Math.cos(az) * Math.cos(el) * 290, Math.sin(el) * 290, Math.sin(az) * Math.cos(el) * 290);
    s.userData = { ph: rnd() * 6.28, sz: 7 + rnd() * 6, noFocus: true }; root.add(s); sparks.push(s);
  }
  // 초승달 + 달무리
  const mp = new THREE.Vector3(...moonAt);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex(), transparent: true, fog: false, depthWrite: false })); moon.scale.set(30, 30, 1); moon.position.copy(mp); moon.userData.noFocus = true; root.add(moon);
  const mg = glowSprite(0xcfdcff, 120, 0.35); mg.material = mg.material.clone(); mg.material.fog = false; mg.position.copy(mp); root.add(mg);
  return (t) => {
    for (const s of sparks) s.scale.setScalar(s.userData.sz * (0.55 + 0.45 * Math.sin(t * 1.6 + s.userData.ph)));
    mid.material.opacity = 0.78 + 0.12 * Math.sin(t * 1.3); big.material.opacity = 0.85 + 0.15 * Math.sin(t * 0.9 + 1);
  };
}

// 오로라 움직임 (12/12 사용자 요청: 은은하게 — 천천히 일렁이고 밝기만 숨 쉬듯)
const AURORA = {
  speed: [0.06, 0.09], // 출렁임 속도 (라디안/초): 한 번 크게 일렁이는 데 약 1분 반
  wave: [10, 3], // 출렁임 크기 (m)
  breathe: 0.12, // 밝기가 숨 쉬는 속도 (한 번에 약 50초)
  pulseSpeed: 1.5, // 스매시 득점 때 출렁임 속도 배수 더하기 (잠깐 2.5배)
};
// 오로라: 하늘에 걸린 빛 커튼 (꼭짓점이 천천히 일렁임)
// pulse(color): 스매시 득점 — 득점 팀 색 커튼이 겹쳐 확 밝아지고 크게 출렁인 뒤 2초 동안 돌아옴
function aurora(root, rnd) {
  const fade = (g) => {
    g.globalCompositeOperation = 'destination-in';
    const fx = g.createLinearGradient(0, 0, 128, 0);
    fx.addColorStop(0, 'rgba(0,0,0,0)'); fx.addColorStop(0.3, 'rgba(0,0,0,1)'); fx.addColorStop(0.7, 'rgba(0,0,0,1)'); fx.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fx; g.fillRect(0, 0, 128, 128);
  };
  // 아래는 초록, 위는 보라 + 양 끝은 흐리게 사라짐 (커튼 끝이 칼로 자른 듯 안 보이게)
  const tex = canvasTex(128, 128, (g) => {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(80,255,170,0)'); gr.addColorStop(0.12, 'rgba(90,255,180,0.9)'); gr.addColorStop(0.45, 'rgba(70,220,200,0.45)'); gr.addColorStop(0.8, 'rgba(150,90,255,0.25)'); gr.addColorStop(1, 'rgba(150,90,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); fade(g);
  });
  // 득점 색 커튼 (흰색 그림 → 재질 색으로 물듦)
  const texW = canvasTex(128, 128, (g) => {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.15, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); fade(g);
  });
  const bands = [];
  for (const [cz, cx, len, y0, op] of [[-170, -30, 280, 66, 0.5], [-150, 60, 200, 80, 0.33], [170, 10, 260, 66, 0.48], [150, -60, 180, 80, 0.3]]) {
    const geo = new THREE.PlaneGeometry(len, 60, 60, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(cx, y0, cz); m.userData.noFocus = true; root.add(m);
    const hi = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texW, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    hi.position.copy(m.position); hi.userData.noFocus = true; hi.visible = false; root.add(hi);
    bands.push({ m, hi, base: Float32Array.from(geo.attributes.position.array), ph: rnd() * 6.28, op });
  }
  // 출렁임 위상은 시간을 곱하지 않고 조금씩 더해 간다 (속도가 바뀌어도 커튼이 튀지 않게)
  let p0 = -99, lastT = 0, w1 = 0, w2 = 0;
  return {
    tick(t) {
      const dt = Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      const age = t - p0, k = age >= 0 && age < 2.6 ? Math.sin(Math.min(1, age / 0.25) * Math.PI / 2) * Math.exp(-Math.max(0, age - 0.25) / 0.7) : 0;
      w1 += dt * AURORA.speed[0] * (1 + AURORA.pulseSpeed * k); w2 += dt * AURORA.speed[1] * (1 + AURORA.pulseSpeed * k);
      for (const b of bands) {
        const p = b.m.geometry.attributes.position, a = p.array;
        for (let i = 0; i < p.count; i++) { const x = b.base[i * 3]; a[i * 3 + 2] = Math.sin(x * 0.025 + w1 + b.ph) * (AURORA.wave[0] + 4 * k) + Math.sin(x * 0.06 - w2) * (AURORA.wave[1] + 2 * k); }
        p.needsUpdate = true;
        b.m.material.opacity = b.op * (0.82 + 0.18 * Math.sin(t * AURORA.breathe + b.ph)) * (1 + 0.8 * k);
        b.hi.visible = k > 0.01; b.hi.material.opacity = 0.9 * k;
      }
    },
    pulse(color) { p0 = lastT; for (const b of bands) b.hi.material.color.set(color); },
  };
}

// 눈밭 반짝이 (작은 별빛이 깜빡)
function snowSparkles(root, rnd, n, inside) {
  const pos = [], ph = [];
  while (pos.length < n * 3) { const x = (rnd() - 0.5) * 60, z = (rnd() - 0.5) * 70; if (inside(x, z)) { pos.push(x, 0.12, z); ph.push(rnd() * 6.28); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const col = new Float32Array(n * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.userData.noFocus = true; root.add(pts);
  return (t) => { for (let i = 0; i < n; i++) { const k = Math.max(0, Math.sin(t * 2.5 + ph[i] * 3)) ** 6; col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k * 1.1; } geo.attributes.color.needsUpdate = true; };
}

// =====================================================================
// 💥 스매시 득점 연출 (2단계, 12/12 사용자 확정 묶음): 보기만, 각자 화면에서 (새 네트워크 메시지 없음)
//  준비: 스매시 멈춤 동안 마을 불(가로등·전구·창문·길 반사)이 하나둘 꺼짐
//  멈춤: 공이 날아가는 동안 꺼진 채로 숨죽임
//  돌아오기: 스매시로 득점하면 득점한 쪽 끝에서 반대쪽으로 불이 물결처럼 '팍팍' 켜지며 번쩍
//           + 물결이 큰 트리에 닿으면 전구가 아래에서 위로 빙글 올라가 꼭대기 별 번쩍 + 반짝이 가루
//           + 오로라가 득점 팀 색으로 밝아지며 출렁 / 이긴 점수·경기 첫 스매시 득점이면 산타 썰매가 하늘을 지나감
//  스매시를 받아내면(득점 아님) 1.6초 뒤 불이 조용히 다시 켜짐
// 테스트 버전·개발 중에만: 주소 끝 &snowfx=1 이면 랠리가 끝날 때마다(스매시 아니어도) 득점 연출
const SNOW_TEST = (() => {
  try {
    const env = import.meta.env || {};
    if (!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production'))) return false;
    return new URLSearchParams(location.search).get('snowfx') === '1';
  } catch { return false; }
})();
export const SNOW_FX = {
  out: 0.88, // 멈춤 때 불이 꺼지는 정도 (1 = 완전히 꺼짐)
  hold: 1.6, // 출발 뒤 득점 소식을 기다리는 시간(초), 지나면 조용히 다시 켜짐
  back: 0.6, // 조용히 다시 켜지는 시간(초)
  from: 30, speed: 52, // 물결: 득점한 쪽 끝 30m에서 출발, 초속 52m (탁구대까지 약 0.6초, 반대쪽 끝까지 약 1.15초)
  flash: 0.8, flashT: 0.28, // 켜지는 순간 번쩍 (평소보다 +80%, 0.28초에 걸쳐 사라짐)
  treeUp: 0.7, // 트리 전구가 아래에서 꼭대기까지 올라가는 시간(초)
  teamCol: ['#5ad2ff', '#ff7ad8'], // 오로라 득점 색: A팀(0) 하늘색 · B팀(1) 분홍
};

function makeSmashShow({ lampFx, uW, root, tree, aur, santa, burst }) {
  const F = SNOW_FX;
  // 트리를 나선으로 타고 올라가는 금빛 덩어리 (전구가 그 뒤로 켜짐)
  const comet = glowSprite(0xffe08a, 2.2, 1); comet.material = comet.material.clone(); comet.visible = false; comet.userData.dyn = true; root.add(comet);
  const cometCore = glowSprite(0xffffff, 0.9, 1); cometCore.material = cometCore.material.clone(); comet.add(cometCore); cometCore.scale.setScalar(0.45);
  let T = 0, dim = 0, holdTo = -1, wave = null, treeT0 = -99, flash = 0;
  // z 자리의 밝기 배수
  const level = (z) => {
    if (wave) {
      const age = T - wave.t0 - ((z - wave.zs) * wave.dir) / F.speed; // 물결이 이 자리를 지나고 몇 초
      if (age >= 0) return 1 + F.flash * Math.exp(-age / F.flashT);
    }
    return 1 - F.out * dim;
  };
  const api = {
    starFlash: 0, starSpin: 0,
    // 음악 숨죽이기 (0~1): 탁구대 자리의 불이 꺼진 만큼 — 불이 다시 켜질 때 음악도 같이 돌아옴
    duck: () => Math.max(0, Math.min(1, (1 - level(0)) / F.out)),
    fx(type, info = {}) {
      if (type === 'charge') { dim = Math.max(dim, Math.min(1, info.k || 0)); holdTo = -1; }
      else if (type === 'launch') holdTo = T + F.hold;
      else if (type === 'score') {
        if (!info.smash && !SNOW_TEST) return;
        const dir = -Math.sign(info.z || 1); // 득점한 쪽 끝(z 부호)에서 반대쪽으로
        wave = { t0: T, zs: -dir * F.from, dir };
        dim = Math.max(dim, 0.6); // 받아내는 줄 알고 켜지던 중이어도 물결로 다시 켜지게
        holdTo = -1;
        if (tree) treeT0 = T + Math.max(0, ((tree.z - wave.zs) * dir) / F.speed);
        aur.pulse(F.teamCol[info.side ? 1 : 0]);
        if (info.big || SNOW_TEST) santa.go(T + 0.4);
      }
    },
    // 전구 i(높이 z)의 밝기: 트리 전구는 점등(아래→위)이 따로
    bulbLevel(i, z) {
      if (tree && i >= tree.i0 && i < tree.i1) {
        const age = T - treeT0 - ((i - tree.i0) / (tree.i1 - tree.i0)) * F.treeUp;
        if (T >= treeT0 && T < treeT0 + 2.5) return age < 0 ? 1 - F.out * Math.max(dim, 0.7) : 1 + 2.4 * Math.exp(-age / 0.4);
      }
      return level(z);
    },
    tick(t) {
      const dt = Math.max(0, Math.min(0.1, t - T)); T = t;
      if (holdTo > 0 && T > holdTo && !wave) { dim = Math.max(0, dim - dt / F.back); if (dim <= 0) holdTo = -1; }
      if (wave && T - wave.t0 > (2 * F.from) / F.speed + 0.8) { wave = null; dim = 0; }
      // 트리 꼭대기 별: 전구가 꼭대기에 닿는 순간 번쩍 + 반짝이 가루
      const st = T - treeT0 - F.treeUp;
      if (tree && st >= 0 && st < dt + 1e-6) burst.go(tree.top, T);
      const cu = (T - treeT0) / F.treeUp;
      comet.visible = !!tree && cu >= 0 && cu <= 1;
      if (comet.visible) {
        const s = tree.s, y = (1.0 + cu * 4.2) * s, r = tree.r(y) + 0.2, a = cu * Math.PI * 7;
        comet.position.set(tree.top.x + Math.cos(a) * r, y, tree.z + Math.sin(a) * r);
      }
      api.starFlash = st >= 0 && st < 1.5 ? Math.exp(-st / 0.3) : 0;
      api.starSpin = st >= 0 && st < 1.2 ? (1 - Math.exp(-st * 4)) * Math.PI * 4 : 0;
      for (const l of lampFx) l.set(level(l.z));
      uW.uWave.value.set(wave ? T - wave.t0 : 0, wave ? wave.zs : 0, wave ? wave.dir : 1, wave ? 1 : 0); uW.uDark.value = dim; // 구운 등불·창문·반사도 같은 밝기로
      burst.tick(T); santa.tick(T);
    },
  };
  return api;
}

// 반짝이 가루 (트리 별에서 퍼져 떨어짐)
function makeBurst(root) {
  const N = 90, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.35, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.visible = false; pts.frustumCulled = false; pts.userData.noFocus = true; pts.userData.dyn = true; root.add(pts);
  const cols = [[1, 0.85, 0.4], [1, 1, 1], [1, 0.6, 0.3], [0.6, 0.9, 1]];
  let t0 = -99, last = 0;
  return {
    go(p, t) {
      t0 = t; last = t;
      for (let i = 0; i < N; i++) {
        pos.set([p.x, p.y, p.z], i * 3);
        const a = Math.random() * 6.28, e = (Math.random() - 0.3) * 1.4, v = 3 + Math.random() * 5;
        vel.set([Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + 2, Math.sin(a) * Math.cos(e) * v], i * 3);
        col.set(cols[i % 4], i * 3);
      }
      pts.visible = true;
    },
    tick(t) {
      const age = t - t0;
      if (age > 2) { pts.visible = false; return; }
      const dt = Math.min(0.05, t - last); last = t;
      const f = Math.max(0, 1 - age / 2);
      for (let i = 0; i < N; i++) {
        vel[i * 3 + 1] -= 4 * dt; vel[i * 3] *= 0.985; vel[i * 3 + 2] *= 0.985;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
        const tw = f * (0.6 + 0.4 * Math.sin(age * 20 + i));
        col[i * 3] = cols[i % 4][0] * tw; col[i * 3 + 1] = cols[i % 4][1] * tw; col[i * 3 + 2] = cols[i % 4][2] * tw;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}

// 🛷 산타 썰매: 루돌프 4마리 + 썰매 + 산타, 반짝이 꼬리. A팀 쪽 하늘(달 앞)에서 B팀 쪽 하늘로 크게 돌아 지나감 (양 팀 모두 보이게)
function makeSleigh(root) {
  const g = new THREE.Group();
  const brown = flat(0x8a5a36), red = flat(0xc8323a), gold = std(0xf2c230, { metalness: 0.6, roughness: 0.3 }), white = flat(0xf4f4f4), dark = flat(0x3a2418);
  // 썰매 (앞이 +x)
  addBox(g, 2.2, 0.8, 1.3, red, 0, 0.7, 0);
  addBox(g, 0.5, 1.3, 1.3, red, -1.0, 1.0, 0);
  for (const sd of [-1, 1]) {
    const run = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 4, 10, Math.PI), gold); run.position.set(1.1, 0.5, sd * 0.6); run.rotation.z = -Math.PI / 2; g.add(run);
    addBox(g, 2.4, 0.08, 0.1, gold, 0, 0.05, sd * 0.6);
  }
  // 산타
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), red); body.position.set(-0.2, 1.5, 0); g.add(body);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), flat(0xf2c8a8)); face.position.set(0, 2.15, 0); g.add(face);
  const beard = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), white); beard.position.set(0.12, 1.98, 0); g.add(beard);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 8), red); hat.position.set(-0.05, 2.55, 0); hat.rotation.z = 0.4; g.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), white); pom.position.set(-0.22, 2.8, 0); g.add(pom);
  const sack = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), flat(0x7a5a3a)); sack.position.set(-0.9, 1.6, 0); g.add(sack);
  // 루돌프 4마리 (맨 앞 빨간 코)
  const deer = [];
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Group(), x = 2.8 + i * 1.7, zz = i % 2 ? 0.45 : -0.45;
    addBox(d, 1.1, 0.45, 0.4, brown, 0, 0, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.3), brown); head.position.set(0.65, 0.35, 0); d.add(head);
    for (const sd of [-1, 1]) { const ant = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.4, 4), dark); ant.position.set(0.55, 0.7, sd * 0.12); ant.rotation.x = sd * 0.4; d.add(ant); }
    const legs = [];
    for (const lx of [-0.4, 0.4]) for (const lz of [-0.12, 0.12]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), dark); l.position.set(lx, -0.4, lz); d.add(l); legs.push(l); }
    if (i === 3) { const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); nose.position.set(0.88, 0.35, 0); d.add(nose); const ng = glowSprite(0xff4a4a, 1.2, 0.9); ng.position.copy(nose.position); d.add(ng); }
    d.position.set(x, 0.9, zz); g.add(d); deer.push({ d, legs, ph: i * 0.9 });
  }
  // 고삐 (금색 줄)
  addBox(g, 6.2, 0.04, 0.04, gold, 4.0, 1.0, 0);
  g.scale.setScalar(4.2);
  g.visible = false; g.userData.dyn = true; g.traverse((o) => { o.userData.noFocus = true; });
  root.add(g);
  // 반짝이 꼬리
  const N = 160, tp = new Float32Array(N * 3).fill(-999), tc = new Float32Array(N * 3), born = new Float32Array(N).fill(-99);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const trail = new THREE.Points(tg, new THREE.PointsMaterial({ size: 2.4, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  trail.frustumCulled = false; trail.userData.noFocus = true; trail.userData.dyn = true; trail.visible = false; root.add(trail);
  // 길: A팀 쪽 하늘(-z, 달 앞)에서 시작해 옆으로 크게 돌아 B팀 쪽 하늘(+z)로
  const path = new THREE.CatmullRomCurve3([[-130, 34, -130], [30, 46, -140], [110, 42, -50], [110, 40, 55], [20, 36, 135], [-130, 42, 130]].map((a) => new THREE.Vector3(...a)));
  const DUR = 9;
  let t0 = -99, k = 0;
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  return {
    go(t) { if (t - t0 > DUR) t0 = t; },
    tick(t) {
      const u = (t - t0) / DUR;
      const on = u >= 0 && u <= 1;
      g.visible = on;
      if (on) {
        path.getPointAt(u, p); path.getPointAt(Math.min(1, u + 0.01), q);
        g.position.copy(p); g.position.y += Math.sin(t * 2.2) * 1.2;
        g.rotation.y = Math.atan2(-(q.z - p.z), q.x - p.x);
        for (const r of deer) { r.d.position.y = 0.9 + Math.sin(t * 9 + r.ph) * 0.12; for (let j = 0; j < 4; j++) r.legs[j].rotation.z = Math.sin(t * 12 + r.ph + j * 1.6) * 0.6; }
        // 썰매 뒤에서 반짝이를 뿌림
        const i = k++ % N;
        tp.set([p.x - (q.x - p.x) * 40 + (Math.random() - 0.5) * 2, p.y + 2 + (Math.random() - 0.5) * 2, p.z - (q.z - p.z) * 40 + (Math.random() - 0.5) * 2], i * 3); born[i] = t;
      }
      let any = false;
      for (let i = 0; i < N; i++) {
        const a = t - born[i], f = a < 2.2 ? (1 - a / 2.2) * (0.6 + 0.4 * Math.sin(a * 18 + i)) : 0;
        if (f > 0) { any = true; tp[i * 3 + 1] -= 0.04; }
        tc[i * 3] = f; tc[i * 3 + 1] = f * 0.88; tc[i * 3 + 2] = f * 0.55;
      }
      trail.visible = any;
      if (any) { tg.attributes.position.needsUpdate = true; tg.attributes.color.needsUpdate = true; }
    },
  };
}

// ---------- 마을 (구운 그늘 + 이 방만의 결) ----------
// 공용 셰이더(look/build.js)에 눈 오는 밤만의 것을 덧붙임: 눈·판자벽 결, 가게 안이 들여다보이는 창, 젖은 돌 반사,
// 그리고 구운 빛에서 등불(노란빛) 몫만 떼어 끄고 켜기 (밤하늘·달빛은 빨강:파랑 = COOL로 일정해서 나눌 수 있음)
const LAMP_RGB = [1, 0.45, 0.12]; // 구운 등불빛의 빨강 1에 대한 초록·파랑
const NIGHT = `
uniform vec4 uWave; uniform float uDark;
float lampLv(float z) { if (uWave.w > 0.5) { float a = uWave.x - (z - uWave.y) * uWave.z / ${SNOW_FX.speed.toFixed(1)}; if (a >= 0.0) return 1.0 + ${SNOW_FX.flash.toFixed(2)} * exp(-a / ${SNOW_FX.flashT.toFixed(2)}); } return 1.0 - ${SNOW_FX.out.toFixed(2)} * uDark; }`;
const SHOP = `
// 빛나는 것: 가게 창(낮은 곳)은 안쪽 벽의 흐릿한 선반과 물건, 위층 창은 커튼 비친 불빛
vec3 nightGlow(vec3 c, vec3 p, vec3 V, vec3 N) {
  float lv = lampLv(p.z);
  if (abs(N.x) > 0.5 && p.y < 2.45 && p.x > 7.0) {
    vec3 d = -V, q = p + d * (1.3 / max(0.25, -dot(d, N))); float w = q.z * 0.95 + q.x * 0.1, y = clamp(q.y, 0.2, 2.9);
    vec2 g = vec2(w / 0.34, y / 0.52), id = floor(g), f = fract(g); float r = h21(id + 3.0), r2 = h21(id + 11.0), far = clamp(fwidth(g.x) * 2.0, 0.0, 1.0);
    float item = smoothstep(0.02, 0.22, f.x) * (1.0 - smoothstep(0.72, 0.98, f.x)) * (1.0 - smoothstep(0.35 + 0.4 * r2, 0.52 + 0.45 * r2, f.y)) * step(0.22, r), shelf = smoothstep(0.80, 0.90, f.y), post = 1.0 - smoothstep(0.06, 0.16, abs(fract(w / 2.1) - 0.5) * 2.1);
    vec3 wall = vec3(1.0, 0.70, 0.34) * (0.55 + 0.55 * smoothstep(0.2, 2.6, y)), it = mix(mix(vec3(0.62, 0.30, 0.12), vec3(0.80, 0.52, 0.24), r2), mix(vec3(0.60, 0.20, 0.12), vec3(0.42, 0.42, 0.24), r2), step(0.72, r));
    vec3 o = mix(wall, it, item * 0.85 * (1.0 - 0.6 * far)); o *= 1.0 - 0.5 * shelf * (1.0 - far); o *= 1.0 - 0.45 * post;
    o += vec3(1.0, 0.72, 0.34) * 0.42 * exp(-3.0 * length(vec2(fract(w / 2.6) - 0.5, (y - 2.25) * 0.7) * vec2(2.0, 1.4)));
    return o * vec3(1.22, 0.90, 0.55) * lv;
  }
  if (c.r > 2.0) return vec3(1.75, 0.92, 0.22) * lv; // 가로등 유리
  float t = h21(floor(p.xz * 0.7) + floor(p.y * 0.6)); return c * mix(vec3(1.10, 0.98, 0.72), vec3(1.25, 1.22, 1.3), t) * (0.86 + 0.22 * sin(p.y * 2.6 + t * 6.0)) * lv;
}`;
const swap = (src, a, b) => { if (!src.includes(a)) console.error('[눈 오는 밤] 공용 셰이더가 바뀜:', a.slice(0, 60)); return src.replace(a, () => b); };
function nightMat(m, uW, floor) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r); Object.assign(s.uniforms, uW);
    let f = s.fragmentShader;
    f = swap(f, 'uniform samplerCube uEnv;', NIGHT + '\nuniform samplerCube uEnv;');
    f = swap(f, 'vec3 bx = uBox;', 'vec3 bx = uBox; p = clamp(p, vec3(0.1 - bx.x, 0.0, 0.1 - bx.z), bx - 0.1);'); // 휘어진 길 끝은 반사 상자 밖이라 안쪽으로
    f = swap(f, 'return textureLod(uEnv, d, clamp(log2(1.0 + m * blur), 0.0, 6.0)).rgb;', 'vec3 e = min(textureLod(uEnv, d, clamp(log2(1.0 + m * blur), 0.0, 6.0)).rgb, vec3(3.0)); float wr = max(0.0, e.r - 0.3 * e.b); return max(vec3(0.0), e + wr * vec3(1.0, 0.50, 0.15) * (lampLv(p.z) - 1.0));');
    f = swap(f, 'vec3 V = normalize(cameraPosition - vGp), N = normalize(vGn);', `vec3 V = normalize(cameraPosition - vGp), N = normalize(vGn);
{ float wr = max(0.0, lm.r - ${COOL.toFixed(3)} * lm.b) / ${(1 - COOL * LAMP_RGB[2]).toFixed(3)}; lm = max(vec3(0.0), lm + wr * vec3(${LAMP_RGB.map((v) => v.toFixed(3)).join(', ')}) * (lampLv(vGp.z) - 1.0)); }`);
    f = swap(f, 'occ *= occ;', 'occ = smoothstep(0.0, 0.30, occ);');
    if (floor) f = swap(f, 'float f = min(fres(dot(V, n), uFloorF0), 0.62);', 'float f = min(fres(dot(V, n), uFloorF0), 0.62) * (uTex > 0.5 ? mix(0.42, 1.35, smoothstep(0.30, 0.78, gr)) * (0.65 + 0.7 * fract(tilt * 433.0)) : 1.0); { float h = atan(r.x, -r.z) - 0.29, v = r.y - 0.27; e += vec3(0.50, 0.68, 0.95) * 0.62 * exp(-h * h * 16.0 - v * v * 4.0) * step(r.z, 0.0); }'); // 젖은 돌에 비친 달빛 줄기
    if (floor) f = swap(f, 'vec3 n = normalize(vec3(tilt + (gr - 0.5) * 0.035, 1.0, (gr - 0.5) * 0.012))', 'float tz = fract(tilt * 911.7) - 0.5; vec3 n = normalize(vec3(tilt * 1.6 + (gr - 0.5) * 0.09, 1.0, tz * 0.05 + (gr - 0.5) * 0.06))');
    else {
      f = swap(f, '#include <common>', SHOP + '\n#include <common>');
      f = swap(f, ': vKind > 4.5 ? viewOut(alb, vGp) : alb;', ': nightGlow(alb, vGp, V, N);');
      f = swap(f, '} else if (vKind > 6.5) {', `} else if (vKind > 8.5) { // 눈: 고운 결 + 가까이서만 보이는 반짝이
  if (uTex > 0.5) { float a = texture2D(uGrain, vGp.xz * 0.55 + vGp.y * 0.4).b, b = texture2D(uGrain, vGp.xz * 2.3 + vGp.y).b; alb *= 0.80 + 0.22 * a + 0.16 * b;
    vec3 c3 = floor(vGp * 55.0); float h = h21(c3.xz + c3.y * 7.3), n1 = clamp(1.0 - length(cameraPosition - vGp) / 16.0, 0.0, 1.0); alb += step(0.988, h) * n1 * (0.4 + 0.9 * step(0.5, fract(h * 951.0 + dot(V, vec3(9.0, 5.0, 7.0))))); }
} else if (vKind > 7.5) { // 가로 판자벽: 17cm마다 겹친 그림자 줄
  float y = vDet.y / 0.17, fy = fract(y), w = fwidth(y), far = clamp(w * 1.6, 0.0, 1.0); if (uTex > 0.5) { gr = texture2D(uGrain, vec2(vDet.x * 0.5, vDet.y * 2.0)).r; alb *= 0.78 + 0.44 * gr; }
  alb *= mix(mix(0.25, 1.0, smoothstep(0.0, 0.12 + w, 1.0 - fy)) * (0.88 + 0.16 * fy) * (0.93 + 0.14 * h21(vec2(floor(y), 3.0))), 0.90, far);
} else if (vKind > 6.5) {`);
    }
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'snow-' + key.call(m);
}

export function buildSnow({ renderer } = {}) {
  const { root, u } = roomLook(renderer, room, lightUrl), rnd = seeded(42), tickers = [];
  const uW = { uWave: { value: new THREE.Vector4(0, 0, 1, 0) }, uDark: { value: 0 } };
  u.uBox.value.set(10.6, 9, 38); // 반사 상자: 오른쪽 가게 앞면 · 앞뒤 마을 끝
  root.children.forEach((m, i) => nightMat(m.material, uW, i === 0));
  let focusK = 0;

  tickers.push(addSky(root, rnd, P, { stars: 1500, milky: true, moonAt: [62, 60, -205] }));
  const aur = aurora(root, rnd); tickers.push(aur.tick);

  // 글씨 판: 빛 계산 없이 그 자리 밝기(tone)로
  const plate = (w, h, map, tone, x, y, z, ry, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone, ...o })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noFocus = true; root.add(m); return m; };
  const board = plate(0.54, 0.8, textTex(['HOT', '코코아', '☕'], { w: 128, h: 190, bg: '', color: '#f4ece0', font: 'bold 34px sans-serif' }), '#e8dcc8', 8.7 - 0.2, 0.72, -2.35, -Math.PI / 2, { transparent: true, depthWrite: false }); board.rotation.order = 'YXZ'; board.rotation.x = -0.195;
  SPOT.signs.forEach(([x, y, z, ry], i) => { // 가게 앞 걸린 간판 (양면)
    const [text, bg] = [['장난감', '#5a1e3a'], ['김제빵', '#6a3424'], ['스매시 카페', '#2a4a3a']][i], map = textTex(text, { w: 256, h: 136, bg, color: '#ffe8b0', font: 'bold 44px sans-serif' });
    for (const s of [-1, 1]) plate(0.88, 0.47, map, '#d8c8b0', x + Math.cos(ry) * 0.045 * s, y, z - Math.sin(ry) * 0.045 * s, ry + (s * Math.PI) / 2);
  });
  plate(3.2, 0.8, textTex('❄ 메리 크리스마스 ❄', { w: 640, h: 150, bg: '#1d3b2a', color: '#ffe08a', font: 'bold 66px sans-serif', border: '#c99a3a' }), '#d8d0c0', cx(16) + 8, 2.7, 16.53, Math.PI);

  // 큰 트리 꼭대기 별
  const T = SPOT.tree, starS = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.16 : 0.36) * T.s, a = (i / 10) * Math.PI * 2 + Math.PI / 2; starS[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starS, { depth: 0.08 * T.s, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 1 }), std(0xffd84a, { emissive: 0xffb01a, emissiveIntensity: 0.9 }));
  star.position.set(T.x, T.top, T.z); star.userData.dyn = true; root.add(star);
  const starGlow = glowSprite(0xffe08a, 2.4 * T.s, 0.9); starGlow.position.set(T.x, T.top + 0.1, T.z); root.add(starGlow);
  const treeGlow = glowSprite(0xffb050, 15, 0.22); treeGlow.position.set(T.x, 5.2, T.z + 2); root.add(treeGlow);
  const tree = { ...T, top: new THREE.Vector3(T.x, T.top + 0.1, T.z) };

  // 가로등 빛 번짐 (유리·바닥에 진 빛은 구운 것)
  const lampFx = SPOT.lamps.map(([x, z, h]) => { const g = glowSprite(0xffc46a, 2.4, 0.6); g.material = g.material.clone(); g.position.set(x, h + 0.3, z); root.add(g); return { z, set(k) { g.material.opacity = Math.min(1, 0.6 * k); g.scale.setScalar(2.4 * Math.max(0.3, Math.min(1.6, k))); } }; });

  const bl = makeBulbs().build(0.21); root.add(bl.group);
  const santa = makeSleigh(root), burst = makeBurst(root);
  const show = makeSmashShow({ lampFx, uW, root, tree, aur, santa, burst });
  tickers.push((t) => { show.tick(t); bl.tick(t, show.bulbLevel); });

  // 눈밭 반짝이
  tickers.push(snowSparkles(root, rnd, 320, (x, z) => Math.abs(x - cx(z)) > 6.6 && x - cx(z) < 10));

  // 눈송이 (작은 눈 많이 + 큰 눈 조금)
  const snow = makeDrift(rnd, 1500, [-24, 24, 0, 14, -32, 32], { px: 3.2, opacity: 0.9, fall: 1.0, sway: 0.5, colors: ['#ffffff', '#eef4ff'] });
  const snowBig = makeDrift(rnd, 160, [-20, 20, 0, 12, -28, 28], { px: 6, opacity: 0.7, fall: 0.7, sway: 0.7, colors: ['#ffffff'] });
  root.add(snow.pts, snowBig.pts);

  // 보케 (멀리 흐릿한 빛 동그라미, 아주 은은하게)
  const bokeh = [];
  for (let i = 0; i < 18; i++) {
    const s = glowSprite(rnd() < 0.7 ? 0xffd08a : 0xbcd4ff, 1.5 + rnd() * 2.5, 0.12 + rnd() * 0.1);
    const sd = rnd() < 0.5 ? -1 : 1;
    s.position.set(sd * (7 + rnd() * 10), 3 + rnd() * 7, (rnd() - 0.5) * 40); s.userData.base = s.position.clone(); s.userData.ph = rnd() * 6.28; s.userData.dyn = true;
    root.add(s); bokeh.push(s);
  }

  // 굴뚝 연기
  const smokeMat = new THREE.SpriteMaterial({ map: dotTex(), color: 0xaab4d0, transparent: true, opacity: 0.3, depthWrite: false });
  const smoke = [];
  for (const c of SPOT.chimneys) for (let k = 0; k < 3; k++) { const s = new THREE.Sprite(smokeMat.clone()); s.userData = { base: new THREE.Vector3(...c), age: k * 1.6, noFocus: true }; root.add(s); smoke.push(s); }

  return {
    root, look: true,
    walls: { x0: -6.4, x1: 8, z0: -8, z1: 8 }, // 걸을 수 있는 범위: 왼쪽 울타리·오른쪽 가게 앞 소품까지
    crowd: [4.2, 5.0],
    sky: P.fog,
    fog: [36, 200],
    far: 340,
    light: { hemi: P.hemi, sun: ['#d4e0ff', 1.25, [-5, 9, -3]], radius: 4 }, // 선수·공에 닿는 빛
    grade: { amt: 0.7, exposure: 1.05, vig: 0.22, shade: '#e6ecff', high: '#fff4e2' },
    // 스매시 득점 연출 신호 (scene.js arenaFx ← game.js): 'charge' {k} · 'launch' · 'score' {side, z, smash, big}
    fx: (type, info) => show.fx(type, info),
    // 몰입 정도 k (scene.js setFocus: 랠리가 길수록·스매시 멈춤) → 배경음악이 먹먹해지고 작아짐
    setFocus(k) { focusK = k; },
    tick(t, dt) {
      // 🎵 로비 음악과 같은 곡 (music.js). 장면에 올라가 보일 때만 (합치기 준비로 tick을 미리 돌릴 땐 안 틂)
      if (root.parent && root.visible) wantMusic('snow', { muffle: focusK, duck: show.duck() });
      for (const f of tickers) f(t, dt);
      snow.tick(t, dt); snowBig.tick(t, dt);
      { starGlow.scale.setScalar(2.4 * 2.4 * (0.9 + Math.sin(t * 2) * 0.1) * (1 + 2.2 * show.starFlash)); star.rotation.y = Math.sin(t * 0.6) * 0.4 + show.starSpin; }
      for (const b of bokeh) { b.position.y = b.userData.base.y + Math.sin(t * 0.3 + b.userData.ph) * 0.6; b.position.x = b.userData.base.x + Math.cos(t * 0.2 + b.userData.ph) * 0.4; }
      for (const s of smoke) {
        s.userData.age = (s.userData.age + dt) % 4.8;
        const a = s.userData.age;
        s.position.set(s.userData.base.x + a * 0.25, s.userData.base.y + a * 0.7, s.userData.base.z);
        s.scale.setScalar(0.6 + a * 0.45);
        s.material.opacity = 0.3 * (1 - a / 4.8);
      }
    },
  };
}
