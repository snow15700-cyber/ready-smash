// 🎶 다 같이 대어잡이 — 주변 환경 박자 연출 (배 소품·조명·바다 상시 물결/반짝임 · 1막 원경 등대 · 3막 반격 경광등)
//  순수 로컬 시각 연출(네트워크 패킷 0 · 온라인 결정론 영향 없음). TUNE.beatEnv(0/1, ?benv=0)로 켜고 끄며 비교.
//  대원칙: 배 선체(holder)는 멀미 방지로 건드리지 않고 소품·조명·주변 바다만 박자를 탐 · 대어 그림자는 박자 안 탐.
import * as THREE from 'three';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// 부드러운 원형 빛 무리 (campusPier.js beatHalo와 같은 그림체)
function makeHaloTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  gr.addColorStop(0.62, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// 바다 위 섬세한 4각 별 반짝임 (물에 눕혀 써서 수면에 잘리지 않음)
function makeGlintTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 26);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,252,230,0.65)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.moveTo(32, 4); g.quadraticCurveTo(34, 30, 60, 32);
  g.quadraticCurveTo(34, 34, 32, 60); g.quadraticCurveTo(30, 34, 4, 32);
  g.quadraticCurveTo(30, 30, 32, 4); g.closePath(); g.fill();
  return new THREE.CanvasTexture(c);
}

// 등대 가로 빛줄기 플레어
function makeBeamTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 16, 2, 64, 16, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.4)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 32);
  return new THREE.CanvasTexture(c);
}

function makeSprite(tex, color, size, additive = true) {
  const m = new THREE.SpriteMaterial({
    map: tex, color, transparent: true, opacity: 0, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  s.visible = false;
  s.userData.size = size;
  return s;
}

// 1막 원경 항구 등대 (campusPier.js LIGHTHOUSES와 같은 낮은 폴리곤 그림체: 서쪽 흰 등대 · 동쪽 빨간 등대)
function makeDistantLighthouse(haloTex, beamTex, { side, x, z }) {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.85, ...o });
  const white = M(0xf4f6f9), red = M(0xd8443c), rock = M(0x707884), stone = M(0x9ca4b0), metal = M(0x3a404a);
  const bodyM = side === 'west' ? white : red, bandM = side === 'west' ? red : white;
  const glowHex = side === 'west' ? 0x6dffb5 : 0xffb04a;

  // 방파제 돌섬 받침
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.8, 1.8, 8), rock);
  base.position.y = 0.1; g.add(base);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.36, 10), stone);
  pad.position.y = 1.1; g.add(pad);

  // 등대 탑 + 줄무늬 2줄 (화면 상단 안쪽에 등대 불빛이 온전히 들어오는 높이)
  const H = 4.6;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.98, H, 10), bodyM);
  tower.position.y = 1.25 + H / 2; g.add(tower);
  for (const k of [0.3, 0.62]) {
    const r0 = 0.98 - k * 0.32, b = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 0.03, r0 + 0.03, 0.5, 10), bandM);
    b.position.y = 1.25 + H * k; g.add(b);
  }
  const yTop = 1.25 + H;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.14, 10), metal);
  deck.position.y = yTop + 0.07; g.add(deck);

  // 등대 불빛 유리 + 빛 무리 + 가로 빛줄기
  const lensMat = new THREE.MeshStandardMaterial({
    color: side === 'west' ? 0xd8fff0 : 0xfff0d0,
    emissive: glowHex, emissiveIntensity: 0.85, roughness: 0.2,
  });
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.82, 10), lensMat);
  lens.position.y = yTop + 0.52; g.add(lens);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.8, 10), bandM);
  cap.position.y = yTop + 1.32; g.add(cap);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.45, 6), metal);
  spire.position.y = yTop + 1.88; g.add(spire);

  const halo = makeSprite(haloTex, glowHex, 7.2);
  halo.position.set(0, yTop + 0.52, 0.6); g.add(halo);
  const beam = makeSprite(beamTex, glowHex, 1);
  beam.position.set(0, yTop + 0.52, 0.7); g.add(beam);

  g.position.set(x, 0, z);
  return { g, x, z, halo, beam, lensMat, baseHex: glowHex };
}

