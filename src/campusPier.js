// 전망대 밑 낚시터 (docs/dev/fishing.md 12장·14장 1b, 사용자 확정 11/25·11/26):
// 전망대 데크(절벽 끝까지) 양옆(서·동) 넓고 가파른 돌계단으로 곧장 내려가면 → 'ㄷ자' 넓은 선착장.
//   앞 판 34 × 7.5m(절벽에 붙음) + 양 끝 팔 2개(11m, 바다 쪽) — 팔 사이 작은 항구에 배, 팔 끝에 등대(서쪽 흰색·동쪽 빨간색).
//   앞 판 서쪽 계단 아래 🍣 횟집 + 📈 시세 칠판(진짜 시세, market.js), 동쪽 계단 아래 🐾 고양이 쉼터(상자·방석·생선 바구니).
// 시안(campus.html)·실제 광장(arena-plaza.js)·낚시 시안(fishing.html)이 모두 buildCampus로 같이 씀. 자리는 campusLayout.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addBox, canvasTex, seeded, std } from './arena-kit.js';
import { BF_BOAT, BF_DOCK, ARMS, BOARD, CAT_NOOK, CLIFF, GEAR_RACK, ISLAND_BRIDGES, HARBOR, LH_BASES, LIGHTHOUSES, MARKET, PIER, SEA_CALM, SEA_Y, STAIRS } from './campusLayout.js';
import { BIG_FISH, MARKET_FISH, history, nextLabel, demandOf, period, wxFor } from './games/fishing/market.js';
import { fishNews, newsKnown } from './account.js';
import { liveWx } from './plazaSky.js';
import { CATCH } from './games/fishing/rules.js';
import { nowMs } from './breaks.js';
import { makeCharacter } from './scene.js';
import { BEAT } from './games/fishing/beat.js';
import { addPierFriends } from './games/fishing/friendsPier.js';
import { hidePaddle, makeRod } from './games/fishing/world.js';
import { dressBoss } from './games/bigfish/boss.js';
import { makeHarborBoat } from './harborBoat.js';
import { addLampGlow } from './campusFx.js';

// ⑤ 선착장이 박자를 탐 (낚시 줄다리기 중, 내 화면에서만 — fishing.md 8장 'B' 시안): 등·등대·횟집 등 위의 빛 무리가 박마다 번쩍
let haloTex = null;
const makeHaloTex = () => canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
function beatHalo(g, x, y, z, color, size) {
  haloTex ||= makeHaloTex();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.position.set(x, y, z); s.scale.setScalar(size); s.visible = false; s.userData.noBake = true; s.userData.size = size; g.add(s);
  return s;
}

const FONT = (px) => `bold ${px}px Jua, sans-serif`;
const signTex = (text, bg, fg, w = 340) => canvasTex(w, 110, (c) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, 110); c.strokeStyle = fg; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, 102);
  c.fillStyle = fg; c.font = FONT(52); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, 58);
});
// 바다 물결 높이 (campusFx.js 셰이더·fishing/world.js seaHeight와 같은 식) — 항구의 배가 물결을 따라 오르내리게
const WAVES = [[0.3, 1.0, 26, 0.55, 1.1], [-0.6, 0.8, 15, 0.32, 1.5], [0.9, 0.4, 11, 0.18, 2.1]].map(([dx, dy, L, A, s]) => {
  const n = Math.hypot(dx, dy); return { dx: dx / n, dy: dy / n, k: (Math.PI * 2) / L, A, s };
});
// SEA_CALM = 새 섬은 물결이 낮음 (안 곱하면 배·박자 친구들만 크게 오르내림, 12/26)
export const seaH = (x, z, t) => WAVES.reduce((h, w) => h + w.A * SEA_CALM * Math.sin(w.k * (w.dx * x - w.dy * z) + t * w.s), SEA_Y);

