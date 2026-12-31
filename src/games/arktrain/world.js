import * as THREE from 'three';

function makeGlowSprite(tex, color, scale, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

function seededRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// 경량 버퍼 지오메트리 병합기 (외부 의존성 없이 InstancedMesh용 단일 메시 생성)
function mergeBufferGeometries(geometries) {
  const nonIndexed = geometries.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    if (!ni.attributes.normal) ni.computeVertexNormals();
    return ni;
  });

  let totalVerts = 0;
  let hasUv = true;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
    if (!g.attributes.uv) hasUv = false;
  }

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = hasUv ? new Float32Array(totalVerts * 2) : null;

  let offset = 0;
  for (const g of nonIndexed) {
    const count = g.attributes.position.count;
    posArr.set(g.attributes.position.array, offset * 3);
    normArr.set(g.attributes.normal.array, offset * 3);
    if (hasUv && uvArr) {
      uvArr.set(g.attributes.uv.array, offset * 2);
    }
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  if (hasUv && uvArr) {
    merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  }
  return merged;
}

// === 절차적 설원 협곡 높이장 (ZyFou/ProceduralTerrains 스타일, Z축 완벽 타일링) ===
const TERRAIN_W = 160;
const TERRAIN_LEN = 120;

function sampleTerrainHeight(x, z) {
  const absX = Math.abs(x);
  // x: -6..6 평탄한 선로 회랑 유지
  const corridor = smoothstep(5.8, 13.2, absX);
  if (corridor <= 0.0001) return 0;

  const tz = (z / TERRAIN_LEN) * Math.PI * 2;
  const sidePhase = x < 0 ? 0.0 : 2.15;

  // 협곡 양옆으로 완만하게 솟는 설원 능선
  const outerFrac = Math.max(0, (absX - 5.8) / (TERRAIN_W * 0.5 - 5.8));
  const canyonWall = Math.pow(outerFrac, 1.46) * 18.0;

  // 다층 주기 FBM/사인파 눈언덕 (Z축 정수 고조파로 이음새 0)
  const f1 = Math.sin(x * 0.082 + sidePhase + Math.cos(tz) * 1.35) * Math.cos(tz + x * 0.028);
  const f2 = Math.sin(x * 0.175 - sidePhase * 0.7 + Math.sin(tz * 2) * 1.15) * Math.sin(tz * 2 + 0.65);
  const f3 = Math.cos(x * 0.31 + tz * 3 + sidePhase * 0.4);
  const f4 = Math.sin(x * 0.55 - tz * 5 + 1.2);
  const fbm = f1 * 0.52 + f2 * 0.28 + f3 * 0.14 + f4 * 0.06;

  // 외곽 서리 절벽 능선 강조 (Ridged accent)
  const ridgeWave = 1.0 - Math.abs(Math.sin(x * 0.072 + Math.cos(tz * 2 + sidePhase) * 0.8));
  const ridge = Math.pow(ridgeWave, 2.3) * smoothstep(16, 46, absX) * 6.8;

  const amp = 2.4 + smoothstep(11, 44, absX) * 5.0;
  const h = corridor * (canyonWall + (fbm + 0.48) * amp + ridge);
  return Math.max(0, h);
}

function buildTerrainGeometry() {
  const segX = 64;
  const segZ = 48;
  const geo = new THREE.PlaneGeometry(TERRAIN_W, TERRAIN_LEN, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, sampleTerrainHeight(x, z));
  }
  geo.computeVertexNormals();

  // Z축 경계 노멀 평균화로 두 타일 사이 조명 이음새 완전 제거
  const norm = geo.attributes.normal;
  const cols = segX + 1;
  const lastRowStart = segZ * cols;
  for (let c = 0; c < cols; c++) {
    const i0 = c;
    const i1 = lastRowStart + c;
    const nx = (norm.getX(i0) + norm.getX(i1)) * 0.5;
    const ny = (norm.getY(i0) + norm.getY(i1)) * 0.5;
    const nz = (norm.getZ(i0) + norm.getZ(i1)) * 0.5;
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;

  // 경사·고도 기반 버텍스 컬러 (평탄 눈언덕 / 급경사 서리 암벽 / 고산 설원)
  const colors = new Float32Array(pos.count * 3);
  const cCorridor = new THREE.Color(0xc4daf0);
  const cSnowBright = new THREE.Color(0xe6f2fc);
  const cCliffRock = new THREE.Color(0x3a4f66);
  const cPeakBlue = new THREE.Color(0xb6d2ec);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = norm.getY(i);
    const heightBlend = smoothstep(0.4, 9.5, y);
    tmp.copy(cCorridor).lerp(cSnowBright, heightBlend);

    // 고지대 빙하빛
    const peakBlend = smoothstep(10.0, 22.0, y);
    tmp.lerp(cPeakBlue, peakBlend * 0.55);

    // 가파른 절벽 면은 어두운 서리 암석 노출
    const cliffBlend = smoothstep(0.84, 0.52, ny) * smoothstep(1.2, 4.5, y);
    tmp.lerp(cCliffRock, cliffBlend * 0.85);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// === 다층 가지 설원 상록수 생성기 (dgreenheck/ez-tree 스타일) ===
function createEvergreenGeometries() {
  const trunkParts = [];
  const foliageParts = [];
  const snowParts = [];

  // 1) 테이퍼드 수피 줄기 (뿌리 플레어 + 2단 미세 곡선)
  const tLow = new THREE.CylinderGeometry(0.18, 0.30, 3.2, 7);
  tLow.translate(0, 1.6, 0);
  trunkParts.push(tLow);

  const tHigh = new THREE.CylinderGeometry(0.05, 0.18, 3.6, 6);
  tHigh.rotateZ(0.035);
  tHigh.translate(0.05, 4.9, 0);
  trunkParts.push(tHigh);

  // 2) 5단 방사형 처진 가지 + 침엽수 솔잎 다발 + 상단 적설 덩어리
  const tiers = [
    { y: 1.55, count: 7, len: 2.15, droop: 0.44, tuftR: 0.62 },
    { y: 2.55, count: 6, len: 1.82, droop: 0.36, tuftR: 0.54 },
    { y: 3.55, count: 6, len: 1.46, droop: 0.28, tuftR: 0.46 },
    { y: 4.50, count: 5, len: 1.08, droop: 0.18, tuftR: 0.38 },
    { y: 5.35, count: 4, len: 0.72, droop: 0.08, tuftR: 0.30 },
  ];

  const golden = 2.3999632;
  const dummy = new THREE.Object3D();

  tiers.forEach((tier, tIdx) => {
    for (let b = 0; b < tier.count; b++) {
      const ang = (b / tier.count) * Math.PI * 2 + tIdx * golden;
      const lenJitter = 0.88 + seededRand(tIdx * 31 + b * 7) * 0.26;
      const bLen = tier.len * lenJitter;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);

      // 가지 목대
      const limb = new THREE.CylinderGeometry(0.025, 0.065, bLen, 5);
      limb.rotateZ(-Math.PI / 2 - tier.droop * 0.65);
      limb.rotateY(-ang);
      limb.translate(dx * bLen * 0.45, tier.y - tier.droop * bLen * 0.22, dz * bLen * 0.45);
      trunkParts.push(limb);

      // 가지 중간·끝단 솔잎 다발 2클러스터
      for (const frac of [0.56, 0.92]) {
        const dist = bLen * frac;
        const dropY = tier.droop * dist * 0.48;
        const r = tier.tuftR * (frac < 0.7 ? 1.05 : 0.88);
        const h = r * 1.45;

        const tuft = new THREE.ConeGeometry(r, h, 5);
        tuft.scale(1.0, 0.78, 1.18);
        dummy.position.set(dx * dist, tier.y - dropY, dz * dist);
        dummy.rotation.set(0, -ang + Math.PI / 2, 0);
        dummy.rotateX(0.32 + tier.droop * 0.45);
        dummy.updateMatrix();
        tuft.applyMatrix4(dummy.matrix);
        foliageParts.push(tuft);

        // 가지 윗면 눈 덮개
        const cap = new THREE.ConeGeometry(r * 0.84, h * 0.48, 5);
        cap.scale(1.0, 0.65, 1.14);
        dummy.position.set(dx * dist, tier.y - dropY + r * 0.28, dz * dist);
        dummy.rotation.set(0, -ang + Math.PI / 2, 0);
        dummy.rotateX(0.24 + tier.droop * 0.35);
        dummy.updateMatrix();
        cap.applyMatrix4(dummy.matrix);
        snowParts.push(cap);
      }
    }
  });

  // 3) 꼭대기 수관 + 적설 모자
  const crown = new THREE.ConeGeometry(0.62, 1.75, 6);
  crown.translate(0.06, 6.45, 0);
  foliageParts.push(crown);

  const crownSnow = new THREE.ConeGeometry(0.48, 0.95, 6);
  crownSnow.translate(0.06, 6.92, 0);
  snowParts.push(crownSnow);

  return {
    trunkGeo: mergeBufferGeometries(trunkParts),
    foliageGeo: mergeBufferGeometries(foliageParts),
    snowGeo: mergeBufferGeometries(snowParts),
  };
}