// 2·3막 심해 원경 항로 부표 (박자 점멸 + 3막 반격 경광등 호응)
function makeSeaBeaconBuoy(haloTex, { x, z, color }) {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.65, ...o });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 0.95, 8), M(color));
  body.position.y = 0.25; g.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.22, 8), M(0xf4f6f9));
  stripe.position.y = 0.42; g.add(stripe);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 6), M(0x3a4250));
  pole.position.y = 1.55; g.add(pole);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffc86a, emissiveIntensity: 0.7, roughness: 0.2 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lampMat);
  lamp.position.y = 2.55; g.add(lamp);
  const halo = makeSprite(haloTex, 0xffc86a, 4.2);
  halo.position.set(0, 2.55, 0.2); g.add(halo);
  g.position.set(x, 0, z);
  g.visible = false;
  return { g, x, z, lampMat, halo };
}

// 막별 조명 팔레트 (주등, 짝수 전구, 홀수 전구, 물 반짝임)
const ACT_PAL = [
  { lamp: 0xffe296, even: 0xfff0b3, odd: 0x9ef0ff, glint: 0xfff9e6 }, // 1막 오전: 크림 골드 + 하늘 민트
  { lamp: 0xffc070, even: 0xffd27a, odd: 0xff9ec0, glint: 0xffe4be }, // 2막 노을: 황금 + 분홍
  { lamp: 0x9ce8ff, even: 0xffd86b, odd: 0x7ee6ff, glint: 0xe6f6ff }, // 3막 폭풍: 시안 + 골드
];
const COL_GOLD = new THREE.Color(0xffd23a);
const COL_RED = new THREE.Color(0xff3228);
const COL_AMBER = new THREE.Color(0xff8c30);
const COL_DIM = new THREE.Color(0x5a4838);
const COL_TMP = new THREE.Color();