// 묶음 안 메시를 재질마다 하나로 합침 (재질은 복사 — 반투명으로 바꿔도 다른 물건은 그대로). 합치기(bakeArena)에서는 빠짐(noBake)
function mergeByMat(grp, name) {
  grp.updateMatrixWorld(true);
  const by = new Map();
  grp.traverse((o) => { if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o.geometry.clone().applyMatrix4(o.matrixWorld)); } });
  const out = new THREE.Group(); out.name = name; out.userData.noBake = true;
  for (const [m, geos] of by) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), m.clone());
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.noBake = true;
    out.add(mesh);
    for (const ge of geos) ge.dispose();
  }
  grp.traverse((o) => o.geometry?.dispose());
  return out;
}
// ── 2단계 프로시저럴 텍스처 (coast-polish.md — 노트북 렉 방지: 1회 생성, 외부 이미지 0, 같은 재질로 bakeArena 합치기)
let COAST_TEX = null;
function coastTextures() {
  if (COAST_TEX) return COAST_TEX;
  const r = seeded(8821);
  // ① 돌 축대(석축 옹벽): 층층이 쌓인 다각형·직사각 회베이지 돌 + 어두운 줄눈 + 은은한 이끼
  const seok = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#534f47'; c.fillRect(0, 0, w, h); // 줄눈
    const rows = 6, rh = h / rows;
    for (let row = 0; row < rows; row++) {
      let x = (row % 2) * -32;
      while (x < w + 64) {
        const bw = 54 + Math.floor(r() * 44), bh = rh - 5;
        const v = Math.floor((r() - 0.5) * 28), wm = Math.floor((r() - 0.5) * 10);
        const R = 158 + v + wm, G = 153 + v + Math.floor(wm * 0.5), B = 142 + v - wm;
        const drawAt = (ox) => {
          c.fillStyle = `rgb(${R},${G},${B})`;
          c.beginPath(); c.roundRect(ox + 2.5, row * rh + 2.5, bw - 5, bh, 5); c.fill();
          c.fillStyle = 'rgba(255,252,245,0.16)'; c.fillRect(ox + 5, row * rh + 4, bw - 10, 4); // 윗면 밝음
          c.fillStyle = 'rgba(30,26,20,0.18)'; c.fillRect(ox + 5, row * rh + rh - 7, bw - 10, 4); // 아랫면 그늘
        };
        drawAt(x);
        if (x < 0) drawAt(x + w);
        if (x + bw > w) drawAt(x - w);
        x += bw;
      }
    }
    // 돌 알갱이 + 줄눈 이끼 조금
    for (let i = 0; i < 650; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(20,20,20,0.08)';
      c.fillRect(r() * w, r() * h, 3, 2);
    }
    for (let i = 0; i < 16; i++) {
      c.fillStyle = 'rgba(92,118,68,0.22)';
      c.beginPath(); c.ellipse(r() * w, r() * h, 10 + r() * 18, 4 + r() * 6, 0, 0, Math.PI * 2); c.fill();
    }
  });
  seok.wrapS = seok.wrapT = THREE.RepeatWrapping; seok.anisotropy = 4;

  // ② 풍화된 항구 콘크리트 (은은한 알갱이·물 얼룩·가장자리 음영)
  const conc = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#bab4a7'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,252,244,0.09)' : 'rgba(95,88,78,0.09)';
      c.beginPath(); c.ellipse(r() * w, r() * h, 18 + r() * 38, 12 + r() * 28, r() * 3, 0, Math.PI * 2); c.fill();
    }
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(40,38,34,0.08)';
      c.fillRect(r() * w, r() * h, 2, 2);
    }
    c.strokeStyle = 'rgba(70,66,58,0.22)'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  });
  conc.wrapS = conc.wrapT = THREE.RepeatWrapping; conc.anisotropy = 4;

  // ③ 화강석 계단 디딤판 (알갱이 + 앞모서리 미끄럼 방지 줄)
  const step = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#c5bfb2'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.1)' : 'rgba(50,48,44,0.1)';
      c.fillRect(r() * w, r() * h, 2, 2);
    }
    c.fillStyle = 'rgba(75,70,62,0.28)';
    c.fillRect(0, h - 18, w, 4); c.fillRect(0, h - 10, w, 4);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 0, w, 5);
  });
  step.wrapS = step.wrapT = THREE.RepeatWrapping; step.anisotropy = 4;

  return (COAST_TEX = { seok, conc, step });
}
// 박스 크기에 맞춰 UV를 반복시켜 주는 헬퍼 → 같은 재질 1개로 bakeArena 합치기 유지 (드로우콜 0 증가)
function addTexBox(parent, w, h, d, m, x, y, z, tw = 4, th = 2.4) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv, norm = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i)), ny = Math.abs(norm.getY(i));
    const su = nx > 0.5 ? d / tw : w / tw;
    const sv = ny > 0.5 ? d / th : h / th;
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildPierArea(anim = null) {
  const g = new THREE.Group();
  g.name = 'pierArea';
  const rnd = seeded(4711); // 언제 지어도 같은 모습
  const tex = coastTextures();
  const rock = std(0x6f7468, { roughness: 0.95, flatShading: true }), rockDark = std(0x5a5f55, { roughness: 0.95, flatShading: true });
  const stoneTop = std(0xb9b4a6, { roughness: 0.85 });
  const wallStone = new THREE.MeshStandardMaterial({ map: tex.seok, roughness: 0.9 });
  const concSlab = new THREE.MeshStandardMaterial({ map: tex.conc, roughness: 0.92 });
  const concSlab2 = new THREE.MeshStandardMaterial({ map: tex.conc, color: 0xf4f0e8, roughness: 0.92 });
  const stepStone = new THREE.MeshStandardMaterial({ map: tex.step, roughness: 0.85 });
  const wood = std(0xa8794a, { roughness: 0.85 }), wood2 = std(0xb3855a, { roughness: 0.85 }), woodDark = std(0x6e4a2b, { roughness: 0.9 });
  const red = std(0xe0483e, { roughness: 0.6 }), white = std(0xf3f1ec, { roughness: 0.6 }), metal = std(0x30363d, { roughness: 0.6 });
  const C = CLIFF, P = PIER, top = P.y;
  const WOODS = [P, ...ARMS];
  const cyl = (rt, rb, h, m, x, y, z, seg = 10, parent = g) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = true; parent.add(c); return c; };
  const glowMat = (color, emissive, day, night) => { const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: day }); m.userData.glow = [day, night]; return m; };

  // ── 3단 해안 절벽 (coast-polish.md 1·2단계, C안): 광장 남·서·동 끝을 바다 속까지 꽉 채움
  //   아래 = 바위 암반 지반(SEA_Y−3 ~ top+1.1) · 위 = 돌 축대 옹벽(석축 텍스처) · 꼭대기 = 돌 갓돌 + 낮은 나무 울타리(계단·데크 입구 개방)
  const wallBot = SEA_Y - 3, midY = top + 1.1, lowH = midY - wallBot, upH = -0.03 - midY;
  // 북쪽 절반(축구장 옆·본관 뒤)의 울타리·바위·북쪽 축대는 한 덩어리로: 구역(28m)마다 나뉘지 않게 dyn → 그리기 몇 번. campusBuild.js가 root에 바로 붙임
  const shore = new THREE.Group(); shore.name = 'northShore'; shore.userData.dyn = shore.userData.staticShadow = true;
  const addCliffRun = (x0, x1, z0, z1, alongX, north = false, to = north ? shore : g) => { // north = 바깥이 북쪽(−z)
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    addBox(to, w, lowH, d, rock, cx, wallBot + lowH / 2, cz);
    const inset = 0.18;
    const uw = alongX ? w - (north ? 0.5 : 0) : Math.max(0.5, w - inset), // 북쪽 축대는 양 끝을 서·동쪽 축대 안쪽으로 숨김 (모서리에 세로 이음 자국이 안 보이게)
      ud = alongX ? Math.max(0.5, d - inset) : d;
    const ucx = alongX ? cx : cx + (x0 < 0 ? inset / 2 : -inset / 2), ucz = alongX ? cz + (north ? inset / 2 : -inset / 2) : cz;
    addTexBox(to, uw, upH, ud, wallStone, ucx, midY + upH / 2, ucz, 5.2, 2.8);
    addBox(to, alongX ? w : 0.45, 0.14, alongX ? 0.45 : d, stoneTop, alongX ? cx : (x0 < 0 ? x0 + 0.25 : x1 - 0.25), midY + 0.04, alongX ? (north ? z0 + 0.2 : z1 - 0.2) : cz); // 중간 단차 띠
  };
  // 남쪽 전체 절벽 (x: CLIFF.x0 ~ 34.2, z = 39)
  addCliffRun(C.x0, C.x1, C.face - 4.4, C.face, true);
  // 서쪽(축구장·주차장 밑)·동쪽 해안은 북쪽 끝까지 + 북쪽(본관 뒤) — 땅 둘레를 빈틈없이 한 바퀴 (12/25)
  addCliffRun(C.x0, C.x0 + 4.4, C.back + 0.2, C.face - 0.02, false);
  addCliffRun(C.x1 - 4.4, C.x1, C.back + 0.2, C.face - 0.02, false);
  addCliffRun(C.x0, C.x1, C.back, C.back + 4.4, true, true);
  // 상단 갓돌 + 낮은 나무 난간 (계단 3곳과 데크 자리만 개방 — 같은 wood/woodDark 재질이라 bakeArena가 한 번에 합침)
  const capX = [[C.x0, STAIRS[2].x0], [STAIRS[2].x1, STAIRS[0].x0], [STAIRS[1].x1, 34.2]];
  for (const [x0, x1] of capX) addBox(g, x1 - x0, 0.12, 0.48, stoneTop, (x0 + x1) / 2, 0.02, C.face - 0.24).receiveShadow = true;
  for (const x of [C.x0 + 0.24, C.x1 - 0.24]) addBox(g, 0.48, 0.12, C.face - C.back, stoneTop, x, 0.02, (C.back + C.face) / 2).receiveShadow = true;
  addBox(shore, C.x1 - C.x0, 0.12, 0.48, stoneTop, (C.x0 + C.x1) / 2, 0.02, C.back + 0.24).receiveShadow = true;
  const coastFence = (x0, z0, x1, z1, to = g) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.8) return;
    const n = Math.max(1, Math.round(L / 1.9));
    for (let i = 0; i <= n; i++) {
      const k = i / n, px = x0 + (x1 - x0) * k, pz = z0 + (z1 - z0) * k;
      addBox(to, 0.11, 0.86, 0.11, woodDark, px, 0.49, pz).castShadow = true;
      addBox(to, 0.15, 0.05, 0.15, wood, px, 0.94, pz);
    }
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    for (const ry of [0.38, 0.74]) {
      addBox(to, alongX ? L : 0.07, 0.08, alongX ? 0.07 : L, wood, (x0 + x1) / 2, ry, (z0 + z1) / 2).castShadow = true;
    }
  };
  coastFence(C.x0 + 0.3, C.face - 0.24, STAIRS[2].x0 - 0.18, C.face - 0.24);
  coastFence(STAIRS[2].x1 + 0.18, C.face - 0.24, STAIRS[0].x0 - 0.18, C.face - 0.24);
  coastFence(STAIRS[1].x1 + 0.18, C.face - 0.24, 33.9, C.face - 0.24);
  { // 서쪽 해안(축구장·주차장 뒤 바다 끝) — 🏝️ 섬 나무 다리 자리는 열어 둠 (plaza.md 14장)
    let z0 = C.back + 0.24;
    const N = 9; // 여기부터 북쪽은 shore
    const run = (a, b) => { if (a < N) coastFence(C.x0 + 0.24, a, C.x0 + 0.24, Math.min(b, N), shore); if (b > N) coastFence(C.x0 + 0.24, Math.max(a, N), C.x0 + 0.24, b); };
    for (const B of [...ISLAND_BRIDGES].sort((a, b) => a.z - b.z)) { run(z0, B.z - B.w / 2 - 0.1); z0 = B.z + B.w / 2 + 0.1; }
    run(z0, C.face - 0.24);
  }
  coastFence(C.x1 - 0.24, C.back + 0.24, C.x1 - 0.24, 18, shore); coastFence(C.x1 - 0.24, 18, C.x1 - 0.24, C.face - 0.24); // 동쪽 해안
  coastFence(C.x0 + 0.24, C.back + 0.24, C.x1 - 0.24, C.back + 0.24, shore); // 북쪽 (본관 뒤)
  // 남쪽 절벽 앞 울퉁불퉁 해안 바위 (계단·횟집·고양이 쉼터·항구 연결로 담 안 침범하게)
  const behind = (x) => STAIRS.some((S) => x > S.x0 - 1 && x < S.x1 + 1) || (x > BF_DOCK[0].x0 - 0.8 && x < PIER.x0 + 0.3) || (x > MARKET.x - MARKET.w / 2 - 0.5 && x < MARKET.x + MARKET.w / 2 + 0.5) || (x > CAT_NOOK.x0 && x < CAT_NOOK.x1);
  for (let x = C.x0 + 0.8; x <= C.x1 - 0.8; x += 2.6) {
    if (behind(x)) continue;
    const r = 0.9 + rnd() * 1.1;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rnd() < 0.5 ? rock : rockDark);
    b.position.set(x + (rnd() - 0.5) * 0.8, top + 0.7 + rnd() * 1.8, C.face - 0.25);
    b.scale.set(1.3, 0.75, 0.35); b.rotation.y = rnd() * 3; b.castShadow = true;
    g.add(b);
  }
  // 서쪽·동쪽 해안 물가 바위 + 남서/남동 코너 묵직한 암반 (주차장 아래 빈틈·붕 뜸 방지)
  for (let z = 12; z <= C.face - 1; z += 3.6) {
    const r = 1.6 + rnd() * 1.2, b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rnd() < 0.5 ? rock : rockDark);
    b.position.set(C.x0 - 0.3, SEA_Y + 1.2 + rnd() * 1.3, z); b.scale.set(0.65, 1.05, 1.2); b.rotation.y = rnd() * 3; b.castShadow = true; g.add(b);
  }
  for (let z = 20; z <= C.face - 1; z += 3.8) {
    const r = 1.5 + rnd() * 1.1, b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rnd() < 0.5 ? rock : rockDark);
    b.position.set(C.x1 + 0.3, SEA_Y + 1.2 + rnd() * 1.2, z); b.scale.set(0.65, 1.0, 1.2); b.rotation.y = rnd() * 3; b.castShadow = true; g.add(b);
  }
  for (const [x, s] of [[C.x0 - 0.6, 3.2], [C.x1 + 0.6, 3.0]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockDark); b.position.set(x, SEA_Y + 1.6, C.face - 0.5); b.scale.set(0.95, 1.25, 0.95); b.castShadow = true; g.add(b);
  }

  { // 북쪽 절반 물가 바위 (12/25) — 난수는 따로 써서 다른 바위·선착장 자리는 그대로. 섬 다리 기둥 자리는 비움
    const rn = seeded(1225);
    const put = (x, z, sx, sz, r) => { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rn() < 0.5 ? rock : rockDark); b.position.set(x, SEA_Y + 0.9 + rn() * 1.4, z); b.scale.set(sx, 1.05, sz); b.rotation.y = rn() * 3; b.castShadow = true; shore.add(b); };
    for (let z = 8.4; z > C.back + 1; z -= 3.6) if (!ISLAND_BRIDGES.some((B) => Math.abs(z - B.z) < B.w / 2 + 1.2)) put(C.x0 - 0.3, z, 0.65, 1.2, 1.6 + rn() * 1.2);
    for (let z = 16.2; z > C.back + 1; z -= 3.8) put(C.x1 + 0.3, z, 0.65, 1.2, 1.5 + rn() * 1.1);
    for (let x = C.x0 + 3; x < C.x1 - 2; x += 4.2) put(x + rn(), C.back - 0.3, 1.2, 0.65, 1.5 + rn() * 1.3);
    for (const [x, s] of [[C.x0 - 0.4, 3.1], [C.x1 + 0.4, 3.0]]) put(x, C.back - 0.3, 0.95, 0.95, s); // 모서리 큰 바위
  }

  // ── 나무 선착장 'ㄷ자': 앞 판(절벽에 붙음) + 양 끝 팔 2개. 널빤지는 모두 남북으로
  for (const R of WOODS) {
    const len = R.z1 - R.z0, cz = (R.z0 + R.z1) / 2;
    for (let x = R.x0; x < R.x1 - 0.01; x += 0.5) addBox(g, 0.505, 0.1, len, rnd() < 0.5 ? wood : wood2, x + 0.25, top - 0.05, cz).receiveShadow = true;
    for (let z = R.z0 + 0.6; z < R.z1; z += 3.4) addBox(g, R.x1 - R.x0, 0.2, 0.18, woodDark, (R.x0 + R.x1) / 2, top - 0.2, z); // 받침 보
  }
  const post = (x, z) => cyl(0.14, 0.16, top - SEA_Y + 2.2, woodDark, x, top - (top - SEA_Y + 2.2) / 2 + 0.15, z);
  // 물속 기둥: 물에 닿는 가장자리를 따라
  const edge = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.9)); for (let i = 0; i <= n; i++) post(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); };
  const [AW, AE] = ARMS;
  edge(HARBOR.x0 + 0.2, P.z1 - 0.2, HARBOR.x1 - 0.2, P.z1 - 0.2); // 항구 쪽 앞 판 끝
  for (const A of ARMS) { edge(A.x0 + 0.2, A.z0, A.x0 + 0.2, A.z1 - 0.2); edge(A.x1 - 0.2, A.z0, A.x1 - 0.2, A.z1 - 0.2); }
  edge(P.x0 + 0.2, P.z0 + 1, P.x0 + 0.2, P.z1); edge(P.x1 - 0.2, P.z0 + 1, P.x1 - 0.2, P.z1);
  // 🐋 대어잡이 부두 (bigfish.md 8-7 · coast-polish.md 1·2단계): 풍화 콘크리트 연결로(폭 6m) + 항구 마당(폭 5.5m) + 경계 등불 기둥 + 깔끔한 네이비/나무 표지판
  {
    const [BW, BD] = BF_DOCK, HS = STAIRS[2];
    const conc = std(0xb3ada0, { roughness: 0.92 }), concSide = std(0x958f83, { roughness: 0.95 }), concDark = std(0x7d776c, { roughness: 0.95 });
    const bot = SEA_Y - 3;
    // 몸통: 바다 속에서 판 바로 아래까지 (건너는 판은 절벽 쪽 땅까지 채움 — 사이 바다가 안 보이게)
    addBox(g, BW.x1 - BW.x0, top - 0.08 - bot, BW.z1 - 38.6, concSide, (BW.x0 + BW.x1) / 2, (top - 0.08 + bot) / 2, (BW.z1 + 38.6) / 2);
    addBox(g, BD.x1 - BD.x0, top - 0.08 - bot, BD.z1 - BD.z0, concSide, (BD.x0 + BD.x1) / 2, (top - 0.08 + bot) / 2, (BD.z0 + BD.z1) / 2);
    // 윗면 판: 풍화 콘크리트 텍스처 + 3m 남짓마다 이음 줄
    const slabs = (x0, z0, x1, z1, alongX) => {
      const L = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 3.2)), seg = L / n;
      for (let i = 0; i < n; i++) {
        const a0 = (alongX ? x0 : z0) + i * seg + 0.04, a1 = a0 + seg - 0.08;
        const m = alongX ? addTexBox(g, a1 - a0, 0.1, z1 - z0 - 0.08, rnd() < 0.5 ? concSlab : concSlab2, (a0 + a1) / 2, top - 0.05, (z0 + z1) / 2, 3.2, 3.2)
          : addTexBox(g, x1 - x0 - 0.08, 0.1, a1 - a0, rnd() < 0.5 ? concSlab : concSlab2, (x0 + x1) / 2, top - 0.05, (a0 + a1) / 2, 3.2, 3.2);
        m.castShadow = false;
      }
    };
    slabs(BW.x0, 39.2, BW.x1 - 0.02, BW.z1, true); slabs(BD.x0, BD.z0, BD.x1, BD.z1, false);
    // 절벽 쪽 낮은 담(직통 계단 입구 x: HS.x0~HS.x1는 비우고 동쪽 연결로 구간만) · 바다 쪽 낮은 턱
    const wallX0 = HS.x1 + 0.1, wallX1 = BW.x1, wallW = wallX1 - wallX0, wallZ = BW.z0 - 0.17;
    addTexBox(g, wallW, 0.7, 0.35, concSlab, (wallX0 + wallX1) / 2, top + 0.35, wallZ, 3.2, 1.4);
    addBox(g, wallW, 0.08, 0.45, stoneTop, (wallX0 + wallX1) / 2, top + 0.74, wallZ);
    const lip = (x0, z0, x1, z1) => { addBox(g, Math.max(0.22, x1 - x0), 0.16, Math.max(0.22, z1 - z0), concDark, (x0 + x1) / 2, top + 0.08, (z0 + z1) / 2).castShadow = true; };
    lip(BD.x1, BW.z1 - 0.22, BW.x1, BW.z1); lip(BD.x1 - 0.22, BW.z1, BD.x1, BD.z1); lip(BD.x0, BD.z1 - 0.22, BD.x1, BD.z1); lip(BW.x0, BW.z0, BW.x0 + 0.22, BW.z1);
    // 선착장 ↔ 항구 경계 기둥 2개 (네이비·나무 포스트 + 밤에 켜지는 작은 등불)
    const gateGlow = glowMat(0xfff4d2, 0xffd480, 0.2, 1.8), navyPost = std(0x213a63, { roughness: 0.7 });
    for (const gz of [43.0, 45.25]) {
      const gx = PIER.x0 - 0.22;
      addBox(g, 0.28, 0.2, 0.28, concDark, gx, top + 0.1, gz);
      addBox(g, 0.18, 1.55, 0.18, woodDark, gx, top + 0.95, gz).castShadow = true;
      addBox(g, 0.22, 0.26, 0.22, navyPost, gx, top + 1.45, gz);
      addBox(g, 0.22, 0.22, 0.22, gateGlow, gx, top + 1.84, gz);
      addBox(g, 0.3, 0.08, 0.3, woodDark, gx, top + 1.98, gz);
    }
    // 배 쪽(부두 서쪽): 턱 대신 말뚝 2개 + 타이어 완충
    for (const z of [BF_BOAT.z - 3.6, BF_BOAT.z + 3.6]) {
      cyl(0.16, 0.2, 0.42, metal, BD.x0 + 0.4, top + 0.21, z);
      cyl(0.24, 0.24, 0.08, metal, BD.x0 + 0.4, top + 0.44, z);
    }
    const tireMat = std(0x26292c, { roughness: 0.9 });
    for (const z of [BF_BOAT.z - 2, BF_BOAT.z + 2, BF_BOAT.z + 5.5, BF_BOAT.z - 5.5]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.13, 6, 10), tireMat); t.position.set(BD.x0 - 0.1, top - 0.55, z); t.rotation.y = Math.PI / 2; g.add(t);
    }
    // ⚓ 항구 표지판 2개 (coast-polish.md 2단계, 사용자 확정: 따뜻한 나무 틀 + 네이비 바탕 — BETA 꼬리표는 12/13 사용자 요청으로 뗌)
    const wallTop = top + 0.78;
    const harborBoard = (tex, w, h, x, z, ry, postH) => {
      const sg = new THREE.Group(); sg.position.set(x, wallTop, z); sg.rotation.y = ry;
      const cy = postH + h / 2;
      addBox(sg, w + 0.18, h + 0.18, 0.12, woodDark, 0, cy, 0).castShadow = true; // 따뜻한 나무 프레임
      addBox(sg, w + 0.26, 0.1, 0.18, wood, 0, cy + h / 2 + 0.1, 0); // 윗 지붕 턱
      const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.8 });
      mat.userData.glow = [0.12, 0.65]; // 밤에도 은은하게 읽힘
      const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); front.position.set(0, cy, 0.066); sg.add(front);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); back.position.set(0, cy, -0.066); back.rotation.y = Math.PI; sg.add(back);
      const px = w * 0.36;
      for (const s of [-1, 1]) addBox(sg, 0.11, postH + 0.24, 0.11, woodDark, s * px, (postH + 0.2) / 2 - 0.06, 0).castShadow = true;
      g.add(sg);
    };
    const entTex = canvasTex(512, 240, (c) => {
      c.fillStyle = '#1c355e'; c.fillRect(0, 0, 512, 240);
      c.strokeStyle = '#e7c985'; c.lineWidth = 8; c.strokeRect(12, 12, 488, 216);
      c.fillStyle = '#fff9ea'; c.font = FONT(84); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('← ⚓ 항구', 256, 105);
      c.fillStyle = '#9fd7ff'; c.font = FONT(34);
      c.fillText('🐋 대어잡이 선착장', 256, 182);
    });
    harborBoard(entTex, 1.85, 0.9, BW.x1 - 2.3, wallZ, 0.3, 0.52); // 횟집 서쪽 항구 입구
    const bigTex = canvasTex(768, 360, (c) => {
      c.fillStyle = '#19325a'; c.fillRect(0, 0, 768, 360);
      c.strokeStyle = '#e7c985'; c.lineWidth = 10; c.strokeRect(14, 14, 740, 332);
      c.fillStyle = '#fff9ea'; c.font = FONT(116); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('⚓ 항구', 384, 138);
      c.fillStyle = '#a6dcff'; c.font = FONT(44);
      c.fillText('🐋 다 같이 대어잡이 선착장', 384, 256);
    });
    harborBoard(bigTex, 2.8, 1.35, HS.x1 + 2.3, wallZ, 0.16, 0.58); // 직통 계단 동쪽 옆 담 위
    // 테트라포드: 네 다리(정사면체 방향) 원뿔을 하나로 → 바다 쪽 가장자리에 두 줄로 쌓음, 전부 한 메시
    const legs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((d) => {
      const c = new THREE.CylinderGeometry(0.2, 0.42, 0.95, 6); c.translate(0, 0.475, 0);
      c.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize())));
      return c;
    });
    const tetra = mergeGeometries(legs, false), pods = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    const row = (x0, z0, x1, z1, nx, nz) => { // (x0,z0)~(x1,z1) 가장자리, (nx,nz) = 바다 쪽
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.25));
      for (const [off, y, sh] of [[0.75, SEA_Y + 0.55, 0], [1.85, SEA_Y + 0.05, 0.5]]) for (let i = 0; i <= n - (sh ? 1 : 0); i++) {
        const k = (i + sh + (rnd() - 0.5) * 0.3) / n, o = off + (rnd() - 0.5) * 0.35;
        E.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28); Q.setFromEuler(E);
        const s = 0.9 + rnd() * 0.25;
        M.compose(new THREE.Vector3(x0 + (x1 - x0) * k + nx * o, y + rnd() * 0.3, z0 + (z1 - z0) * k + nz * o), Q, new THREE.Vector3(s, s, s));
        pods.push(tetra.clone().applyMatrix4(M));
      }
    };
    row(BD.x1, BW.z1, PIER.x0 - 1.2, BW.z1, 0, 1); // 건너는 판 남쪽 (항구 마당 ~ 나무 선착장 앞까지)
    row(BD.x1, BW.z1 + 0.6, BD.x1, BD.z1, 1, 0); // 항구 마당 동쪽
    row(BD.x0 + 0.3, BD.z1, BD.x1 - 0.3, BD.z1, 0, 1); // 항구 마당 남쪽 끝
    row(BW.x0, 39.4, BW.x0, BW.z1, -1, 0); // 건너는 판 서쪽 끝
    const podMesh = new THREE.Mesh(mergeGeometries(pods, false), std(0x8f897d, { roughness: 0.95, flatShading: true }));
    podMesh.castShadow = true; podMesh.receiveShadow = true; podMesh.name = 'bfTetrapods'; g.add(podMesh);

    // ── 3단계 항구 생동감 소품 (coast-polish.md — 노트북 렉 방지: 벤치·가로등은 Quaternius InstancedMesh, 화물·줄전구는 정적 bakeArena 합치기)
    const crateWood = std(0xc08a4e, { roughness: 0.85 }), crateTrim = std(0x8a5b2e, { roughness: 0.88 });
    const barrelWood = std(0x9a6234, { roughness: 0.85 }), ropeMat = std(0xd2b482, { roughness: 0.95 });
    const addCrate = (x, y, z, s = 0.72, ry = 0) => {
      const cg = new THREE.Group(); cg.position.set(x, top + y + s / 2, z); cg.rotation.y = ry;
      addBox(cg, s, s, s, crateWood, 0, 0, 0).castShadow = true;
      for (const sy of [-1, 1]) addBox(cg, s + 0.05, 0.08, s + 0.05, crateTrim, 0, sy * (s / 2 - 0.025), 0); // 본체보다 1.5cm 밖으로 → 윗면 깜빡임 없음
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(cg, 0.08, s - 0.13, 0.08, crateTrim, sx * (s / 2 - 0.025), 0, sz * (s / 2 - 0.025));
      g.add(cg);
    };
    const addBarrel = (x, z, s = 1) => {
      const bg = new THREE.Group(); bg.position.set(x, top, z); bg.scale.setScalar(s);
      cyl(0.3, 0.3, 0.84, barrelWood, 0, 0.42, 0, 10, bg);
      for (const y of [0.22, 0.62]) cyl(0.32, 0.32, 0.06, metal, 0, y, 0, 10, bg);
      g.add(bg);
    };
    const addRopeCoil = (x, z) => {
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.28 - i * 0.04, 0.055, 6, 12), ropeMat);
        r.rotation.x = Math.PI / 2; r.position.set(x, top + 0.055 + i * 0.09, z); g.add(r);
      }
    };
    // 항구 마당 남쪽 끝 화물 무리 (컨셉 시안) + 계단 옆 + 연결로 담 앞
    addCrate(-25.4, 0, 55.9, 0.82, 0.14); addCrate(-26.3, 0, 56.0, 0.72, -0.22); addCrate(-25.6, 0.85, 55.95, 0.64, 0.42);
    addBarrel(-25.2, 54.95, 0.95); addBarrel(-27.0, 56.1, 0.88);
    addCrate(-29.55, 0, 44.3, 0.68, 0.08); addBarrel(-29.5, 43.4, 0.88);
    addCrate(-19.4, 0, 40.0, 0.68, 0.18); addBarrel(-18.65, 40.0, 0.88);
    addCrate(-11.3, 0, 40.0, 0.65, -0.12); addCrate(-10.6, 0, 39.95, 0.56, 0.28);
    // 말뚝 옆 감긴 밧줄 2곳
    addRopeCoil(BD.x0 + 1.0, BF_BOAT.z - 3.4); addRopeCoil(BD.x0 + 1.0, BF_BOAT.z + 3.4);
    // 연결로 북쪽 담에 건 구명부환 2개
    for (const bx of [-15.2, -9.2]) {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.085, 8, 16), red);
      b.position.set(bx, top + 0.42, wallZ + 0.22); g.add(b);
    }
    // Quaternius InstancedMesh 해안 가로등(5곳, 밤 빛 웅덩이 포함) + 벤치(2곳, 바다 바라보기 · 등받이 +z라 π 회전)
    const propAt = (kind, x, z, ry) => {
      const e = new THREE.Group(); e.userData.prop = kind; e.userData.seed = rnd();
      e.position.set(x, top, z); e.rotation.y = ry;
      if (kind === 'lamp') addLampGlow(e, 4.05, 0);
      g.add(e);
    };
    for (const lx of [-21.4, -14.2, -8.2]) propAt('lamp', lx, 39.95, -Math.PI / 2); // 연결로 북쪽 담 앞 → 남쪽 바다를 비춤
    for (const lz of [48.2, 53.8]) propAt('lamp', BD.x1 - 0.55, lz, Math.PI); // 항구 마당 동쪽 → 서쪽 배를 비춤
    for (const bx of [-16.6, -12.6]) propAt('bench', bx, 40.35, Math.PI); // 연결로 쉼터 벤치 (바다 쪽을 봄, plazaProps.js SEATS 연동)
    // 항구 마당 줄전구(스트링 라이트) 아치 2줄 (밤에 따뜻하게 반짝임)
    const bulbGlow = glowMat(0xfff4c8, 0xffd272, 0.25, 2.2), wireMat = std(0x262930, { roughness: 0.9 });
    const stringSpan = (x0, z0, x1, z1, h = 2.75, n = 7) => {
      for (const [px, pz] of [[x0, z0], [x1, z1]]) {
        addBox(g, 0.11, h, 0.11, woodDark, px, top + h / 2, pz).castShadow = true;
        addBox(g, 0.16, 0.06, 0.16, wood, px, top + h + 0.03, pz);
      }
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
        const sag = (t) => Math.sin(t * Math.PI) * 0.42;
        const y0 = top + h - 0.05 - sag(t0), y1 = top + h - 0.05 - sag(t1);
        const seg = addBox(g, 0.025, 0.025, Math.hypot(L / n, y1 - y0), wireMat, x0 + dx * tm, (y0 + y1) / 2, z0 + dz * tm);
        seg.rotation.order = 'YXZ'; seg.rotation.y = yaw; seg.rotation.x = Math.atan2(-(y1 - y0), L / n);
        if (i > 0) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 5), bulbGlow);
          b.position.set(x0 + dx * t0, y0 - 0.09, z0 + dz * t0); g.add(b);
        }
      }
    };
    stringSpan(BD.x0 + 0.35, BD.z1 - 0.35, BD.x1 - 0.35, BD.z1 - 0.35, 2.75, 7); // 항구 마당 남쪽 끝 아치
    stringSpan(BD.x1 - 0.35, 48.2, BD.x1 - 0.35, 53.8, 2.75, 7); // 항구 마당 동쪽 아치
  }
  // 물에 닿는 가장자리 낮은 턱 (낚시하려고 난간 대신)
  const curb = (x0, z0, x1, z1) => addBox(g, Math.max(0.14, x1 - x0), 0.12, Math.max(0.14, z1 - z0), woodDark, (x0 + x1) / 2, top + 0.06, (z0 + z1) / 2);
  curb(P.x0, P.z0, P.x0 + 0.14, BF_DOCK[0].z0); curb(P.x0, BF_DOCK[0].z1, P.x0 + 0.14, AW.z1); curb(P.x1 - 0.14, P.z0, P.x1, AE.z1); // 서·동 바깥
  curb(HARBOR.x0, P.z1 - 0.14, HARBOR.x1, P.z1); // 항구 쪽
  curb(AW.x1 - 0.14, AW.z0, AW.x1, AW.z1); curb(AE.x0, AE.z0, AE.x0 + 0.14, AE.z1); // 팔 안쪽
  curb(AW.x0, AW.z1 - 0.14, AW.x1, AW.z1); curb(AE.x0, AE.z1 - 0.14, AE.x1, AE.z1); // 팔 끝
  // 팔 안쪽(항구 쪽) 울타리 (11/28 사용자 요청: 팔에서는 바깥 바다로만 낚시 → 안쪽은 막아 둠).
  // 내가 낚시하는 동안은 숨김 (ui/fishing.js setArmFence) — 합치지 않음(noBake)
  {
    const fence = new THREE.Group(); fence.name = 'armFence';
    const fm = std(0x6b4a2e, { roughness: 0.85 });
    for (const x of [AW.x1 - 0.1, AE.x0 + 0.1]) {
      const z0 = AW.z0 + 0.15, z1 = AW.z1 - 0.15, n = Math.round((z1 - z0) / 1.4);
      for (let i = 0; i <= n; i++) addBox(fence, 0.1, 1.0, 0.1, fm, x, top + 0.5, z0 + (z1 - z0) * i / n);
      for (const y of [0.45, 0.92]) addBox(fence, 0.07, 0.08, z1 - z0, fm, x, top + y, (z0 + z1) / 2);
    }
    { // 기둥·가로대(같은 재질)를 한 메시로 합침: 그리기 22번 → 1번 (낚시 중 숨기기는 그룹째라 그대로, optimization.md 프레임 드랍 ①)
      fence.updateMatrixWorld(true);
      const geos = fence.children.map((o) => o.geometry.clone().applyMatrix4(o.matrix));
      const one = new THREE.Mesh(mergeGeometries(geos, false), fm);
      geos.forEach((gg) => gg.dispose()); for (const o of fence.children) o.geometry.dispose();
      fence.clear(); fence.add(one);
    }
    fence.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
    g.add(fence);
  }
  // 계류 말뚝: 항구 둘레
  const bollard = (x, z) => { cyl(0.18, 0.22, 0.45, metal, x, top + 0.22, z, 12); cyl(0.26, 0.26, 0.08, metal, x, top + 0.48, z, 12); };
  for (const [x, z] of [[HARBOR.x0 + 0.5, P.z1 - 0.45], [HARBOR.x1 - 0.5, P.z1 - 0.45], [AW.x1 - 0.45, AW.z0 + 5.5], [AE.x0 + 0.45, AE.z0 + 5.5], [8, P.z1 - 0.45]]) bollard(x, z);

  // 가로등 (밤에 빛남): 서쪽 계단과 데크 사이 절벽 앞 + 두 팔 가운데 바깥쪽
  const lampMat = glowMat(0xfff4d2, 0xffe2a0, 0.25, 1.6);
  const halos = [], beatSigns = []; // ⑤ 박자 빛 무리 · 들썩이는 간판
  const lamp = (x, z) => { cyl(0.06, 0.08, 3.2, metal, x, top + 1.6, z, 8); const h = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), lampMat); h.position.set(x, top + 3.3, z); g.add(h); halos.push(beatHalo(g, x, top + 3.3, z, 0xffe2a0, 1.6)); };
  lamp(STAIRS[0].x1 + 0.6, P.z0 + 0.6);
  // 팔 가운데 가로등은 뺌 (13-3: 팔에서 서·동쪽 바다로 던지면 카메라 앞을 가림) — 팔은 등대가 밝힘
  // 절벽에 건 구명 튜브
  const buoyAt = (bx) => {
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 20), red); buoy.position.set(bx, top + 1.6, C.face + 0.12); g.add(buoy);
    for (let i = 0; i < 4; i++) { const w = addBox(g, 0.2, 0.06, 0.24, white, 0, 0, 0); const a = i * Math.PI / 2 + 0.78; w.position.set(bx + Math.cos(a) * 0.42, top + 1.6 + Math.sin(a) * 0.42, C.face + 0.12); w.rotation.z = a; }
  };
  buoyAt(9); buoyAt(15.5);

  // ── 등대 2개: 팔 끝 바깥쪽 돌 받침 위 (서쪽 흰 등대 · 동쪽 빨간 등대)
  for (const B of LH_BASES) {
    const h = top - (SEA_Y - 3);
    addBox(g, B.x1 - B.x0, h, B.z1 - B.z0, rock, (B.x0 + B.x1) / 2, SEA_Y - 3 + h / 2, (B.z0 + B.z1) / 2);
    addBox(g, B.x1 - B.x0 + 0.08, 0.1, B.z1 - B.z0 + 0.08, stoneTop, (B.x0 + B.x1) / 2, top - 0.04, (B.z0 + B.z1) / 2).receiveShadow = true;
  }
  for (const L of LIGHTHOUSES) {
    const body = L.side === 'west' ? white : red, band = L.side === 'west' ? red : white;
    const H = 4.6;
    cyl(L.r + 0.12, L.r + 0.2, 0.4, stoneTop, L.x, top + 0.2, L.z, 12); // 받침
    cyl(L.r * 0.7, L.r, H, body, L.x, top + 0.4 + H / 2, L.z, 12);
    for (const k of [0.3, 0.62]) cyl(L.r * (1 - k * 0.3) + 0.01, L.r * (1 - k * 0.3 + 0.04) + 0.01, 0.45, band, L.x, top + 0.4 + H * k, L.z, 12);
    const yTop = top + 0.4 + H;
    cyl(L.r * 0.95, L.r * 0.95, 0.12, metal, L.x, yTop + 0.06, L.z, 14); // 둘레 발판
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 10), glowMat(L.side === 'west' ? 0xd8fff0 : 0xfff0d0, L.side === 'west' ? 0x6dffb5 : 0xffb04a, 0.5, 3));
    lens.position.set(L.x, yTop + 0.47, L.z); g.add(lens);
    halos.push(beatHalo(g, L.x, yTop + 0.47, L.z, L.side === 'west' ? 0x6dffb5 : 0xffb04a, 4.5));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 10), band); cap.position.set(L.x, yTop + 1.17, L.z); cap.castShadow = true; g.add(cap);
    cyl(0.04, 0.04, 0.4, metal, L.x, yTop + 1.65, L.z, 6);
    const door = addBox(g, 0.5, 0.95, 0.06, woodDark, 0, 0, 0); // 문: 팔(북쪽)을 봄 — 팔 끝에서 걸어 들어가는 모양
    door.position.set(L.x, top + 0.88, L.z - (L.r - 0.02));
  }

  // ── 항구의 작은 배 (물결 따라 오르내림 — 합치지 않음)
  const { boat, flag } = makeHarborBoat({ red, metal });
  const BX = (HARBOR.x0 + HARBOR.x1) / 2 - 3.5, BZ = P.z1 + 3.3;
  boat.position.set(BX, SEA_Y, BZ); boat.rotation.y = 0.08;
  boat.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
  g.add(boat);
  // ── 🎶 박자 친구들 (fishing.md 13-3): 장르 자리마다 바라보는 바다에 (재즈 갈매기는 이 배 위)
  addPierFriends(g, anim, { seaH, seaY: SEA_Y, pierY: top, rockMat: rock, boat });
  let lastBeat = null, hop = 0, flagK = 0, lastT = 0;
  anim?.push((t) => {
    const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    // ⑤ 박자: 배가 '통' 튀고 깃발이 펄럭, 등·등대 빛이 번쩍, 간판이 들썩 (낚시 줄다리기 중 + ⚙️에서 켰을 때만)
    const on = BEAT.on && BEAT.fx.pier;
    if (on && BEAT.n !== lastBeat) { lastBeat = BEAT.n; hop = BEAT.accent ? 1 : 0.6; flagK = 1; }
    if (!on) lastBeat = null;
    hop = Math.max(0, hop - dt * 5); flagK = Math.max(0, flagK - dt * 3);
    const p = on ? BEAT.pulse * (BEAT.accent ? 1 : 0.65) : 0;
    for (const s of halos) { s.visible = p > 0.02; s.material.opacity = p * 0.9; s.scale.setScalar(s.userData.size * (0.8 + p * 0.4)); }
    for (const sg of beatSigns) sg.scale.set(1 + p * 0.06, 1 + p * 0.1, 1);
    flag.rotation.y = Math.sin(t * 22) * 0.5 * flagK;
    const h = seaH(BX, BZ, t);
    boat.position.y = h - 0.05 + Math.sin(hop * Math.PI) * 0.12;
    boat.rotation.z = (seaH(BX + 1.5, BZ, t) - seaH(BX - 1.5, BZ, t)) * 0.12;
    boat.rotation.x = (seaH(BX, BZ + 1, t) - seaH(BX, BZ - 1, t)) * 0.15;
  });

  // ── 🍣 횟집 (서쪽 계단 아래, 정면이 남쪽) — 11/28 새 모습: 나무 기둥·베이지 벽 일본식 가게 + 지붕 위 큰 연어·참치 초밥
  //   빨간 초롱 4개 · 앞 양 모서리 수조(물고기 그림자가 헤엄) · 열린 미닫이문 안쪽 사장님 · 문 위 노렌 '바다 횟집'
  {
    const M = MARKET, x0 = M.x - M.w / 2, x1 = M.x + M.w / 2, z0 = M.z - M.d / 2, z1 = M.z + M.d / 2, H = 2.7, T = 0.16, DW = 1.5, DH = 2.1;
    const wall = std(0xeadcc0, { roughness: 0.9 }), beam = std(0x8a5532, { roughness: 0.85 }), base = std(0x3e3a37, { roughness: 0.9 });
    const roofM = std(0x4d4642, { roughness: 0.8 }), rim = std(0xb9b3a9, { roughness: 0.85 }), roofTop = std(0x2e3034, { roughness: 0.9 });
    const inside = glowMat(0xc9a77c, 0x5a3a1c, 0.15, 0.7); // 문 안쪽 (밤엔 따뜻하게 빛남)
    const dl = M.x - DW / 2, dr = M.x + DW / 2; // 문 양 끝
    addBox(g, M.w + 0.1, 0.16, M.d + 0.1, base, M.x, top + 0.08, M.z); // 바닥 받침
    // 벽: 뒤·양옆 + 앞(문 자리만 비움) + 문 위 인방
    addBox(g, M.w, H, T, wall, M.x, top + H / 2, z0 + T / 2);
    for (const sx of [x0 + T / 2, x1 - T / 2]) addBox(g, T, H, M.d, wall, sx, top + H / 2, M.z);
    addBox(g, dl - x0, H, T, wall, (x0 + dl) / 2, top + H / 2, z1 - T / 2);
    addBox(g, x1 - dr, H, T, wall, (dr + x1) / 2, top + H / 2, z1 - T / 2);
    addBox(g, DW, H - DH, T, wall, M.x, top + DH + (H - DH) / 2, z1 - T / 2);
    addBox(g, M.w - 0.4, H - 0.2, 0.05, inside, M.x, top + H / 2, z0 + T + 0.03); // 안쪽 벽
    addBox(g, DW + 0.2, 0.03, M.d - 0.4, inside, M.x, top + 0.18, M.z); // 안쪽 바닥
    // 안쪽 작은 진열대 (사장님 앞)
    addBox(g, 1.3, 0.55, 0.4, beam, M.x - 0.2, top + 0.45, z1 - 0.95);
    addBox(g, 1.36, 0.05, 0.46, std(0xf3efe6), M.x - 0.2, top + 0.75, z1 - 0.95);
    // 나무 기둥·보 (앞 네 기둥 + 옆 가운데, 문 높이 띠, 그 위 작은 칸 창살)
    const pz = z1 + 0.02;
    for (const px of [x0 + 0.055, dl - 0.06, dr + 0.06, x1 - 0.055]) addBox(g, 0.14, H, 0.14, beam, px, top + H / 2, pz);
    for (const sx of [x0 - 0.02, x1 + 0.02]) { addBox(g, 0.14, H, 0.14, beam, sx, top + H / 2, M.z); addBox(g, 0.14, H, 0.14, beam, sx, top + H / 2, z0 + 0.055); } // 모서리 기둥은 벽보다 1.5cm 밖으로 (벽과 같은 면이면 깜빡임, 12/27)
    addBox(g, M.w + 0.04, 0.12, 0.16, beam, M.x, top + DH + 0.06, pz); // 문 높이 띠 (앞)
    for (const sx of [x0 - 0.02, x1 + 0.02]) addBox(g, 0.16, 0.12, M.d - 0.04, beam, sx, top + DH + 0.06, M.z); // (옆)
    addBox(g, M.w + 0.04, 0.1, 0.16, beam, M.x, top + H - 0.05, pz);
    for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.42) addBox(g, 0.06, H - DH - 0.2, 0.06, beam, x, top + (DH + H) / 2, pz + 0.04); // 위 작은 칸
    for (const sx of [x0 - 0.04, x1 + 0.04]) for (let z = z0 + 0.45; z < z1 - 0.2; z += 0.42) addBox(g, 0.06, H - DH - 0.2, 0.06, beam, sx, top + (DH + H) / 2, z);
    // 창: 앞 왼쪽 유리창 · 앞 오른쪽·동쪽 옆 격자창(창호지, 밤에 은은히 빛남)
    const latticeTex = canvasTex(128, 128, (c) => { c.fillStyle = '#fbf3dc'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#7a4a2a'; c.lineWidth = 6; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 128); c.stroke(); c.beginPath(); c.moveTo(0, i * 32); c.lineTo(128, i * 32); c.stroke(); } });
    const paper = new THREE.MeshStandardMaterial({ map: latticeTex, emissive: 0xffd9a0, emissiveIntensity: 0.05, roughness: 0.9 }); paper.userData.glow = [0.05, 0.6];
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fc9dc, emissive: 0x6a8fa0, emissiveIntensity: 0.1, roughness: 0.15, metalness: 0.1 }); glass.userData.glow = [0.1, 0.5];
    const win = (m, w, h, x, y, z, ry = 0) => { const fr = addBox(g, w + 0.12, h + 0.12, 0.06, beam, x, y, z); fr.rotation.y = ry; const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x + Math.sin(ry) * 0.035, y, z + Math.cos(ry) * 0.035); p.rotation.y = ry; g.add(p); };
    win(glass, 1.0, 0.85, (x0 + dl) / 2, top + 1.5, z1 + 0.01);
    win(paper, 0.9, 1.1, (dr + x1) / 2, top + 1.4, z1 + 0.01);
    win(paper, 1.1, 1.0, x1 + 0.01, top + 1.45, M.z - 0.2, Math.PI / 2);
    win(paper, 1.1, 1.0, x0 - 0.01, top + 1.45, M.z - 0.2, -Math.PI / 2);
    // 열린 미닫이문 두 짝 (바깥으로 비스듬히)
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group(); hinge.position.set(M.x + s * DW / 2, top + 0.16, z1); hinge.rotation.y = s * 1.95; g.add(hinge);
      const w = DW / 2 - 0.04;
      addBox(hinge, w, DH - 0.2, 0.06, beam, -s * w / 2, (DH - 0.2) / 2, 0.03);
      addBox(hinge, w - 0.18, DH - 0.75, 0.02, std(0xd9c7a3, { roughness: 0.9 }), -s * w / 2, (DH - 0.2) / 2 + 0.15, 0.065);
    }
    // 지붕: 처마 판 + 회색 테두리 + 어두운 윗면
    addBox(g, M.w + 0.6, 0.14, M.d + 0.5, roofM, M.x, top + H + 0.07, M.z + 0.1);
    addBox(g, M.w - 0.1, 0.36, M.d - 0.15, rim, M.x, top + H + 0.32, M.z);
    addBox(g, M.w - 0.45, 0.37, M.d - 0.5, roofTop, M.x, top + H + 0.325, M.z);
    const roofY = top + H + 0.51;
    // 🍣 지붕 위 큰 초밥 두 개 (연어 · 참치) — 박자에 맞춰 통통 (beatSigns)
    const rice = std(0xf7f5ef, { roughness: 0.75 });
    const salmonTex = canvasTex(256, 128, (c) => { c.fillStyle = '#f2803f'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#ffe3cc'; c.lineWidth = 9; for (let x = -100; x < 300; x += 38) { c.beginPath(); c.moveTo(x, 128); c.quadraticCurveTo(x + 30, 64, x + 70, 0); c.stroke(); } });
    const salmon = new THREE.MeshStandardMaterial({ map: salmonTex, roughness: 0.4 });
    const tuna = std(0xd8343f, { roughness: 0.45 }), nori = std(0x1f3a2a, { roughness: 0.8 });
    const sushi = (topM, x, ry, withNori) => {
      const s = new THREE.Group(); s.position.set(x, roofY, M.z + 0.05); s.rotation.y = ry; g.add(s);
      const r = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.62, 0.95, 3, 0.26), rice); r.position.y = 0.31; s.add(r);
      const f = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.26, 1.08, 3, 0.12), topM); f.position.y = 0.7; f.rotation.z = 0.04; s.add(f);
      if (withNori) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.86, 1.14), nori); n.position.y = 0.43; s.add(n); n.scale.y = 1.02; addBox(s, 0.36, 0.03, 1.14, nori, 0, 0.85, 0); }
      s.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
      beatSigns.push(s);
    };
    sushi(salmon, M.x - 1.1, 0.12, false);
    sushi(tuna, M.x + 1.05, -0.1, true);
    // 노렌 (문 위에 거는 천, 세 갈래) '바다 횟집' — 박자에 들썩
    const norenTex = canvasTex(384, 120, (c) => { c.fillStyle = '#25385f'; c.fillRect(0, 0, 384, 160); c.fillStyle = '#fff8ea'; c.font = FONT(54); c.textAlign = 'center'; c.textBaseline = 'middle'; ['바다', '🍣', '횟집'].forEach((t, i) => c.fillText(t, 64 + i * 128, 64)); });
    const noren = new THREE.Group(); noren.position.set(M.x, top + DH + 0.02, z1 + 0.09); g.add(noren);
    for (let i = 0; i < 3; i++) {
      const tx = norenTex.clone(); tx.repeat.set(1 / 3, 1); tx.offset.set(i / 3, 0); tx.needsUpdate = true;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(DW / 3 - 0.04, 0.42), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, side: THREE.DoubleSide }));
      strip.position.set((i - 1) * DW / 3, -0.21, 0); noren.add(strip);
    }
    addBox(noren, DW + 0.2, 0.05, 0.05, beam, 0, 0.01, 0);
    noren.traverse((o) => { o.userData.noBake = true; });
    beatSigns.push(noren);
    // 빨간 초롱 4개: 처마 앞 두 모서리 + 양옆 처마 가운데 (박마다 빛 무리)
    const lanternM = glowMat(0xd9302b, 0xff3a22, 0.35, 2.2), capM = std(0x1d1d1f, { roughness: 0.6 });
    for (const [lx, lz, ly] of [[x0 - 0.15, z1 + 0.25, H - 0.55], [x1 + 0.15, z1 + 0.25, H - 0.55], [x0 - 0.2, M.z - 0.2, H - 0.55], [x1 + 0.2, M.z - 0.2, H - 0.55]]) {
      const y = top + ly;
      cyl(0.17, 0.17, 0.44, lanternM, lx, y, lz, 12);
      cyl(0.12, 0.12, 0.06, capM, lx, y + 0.25, lz, 10); cyl(0.12, 0.12, 0.06, capM, lx, y - 0.25, lz, 10);
      cyl(0.015, 0.015, top + H - y - 0.28, capM, lx, (y + 0.28 + top + H) / 2, lz, 4);
      halos.push(beatHalo(g, lx, y, lz, 0xff5a3a, 1.4));
    }
    // 앞 양 모서리 수조 (어두운 받침 위, 물고기 그림자가 천천히 헤엄)
    const tankM = new THREE.MeshStandardMaterial({ color: 0x5ab8f0, emissive: 0x1f7fd0, emissiveIntensity: 0.3, transparent: true, opacity: 0.72, roughness: 0.1 });
    tankM.userData.glow = [0.3, 1.2];
    const fishShape = new THREE.Shape(); fishShape.ellipse(0, 0, 0.13, 0.055, 0, Math.PI * 2); fishShape.moveTo(-0.1, 0); fishShape.lineTo(-0.22, 0.07); fishShape.lineTo(-0.22, -0.07);
    const fishGeo = new THREE.ShapeGeometry(fishShape), fishM = new THREE.MeshBasicMaterial({ color: 0x1b4f8a, side: THREE.DoubleSide });
    const swimmers = [];
    for (const [tx, tw] of [[x0 + 0.5, 1.0], [x1 - 0.5, 1.0]]) {
      const tz = z1 + 0.42;
      addBox(g, tw, 0.5, 0.56, base, tx, top + 0.25, tz);
      const tank = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.55, 0.52), tankM); tank.position.set(tx, top + 0.78, tz); tank.userData.noBake = true; g.add(tank);
      addBox(g, tw + 0.04, 0.04, 0.56, base, tx, top + 1.06, tz);
      for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(fishGeo, fishM); f.position.set(tx, top + 0.7 + i * 0.16, tz + 0.27); f.userData = { noBake: true, cx: tx, w: tw / 2 - 0.25, ph: i * 2.1 + tx }; g.add(f); swimmers.push(f); }
    }
    anim?.push((t) => { for (const f of swimmers) { const u = t * 0.5 + f.userData.ph; f.position.x = f.userData.cx + Math.sin(u) * f.userData.w; f.scale.x = Math.cos(u) >= 0 ? 1 : -1; } });
    // 사장님 = 대어잡이 C '동네 횟집 아저씨' (사용자 12/31, stealth-fishing.md). 탁구채 없이 두 손만, 문 안쪽 진열대 뒤에서 손님(남쪽)을 봄
    const boss = makeCharacter('#e0333c'); dressBoss(boss, 'c'); hidePaddle(boss); boss.setTag?.(null);
    const lit = new Map(), glowUp = (m) => { if (!m?.emissive) return m; if (!lit.has(m)) { const q = m.clone(); q.emissive.copy(q.color).lerp(new THREE.Color(0xffe2b8), 0.3); q.emissiveMap = q.map; q.emissiveIntensity = 0.42; lit.set(m, q); } return lit.get(m); }; // 가게 안 그늘이라 안쪽 등불을 받은 것처럼 밝힘
    boss.group.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(glowUp) : glowUp(o.material); });
    boss.group.position.set(M.x - 0.15, top + 0.18, z1 - 1.4); boss.group.rotation.y = Math.PI; boss.group.scale.setScalar(1.1);
    g.add(boss.group);
  }

  // ── 🎣 낚싯대 진열대 (서쪽 계단 옆, 절벽 밑): 나무 틀에 세워 둔 낚싯대 네 개 + 간판. 누르면 옷장 [낚시] (items.md 5장)
  {
    const R = GEAR_RACK, sg = new THREE.Group(); sg.name = 'gearRack'; sg.position.set(R.x, top, R.z); g.add(sg);
    addBox(sg, R.w, 0.16, 0.8, woodDark, 0, 0.08, 0).castShadow = true;
    for (const s of [-1, 1]) addBox(sg, 0.12, 2.35, 0.12, woodDark, s * (R.w / 2 - 0.08), 1.2, -0.26).castShadow = true;
    addBox(sg, R.w, 1.5, 0.05, wood, 0, 0.95, -0.3).castShadow = true; // 뒤판
    addBox(sg, R.w - 0.1, 0.09, 0.2, woodDark, 0, 1.32, -0.18); // 기대는 가로대
    addBox(sg, R.w + 0.24, 0.09, 0.6, woodDark, 0, 2.4, -0.2).castShadow = true; // 윗 지붕
    const tex = canvasTex(512, 120, (c) => {
      c.fillStyle = '#19325a'; c.fillRect(0, 0, 512, 120); c.strokeStyle = '#e7c985'; c.lineWidth = 7; c.strokeRect(9, 9, 494, 102);
      c.fillStyle = '#fff9ea'; c.font = FONT(64); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('낚싯대 · 찌', 256, 64);
    });
    const face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.8 }); face.userData.glow = [0.12, 0.65];
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.41), face); sign.position.set(0, 2.07, -0.16); sg.add(sign);
    addBox(sg, 1.87, 0.5, 0.06, woodDark, 0, 2.07, -0.2);
    ['rod_scallion', 'rod_guitar', 'rod_galaxy', 'rod_bamboo'].forEach((id, i) => {
      const rod = makeRod(id); rod.root.scale.set(0.85, 0.58, 0.85); // 멀리서도 보이게 통통하게
      rod.root.position.set(-0.78 + i * 0.52, 0.4, 0.12); rod.root.rotation.set(-0.2, 0, 0); // 살짝 뒤로 기대어 세움
      rod.root.traverse((o) => { o.userData.noBake = true; if (o.isSkinnedMesh) o.frustumCulled = true; }); // 안 보일 땐 안 그림
      sg.add(rod.root);
    });
  }

  // ── 📈 시세 칠판 (횟집 오른쪽 앞, 남쪽을 봄) — 진짜 시세(market.js)를 쉬는 시간마다 다시 그림
  {
    const B = BOARD, frameM = woodDark, bg = new THREE.Group(); bg.name = 'priceBoard'; // 한 묶음: 바로 앞에서 낚시할 땐 숨김 (ui/fishing.js boardClear)
    for (const ox of [-B.w / 2 + 0.08, B.w / 2 - 0.08]) { const leg = addBox(bg, 0.07, 1.9, 0.07, frameM, B.x + ox, top + 0.95, B.z); leg.rotation.x = -0.08; }
    addBox(bg, B.w, 1.18, 0.06, frameM, B.x, top + 1.25, B.z - 0.02);
    bg.traverse((o) => { o.userData.noBake = true; }); g.add(bg);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 720; // 두 칸: 왼쪽 일반 7 · 오른쪽 희귀 8 + 전설 2 (13-1 ②)
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(B.w - 0.12, 1.06), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set(B.x, top + 1.25, B.z + 0.015); face.userData.noBake = true; bg.add(face);
    let shown = '';
    const draw = () => {
      const ms = nowMs(), p = period(ms), key = p.day + ':' + p.idx + ':' + wxFor(p) + ':' + JSON.stringify(demandOf(p)); // 📰 회차 날씨·🛒 지난 회차 판매를 알게 되면 값이 바뀌어 다시 그림
      if (key === shown) return;
      shown = key;
      const h = history(ms, 2), cur = h[1], prev = h[0];
      const c = cv.getContext('2d');
      c.fillStyle = '#23402f'; c.fillRect(0, 0, 1024, 720);
      c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 60; i++) c.fillRect((i * 197) % 1024, (i * 113) % 720, 110, 3); // 분필 자국
      c.fillStyle = '#fffbe8'; c.font = FONT(70); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText('📈 오늘의 시세', 30, 56);
      c.font = FONT(40); c.fillStyle = 'rgba(255,251,232,.75)'; c.textAlign = 'right'; c.fillText(`다음 ${nextLabel(ms)}`, 994, 62);
      c.font = FONT(26); c.fillStyle = 'rgba(255,251,232,.6)'; c.fillText('🎸 록 크게 출렁 · 🎷 재즈 보통 · 🎻 발라드 잔잔', 994, 104); // 13-3 ⑤
      c.fillStyle = 'rgba(255,251,232,.25)'; c.fillRect(511, 112, 3, 590); // 가운데 줄
      const head = (x, y, t) => { c.textAlign = 'left'; c.font = FONT(34); c.fillStyle = '#ffe9a8'; c.fillText(t, x + 6, y); };
      const line = (x, y, id) => {
        const v = cur.list[id], d = v - (prev.list[id] ?? v), hot = id === cur.jackpot, leg = CATCH[id].grade === 'legend';
        if (hot || leg) { c.fillStyle = hot ? 'rgba(255,140,60,.35)' : 'rgba(255,210,60,.2)'; c.fillRect(x, y - 24, 484, 48); }
        c.textAlign = 'left'; c.font = FONT(38); c.fillStyle = '#fffbe8';
        const nm = CATCH[id].name;
        const gi = { jazz: '🎷', rock: '🎸', ballad: '🎻' }[CATCH[id].genre]; // 13-3 ⑤ 그 자리에서 잘 나오는 물고기
        let x0 = x + 8;
        if (gi) { c.font = FONT(26); c.fillText(gi, x0, y); x0 += 34; c.font = FONT(38); }
        let t = `${hot ? '🔥' : cur.news?.id === id ? '📰' : cur.demand?.[id] ? '🛒' : CATCH[id].emoji} ${nm}`;
        if (c.measureText(t).width > x + 290 - x0) { while (t.length > 2 && c.measureText(t + '…').width > x + 290 - x0) t = t.slice(0, -1); t += '…'; }
        c.fillText(t, x0, y);
        c.textAlign = 'right'; c.fillText((v / 10).toFixed(1), x + 372, y);
        c.font = FONT(30); c.fillStyle = d > 0 ? '#ff7a7a' : d < 0 ? '#7ac0ff' : 'rgba(255,251,232,.55)';
        c.fillText(d > 0 ? `▲${(d / 10).toFixed(1)}` : d < 0 ? `▼${(-d / 10).toFixed(1)}` : '–', x + 478, y);
      };
      const common = MARKET_FISH.slice().sort((a, b) => (a === cur.jackpot ? -1 : b === cur.jackpot ? 1 : cur.list[b] - cur.list[a]));
      head(14, 136, '🐟 일반');
      common.forEach((id, i) => line(14, 190 + i * 54, id));
      const rare = BIG_FISH.filter((id) => CATCH[id].grade === 'rare'), legend = BIG_FISH.filter((id) => CATCH[id].grade === 'legend');
      head(526, 136, '💎 희귀');
      rare.forEach((id, i) => line(526, 184 + i * 48, id));
      head(526, 584, '👑 전설');
      legend.forEach((id, i) => line(526, 632 + i * 50, id));
      // 📰 소식 (13-1 ④): 왼쪽 아래, 줄 바꿈
      if (cur.news) {
        head(14, 584, '📰 소식');
        c.font = FONT(32); c.fillStyle = '#fff3c4'; c.textAlign = 'left';
        const words = `${cur.news.text} (${cur.news.dir > 0 ? '×1.3' : '×0.7'})`.split(' '), lines = [''];
        for (const w of words) { const t = lines.at(-1) ? lines.at(-1) + ' ' + w : w; if (c.measureText(t).width > 470 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t; }
        lines.slice(0, 3).forEach((l, i) => c.fillText(l, 22, 628 + i * 40));
      }
      tex.needsUpdate = true;
    };
    draw();
    let next = 0;
    anim?.push((t) => { if (t > next) { next = t + 20; draw(); if (!newsKnown()) fishNews(liveWx()).then((ok) => ok && draw()); } }); // 📰 회차 날씨를 알리고 받기(알면 안 부름)
  }

  // ── 🐾 고양이 쉼터 (동쪽 계단 아래): 상자 더미 · 방석 · 생선 바구니 · 밥그릇 · 작은 간판 (고양이는 cats.md 3단계)
  {
    const K = CAT_NOOK, card = std(0xc8a06a, { roughness: 0.9 }), card2 = std(0xb88f5a, { roughness: 0.9 });
    const boxAt = (x, y, z, w, h, d, ry) => { const b = addBox(g, w, h, d, rnd() < 0.5 ? card : card2, x, top + y + h / 2, z); b.rotation.y = ry; b.castShadow = true; return b; };
    boxAt(K.x1 - 0.65, 0, K.z0 + 0.6, 1.0, 0.7, 0.85, 0.05); boxAt(K.x1 - 1.7, 0, K.z0 + 0.55, 0.9, 0.6, 0.8, -0.12); boxAt(K.x1 - 1.0, 0.7, K.z0 + 0.6, 0.8, 0.55, 0.7, 0.2);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), std(0x3a2a18)); hole.position.set(K.x1 - 0.65, top + 0.32, K.z0 + 1.035); g.add(hole); // 상자 구멍
    for (const [x, z, col] of [[K.x0 + 1.0, K.z0 + 1.2, 0xf5a3b8], [K.x0 + 2.4, K.z0 + 1.9, 0x9cc8f0], [K.x0 + 0.9, K.z0 + 2.7, 0xffd98a]]) { // 방석
      const c = cyl(0.5, 0.55, 0.14, std(col, { roughness: 0.95 }), x, top + 0.07, z, 16); c.scale.z = 0.85;
    }
    const bk = cyl(0.42, 0.34, 0.42, std(0x9a6b3a, { roughness: 0.95 }), K.x1 - 2.9, top + 0.21, K.z0 + 0.6, 12); // 생선 바구니
    for (let i = 0; i < 3; i++) { const f = addBox(g, 0.36, 0.08, 0.12, std(0x8fb0c8), K.x1 - 3.0 + i * 0.12, top + 0.46 + i * 0.03, K.z0 + 0.6 + (i - 1) * 0.12); f.rotation.set(0, i * 0.7, 0.5); }
    bk.name = 'catBasket';
    for (const [x, col] of [[K.x0 + 2.7, 0xe0483e], [K.x0 + 3.2, 0x2f6fb5]]) cyl(0.17, 0.12, 0.1, std(col), x, top + 0.05, K.z0 + 3.0, 12); // 밥그릇
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.42), new THREE.MeshBasicMaterial({ map: signTex('🐾 고양이 쉼터', '#fff4e4', '#b0623a', 380) }));
    sign.position.set(K.x0 + 0.45, top + 1.25, K.z0 + 3.3); g.add(sign); // 세운 간판 (계단에서 내려오면 보임)
    addBox(g, 1.38, 0.5, 0.05, woodDark, K.x0 + 0.45, top + 1.25, K.z0 + 3.27);
    cyl(0.04, 0.04, 1.0, woodDark, K.x0 + 0.45, top + 0.5, K.z0 + 3.24, 6);
  }

  // (선착장 위 '🎣 낚시터' 표지판은 없앰 — 11/25 사용자: 표지판은 전망대 옆 계단 입구 것만 · 12/7 노란 테스트 메모지 제거)
  // ── 돌계단 3개 (coast-polish.md 2단계): 화강석 디딤판 + 양옆 돌 축대 치크월 + 상·하단 랜딩 돌판 + 2줄 나무 난간
  const arrowTex = signTex('🎣 낚시터 ↓', '#e8f6fb', '#1f5f8a', 300), harborArrowTex = signTex('⚓ 항구 ↓', '#1c355e', '#fff3cc', 300);
  // 계단 디딤판·측면 축대·손잡이는 재질별로 합침(mergeByMat, 그리기 4~5번) — 낚시 중 반투명 기능 그대로 유지
  const sg = new THREE.Group();
  for (const S of STAIRS) {
    const n = Math.round(-top / 0.29), run = (S.z1 - S.z0) / n, w = S.x1 - S.x0, cx = (S.x0 + S.x1) / 2;
    const slope = Math.atan2(-top, S.z1 - S.z0), len = Math.hypot(S.z1 - S.z0, top);
    // 상·하단 랜딩 돌판 (광장 잔디·아래 판과 매끄럽게 연결)
    addTexBox(sg, w + 0.48, 0.08, 0.56, stepStone, cx, 0.01, S.z0 - 0.28, 1.8, 0.56);
    addTexBox(sg, w + 0.48, 0.06, 0.5, stepStone, cx, top + 0.02, S.z1 + 0.22, 1.8, 0.5);
    for (let i = 0; i < n; i++) {
      const z = S.z0 + run * (i + 0.5), step = top * (i + 1) / n; // 디딤판 윗면: 0(광장) 아래 한 칸 → top(판)
      const h = step - top + 0.02;
      if (i < n - 1) addTexBox(sg, w, h, run + 0.02, wallStone, cx, (step + top) / 2, z, 3.2, 2.2); // 계단 아래 꽉 찬 돌 축대
      addTexBox(sg, w + 0.04, 0.07, run + 0.06, stepStone, cx, step + 0.015, z, 2.0, run + 0.06); // 화강석 디딤판
      // 양옆 돌 축대 측면 벽 (치크월: 디딤판보다 살짝 높게 감싸 투박한 계단 옆면 마감)
      const sideH = h + 0.26;
      for (const sx of [S.x0 - 0.14, S.x1 + 0.14]) {
        addTexBox(sg, 0.28, sideH, run + 0.03, wallStone, sx, top + sideH / 2, z, 2.4, 2.0);
      }
    }
    // 양옆 경사 돌 캡 + 2줄 나무 난간
    for (const sx of [S.x0 - 0.14, S.x1 + 0.14]) {
      const cap = addBox(sg, 0.34, 0.09, len + 0.2, stoneTop, sx, top / 2 + 0.26, (S.z0 + S.z1) / 2);
      cap.rotation.x = slope;
      for (let k = 0; k <= 4; k++) {
        const z = S.z0 + (S.z1 - S.z0) * (k / 4), y = top * (k / 4);
        addBox(sg, 0.1, 0.88, 0.1, woodDark, sx, y + 0.66, z);
        addBox(sg, 0.14, 0.05, 0.14, wood, sx, y + 1.12, z);
      }
      for (const ry of [0.64, 1.02]) {
        const r = addBox(sg, 0.07, 0.07, len + 0.1, wood, sx, top / 2 + ry, (S.z0 + S.z1) / 2);
        r.rotation.x = slope;
      }
    }
    // 계단 입구 안내 (광장에서 보이게, 북쪽을 봄)
    const ax = S.side === 'east' ? S.x1 + 0.14 : S.x0 - 0.14;
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.42), new THREE.MeshBasicMaterial({ map: S.side === 'harbor' ? harborArrowTex : arrowTex }));
    arrow.position.set(ax, 1.18, S.z0 - 0.56); arrow.rotation.y = Math.PI; g.add(arrow);
    addBox(g, 1.28, 0.5, 0.06, woodDark, ax, 1.18, S.z0 - 0.52);
    addBox(g, 0.08, 1.05, 0.08, woodDark, ax, 0.52, S.z0 - 0.52);
  }
  g.add(mergeByMat(sg, 'pierStairs'));
  g.userData.shore = shore;
  return g;
}