// === 서리 암벽 노두 지오메트리 (절벽 바위 + 상단 적설) ===
function createFrostCliffGeometries() {
  const rockParts = [];
  const snowParts = [];

  const mainRock = new THREE.DodecahedronGeometry(1.5, 0);
  mainRock.scale(1.35, 1.75, 1.15);
  mainRock.rotateY(0.4);
  mainRock.translate(0, 1.1, 0);
  rockParts.push(mainRock);

  const sideRock = new THREE.DodecahedronGeometry(0.95, 0);
  sideRock.scale(1.2, 1.1, 1.3);
  sideRock.translate(1.15, 0.65, 0.55);
  rockParts.push(sideRock);

  const topSnow = new THREE.DodecahedronGeometry(1.05, 0);
  topSnow.scale(1.25, 0.42, 1.05);
  topSnow.translate(0, 2.38, 0);
  snowParts.push(topSnow);

  return {
    rockGeo: mergeBufferGeometries(rockParts),
    snowGeo: mergeBufferGeometries(snowParts),
  };
}

// 1번 객차: 아늑한 실내 집 ('성소') 영역 상수 (넓고 막힘없는 출입구 x: -1.6..1.6)
export const CABIN_BOUNDS = {
  minX: -4.1,
  maxX: 4.1,
  minZ: -8.0,
  maxZ: 5.2,
  doorX: 0.0,
  doorZ: 5.2,
  doorHalfW: 1.6,
};

// 2번 객차 옥상 플랫폼 및 계단 영역 상수
export const ROOFTOP_BOUNDS = {
  minX: -3.25,
  maxX: 3.25,
  minZ: 8.0,
  maxZ: 16.0,
  y: 3.3,
};

export const STAIRS_BOUNDS = {
  minX: 2.7,
  maxX: 4.0,
  minZ: 6.0,
  maxZ: 8.4,
  lowY: 1.0,
  highY: 3.3,
};

// 시간대별 키프레임 (t: 0.0=밝은 낮, 0.35=황금 노을, 0.62=심야 설원 눈보라, 0.95=장밋빛 새벽)
const TOD_KEYS = [
  {
    t: 0.0,
    bg: new THREE.Color(0x8bb6d9),
    fog: new THREE.Color(0xb8d3e6),
    cabinFog: new THREE.Color(0xd6c2a8),
    fogDensity: 0.0078,
    hemiSky: new THREE.Color(0xffe9c7),
    hemiGnd: new THREE.Color(0x6b8299),
    hemiInt: 1.18,
    dirColor: new THREE.Color(0xffe4b8),
    dirInt: 1.65,
    dirPos: new THREE.Vector3(22, 34, -16),
    nightFactor: 0.0,
  },
  {
    t: 0.35,
    bg: new THREE.Color(0xd67c4a),
    fog: new THREE.Color(0xc97b55),
    cabinFog: new THREE.Color(0x6e432c),
    fogDensity: 0.0108,
    hemiSky: new THREE.Color(0xffb478),
    hemiGnd: new THREE.Color(0x4a3548),
    hemiInt: 0.98,
    dirColor: new THREE.Color(0xff9248),
    dirInt: 1.48,
    dirPos: new THREE.Vector3(-28, 12, -22),
    nightFactor: 0.42,
  },
  {
    t: 0.62,
    bg: new THREE.Color(0x0b1522),
    fog: new THREE.Color(0x112134),
    cabinFog: new THREE.Color(0x281c14),
    fogDensity: 0.0145,
    hemiSky: new THREE.Color(0x6b92bf),
    hemiGnd: new THREE.Color(0x182536),
    hemiInt: 0.85,
    dirColor: new THREE.Color(0xa8ccf2),
    dirInt: 1.32,
    dirPos: new THREE.Vector3(-18, 28, -10),
    nightFactor: 1.0,
  },
  {
    t: 0.95,
    bg: new THREE.Color(0xd48e82),
    fog: new THREE.Color(0xde9e8a),
    cabinFog: new THREE.Color(0x9e735c),
    fogDensity: 0.0096,
    hemiSky: new THREE.Color(0xffc9a8),
    hemiGnd: new THREE.Color(0x525d73),
    hemiInt: 1.04,
    dirColor: new THREE.Color(0xffb885),
    dirInt: 1.5,
    dirPos: new THREE.Vector3(28, 14, -20),
    nightFactor: 0.25,
  },
];

function wrap01(v) {
  return ((v % 1) + 1) % 1;
}

function sampleTimeOfDay(tRaw, out) {
  const t = wrap01(tRaw);
  let a = TOD_KEYS[TOD_KEYS.length - 1];
  let b = TOD_KEYS[0];
  let span = 1 - a.t + b.t;
  let local = t >= a.t ? (t - a.t) / span : (t + (1 - a.t)) / span;

  for (let i = 0; i < TOD_KEYS.length - 1; i++) {
    if (t >= TOD_KEYS[i].t && t <= TOD_KEYS[i + 1].t) {
      a = TOD_KEYS[i];
      b = TOD_KEYS[i + 1];
      span = b.t - a.t;
      local = span > 0 ? (t - a.t) / span : 0;
      break;
    }
  }

  // 부드러운 smoothstep 곡선
  const u = local * local * (3 - 2 * local);
  out.bg.lerpColors(a.bg, b.bg, u);
  out.fog.lerpColors(a.fog, b.fog, u);
  out.cabinFog.lerpColors(a.cabinFog, b.cabinFog, u);
  out.fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, u);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, u);
  out.hemiGnd.lerpColors(a.hemiGnd, b.hemiGnd, u);
  out.hemiInt = THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, u);
  out.dirColor.lerpColors(a.dirColor, b.dirColor, u);
  out.dirInt = THREE.MathUtils.lerp(a.dirInt, b.dirInt, u);
  out.dirPos.lerpVectors(a.dirPos, b.dirPos, u);
  out.nightFactor = THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, u);
}