export function makeBeatEnv(scene, holder, boat, boatFx, { Z0, BOB_Z, LANE_X, waterY, splash }) {
  const haloTex = makeHaloTex();
  const glintTex = makeGlintTex();
  const beamTex = makeBeamTex();

  // 1) 배 조타실 처마 등 2개 + 돛대 작업등 + 전구 줄 10개 빛 무리 부착
  const cabHalos = boatFx.cabLamps.map((lamp) => {
    const s = makeSprite(haloTex, 0xffe296, 1.65);
    s.position.set(0, 0, 0.14);
    lamp.add(s);
    return s;
  });
  const mastHalo = makeSprite(haloTex, 0xffe296, 1.75);
  mastHalo.position.set(0, 0, 0.14);
  boatFx.mastLamp.add(mastHalo);
  const bulbHalos = boatFx.bulbs.map((b) => {
    const s = makeSprite(haloTex, 0xfff0b3, 0.65);
    b.add(s);
    return s;
  });

  // 2) 1막 원경 항구 등대 2기 (서쪽 흰 등대 = 칸 0 뒤 · 동쪽 빨간 등대 = 칸 1·2 사이 뒤)
  const lhGroup = new THREE.Group(); scene.add(lhGroup);
  const lighthouses = [
    makeDistantLighthouse(haloTex, beamTex, { side: 'west', x: -11.5, z: Z0 - 80 }),
    makeDistantLighthouse(haloTex, beamTex, { side: 'east', x: 6.5, z: Z0 - 80 }),
  ];
  for (const lh of lighthouses) lhGroup.add(lh.g);

  // 3) 2·3막 심해 원경 부표 2개
  const seaBuoys = [
    makeSeaBeaconBuoy(haloTex, { x: -10.5, z: Z0 - 38, color: 0xe86438 }),
    makeSeaBeaconBuoy(haloTex, { x: 7.2, z: Z0 - 42, color: 0x3b86c8 }),
  ];
  for (const sb of seaBuoys) scene.add(sb.g);

  // 4) 바다 위 박자 별 반짝임 (수면에 눕힌 평면이라 바다에 반쯤 잘리지 않음 — 찌 둘레 12개 + 배 뒤 바다 6개)
  const glintGeo = new THREE.PlaneGeometry(1, 1);
  glintGeo.rotateX(-Math.PI / 2);
  const makeGlint = (size) => {
    const m = new THREE.Mesh(glintGeo, new THREE.MeshBasicMaterial({
      map: glintTex, color: 0xffffff, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    m.visible = false; m.renderOrder = 4; m.userData.size = size;
    scene.add(m);
    return m;
  };
  const glints = [];
  for (let lane = 0; lane < 3; lane++) {
    for (let k = 0; k < 4; k++) {
      const s = makeGlint(0.55);
      glints.push({
        s, kind: 'bob', lane,
        a: (k / 4) * Math.PI * 2 + lane * 0.9,
        d: 1.35 + (k % 2) * 0.95 + lane * 0.08,
        k: 0, every: 1 + (k % 2),
      });
    }
  }
  for (let k = 0; k < 6; k++) {
    const s = makeGlint(0.95);
    glints.push({
      s, kind: 'back',
      a: k * 1.1,
      x: -7.5 + k * 3.1,
      z: Z0 - 9 - (k % 3) * 6.5,
      k: 0, every: 1 + (k % 3),
    });
  }

  let flagK = 0, radarTarget = 0, winchTarget = 0, buoyHop = 0;
  let celebT = 0, celebCol = new THREE.Color(0xffd23a);
  let wasOn = true;

  function celebrate(power = 1, hex = 0xffd23a) {
    celebT = Math.max(celebT, clamp(power, 0.4, 1.4));
    celebCol.setHex(hex);
    buoyHop = Math.max(buoyHop, 1.15);
    flagK = Math.max(flagK, 1.2);
    for (const g of glints) g.k = Math.max(g.k, 0.85);
  }

  function resetNeutral() {
    for (const s of cabHalos) s.visible = false;
    mastHalo.visible = false;
    for (const s of bulbHalos) s.visible = false;
    lhGroup.visible = false;
    for (const sb of seaBuoys) sb.g.visible = false;
    for (const g of glints) g.s.visible = false;
    for (const l of boatFx.cabLamps) { l.material.emissive.setHex(0xffd27a); l.material.emissiveIntensity = 0.25; }
    boatFx.mastLamp.material.emissive.setHex(0xffd27a); boatFx.mastLamp.material.emissiveIntensity = 0.3;
    for (const b of boatFx.bulbs) b.material.color.setHex(0xfff0c2);
    boatFx.cabGlass.emissiveIntensity = 0;
    for (const f of boatFx.buoys) { f.position.y = f.userData.y0; f.scale.set(1, 1, 1); }
    for (const r of boatFx.rods) r.rotation.set(0, 0, 0);
    boatFx.craneRope.rotation.set(0, 0, 0);
  }

  function update(dt, t, st, { on, flag, radar, themeV, cineKind, side, newBeat }) {
    if (!on) {
      if (wasOn) { wasOn = false; resetNeutral(); }
      return;
    }
    wasOn = true;

    const live = st.beat != null && st.beat >= 0;
    const pulse = live ? (st.pulse || 0) : 0;
    const accent = live && !!st.accent;
    const hy = st.hype || 0;
    const spb = st.spb || 0.5;
    const spikeStep = live && st.spikeStep >= 0 ? st.spikeStep : -1;
    const counterWarn = live && !!st.counterWarn;
    const beatN = live ? st.beat : 0;
    const actIdx = clamp(Math.round(themeV), 0, 2);
    const pal = ACT_PAL[actIdx];

    if (celebT > 0) celebT = Math.max(0, celebT - dt * 1.9);

    // ── 박이 바뀔 때 킥 + 상시 바다 물결·반짝임
    if (newBeat && live) {
      flagK = accent ? 1.15 : 0.78;
      buoyHop = accent ? 1.0 : 0.65;
      radarTarget += accent ? Math.PI / 2 : Math.PI / 3;
      winchTarget += accent ? Math.PI * 0.7 : Math.PI * 0.42;

      // 찌 둘레 상시 물결 (hype=0에서도 잔잔히, 열기가 오르면 현재처럼 크게 + 물보라)
      for (let i = 0; i < LANE_X.length; i++) {
        const lx = LANE_X[i], wy = waterY(lx, BOB_Z, t);
        const rBase = 0.72 + hy * 2.15;
        splash.ring(lx, wy, BOB_Z, rBase * (accent ? 1.38 : 1));
        if (accent) splash.ring(lx, wy, BOB_Z, 0.55 + hy * 1.35);
        if ((accent && hy > 0.45) || hy > 0.95) splash.burst(lx, wy, BOB_Z, Math.round(4 + hy * 8), 0.5 + hy * 0.5);
      }

      // 물 위 별 반짝임 점화
      for (const g of glints) {
        if (accent || (beatN % g.every) === 0) g.k = Math.max(g.k, 0.55 + (accent ? 0.35 : 0) + hy * 0.2);
      }
    }

    flagK = Math.max(0, flagK - dt * 2.6);
    buoyHop = Math.max(0, buoyHop - dt * 4.6);

    // ── 1) 배 기계 소품 박자 모션 (선체 흔들림 없이 소품만 경쾌하게)
    if (live) {
      flag.rotation.y = Math.sin(t * (14 + hy * 7)) * (0.2 + flagK * 0.42 + hy * 0.18);
      radar.rotation.y += (radarTarget - radar.rotation.y) * Math.min(1, dt * 11);
      boatFx.winchDrum.rotation.z += (winchTarget - boatFx.winchDrum.rotation.z) * Math.min(1, dt * 11);
    } else {
      flag.rotation.y = Math.sin(t * 5) * 0.25;
      radar.rotation.y += dt * 1.5;
      radarTarget = radar.rotation.y;
    }

    const pAmp = pulse * (accent ? 1.35 : 1) * (0.85 + hy * 0.6);
    // 뒤쪽 난간 부표 3개 통통
    for (let i = 0; i < boatFx.buoys.length; i++) {
      const f = boatFx.buoys[i];
      const hop = live ? Math.sin(clamp(buoyHop - i * 0.08, 0, 1) * Math.PI) : 0;
      f.position.y = f.userData.y0 + hop * (0.08 + hy * 0.05);
      f.scale.set(1 + hop * 0.12, 1 - hop * 0.08 + pAmp * 0.08, 1 + hop * 0.12);
    }
    // 고물 낚싯대 3개 + 기중기 갈고리 까딱
    const sway = live ? side * pAmp * 0.11 : Math.sin(t * 2) * 0.025;
    for (let i = 0; i < boatFx.rods.length; i++) {
      boatFx.rods[i].rotation.x = sway * (1 + i * 0.15);
      boatFx.rods[i].rotation.z = live ? pAmp * 0.07 : 0;
    }
    boatFx.craneRope.rotation.z = live ? side * pAmp * 0.18 : Math.sin(t * 1.8) * 0.04;
    boatFx.craneRope.rotation.x = live ? pAmp * 0.09 : 0;

    // ── 2) 배 조명 (조타실 지붕 등 2개 · 돛대 꼭대기 등 · 전구 줄 10개 · 조타실 창문)
    // 우선순위: ⚠️ 3막 반격 빨간 경광등 > ⚡ '!' 4박 금빛 빌드업 > 🎉 축하 > 평상시 막 팔레트
    const strobePhase = Math.sin((t * Math.PI * 2) / Math.max(0.2, spb)); // 박마다 좌↔우 교차
    const strobeL = strobePhase >= 0 ? 1 : 0.12;
    const strobeR = strobePhase < 0 ? 1 : 0.12;

    const cabBaseP = live ? (0.28 + pulse * (accent ? 0.95 : 0.62) + hy * 0.25) : 0.18;
    const spikeK = spikeStep >= 0 ? (0.75 + spikeStep * 0.28) : 0;

    for (let i = 0; i < boatFx.cabLamps.length; i++) {
      const lamp = boatFx.cabLamps[i], halo = cabHalos[i];
      let strength = cabBaseP;
      if (counterWarn) {
        const sVal = i === 0 ? strobeL : strobeR;
        COL_TMP.copy(COL_RED);
        strength = sVal * (1.25 + pulse * 0.65);
      } else if (celebT > 0.05) {
        COL_TMP.copy(celebCol);
        strength = Math.max(strength, 0.9 + celebT * 0.8);
      } else if (spikeStep >= 0) {
        COL_TMP.copy(COL_GOLD);
        strength = (0.45 + pulse * 0.85) * spikeK;
      } else {
        COL_TMP.setHex(pal.lamp);
      }
      lamp.material.emissive.copy(COL_TMP);
      lamp.material.emissiveIntensity = 0.25 + strength * 1.65;
      halo.material.color.copy(COL_TMP);
      halo.visible = strength > 0.12;
      halo.material.opacity = clamp(strength * 0.72, 0, 0.98);
      halo.scale.setScalar(halo.userData.size * (0.72 + clamp(strength, 0, 1.8) * 0.55));
    }

    // 돛대 꼭대기 등
    {
      let mStr = live ? (0.35 + pulse * (accent ? 1.05 : 0.68) + hy * 0.28) : 0.22;
      if (counterWarn) {
        const fast = 0.35 + 0.65 * Math.abs(strobePhase);
        COL_TMP.copy(COL_RED); mStr = fast * 1.55;
      } else if (celebT > 0.05) {
        COL_TMP.copy(celebCol); mStr = Math.max(mStr, 1.0 + celebT * 0.9);
      } else if (spikeStep >= 0) {
        COL_TMP.copy(COL_GOLD); mStr = (0.55 + pulse * 0.95) * spikeK;
      } else {
        COL_TMP.setHex(pal.lamp);
      }
      boatFx.mastLamp.material.emissive.copy(COL_TMP);
      boatFx.mastLamp.material.emissiveIntensity = 0.3 + mStr * 1.75;
      mastHalo.material.color.copy(COL_TMP);
      mastHalo.visible = mStr > 0.12;
      mastHalo.material.opacity = clamp(mStr * 0.75, 0, 1);
      mastHalo.scale.setScalar(mastHalo.userData.size * (0.75 + clamp(mStr, 0, 1.8) * 0.52));
    }

    // 전구 줄 10개 (홀/짝 교차 점멸 · 마디 첫 박 전체 번쩍 · '!' 순차 점등 · 반격 빨간 점멸)
    const nb = boatFx.bulbs.length;
    for (let i = 0; i < nb; i++) {
      const b = boatFx.bulbs[i], halo = bulbHalos[i];
      let str = 0.2;
      if (counterWarn) {
        const alt = ((i + (strobePhase >= 0 ? 0 : 1)) % 2) === 0;
        COL_TMP.copy(alt ? COL_RED : COL_AMBER);
        str = alt ? (0.95 + pulse * 0.5) : 0.25;
      } else if (celebT > 0.05) {
        COL_TMP.copy(celebCol);
        str = 0.95 + celebT * 0.65;
      } else if (spikeStep >= 0) {
        // 하나(0)→넷(3) 갈수록 전구 줄이 꽉 차며 금빛 점등
        const lit = i < Math.ceil(((spikeStep + 1) / 4) * nb);
        COL_TMP.copy(lit ? COL_GOLD : COL_DIM);
        str = lit ? (0.55 + pulse * 0.85) * (0.85 + spikeStep * 0.18) : 0.12;
      } else if (live) {
        const isEven = (i % 2) === 0;
        const myBeat = accent || ((beatN % 2) === (isEven ? 0 : 1));
        COL_TMP.setHex(isEven ? pal.even : pal.odd);
        str = myBeat ? (0.42 + pulse * (accent ? 0.95 : 0.65) + hy * 0.22) : (0.14 + hy * 0.1);
      } else {
        COL_TMP.setHex(pal.even);
        str = 0.22;
      }
      b.material.color.copy(COL_TMP);
      halo.material.color.copy(COL_TMP);
      halo.visible = str > 0.16;
      halo.material.opacity = clamp(str * 0.72, 0, 0.95);
      halo.scale.setScalar(halo.userData.size * (0.68 + clamp(str, 0, 1.6) * 0.55));
    }

    // 조타실 창문 실내등 (2·3막 노을/폭풍에서 박자마다 은은히 숨쉼 · 반격 시 붉은 기운)
    if (counterWarn) {
      boatFx.cabGlass.emissive.copy(COL_RED);
      boatFx.cabGlass.emissiveIntensity = 0.22 + Math.abs(strobePhase) * 0.42;
    } else {
      boatFx.cabGlass.emissive.setHex(themeV > 1.3 ? 0xbce6ff : 0xffd890);
      const actGlow = clamp(themeV * 0.55, 0.08, 0.6);
      boatFx.cabGlass.emissiveIntensity = live ? actGlow * (0.35 + pulse * 0.9 + hy * 0.35) : actGlow * 0.25;
    }

    // ── 3) 1막 원경 항구 등대 불빛 (2·3막으로 더 깊이 나가면 수평선 너머로 멀어져 사라짐)
    const dockCine = cineKind === 'out' || cineKind === 'home' || cineKind === 'photo';
    const actNum = st.act ?? 0;
    const lhFade = (actNum > 0 && cineKind !== 'deeper') ? 0 : clamp(1 - themeV / 0.88, 0, 1);
    lhGroup.visible = !dockCine && lhFade > 0.02;
    if (lhGroup.visible) {
      const recede = 1 - lhFade;
      for (let i = 0; i < lighthouses.length; i++) {
        const lh = lighthouses[i];
        lh.g.position.set(lh.x, -recede * recede * 12, lh.z - recede * 48);
        const lhPulse = live
          ? (0.38 + pulse * (accent ? 1.15 : 0.72) + (spikeStep >= 0 ? 0.35 : 0) + celebT * 0.5 + hy * 0.25)
          : (0.4 + 0.25 * Math.sin(t * 2.2 + i * Math.PI));
        const op = clamp(lhPulse * 0.72 * lhFade, 0, 0.96);
        COL_TMP.setHex(celebT > 0.1 ? celebCol.getHex() : spikeStep >= 0 ? 0xffd23a : lh.baseHex);
        lh.lensMat.emissive.copy(COL_TMP);
        lh.lensMat.emissiveIntensity = 0.6 + lhPulse * 1.4;
        lh.halo.visible = op > 0.03;
        lh.halo.material.color.copy(COL_TMP);
        lh.halo.material.opacity = op;
        lh.halo.scale.setScalar(lh.halo.userData.size * (0.78 + clamp(lhPulse, 0, 1.7) * 0.45));
        // 가로 빛줄기 플레어 (박자·마디 첫 박에 길게 번쩍)
        const beamW = 11 + clamp(lhPulse, 0, 1.7) * (accent ? 12 : 7);
        const beamH = 1.1 + clamp(lhPulse, 0, 1.7) * 0.9;
        lh.beam.visible = op > 0.08;
        lh.beam.material.color.copy(COL_TMP);
        lh.beam.material.opacity = op * (accent ? 0.78 : 0.48);
        lh.beam.scale.set(beamW, beamH, 1);
      }
    }

    // ── 4) 2·3막 심해 원경 항로 부표 (1막 등대가 사라진 뒤 심해 배경 박자 점멸 + 3막 반격 빨간 경광등)
    const buoyFade = (actNum >= 1 && cineKind !== 'deeper') ? 1 : clamp((themeV - 0.42) / 0.45, 0, 1);
    const buoyVis = !dockCine && buoyFade > 0.02;
    for (let i = 0; i < seaBuoys.length; i++) {
      const sb = seaBuoys[i];
      sb.g.visible = buoyVis;
      if (!buoyVis) continue;
      const wy = waterY(sb.x, sb.z, t);
      sb.g.position.set(sb.x, wy - (1 - buoyFade) * 3.5, sb.z);
      sb.g.rotation.z = Math.sin(t * 1.7 + i * 2.1) * 0.12 + (live ? side * pulse * 0.08 : 0);
      let bStr = live ? (0.35 + pulse * (accent ? 1.1 : 0.7) + hy * 0.25) : 0.35;
      if (counterWarn) {
        const sVal = i === 0 ? strobeL : strobeR;
        COL_TMP.copy(COL_RED); bStr = sVal * 1.55;
      } else if (celebT > 0.08) {
        COL_TMP.copy(celebCol); bStr = 1.0 + celebT * 0.6;
      } else if (spikeStep >= 0) {
        COL_TMP.copy(COL_GOLD); bStr = (0.5 + pulse * 0.9) * spikeK;
      } else {
        COL_TMP.setHex(i === 0 ? pal.even : pal.odd);
      }
      sb.lampMat.emissive.copy(COL_TMP);
      sb.lampMat.emissiveIntensity = 0.4 + bStr * 1.5;
      sb.halo.visible = buoyFade * bStr > 0.05;
      sb.halo.material.color.copy(COL_TMP);
      sb.halo.material.opacity = clamp(bStr * 0.78 * buoyFade, 0, 0.98);
      sb.halo.scale.setScalar(sb.halo.userData.size * (0.75 + clamp(bStr, 0, 1.7) * 0.45));
    }

    // ── 5) 바다 위 별 반짝임 (수면 평면 — 찌 둘레 + 배 뒤쪽 바다)
    const glintColHex = counterWarn ? 0xff9a8a : celebT > 0.1 ? celebCol.getHex() : spikeStep >= 0 ? 0xffe88a : pal.glint;
    for (const g of glints) {
      g.k = Math.max(0, g.k - dt * 3.1);
      g.s.visible = live && !cineKind && g.k > 0.02;
      if (!g.s.visible) continue;
      let gx, gz;
      if (g.kind === 'bob') {
        gx = LANE_X[g.lane] + Math.cos(g.a + t * 0.07) * g.d;
        gz = BOB_Z + Math.sin(g.a + t * 0.07) * g.d;
      } else {
        gx = g.x + Math.sin(t * 0.2 + g.z) * 0.4;
        gz = g.z;
      }
      g.s.position.set(gx, waterY(gx, gz, t) + 0.08, gz);
      g.s.rotation.y = g.a + t * 0.5;
      g.s.material.color.setHex(glintColHex);
      g.s.material.opacity = clamp(g.k * (0.68 + hy * 0.3), 0, 0.95);
      g.s.scale.setScalar(g.s.userData.size * (0.55 + g.k * 0.75));
    }
  }

  return { update, celebrate };
}