export function createWorld(scene, tex) {
  // === 1. 하늘 · 안개 · 가성비 조명 (노트북 최적화: 실시간 빛 3개 유지) ===
  const cabinHemiSky = new THREE.Color(0xffd29e);
  const cabinHemiGnd = new THREE.Color(0x473020);

  scene.background = new THREE.Color(0x0b1522);
  scene.fog = new THREE.FogExp2(0x112134, 0.0145);

  const hemi = new THREE.HemisphereLight(0x6b92bf, 0x182536, 0.85);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xa8ccf2, 1.35);
  moonLight.position.set(-18, 28, -10);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 85;
  const sc = 30;
  moonLight.shadow.camera.left = -sc;
  moonLight.shadow.camera.right = sc;
  moonLight.shadow.camera.top = sc;
  moonLight.shadow.camera.bottom = -sc;
  moonLight.shadow.bias = -0.0008;
  scene.add(moonLight);

  // 따뜻한 1번 객실 난로/전구 포인트 라이트 (실내 전용 1개)
  const cabinLight = new THREE.PointLight(0xff9c42, 4.2, 16, 1.35);
  cabinLight.position.set(0, 2.75, -2.2);
  scene.add(cabinLight);

  // 초승달 + 달무리 (밤/황혼)
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-28, 34, -68);
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xe6f2ff, fog: false })
  );
  const moonCutMat = new THREE.MeshBasicMaterial({ color: 0x0b1522, fog: false });
  const moonCut = new THREE.Mesh(new THREE.CircleGeometry(2.85, 24), moonCutMat);
  moonCut.position.set(1.15, 0.55, 0.05);
  const moonGlow = makeGlowSprite(tex.glow, 0x7cb5f0, 22);
  moonGroup.add(moonDisc, moonCut, moonGlow);
  scene.add(moonGroup);

  // 태양 (낮/노을/새벽)
  const sunGroup = new THREE.Group();
  sunGroup.position.set(28, 36, -64);
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4, fog: false });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(3.9, 24), sunDiscMat);
  const sunGlow = makeGlowSprite(tex.glow, 0xffd58a, 32, 0.75);
  sunGroup.add(sunDisc, sunGlow);
  sunGroup.visible = false;
  scene.add(sunGroup);

  // === 2. 절차적 설원 협곡 지형 (2개 심리스 타일 스크롤 스트립 + 다층 상록수 + 서리 암벽) ===
  const snowTerrainMat = new THREE.MeshStandardMaterial({
    map: tex.snow,
    bumpMap: tex.snowBump || null,
    bumpScale: 0.28,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.06,
    color: 0xcbe0f4,
  });

  // 원경 지평선 하단 빈틈 방지용 얇은 설원 스커트 (2삼각형)
  const horizonSkirt = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 340),
    new THREE.MeshStandardMaterial({ color: 0x9bb8d4, roughness: 0.95 })
  );
  horizonSkirt.rotation.x = -Math.PI / 2;
  horizonSkirt.position.y = -0.18;
  scene.add(horizonSkirt);

  const terrainGeo = buildTerrainGeometry();
  const evergreenGeos = createEvergreenGeometries();
  const cliffGeos = createFrostCliffGeometries();

  const pineBarkMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.05,
    color: 0x5c422f,
    roughness: 0.92,
  });
  const pineLeafMat = new THREE.MeshStandardMaterial({
    color: 0x1c3442,
    roughness: 0.88,
    metalness: 0.04,
  });
  const pineSnowMat = new THREE.MeshStandardMaterial({
    map: tex.snow,
    bumpMap: tex.snowBump || null,
    bumpScale: 0.14,
    color: 0xd6e8f8,
    roughness: 0.8,
  });
  const cliffRockMat = new THREE.MeshStandardMaterial({
    color: 0x35475b,
    bumpMap: tex.rustBump || null,
    bumpScale: 0.12,
    roughness: 0.94,
    metalness: 0.08,
    flatShading: true,
  });

  // 스트립 내부에 나무·서리 암벽 InstancedMesh를 부착 (이동 시 행렬 재계산 0, 완벽 지형 밀착!)
  function createTerrainStrip(stripSeed, initialZ) {
    const strip = new THREE.Group();
    strip.position.z = initialZ;

    const mesh = new THREE.Mesh(terrainGeo, snowTerrainMat);
    mesh.receiveShadow = true;
    strip.add(mesh);

    // 1) 다층 가지 상록수 36그루 (3 드로우콜)
    const treeCount = 36;
    const trunkInst = new THREE.InstancedMesh(evergreenGeos.trunkGeo, pineBarkMat, treeCount);
    const foliageInst = new THREE.InstancedMesh(evergreenGeos.foliageGeo, pineLeafMat, treeCount);
    const snowInst = new THREE.InstancedMesh(evergreenGeos.snowGeo, pineSnowMat, treeCount);
    foliageInst.castShadow = false;
    foliageInst.receiveShadow = true;
    snowInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const s = stripSeed * 100 + i;
      const side = i % 2 === 0 ? -1 : 1;
      const r1 = seededRand(s * 13 + 3);
      const r2 = seededRand(s * 29 + 7);
      const r3 = seededRand(s * 43 + 11);
      const r4 = seededRand(s * 61 + 17);

      // 선로 회랑(|x| < 9.5) 피해서 협곡 능선에 자연스럽게 군락 배치
      const distX = 9.8 + Math.pow(r1, 0.85) * 44;
      const x = side * distX;
      const z = -TERRAIN_LEN * 0.5 + ((i + r2 * 0.82) / treeCount) * TERRAIN_LEN;
      const y = sampleTerrainHeight(x, z) - 0.14;
      const scVal = 0.78 + r3 * 0.82;

      dummy.position.set(x, y, z);
      dummy.rotation.set((r4 - 0.5) * 0.08, r2 * Math.PI * 2, (r3 - 0.5) * 0.08);
      dummy.scale.set(scVal * (0.92 + r4 * 0.16), scVal, scVal * (0.92 + r4 * 0.16));
      dummy.updateMatrix();

      trunkInst.setMatrixAt(i, dummy.matrix);
      foliageInst.setMatrixAt(i, dummy.matrix);
      snowInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    foliageInst.instanceMatrix.needsUpdate = true;
    snowInst.instanceMatrix.needsUpdate = true;
    strip.add(trunkInst, foliageInst, snowInst);

    // 2) 서리 암벽 노두 14개 (2 드로우콜)
    const cliffCount = 14;
    const cliffRockInst = new THREE.InstancedMesh(cliffGeos.rockGeo, cliffRockMat, cliffCount);
    const cliffSnowInst = new THREE.InstancedMesh(cliffGeos.snowGeo, pineSnowMat, cliffCount);
    cliffRockInst.receiveShadow = true;
    cliffSnowInst.receiveShadow = true;

    for (let i = 0; i < cliffCount; i++) {
      const s = stripSeed * 200 + i + 50;
      const side = i % 2 === 0 ? -1 : 1;
      const r1 = seededRand(s * 17 + 5);
      const r2 = seededRand(s * 37 + 9);
      const r3 = seededRand(s * 53 + 13);

      const x = side * (13.5 + r1 * 36);
      const z = -TERRAIN_LEN * 0.5 + ((i + r2 * 0.75) / cliffCount) * TERRAIN_LEN;
      const y = sampleTerrainHeight(x, z) - 0.35;
      const sx = 0.85 + r3 * 1.45;
      const sy = 0.75 + r1 * 1.55;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, r2 * Math.PI * 2, 0);
      dummy.scale.set(sx, sy, sx * (0.85 + r2 * 0.3));
      dummy.updateMatrix();

      cliffRockInst.setMatrixAt(i, dummy.matrix);
      cliffSnowInst.setMatrixAt(i, dummy.matrix);
    }
    cliffRockInst.instanceMatrix.needsUpdate = true;
    cliffSnowInst.instanceMatrix.needsUpdate = true;
    strip.add(cliffRockInst, cliffSnowInst);

    scene.add(strip);
    return strip;
  }

  const terrainStrips = [
    createTerrainStrip(1, -58),
    createTerrainStrip(2, 62),
  ];

  // 선로 자갈/철도 노반 + 강철 레일 2줄
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x5c6d7d,
    bumpMap: tex.rustBump || null,
    bumpScale: 0.03,
    metalness: 0.78,
    roughness: 0.34,
  });
  for (const rx of [-2.1, 2.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 220), railMat);
    rail.position.set(rx, 0.08, 0);
    scene.add(rail);
  }

  // 스크롤 침목
  const tieGeo = new THREE.BoxGeometry(5.2, 0.1, 0.36);
  const tieMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.06,
    roughness: 0.9,
    color: 0x6b5848,
  });
  const ties = [];
  for (let i = 0; i < 58; i++) {
    const t = new THREE.Mesh(tieGeo, tieMat);
    t.position.set(0, 0.04, -87 + i * 3);
    t.receiveShadow = true;
    scene.add(t);
    ties.push(t);
  }

  // 원경 알파인 설산 실루엣 (다중 봉우리 + 눈 덮인 능선)
  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x1a2d42,
    roughness: 0.98,
    flatShading: true,
  });
  const mountainSnowMat = new THREE.MeshStandardMaterial({
    color: 0x8fb0ce,
    roughness: 0.9,
    flatShading: true,
  });
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + seededRand(i * 11) * 0.16;
    const r = 84 + (i % 4) * 7;
    const h = 22 + (i % 5) * 6.5;
    const baseR = 18 + (i % 3) * 6;
    const mGroup = new THREE.Group();
    const peak = new THREE.Mesh(new THREE.ConeGeometry(baseR, h, 5), mountainMat);
    peak.position.y = h * 0.44;
    peak.rotation.y = i * 0.7;

    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(baseR * 0.46, h * 0.44, 5), mountainSnowMat);
    snowCap.position.y = h * 0.74;
    snowCap.rotation.y = i * 0.7;

    // 보조 봉우리
    const subH = h * 0.68;
    const subPeak = new THREE.Mesh(new THREE.ConeGeometry(baseR * 0.68, subH, 5), mountainMat);
    subPeak.position.set(baseR * 0.55, subH * 0.4, baseR * 0.18);
    subPeak.rotation.y = i * 1.1;

    mGroup.add(peak, snowCap, subPeak);
    mGroup.position.set(Math.cos(angle) * r, -1.5, Math.sin(angle) * r - 4);
    scene.add(mGroup);
  }

  // === 3. 대형 2칸 방주 기차 본체 ===
  const trainGroup = new THREE.Group();
  scene.add(trainGroup);

  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.055,
    roughness: 0.8,
    metalness: 0.08,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: tex.rustMetal,
    bumpMap: tex.rustBump || null,
    bumpScale: 0.065,
    roughness: 0.58,
    metalness: 0.52,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    map: tex.rustMetal,
    bumpMap: tex.rustBump || null,
    bumpScale: 0.075,
    color: 0x52606e,
    roughness: 0.52,
    metalness: 0.68,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.05,
    color: 0xbe8b5a,
    emissive: 0x2c1608,
    emissiveIntensity: 0.28,
    roughness: 0.72,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.06,
    color: 0x623f24,
    roughness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdca94e,
    metalness: 0.78,
    roughness: 0.26,
  });
  const frostRimMat = new THREE.MeshStandardMaterial({
    color: 0xdaf0ff,
    emissive: 0x3b5f80,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.1,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd58f,
    emissive: 0xff9e34,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.08,
  });

  // ------------------------------------------------------------------
  // 3-1. 기관차 (z = -16.0 .. -8.2)
  // ------------------------------------------------------------------
  const loco = new THREE.Group();
  const locoBase = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.15, 7.8), darkIronMat);
  locoBase.position.set(0, 0.72, -12.1);
  locoBase.castShadow = true;
  locoBase.receiveShadow = true;
  loco.add(locoBase);

  // 제설 배장기 (설국열차 전면 브레이커)
  const plow = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 4), darkIronMat);
  plow.rotation.x = -Math.PI / 2;
  plow.rotation.z = Math.PI / 4;
  plow.position.set(0, 0.95, -16.7);
  loco.add(plow);

  // 보일러 몸통 + 황동 보일러 밴드
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 5.4, 14), darkIronMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 2.85, -13.1);
  boiler.castShadow = true;
  loco.add(boiler);

  for (const bz of [-11.5, -13.1, -14.7]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.93, 0.055, 8, 18), brassMat);
    band.position.set(0, 2.85, bz);
    loco.add(band);
  }

  // 기관실 (운전석)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 2.4), ironMat);
  cab.position.set(0, 2.85, -9.4);
  cab.castShadow = true;
  loco.add(cab);

  // 굴뚝
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.8, 10), darkIronMat);
  chimney.position.set(0, 5.1, -14.4);
  loco.add(chimney);

  // 전조등 + 청백색 빛 원뿔
  const headlamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.32, 12),
    new THREE.MeshBasicMaterial({ color: 0xe6f8ff })
  );
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 3.25, -15.95);
  loco.add(headlamp);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x99dcff,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(5.2, 22, 16, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2 + 0.1;
  beam.position.set(0, 2.3, -26.8);
  loco.add(beam);

  const headGlow = makeGlowSprite(tex.glow, 0x9ce2ff, 4.6);
  headGlow.position.set(0, 3.25, -16.2);
  loco.add(headGlow);

  // 하부 화로 주황 불빛
  for (const sx of [-2.2, 2.2]) {
    const fg = makeGlowSprite(tex.glow, 0xff7b29, 3.4);
    fg.position.set(sx, 0.95, -11.0);
    loco.add(fg);
  }
  trainGroup.add(loco);

  // 기관차 굴뚝 연기 풀
  const smokePuffs = [];
  const smokeGeo = new THREE.SphereGeometry(0.62, 8, 6);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xaac4dd,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(smokeGeo, smokeMat.clone());
    p.position.set(0, 5.9 + i * 0.4, -14.4 + i * 1.1);
    p.userData = { age: i / 14 };
    scene.add(p);
    smokePuffs.push(p);
  }

  // ------------------------------------------------------------------
  // 3-2. 1번 객차: 아늑한 실내 성소 ('우리 집', x: -4.1..4.1, z: -8.0..5.2)
  // ------------------------------------------------------------------
  const cabinGroup = new THREE.Group();
  const windowGlows = [];

  // 1번 객차 바닥 섀시 + 바니시 원목 마루
  const car1Base = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.85, 13.4), darkIronMat);
  car1Base.position.set(0, 0.56, -1.4);
  car1Base.receiveShadow = true;
  car1Base.castShadow = true;
  trainGroup.add(car1Base);

  const cabinFloor = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.06, 13.2),
    new THREE.MeshStandardMaterial({
      map: tex.wood,
      bumpMap: tex.woodBump || null,
      bumpScale: 0.045,
      color: 0xc99664,
      emissive: 0x2c1608,
      emissiveIntensity: 0.22,
      roughness: 0.68,
    })
  );
  cabinFloor.position.set(0, 1.0, -1.4);
  cabinFloor.receiveShadow = true;
  cabinGroup.add(cabinFloor);

  // 난로 앞 플러시 러그 (다층 직조 테두리 + 금빛 포인트) + 중앙 복도 러그
  const rugCrimsonMat = new THREE.MeshStandardMaterial({ color: 0x872f28, roughness: 0.96 });
  const rugGoldMat = new THREE.MeshStandardMaterial({ color: 0xcf9446, roughness: 0.92 });
  const rugCenterMat = new THREE.MeshStandardMaterial({ color: 0x5d2422, roughness: 0.95 });

  const hearthRug = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.026, 2.35), rugCrimsonMat);
  hearthRug.position.set(0, 1.035, -5.55);
  hearthRug.receiveShadow = true;
  const hearthRugTrim = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.03, 1.98), rugGoldMat);
  hearthRugTrim.position.set(0, 1.038, -5.55);
  const hearthRugInner = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.033, 1.7), rugCenterMat);
  hearthRugInner.position.set(0, 1.04, -5.55);

  const runnerRug = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.024, 6.4), rugCrimsonMat);
  runnerRug.position.set(0, 1.032, 1.15);
  runnerRug.receiveShadow = true;
  const runnerTrim = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.027, 6.1), rugGoldMat);
  runnerTrim.position.set(0, 1.034, 1.15);
  const runnerInner = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.029, 5.85), rugCenterMat);
  runnerInner.position.set(0, 1.035, 1.15);
  cabinGroup.add(hearthRug, hearthRugTrim, hearthRugInner, runnerRug, runnerTrim, runnerInner);

  // 다중 격자 서리 테두리 발광 창문 생성 헬퍼
  function makePanedWindow(w, h, axis = 'z', glowDir = 1) {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(
      axis === 'z' ? new THREE.BoxGeometry(w, h, 0.06) : new THREE.BoxGeometry(0.06, h, w),
      windowGlassMat
    );
    g.add(glass);

    const frameThick = 0.09;
    const frameDepth = 0.26;
    const addBar = (bx, by, bz, sx, sy, sz, mat = trimWoodMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(bx, by, bz);
      g.add(m);
    };

    if (axis === 'z') {
      // 외곽 창틀
      addBar(0, h / 2, 0, w + frameThick, frameThick, frameDepth);
      addBar(0, -h / 2, 0, w + frameThick, frameThick, frameDepth);
      addBar(-w / 2, 0, 0, frameThick, h, frameDepth);
      addBar(w / 2, 0, 0, frameThick, h, frameDepth);
      // 3x2 다중 격자창살
      addBar(0, 0, 0, w, 0.045, 0.14);
      addBar(-w / 6, 0, 0, 0.045, h, 0.14);
      addBar(w / 6, 0, 0, 0.045, h, 0.14);
      // 창문 서리 테두리 + 하단 눈 쌓인 창턱
      addBar(0, -h / 2 + 0.06, 0.05 * glowDir, w - 0.08, 0.07, 0.05, frostRimMat);
      addBar(0, -h / 2 - 0.05, 0.14 * glowDir, w + 0.18, 0.06, 0.16, pineSnowMat);
    } else {
      addBar(0, h / 2, 0, frameDepth, frameThick, w + frameThick);
      addBar(0, -h / 2, 0, frameDepth, frameThick, w + frameThick);
      addBar(0, 0, -w / 2, frameDepth, h, frameThick);
      addBar(0, 0, w / 2, frameDepth, h, frameThick);
      addBar(0, 0, 0, 0.14, 0.045, w);
      addBar(0, 0, -w / 6, 0.14, h, 0.045);
      addBar(0, 0, w / 6, 0.14, h, 0.045);
      addBar(0.05 * glowDir, -h / 2 + 0.06, 0, 0.05, 0.07, w - 0.08, frostRimMat);
      addBar(0.14 * glowDir, -h / 2 - 0.05, 0, 0.16, 0.06, w + 0.18, pineSnowMat);
    }

    const gl = makeGlowSprite(tex.glow, 0xffa84c, Math.max(w, h) * 1.55, 0.5);
    if (axis === 'z') gl.position.set(0, 0, 0.25 * glowDir);
    else gl.position.set(0.25 * glowDir, 0, 0);
    g.add(gl);
    windowGlows.push(gl);
    return g;
  }

  // 따뜻한 황동·주철 벽걸이 랜턴 브라켓 헬퍼
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffa634,
    emissiveIntensity: 2.2,
    toneMapped: false,
    roughness: 0.2,
  });
  function makeWallSconce(x, y, z, dirX, dirZ) {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), darkIronMat);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), darkIronMat);
    arm.position.set(dirX * 0.12, 0.08, dirZ * 0.12);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.1, 8), brassMat);
    cap.position.set(dirX * 0.2, 0.04, dirZ * 0.2);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.18, 8), lanternGlassMat);
    bulb.position.set(dirX * 0.2, -0.09, dirZ * 0.2);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.05, 8), brassMat);
    base.position.set(dirX * 0.2, -0.2, dirZ * 0.2);
    const gl = makeGlowSprite(tex.glow, 0xffad42, 1.85, 0.68);
    gl.position.set(dirX * 0.2, -0.08, dirZ * 0.2);
    sg.add(bracket, arm, cap, bulb, base, gl);
    windowGlows.push(gl);
    return sg;
  }

  // 벽체 (높이 2.8m: y = 1.0 .. 3.8 — 1인칭 시점에서 천장이 넉넉하고 아늑함!)
  const wallH = 2.8;
  const wallY = 1.0 + wallH / 2;

  // 1) 앞쪽 벽 (z = -8.0, x = -4.1 .. 4.1)
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(8.36, wallH, 0.18), warmWoodMat);
  frontWall.position.set(0, wallY, -8.0);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  cabinGroup.add(frontWall);

  // 2) 좌우 측벽 (x = ±4.1, z = -8.0 .. 5.2) + 다중 격자 서리 창문 각 3개
  function buildSideWall(xPos, sideSign) {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 13.36), warmWoodMat);
    lower.position.set(xPos, 1.475, -1.4);
    lower.receiveShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.75, 13.36), warmWoodMat);
    upper.position.set(xPos, 3.425, -1.4);
    cabinGroup.add(lower, upper);

    // 창문 사이 기둥들
    const pillarSpecs = [
      [-6.9, 2.2],
      [-3.55, 1.7],
      [0.35, 1.7],
      [4.0, 2.4],
    ];
    for (const [pz, pLen] of pillarSpecs) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, pLen), warmWoodMat);
      p.position.set(xPos, 2.5, pz);
      cabinGroup.add(p);
    }

    // 따뜻한 다중 격자 창문 3개
    for (const wz of [-5.1, -1.6, 2.0]) {
      const win = makePanedWindow(1.6, 1.08, 'x', sideSign);
      win.position.set(xPos, 2.5, wz);
      cabinGroup.add(win);
    }
  }
  buildSideWall(-4.1, -1);
  buildSideWall(4.1, 1);

  // 노출 원목 구조 보 & 수직 필라스터 & 사선 까치발 + 실내 벽등
  for (const bz of [-7.75, -3.55, 0.35, 4.85]) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(8.05, 0.18, 0.18), trimWoodMat);
    rafter.position.set(0, 3.66, bz);
    cabinGroup.add(rafter);

    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.74, 0.18), trimWoodMat);
      post.position.set(sx * 3.96, 2.38, bz);
      cabinGroup.add(post);

      // 대각선 목재 까치발 브레이스
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.12), trimWoodMat);
      brace.position.set(sx * 3.7, 3.38, bz);
      brace.rotation.z = sx * 0.78;
      cabinGroup.add(brace);
    }
  }

  // 실내 벽걸이 랜턴 스콘스 4개
  for (const sz of [-3.55, 0.35]) {
    cabinGroup.add(makeWallSconce(-3.9, 2.55, sz, 1, 0));
    cabinGroup.add(makeWallSconce(3.9, 2.55, sz, -1, 0));
  }

  // 3) 뒤쪽 벽 (z = 5.2) + 넓고 막힘없는 양문형 출입구 (x = -1.6 .. 1.6) + 좌우 창문
  for (const sideSign of [-1, 1]) {
    const cx = sideSign * 2.85; // 폭 2.5 (1.6 .. 4.1)
    const rLow = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.95, 0.18), warmWoodMat);
    rLow.position.set(cx, 1.475, 5.2);
    const rUp = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.75, 0.18), warmWoodMat);
    rUp.position.set(cx, 3.425, 5.2);
    const rIn = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.1, 0.18), warmWoodMat);
    rIn.position.set(sideSign * 1.88, 2.5, 5.2);
    const rOut = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.1, 0.18), warmWoodMat);
    rOut.position.set(sideSign * 3.82, 2.5, 5.2);
    const rWin = makePanedWindow(1.36, 1.08, 'z', 1);
    rWin.position.set(cx, 2.5, 5.2);
    cabinGroup.add(rLow, rUp, rIn, rOut, rWin);
  }

  // 넓은 양문형 출입구 상단 인방 + 문틀 (x: -1.6..1.6, z = 5.2)
  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 0.24), trimWoodMat);
  doorLintel.position.set(0, 3.575, 5.2);
  const doorPostL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.24), trimWoodMat);
  doorPostL.position.set(-1.62, 2.2, 5.2);
  const doorPostR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.24), trimWoodMat);
  doorPostR.position.set(1.62, 2.2, 5.2);
  const doorSill = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.05, 0.36), trimWoodMat);
  doorSill.position.set(0, 1.03, 5.2);
  cabinGroup.add(doorLintel, doorPostL, doorPostR, doorSill);

  // 현관 양옆 따뜻한 랜턴 스콘스
  cabinGroup.add(makeWallSconce(-1.82, 2.95, 5.3, 0, 1));
  cabinGroup.add(makeWallSconce(1.82, 2.95, 5.3, 0, 1));

  // 양문형 자동 출입문 (근접 시 좌우로 부드럽게 활짝 열림 — 3.2m 완전 개방!)
  const doorPivotL = new THREE.Group();
  doorPivotL.position.set(-1.58, 1.04, 5.2);
  const doorPanelL = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.28, 0.1), trimWoodMat);
  doorPanelL.position.set(0.78, 1.14, 0);
  const doorGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.86, 0.12), windowGlassMat);
  doorGlassL.position.set(0.78, 1.56, 0);
  const doorKnobL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  doorKnobL.position.set(1.4, 1.05, 0.08);
  doorPivotL.add(doorPanelL, doorGlassL, doorKnobL);

  const doorPivotR = new THREE.Group();
  doorPivotR.position.set(1.58, 1.04, 5.2);
  const doorPanelR = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.28, 0.1), trimWoodMat);
  doorPanelR.position.set(-0.78, 1.14, 0);
  const doorGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.86, 0.12), windowGlassMat);
  doorGlassR.position.set(-0.78, 1.56, 0);
  const doorKnobR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  doorKnobR.position.set(-1.4, 1.05, 0.08);
  doorPivotR.add(doorPanelR, doorGlassR, doorKnobR);
  cabinGroup.add(doorPivotL, doorPivotR);

  // 주철 벽난로 난로 + 황동 밴드 + 열린 화실 + stoveWorldPos (vfx3d.createStoveFire 연동)
  const stoveHearth = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.12, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.92 })
  );
  stoveHearth.position.set(0, 1.06, -7.15);
  stoveHearth.receiveShadow = true;

  const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 1.16, 12), darkIronMat);
  stove.position.set(0, 1.66, -7.2);
  stove.castShadow = true;
  const stoveTop = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.58, 0.12, 12), darkIronMat);
  stoveTop.position.set(0, 2.26, -7.2);
  const stoveRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.032, 8, 16), brassMat);
  stoveRing.rotation.x = Math.PI / 2;
  stoveRing.position.set(0, 2.02, -7.2);

  // 화실 내부 발광 숯불 + 주철 격자
  const stoveFire = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.38, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff6a14,
      emissiveIntensity: 2.2,
      toneMapped: false,
    })
  );
  stoveFire.position.set(0, 1.54, -6.73);
  for (const gx of [-0.14, 0, 0.14]) {
    const grateBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.36, 0.03), darkIronMat);
    grateBar.position.set(gx, 1.54, -6.64);
    cabinGroup.add(grateBar);
  }

  const stoveGlow = makeGlowSprite(tex.glow, 0xff8c2b, 3.6, 0.88);
  stoveGlow.position.set(0, 1.65, -6.55);
  const stovePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 2.65, 10), darkIronMat);
  stovePipe.position.set(0, 3.55, -7.2);
  const stovePipeCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 10), darkIronMat);
  stovePipeCap.position.set(0, 4.9, -7.2);
  cabinGroup.add(stoveHearth, stove, stoveTop, stoveRing, stoveFire, stoveGlow, stovePipe, stovePipeCap);

  // vfx3d.createStoveFire가 셰이더 화염을 정확히 부착할 수 있는 난로 화실 월드 좌표
  const stoveWorldPos = new THREE.Vector3(0, 1.54, -6.72);

  // 이층 침대 2세트 (왼쪽 벽 x = -3.35)
  const bedMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.04,
    color: 0x735b43,
    roughness: 0.88,
  });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x4b6b5c, roughness: 0.9 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xeee0c9, roughness: 0.92 });
  for (const bz of [-5.8, -2.5]) {
    for (const by of [1.45, 2.3]) {
      const bunk = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 2.15), bedMat);
      bunk.position.set(-3.35, by, bz);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 1.48), blanketMat);
      blanket.position.set(-3.35, by + 0.1, bz + 0.2);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.13, 0.38), pillowMat);
      pillow.position.set(-3.35, by + 0.12, bz - 0.72);
      cabinGroup.add(bunk, blanket, pillow);
    }
    for (const [px, pz] of [
      [-3.88, bz - 1.02],
      [-2.82, bz - 1.02],
      [-3.88, bz + 1.02],
      [-2.82, bz + 1.02],
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.95, 0.08), trimWoodMat);
      post.position.set(px, 1.98, pz);
      cabinGroup.add(post);
    }
  }

  // 무기 강화 작업대 + 황동 스탠드 (오른쪽 벽 x = 3.35, z = -3.8)
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.84, 2.3), warmWoodMat);
  bench.position.set(3.4, 1.42, -3.8);
  bench.castShadow = true;
  const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.13, 0.45, 8), brassMat);
  lampStand.position.set(3.35, 2.06, -3.8);
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lanternGlassMat);
  lampBulb.position.set(3.32, 2.32, -3.8);
  const lampGlow = makeGlowSprite(tex.glow, 0xffc366, 2.0, 0.78);
  lampGlow.position.copy(lampBulb.position);
  cabinGroup.add(bench, lampStand, lampBulb, lampGlow);

  // 따뜻한 알전구 줄 (실내 천장 들보 3줄)
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe6a6 });
  for (const beamZ of [-5.8, -1.6, 2.6]) {
    const beamBar = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.12, 0.12), trimWoodMat);
    beamBar.position.set(0, 3.68, beamZ);
    cabinGroup.add(beamBar);
    for (let i = 0; i < 7; i++) {
      const bx = -3.3 + i * 1.1;
      const by = 3.56 - Math.sin((i / 6) * Math.PI) * 0.22;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), bulbMat);
      b.position.set(bx, by, beamZ);
      const bg = makeGlowSprite(tex.glow, 0xffb854, 1.05, 0.65);
      bg.position.copy(b.position);
      cabinGroup.add(b, bg);
    }
  }

  // 1번 객실 아늑한 지붕 (y = 3.8, 1인칭 고정이므로 항상 닫혀서 포근한 실내 유지)
  const roofGroup = new THREE.Group();
  const roofWoodMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.06,
    color: 0x4f3624,
    roughness: 0.86,
  });
  const roofSnowMat = new THREE.MeshStandardMaterial({
    map: tex.snow,
    bumpMap: tex.snowBump || null,
    bumpScale: 0.18,
    color: 0xcbe0f2,
    roughness: 0.82,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    bumpMap: tex.woodBump || null,
    bumpScale: 0.04,
    color: 0x8f623d,
    emissive: 0x261408,
    emissiveIntensity: 0.24,
    roughness: 0.85,
  });

  const ceilingFlat = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.1, 13.2), ceilingMat);
  ceilingFlat.position.set(0, 3.8, -1.4);
  const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 13.6), roofWoodMat);
  roofSlopeL.position.set(-2.15, 4.18, -1.4);
  roofSlopeL.rotation.z = 0.2;
  roofSlopeL.castShadow = true;
  const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 13.6), roofWoodMat);
  roofSlopeR.position.set(2.15, 4.18, -1.4);
  roofSlopeR.rotation.z = -0.2;
  roofSlopeR.castShadow = true;
  const roofSnowL = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.1, 13.4), roofSnowMat);
  roofSnowL.position.set(-2.18, 4.3, -1.4);
  roofSnowL.rotation.z = 0.2;
  const roofSnowR = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.1, 13.4), roofSnowMat);
  roofSnowR.position.set(2.18, 4.3, -1.4);
  roofSnowR.rotation.z = -0.2;
  const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 13.7), roofWoodMat);
  roofRidge.position.set(0, 4.55, -1.4);

  roofGroup.add(ceilingFlat, roofSlopeL, roofSlopeR, roofSnowL, roofSnowR, roofRidge);
  cabinGroup.add(roofGroup);
  trainGroup.add(cabinGroup);

  // ------------------------------------------------------------------
  // 3-3. 철제 연결 브리지 (z: 5.2 .. 5.8)
  // ------------------------------------------------------------------
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.2, 0.8), darkIronMat);
  bridge.position.set(0, 0.92, 5.5);
  bridge.receiveShadow = true;
  trainGroup.add(bridge);

  // ------------------------------------------------------------------
  // 3-4. 2번 객차: 넓은 오픈 전투 갑판 + 철제 트러스 계단 + 옥상 전망대
  //      (x: -4.1..4.1, z: 5.8..19.6, floor y = 1.0)
  // ------------------------------------------------------------------
  const car2Group = new THREE.Group();

  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.85, 13.8), woodMat);
  deck2.position.set(0, 0.58, 12.7);
  deck2.receiveShadow = true;
  deck2.castShadow = true;
  const chassis2 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 13.4), darkIronMat);
  chassis2.position.set(0, 0.25, 12.7);
  car2Group.add(deck2, chassis2);

  // 리벳 강철 오픈 프레임 가드레일 헬퍼 (1인칭 전투 시 시야 확보!)
  function addRivetedGuardrail(parent, x1, z1, x2, z2, baseY, height = 0.82, posts = 4) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const angle = Math.atan2(dx, dz);

    const rg = new THREE.Group();
    rg.position.set(midX, baseY, midZ);
    rg.rotation.y = angle;

    // 상단 핸드레일 + 중단 횡대 + 하단 리벳 킥플레이트
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, len), darkIronMat);
    topBar.position.y = height;
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, len), ironMat);
    midBar.position.y = height * 0.55;
    const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, len), ironMat);
    kickPlate.position.y = 0.11;
    rg.add(topBar, midBar, kickPlate);

    for (let i = 0; i <= posts; i++) {
      const pz = -len * 0.5 + (i / posts) * len;
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, height, 0.1), darkIronMat);
      st.position.set(0, height * 0.5, pz);
      st.castShadow = true;
      rg.add(st);
    }
    parent.add(rg);
  }

  // 뒤쪽 리벳 강철 방호 난간 (z = 19.52)
  addRivetedGuardrail(car2Group, -4.05, 19.52, 4.05, 19.52, 1.0, 0.92, 5);

  // 낮은 엄폐 상자 / 철제 배리어 (전투 시 엄폐 및 점프 활용, 시야 방해 최소화)
  const coverSpecs = [
    { x: -2.4, z: 8.6, w: 1.35, h: 0.84, d: 1.15, mat: warmWoodMat, ry: 0.08 },
    { x: -2.2, z: 17.6, w: 1.4, h: 0.88, d: 1.25, mat: warmWoodMat, ry: -0.1 },
    { x: -1.9, z: 17.65, w: 0.88, h: 0.64, d: 0.88, mat: ironMat, ry: 0.28, yOff: 0.8 },
    { x: 0.4, z: 17.9, w: 2.2, h: 0.82, d: 0.42, mat: darkIronMat, ry: 0 },
    { x: 2.2, z: 17.5, w: 1.2, h: 0.8, d: 1.1, mat: warmWoodMat, ry: 0.14 },
  ];
  for (const c of coverSpecs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), c.mat);
    m.position.set(c.x, 1.0 + c.h / 2 + (c.yOff || 0), c.z);
    m.rotation.y = c.ry || 0;
    m.castShadow = true;
    m.receiveShadow = true;
    car2Group.add(m);
  }

  // 걸어 올라갈 수 있는 2번 객차 옥상 전망대 플랫폼 (y = 3.3, x: -3.25..3.25, z: 8.0..16.0)
  const rooftopDeck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 8.0), darkIronMat);
  rooftopDeck.position.set(0, ROOFTOP_BOUNDS.y - 0.11, 12.0);
  rooftopDeck.castShadow = true;
  rooftopDeck.receiveShadow = true;
  car2Group.add(rooftopDeck);

  // 옥상 나무 발판
  const rooftopPlanks = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.04, 7.6), woodMat);
  rooftopPlanks.position.set(0, ROOFTOP_BOUNDS.y + 0.01, 12.0);
  rooftopPlanks.receiveShadow = true;
  car2Group.add(rooftopPlanks);

  // 옥상 지지 리벳 강철 기둥 6개 + 상단 코너 거셋
  for (const px of [-3.06, 3.06]) {
    for (const pz of [8.25, 12.0, 15.75]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.25, 0.18), darkIronMat);
      col.position.set(px, 2.12, pz);
      col.castShadow = true;
      car2Group.add(col);
    }
  }

  // 옥상 리벳 강철 오픈 가드레일 (오른쪽 계단 상단 입구 z=8.0..9.2는 열어둠!)
  addRivetedGuardrail(car2Group, -3.18, 8.07, -3.18, 15.93, ROOFTOP_BOUNDS.y, 0.72, 4);
  addRivetedGuardrail(car2Group, 3.18, 9.55, 3.18, 15.93, ROOFTOP_BOUNDS.y, 0.72, 3);
  addRivetedGuardrail(car2Group, -3.18, 8.07, 3.18, 8.07, ROOFTOP_BOUNDS.y, 0.72, 4);
  addRivetedGuardrail(car2Group, -3.18, 15.93, 3.18, 15.93, ROOFTOP_BOUNDS.y, 0.72, 4);

  // 오른쪽 철제 트러스 계단 (x: 2.7..4.0, z: 6.0 -> 8.4, y: 1.0 -> 3.3) + 상단 랜딩 (z: 8.4..9.2)
  const stepCount = 9;
  const stepW = 1.25;
  const stairX = 3.35;
  const stairNoseMat = new THREE.MeshStandardMaterial({
    color: 0xffc666,
    emissive: 0xff8c1a,
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });
  for (let i = 0; i < stepCount; i++) {
    const frac = (i + 0.5) / stepCount;
    const sy = STAIRS_BOUNDS.lowY + frac * (STAIRS_BOUNDS.highY - STAIRS_BOUNDS.lowY);
    const sz = STAIRS_BOUNDS.minZ + frac * (STAIRS_BOUNDS.maxZ - STAIRS_BOUNDS.minZ);
    const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.1, 0.34), ironMat);
    step.position.set(stairX, sy - 0.05, sz);
    step.castShadow = true;
    step.receiveShadow = true;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(stepW - 0.08, 0.025, 0.045), stairNoseMat);
    nose.position.set(stairX, sy + 0.006, sz - 0.15);
    car2Group.add(step, nose);
  }

  // 계단 양측 강철 스트링거 + 트러스 수직/사선 버팀대 + 외측 핸드레일 + 상단 랜딩
  const stairSlope = -Math.atan2(2.3, 2.4);
  for (const sx of [2.74, 3.96]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 3.45), darkIronMat);
    stringer.position.set(sx, 2.1, 7.2);
    stringer.rotation.x = stairSlope;
    car2Group.add(stringer);
  }
  // 외측 경사 핸드레일 + 지지 포스트
  const outerHandrail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.45), darkIronMat);
  outerHandrail.position.set(3.96, 2.86, 7.2);
  outerHandrail.rotation.x = stairSlope;
  car2Group.add(outerHandrail);
  for (const [pz, py] of [
    [6.1, 1.45],
    [7.2, 2.48],
    [8.35, 3.55],
  ]) {
    const railPost = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.82, 0.07), darkIronMat);
    railPost.position.set(3.96, py, pz);
    car2Group.add(railPost);
  }
  // 계단 하부 철제 트러스 지주
  const trussCol = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 0.14), darkIronMat);
  trussCol.position.set(3.92, 2.08, 8.45);
  const trussDiag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.65, 0.09), ironMat);
  trussDiag.position.set(3.92, 1.75, 7.82);
  trussDiag.rotation.x = 0.65;
  car2Group.add(trussCol, trussDiag);

  const stairLanding = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.18, 0.98), darkIronMat);
  stairLanding.position.set(3.35, ROOFTOP_BOUNDS.y - 0.09, 8.75);
  stairLanding.receiveShadow = true;
  car2Group.add(stairLanding);

  trainGroup.add(car2Group);

  // ------------------------------------------------------------------
  // 3-5. 수리 가능한 바깥쪽 바리케이드 6개 (1번 객차 좌우 2개 + 2번 객차 좌우 4개)
  // ------------------------------------------------------------------
  const barricades = [];
  const barSpecs = [
    { id: 'C1L', x: -4.22, z: -1.4, side: -1, len: 5.4 },
    { id: 'C1R', x: 4.22, z: -1.4, side: 1, len: 5.4 },
    { id: 'C2LF', x: -4.22, z: 9.0, side: -1, len: 4.6 },
    { id: 'C2LR', x: -4.22, z: 16.4, side: -1, len: 4.6 },
    { id: 'C2RF', x: 4.22, z: 8.6, side: 1, len: 4.2 },
    { id: 'C2RR', x: 4.22, z: 16.8, side: 1, len: 4.4 },
  ];
  const spikeGeo = new THREE.ConeGeometry(0.08, 0.36, 5);
  for (const s of barSpecs) {
    const g = new THREE.Group();
    g.position.set(s.x, 1.0, s.z);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, s.len), ironMat.clone());
    plate.position.y = 0.55;
    plate.castShadow = true;
    g.add(plate);
    for (let k = -2; k <= 2; k++) {
      const sp = new THREE.Mesh(spikeGeo, darkIronMat);
      sp.position.set(s.side * 0.08, 1.22, k * (s.len * 0.19));
      sp.rotation.z = -s.side * 0.35;
      g.add(sp);
    }
    trainGroup.add(g);
    barricades.push({
      id: s.id,
      group: g,
      plate,
      side: s.side,
      x: s.x,
      z: s.z,
      hp: 100,
      maxHp: 100,
    });
  }

  // 모서리 발광 앰버 전기 코일 기둥 6개 (Bloom 대응 고발광 에미시브 + 세라믹 절연 링 + 보호 케이지)
  const coilCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xff8a18,
    emissiveIntensity: 2.8,
    toneMapped: false,
    roughness: 0.25,
    metalness: 0.1,
  });
  const insulatorMat = new THREE.MeshStandardMaterial({
    color: 0x3b4856,
    roughness: 0.4,
    metalness: 0.5,
  });
  const coilPositions = [
    [-4.15, -7.8],
    [4.15, -7.8],
    [-4.15, 5.1],
    [4.15, 5.1],
    [-4.15, 19.3],
    [4.15, 19.3],
  ];
  const coilGlows = [];
  for (const [cx, cz] of coilPositions) {
    const pylon = new THREE.Group();
    pylon.position.set(cx, 1.0, cz);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.15, 8), darkIronMat);
    ped.position.y = 0.58;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.72, 10), coilCoreMat);
    core.position.y = 1.48;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.18, 8), darkIronMat);
    cap.position.y = 1.92;
    pylon.add(ped, core, cap);

    // 3단 절연 코일 링
    for (const ry of [1.26, 1.48, 1.7]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 6, 12), insulatorMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      pylon.add(ring);
    }

    const gl = makeGlowSprite(tex.glow, 0xff9a2e, 2.35);
    gl.position.set(0, 1.5, 0);
    pylon.add(gl);
    trainGroup.add(pylon);
    coilGlows.push(gl);
  }

  // ------------------------------------------------------------------
  // 3-6. 자동 포탑 2대 (전방 우측 옥상 코너 + 후방 좌측 갑판 코너)
  // ------------------------------------------------------------------
  function buildTurret(id, x, y, z) {
    const base = new THREE.Group();
    base.position.set(x, y, z);
    const tStand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.5, 8), darkIronMat);
    const head = new THREE.Group();
    head.position.y = 0.35;
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.65), ironMat);
    const tBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 8), darkIronMat);
    tBarrel.rotation.x = Math.PI / 2;
    tBarrel.position.z = 0.55;
    const tEye = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x6ef3ff })
    );
    tEye.position.set(0, 0.16, 0.28);
    head.add(tBody, tBarrel, tEye);
    base.add(tStand, head);
    trainGroup.add(base);
    return {
      id,
      base,
      head,
      worldPos: new THREE.Vector3(x, y + 0.35, z),
      cooldown: 0,
    };
  }

  const turrets = [
    buildTurret('FR', 2.8, ROOFTOP_BOUNDS.y + 0.25, 8.45),
    buildTurret('RL', -3.55, 2.05, 18.85),
  ];
  const turretHead = turrets[0].head;
  const turretWorldPos = turrets[0].worldPos;

  // === 4. 얼음 호수 폐역 보스전/정차 광장 ===
  const stationGroup = new THREE.Group();
  stationGroup.visible = false;
  const plazaFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(18.5, 19.2, 0.18, 28),
    new THREE.MeshStandardMaterial({
      map: tex.snow,
      bumpMap: tex.snowBump || null,
      bumpScale: 0.14,
      color: 0x9bb7d1,
      roughness: 0.72,
      metalness: 0.12,
    })
  );
  plazaFloor.position.set(14.5, 0.06, 12.6);
  plazaFloor.receiveShadow = true;
  stationGroup.add(plazaFloor);

  // 2번 객차 오른쪽 중앙 → 광장 하차 경사로 (x: 4.1..7.2, z: 10.8..14.4)
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 3.6), ironMat);
  ramp.position.set(5.65, 0.54, 12.6);
  ramp.rotation.z = -0.28;
  ramp.receiveShadow = true;
  stationGroup.add(ramp);

  // 폐역 가로등 기둥 4개
  const lampCoords = [
    [8.5, 0],
    [25, 2],
    [25, 23],
    [8.5, 25],
  ];
  for (const [lx, lz] of lampCoords) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.4, 8), darkIronMat);
    pole.position.set(lx, 2.2, lz);
    const lGlow = makeGlowSprite(tex.glow, 0xffb357, 3.8);
    lGlow.position.set(lx, 4.4, lz);
    stationGroup.add(pole, lGlow);
  }
  scene.add(stationGroup);

  // === 5. 내리는 눈보라 입자 (가성비 Points) ===
  const snowCount = 520;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 52;
    snowPos[i * 3 + 1] = Math.random() * 20;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 56 + 4;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMatPoints = new THREE.PointsMaterial({
    color: 0xdcf0ff,
    size: 0.16,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMatPoints);
  scene.add(snowPoints);

  // === 상태 및 헬퍼 ===
  const state = {
    speed: 14,
    targetSpeed: 14,
    bossMode: false,
    isDay: false,
    timeOfDay: 0.65,
    targetTimeOfDay: 0.65,
    carCount: 2,
    insideCabin: false,
    doorOpen: false,
    roofOpacity: 1,
    time: 0,
    turretCooldown: 0,
  };

  let insideBlend = 0;
  let doorAngle = 0;

  function isInsideCabin(x, z) {
    return (
      x >= CABIN_BOUNDS.minX &&
      x <= CABIN_BOUNDS.maxX &&
      z >= CABIN_BOUNDS.minZ &&
      z <= CABIN_BOUNDS.maxZ
    );
  }

  function isNearDoorway(x, z) {
    const dx = x - CABIN_BOUNDS.doorX;
    const dz = z - CABIN_BOUNDS.doorZ;
    return Math.abs(dx) < 2.35 && Math.abs(dz) < 2.65;
  }

  function setTimeOfDay(t) {
    const norm = wrap01(Number.isFinite(t) ? t : 0.65);
    state.targetTimeOfDay = norm;
    state.isDay = norm < 0.42 || norm > 0.88;
  }

  function setDayMode(isDay) {
    state.isDay = !!isDay;
    setTimeOfDay(state.isDay ? 0.08 : 0.65);
    if (state.isDay) {
      state.targetSpeed = 0;
      stationGroup.visible = true;
    } else {
      state.targetSpeed = state.bossMode ? 0 : 14;
      stationGroup.visible = state.bossMode;
    }
  }

  function setBossMode(on) {
    state.bossMode = !!on;
    if (on) {
      state.targetSpeed = 0;
      stationGroup.visible = true;
    } else {
      state.targetSpeed = state.isDay ? 0 : 14;
      stationGroup.visible = state.isDay;
    }
  }

  function setCarCount(n) {
    // 2칸 기차가 기본값이지만 호환성을 위해 유지
    state.carCount = Math.max(2, Math.min(2, Math.floor(n || 2)));
    car2Group.visible = true;
  }

  function resetBarricades() {
    for (const b of barricades) {
      b.hp = b.maxHp;
      b.plate.rotation.z = 0;
      b.plate.material.color.setHex(0xffffff);
    }
  }

  // 플레이어 위치(x, z, curY)에 따른 바닥 높이 계산
  // Car 1 (1.0) · 연결 브리지 (1.0) · Car 2 데크 (1.0) · 계단 (1.0 -> 3.3) · 옥상 (3.3) · 광장 경사로 (1.0 -> 0.15) · 광장 (0.15)
  function getGroundY(x, z, curY = 1.0) {
    // 1) Car 2 오른쪽 계단 (x: 2.7..4.0, z: 6.0..8.4)
    if (
      x >= STAIRS_BOUNDS.minX &&
      x <= STAIRS_BOUNDS.maxX &&
      z >= STAIRS_BOUNDS.minZ &&
      z <= STAIRS_BOUNDS.maxZ
    ) {
      const frac = THREE.MathUtils.clamp(
        (z - STAIRS_BOUNDS.minZ) / (STAIRS_BOUNDS.maxZ - STAIRS_BOUNDS.minZ),
        0,
        1
      );
      return STAIRS_BOUNDS.lowY + frac * (STAIRS_BOUNDS.highY - STAIRS_BOUNDS.lowY);
    }

    // 2) 계단 상단 랜딩 (x: 2.7..4.0, z: 8.4..9.25)
    if (x >= STAIRS_BOUNDS.minX && x <= STAIRS_BOUNDS.maxX && z > STAIRS_BOUNDS.maxZ && z <= 9.25) {
      if (curY >= 2.2) return ROOFTOP_BOUNDS.y;
    }

    // 3) Car 2 옥상 플랫폼 (curY가 충분히 높을 때만 옥상 위, 아래로 지나가면 1.0)
    if (
      x >= ROOFTOP_BOUNDS.minX &&
      x <= ROOFTOP_BOUNDS.maxX &&
      z >= ROOFTOP_BOUNDS.minZ &&
      z <= ROOFTOP_BOUNDS.maxZ
    ) {
      if (curY >= 2.45) return ROOFTOP_BOUNDS.y;
      return 1.0;
    }

    // 4) Car 1 실내 바닥
    if (x >= -4.08 && x <= 4.08 && z >= -7.95 && z <= 5.2) {
      return 1.0;
    }

    // 5) Car 1 ↔ Car 2 철제 연결 브리지
    if (x >= -2.4 && x <= 2.4 && z > 5.2 && z < 5.8) {
      return 1.0;
    }

    // 6) Car 2 오픈 데크 바닥
    if (x >= -4.08 && x <= 4.08 && z >= 5.8 && z <= 19.55) {
      return 1.0;
    }

    // 7) 보스전/정차 역 광장 하차 경사로 (x: 4.08..7.25, z: 10.8..14.4)
    if ((state.bossMode || state.isDay) && x > 4.08 && x <= 7.25 && z >= 10.8 && z <= 14.4) {
      const t = (x - 4.08) / 3.17;
      return 1.0 * (1 - t) + 0.15 * t;
    }

    return 0.15;
  }

  const todSample = {
    bg: new THREE.Color(),
    fog: new THREE.Color(),
    cabinFog: new THREE.Color(),
    fogDensity: 0.0145,
    hemiSky: new THREE.Color(),
    hemiGnd: new THREE.Color(),
    hemiInt: 0.85,
    dirColor: new THREE.Color(),
    dirInt: 1.35,
    dirPos: new THREE.Vector3(),
    nightFactor: 1.0,
  };
  const sunDayCol = new THREE.Color(0xfff3d4);
  const sunDuskCol = new THREE.Color(0xff9b54);

  function update(dt, playerPos = null) {
    state.time += dt;
    state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * 2.5);
    const moveZ = state.speed * dt;

    // 연속 시간대 (Day ↔ Sunset ↔ Night ↔ Sunrise) 최단 원형 보간
    let diff = state.targetTimeOfDay - state.timeOfDay;
    if (diff > 0.5) diff -= 1;
    if (diff < -0.5) diff += 1;
    state.timeOfDay = wrap01(state.timeOfDay + diff * Math.min(1, dt * 2.2));
    sampleTimeOfDay(state.timeOfDay, todSample);

    const nightFactor = todSample.nightFactor;

    // 실내 vs 바깥 감지 + 양문형 자동문 개폐
    const inCabin = playerPos ? isInsideCabin(playerPos.x, playerPos.z) : false;
    const nearDoor = playerPos ? isNearDoorway(playerPos.x, playerPos.z) : false;
    state.insideCabin = inCabin;
    state.doorOpen = nearDoor;

    const targetInside = inCabin ? 1 : 0;
    insideBlend += (targetInside - insideBlend) * Math.min(1, dt * 4.5);

    const targetDoorAngle = nearDoor ? 1.48 : 0;
    doorAngle += (targetDoorAngle - doorAngle) * Math.min(1, dt * 8.5);
    doorPivotL.rotation.y = doorAngle;
    doorPivotR.rotation.y = -doorAngle;

    // 하늘 · 안개 · 조명 연속 보간
    scene.background.copy(todSample.bg);
    scene.fog.color.lerpColors(todSample.fog, todSample.cabinFog, insideBlend * 0.68);
    scene.fog.density = todSample.fogDensity * THREE.MathUtils.lerp(1.0, 0.62, insideBlend);

    hemi.color.lerpColors(todSample.hemiSky, cabinHemiSky, insideBlend * 0.58);
    hemi.groundColor.lerpColors(todSample.hemiGnd, cabinHemiGnd, insideBlend * 0.58);
    hemi.intensity = todSample.hemiInt + insideBlend * 0.14;

    moonLight.color.copy(todSample.dirColor);
    moonLight.intensity = todSample.dirInt;
    moonLight.position.copy(todSample.dirPos);

    // 태양 / 달 위치 및 가시성
    sunGroup.visible = nightFactor < 0.72;
    if (sunGroup.visible) {
      const sunY = THREE.MathUtils.lerp(36, 9, nightFactor / 0.72);
      const sunX = state.timeOfDay < 0.5 ? THREE.MathUtils.lerp(24, -32, state.timeOfDay / 0.5) : 32;
      sunGroup.position.set(sunX, sunY, -64);
      sunDiscMat.color.lerpColors(sunDayCol, sunDuskCol, nightFactor);
      sunGlow.material.opacity = THREE.MathUtils.lerp(0.75, 0.22, nightFactor / 0.72);
    }

    moonGroup.visible = nightFactor > 0.32;
    if (moonGroup.visible) {
      const mVis = THREE.MathUtils.clamp((nightFactor - 0.32) / 0.68, 0, 1);
      moonGroup.position.set(-26, THREE.MathUtils.lerp(16, 35, mVis), -68);
      moonCutMat.color.copy(todSample.bg);
      moonGlow.material.opacity = mVis * 0.85;
    }

    // 전조등 · 창문 빛은 밤/노을에 강하게
    beamMat.opacity = THREE.MathUtils.lerp(0.02, 0.15, nightFactor);
    headGlow.material.opacity = THREE.MathUtils.lerp(0.22, 0.88, nightFactor);
    windowGlassMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 1.48, nightFactor) + insideBlend * 0.18;
    for (const wg of windowGlows) {
      wg.material.opacity = THREE.MathUtils.lerp(0.2, 0.64, nightFactor);
    }

    // 절차적 설원 협곡 스트립(나무·암벽 포함) + 침목 심리스 스크롤
    if (state.speed > 0.05) {
      for (const strip of terrainStrips) {
        strip.position.z += moveZ;
        if (strip.position.z >= 122) strip.position.z -= TERRAIN_LEN * 2;
      }
      for (const t of ties) {
        t.position.z += moveZ;
        if (t.position.z > 87) t.position.z -= 174;
      }
    }

    // 기차 미세 진동
    trainGroup.position.y = state.speed > 0.5 ? Math.sin(state.time * 24) * 0.02 * (state.speed / 14) : 0;

    // 굴뚝 연기
    for (const p of smokePuffs) {
      p.userData.age += dt * (0.45 + state.speed * 0.03);
      if (p.userData.age >= 1) p.userData.age = 0;
      const a = p.userData.age;
      p.position.set(
        Math.sin(a * 6 + state.time) * 0.45,
        5.8 + a * 5.2,
        -14.4 + a * (4 + state.speed * 0.9)
      );
      const s = 0.68 + a * 2.35;
      p.scale.setScalar(s);
      p.material.opacity = (1 - a) * THREE.MathUtils.lerp(0.22, 0.35, nightFactor);
    }

    // 난로 불빛 · 전기 코일 은은한 일렁임
    const hearthBase = THREE.MathUtils.lerp(3.8, 5.1, insideBlend);
    cabinLight.intensity = hearthBase + Math.sin(state.time * 9.5) * 0.38;
    const stovePulse = 3.3 + Math.sin(state.time * 11) * 0.28 + insideBlend * 0.35;
    stoveGlow.scale.set(stovePulse, stovePulse, 1);

    coilCoreMat.emissiveIntensity =
      THREE.MathUtils.lerp(1.65, 3.0, nightFactor) + Math.sin(state.time * 6.5) * 0.28;
    for (let i = 0; i < coilGlows.length; i++) {
      const s = THREE.MathUtils.lerp(1.45, 2.2, nightFactor) + Math.sin(state.time * 5 + i) * 0.16;
      coilGlows[i].scale.set(s, s, 1);
    }

    // 눈보라 입자 (밤 = 거센 눈보라 / 낮 = 잔잔한 눈송이)
    const windX = THREE.MathUtils.lerp(0.32, 1.65, nightFactor);
    const fallY = THREE.MathUtils.lerp(1.15, 3.25, nightFactor);
    const driftZ = THREE.MathUtils.lerp(0.45, 2.55, nightFactor) + state.speed * 0.65;
    snowMatPoints.opacity =
      THREE.MathUtils.lerp(0.42, 0.74, nightFactor) * THREE.MathUtils.lerp(1.0, 0.25, insideBlend);

    const arr = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      arr[i * 3] -= dt * windX;
      arr[i * 3 + 1] -= dt * fallY;
      arr[i * 3 + 2] += dt * driftZ;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 19;
      if (arr[i * 3] < -26) arr[i * 3] = 26;
      if (arr[i * 3 + 2] > 32) arr[i * 3 + 2] = -24;
    }
    snowGeo.attributes.position.needsUpdate = true;

    // 바리케이드 손상 표현
    for (const b of barricades) {
      const ratio = Math.max(0, b.hp / b.maxHp);
      b.plate.rotation.z = b.side * (1 - ratio) * 0.42;
      b.plate.material.color.setRGB(1, 0.55 + ratio * 0.45, 0.55 + ratio * 0.45);
    }
  }

  return {
    trainGroup,
    cabinGroup,
    cabinBounds: CABIN_BOUNDS,
    rooftopBounds: ROOFTOP_BOUNDS,
    stairsBounds: STAIRS_BOUNDS,
    barricades,
    turrets,
    turretHead,
    turretWorldPos,
    stoveWorldPos,
    state,
    isInsideCabin,
    setTimeOfDay,
    setDayMode,
    setCarCount,
    setBossMode,
    resetBarricades,
    getGroundY,
    update,
  };
}
