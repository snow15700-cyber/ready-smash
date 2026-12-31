import * as THREE from 'three';

function makeGlowSprite(tex, color, scale) {
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

export function createWorld(scene, tex) {
  // === 1. 하늘 · 안개 · 가성비 조명 (노트북 최적화: 실시간 빛 2개만) ===
  scene.background = new THREE.Color(0x0b1522);
  scene.fog = new THREE.FogExp2(0x112134, 0.0145);

  const hemi = new THREE.HemisphereLight(0x6b92bf, 0x182536, 0.85);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xa8ccf2, 1.35);
  moonLight.position.set(-18, 28, -10);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 75;
  const sc = 24;
  moonLight.shadow.camera.left = -sc;
  moonLight.shadow.camera.right = sc;
  moonLight.shadow.camera.top = sc;
  moonLight.shadow.camera.bottom = -sc;
  moonLight.shadow.bias = -0.0008;
  scene.add(moonLight);

  // 따뜻한 실내 난로/전구 포인트 라이트 (실내 전용 1개)
  const cabinLight = new THREE.PointLight(0xff9c42, 3.8, 12, 1.5);
  cabinLight.position.set(-1.3, 2.6, -2.0);
  scene.add(cabinLight);

  // 초승달 + 은은한 달무리
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-28, 34, -68);
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xe6f2ff, fog: false })
  );
  const moonCut = new THREE.Mesh(
    new THREE.CircleGeometry(2.85, 24),
    new THREE.MeshBasicMaterial({ color: 0x0b1522, fog: false })
  );
  moonCut.position.set(1.15, 0.55, 0.05);
  moonGroup.add(moonDisc, moonCut, makeGlowSprite(tex.glow, 0x7cb5f0, 22));
  scene.add(moonGroup);

  // === 2. 설원 지면 + 선로 (주행 시 스크롤) ===
  const snowMat = new THREE.MeshStandardMaterial({
    map: tex.snow,
    roughness: 0.88,
    metalness: 0.05,
    color: 0xb9d1e8,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 180), snowMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 선로 레일 2줄
  const railMat = new THREE.MeshStandardMaterial({ color: 0x52606e, metalness: 0.72, roughness: 0.38 });
  for (const rx of [-1.7, 1.7]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 180), railMat);
    rail.position.set(rx, 0.07, 0);
    scene.add(rail);
  }

  // 스크롤 소품 (침목, 설원 소나무, 눈 바위)
  const tieGeo = new THREE.BoxGeometry(4.4, 0.1, 0.32);
  const tieMat = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.92, color: 0x6b5848 });
  const ties = [];
  for (let i = 0; i < 48; i++) {
    const t = new THREE.Mesh(tieGeo, tieMat);
    t.position.set(0, 0.04, -72 + i * 3);
    t.receiveShadow = true;
    scene.add(t);
    ties.push(t);
  }

  const scrollProps = [];
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x22384a, roughness: 0.9 });
  const pineSnowMat = new THREE.MeshStandardMaterial({ color: 0xc2d8ec, roughness: 0.85 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4c5e, roughness: 0.95 });

  function makePine() {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 1.6, 6), tieMat);
    trunk.position.y = 0.8;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.2, 7), pineLeafMat);
    c1.position.y = 2.6;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.6, 7), pineLeafMat);
    c2.position.y = 4.3;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 7), pineSnowMat);
    cap.position.y = 5.3;
    g.add(trunk, c1, c2, cap);
    return g;
  }

  for (let i = 0; i < 34; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const dist = 10 + ((i * 7) % 26);
    const isTree = i % 3 !== 0;
    const obj = isTree
      ? makePine()
      : new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + (i % 3) * 0.6, 0), rockMat);
    const scVal = 0.85 + ((i * 13) % 7) * 0.12;
    obj.scale.setScalar(scVal);
    obj.position.set(side * dist, isTree ? 0 : 0.45, -75 + (i / 34) * 150);
    scene.add(obj);
    scrollProps.push(obj);
  }

  // 원경 설산 실루엣
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x1a2d42, roughness: 1.0 });
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const r = 68 + (i % 3) * 8;
    const h = 14 + (i % 4) * 6;
    const m = new THREE.Mesh(new THREE.ConeGeometry(16 + (i % 3) * 5, h, 5), mountainMat);
    m.position.set(Math.cos(angle) * r, h * 0.42, Math.sin(angle) * r - 10);
    scene.add(m);
  }

  // === 3. 방주 기차 본체 ===
  const trainGroup = new THREE.Group();
  scene.add(trainGroup);

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.82, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, roughness: 0.62, metalness: 0.48 });
  const darkIronMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, color: 0x5c6873, roughness: 0.55, metalness: 0.65 });
  const warmWoodMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0x9c7450, roughness: 0.8 });

  // 3-1. 기관차 (앞쪽 z = -14.2 .. -5.6)
  const loco = new THREE.Group();
  const locoBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 8.6), darkIronMat);
  locoBase.position.set(0, 0.75, -9.9);
  locoBase.castShadow = true;
  locoBase.receiveShadow = true;
  loco.add(locoBase);

  // 보일러 몸통
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 5.6, 14), darkIronMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 2.75, -10.8);
  boiler.castShadow = true;
  loco.add(boiler);

  // 기관실 (운전석)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 2.8), ironMat);
  cab.position.set(0, 2.75, -7.1);
  cab.castShadow = true;
  loco.add(cab);

  // 굴뚝
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.7, 10), darkIronMat);
  chimney.position.set(0, 4.9, -12.3);
  loco.add(chimney);

  // 전조등 + 청백색 빛 원뿔
  const headlamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.3, 12),
    new THREE.MeshBasicMaterial({ color: 0xdff6ff })
  );
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 3.1, -13.7);
  loco.add(headlamp);

  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(4.6, 20, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x99dcff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  beam.rotation.x = -Math.PI / 2 + 0.1;
  beam.position.set(0, 2.2, -23.6);
  loco.add(beam);
  const headGlow = makeGlowSprite(tex.glow, 0x9ce2ff, 4.2);
  headGlow.position.set(0, 3.1, -13.9);
  loco.add(headGlow);

  // 하부 화로 주황 불빛 (설국열차 화력 느낌)
  for (const sx of [-1.8, 1.8]) {
    const fg = makeGlowSprite(tex.glow, 0xff7b29, 3.2);
    fg.position.set(sx, 0.9, -8.5);
    loco.add(fg);
  }
  trainGroup.add(loco);

  // 기관차 굴뚝 연기 풀
  const smokePuffs = [];
  const smokeGeo = new THREE.SphereGeometry(0.6, 8, 6);
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xaac4dd, transparent: true, opacity: 0.34, depthWrite: false });
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(smokeGeo, smokeMat.clone());
    p.position.set(0, 5.8 + i * 0.4, -12.3 + i * 1.1);
    p.userData = { age: i / 14 };
    scene.add(p);
    smokePuffs.push(p);
  }

  // 3-2. 넓은 오픈 데크 객차 1칸 (x = -3.2..3.2, z = -5.5..6.5, 바닥 y = 1.0)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.85, 12.2), woodMat);
  deck.position.set(0, 0.58, 0.5);
  deck.receiveShadow = true;
  deck.castShadow = true;
  trainGroup.add(deck);

  // 하부 철제 섀시 + 바퀴
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 11.8), darkIronMat);
  chassis.position.set(0, 0.25, 0.5);
  trainGroup.add(chassis);

  // 3-3. 안쪽 아늑한 오픈 생활실 (1-B 참고 그림: 왼쪽 앞 난로·이층침대·작업대·전구줄)
  const cabin = new THREE.Group();
  // 뒤쪽 벽 + 왼쪽 낮은 벽 (천장·오른쪽은 트여 3인칭 시야 방해 ZERO)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.3, 0.18), warmWoodMat);
  backWall.position.set(-1.6, 2.15, -4.7);
  backWall.receiveShadow = true;
  cabin.add(backWall);

  const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 5.2), warmWoodMat);
  sideWall.position.set(-3.05, 2.05, -2.2);
  sideWall.receiveShadow = true;
  cabin.add(sideWall);

  // 주철 난로 + 따뜻한 주황 불꽃
  const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.95, 10), darkIronMat);
  stove.position.set(-1.0, 1.48, -4.1);
  stove.castShadow = true;
  const stoveFire = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.26, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xff9b38 })
  );
  stoveFire.position.set(-1.0, 1.45, -3.72);
  const stoveGlow = makeGlowSprite(tex.glow, 0xff8c2b, 2.6);
  stoveGlow.position.set(-1.0, 1.55, -3.6);
  cabin.add(stove, stoveFire, stoveGlow);

  // 이층 침대
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x735b43, roughness: 0.88 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x4b6358, roughness: 0.9 });
  for (const by of [1.45, 2.25]) {
    const bunk = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 2.0), bedMat);
    bunk.position.set(-2.4, by, -3.4);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 1.4), blanketMat);
    blanket.position.set(-2.4, by + 0.1, -3.2);
    cabin.add(bunk, blanket);
  }

  // 무기 강화 작업대 + 황동 스탠드
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 1.7), warmWoodMat);
  bench.position.set(-2.45, 1.39, -1.1);
  bench.castShadow = true;
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe09a })
  );
  lampBulb.position.set(-2.3, 2.15, -1.1);
  const lampGlow = makeGlowSprite(tex.glow, 0xffc366, 1.7);
  lampGlow.position.copy(lampBulb.position);
  cabin.add(bench, lampBulb, lampGlow);

  // 지붕 프레임 + 따뜻한 알전구 줄 (1-B 핵심 포인트!)
  const beamBar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 0.12), darkIronMat);
  beamBar.position.set(-1.6, 3.25, -4.6);
  cabin.add(beamBar);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe399 });
  for (let i = 0; i < 6; i++) {
    const bx = -2.85 + i * 0.5;
    const by = 3.12 - Math.sin((i / 5) * Math.PI) * 0.22;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), bulbMat);
    b.position.set(bx, by, -4.45);
    const bg = makeGlowSprite(tex.glow, 0xffb854, 0.95);
    bg.position.copy(b.position);
    cabin.add(b, bg);
  }
  trainGroup.add(cabin);

  // 3-4. 바깥쪽 방어 시설: 수리 가능한 바리케이드 4구역 + 전기 코일 등불 4개
  const barricades = [];
  const barSpecs = [
    { id: 'LF', x: -3.22, z: -2.4, side: -1, len: 4.8 },
    { id: 'LR', x: -3.22, z: 3.4, side: -1, len: 4.8 },
    { id: 'RF', x: 3.22, z: -2.4, side: 1, len: 4.8 },
    { id: 'RR', x: 3.22, z: 3.4, side: 1, len: 4.8 },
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
      sp.position.set(s.side * 0.08, 1.22, k * 0.95);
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

  // 뒤쪽 난간
  const rearRail = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.95, 0.22), ironMat);
  rearRail.position.set(0, 1.48, 6.5);
  trainGroup.add(rearRail);

  // 모서리 주황 전기 코일 기둥 4개 (1-B 이미지 시그니처!)
  const coilMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const coilPositions = [
    [-3.18, -5.2], [3.18, -5.2], [-3.18, 6.3], [3.18, 6.3],
  ];
  const coilGlows = [];
  for (const [cx, cz] of coilPositions) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.5, 8), darkIronMat);
    post.position.set(cx, 1.75, cz);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.55, 8), coilMat);
    coil.position.set(cx, 2.38, cz);
    const gl = makeGlowSprite(tex.glow, 0xff9a2e, 2.2);
    gl.position.set(cx, 2.4, cz);
    trainGroup.add(post, coil, gl);
    coilGlows.push(gl);
  }

  // 3-5. 자동 포탑 1대 (오른쪽 앞 난간 — 다가오는 좀비 자동 엄호)
  const turretBase = new THREE.Group();
  turretBase.position.set(2.85, 2.05, -4.4);
  const tStand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.5, 8), darkIronMat);
  const turretHead = new THREE.Group();
  turretHead.position.y = 0.35;
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.65), ironMat);
  const tBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 8), darkIronMat);
  tBarrel.rotation.x = Math.PI / 2;
  tBarrel.position.z = 0.55;
  const tEye = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x6ef3ff })
  );
  tEye.position.set(0, 0.16, 0.28);
  turretHead.add(tBody, tBarrel, tEye);
  turretBase.add(tStand, turretHead);
  trainGroup.add(turretBase);

  // === 4. 얼음 호수 폐역 보스전 광장 (보스전 정차 시 펼쳐짐) ===
  const stationGroup = new THREE.Group();
  stationGroup.visible = false;
  // 넓은 얼음/석재 광장 원판 (기차 오른쪽~앞쪽)
  const plazaFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(17.5, 18.2, 0.18, 28),
    new THREE.MeshStandardMaterial({ map: tex.snow, color: 0x9bb7d1, roughness: 0.72, metalness: 0.12 })
  );
  plazaFloor.position.set(11.5, 0.06, 0.5);
  plazaFloor.receiveShadow = true;
  stationGroup.add(plazaFloor);

  // 기차 → 광장 하차 경사로 (오른쪽 가운데)
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 3.8), ironMat);
  ramp.position.set(4.5, 0.52, 0.5);
  ramp.rotation.z = -0.32;
  ramp.receiveShadow = true;
  stationGroup.add(ramp);

  // 폐역 가로등 기둥 4개 (광장 둘레 불빛)
  const lampCoords = [[6, -12], [22, -10], [22, 11], [6, 13]];
  for (const [lx, lz] of lampCoords) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.4, 8), darkIronMat);
    pole.position.set(lx, 2.2, lz);
    const lGlow = makeGlowSprite(tex.glow, 0xffb357, 3.6);
    lGlow.position.set(lx, 4.4, lz);
    stationGroup.add(pole, lGlow);
  }
  scene.add(stationGroup);

  // === 5. 내리는 눈보라 입자 (가성비 Points) ===
  const snowCount = 520;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 46;
    snowPos[i * 3 + 1] = Math.random() * 20;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 48;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xdcf0ff, size: 0.16, transparent: true, opacity: 0.72, depthWrite: false })
  );
  scene.add(snowPoints);

  // === 상태 및 업데이트 ===
  const state = {
    speed: 14,
    targetSpeed: 14,
    bossMode: false,
    time: 0,
    turretCooldown: 0,
  };

  function setBossMode(on) {
    state.bossMode = on;
    state.targetSpeed = on ? 0 : 14;
    stationGroup.visible = on;
  }

  function resetBarricades() {
    for (const b of barricades) {
      b.hp = b.maxHp;
      b.plate.rotation.z = 0;
      b.plate.material.color.setHex(0xffffff);
    }
  }

  // 플레이어 위치에 따른 바닥 높이 계산 (기차 데크 y=1.0 ↔ 경사로 ↔ 광장 y=0.15)
  function getGroundY(x, z) {
    if (x >= -3.1 && x <= 3.1 && z >= -5.4 && z <= 6.4) return 1.0;
    if (state.bossMode && x > 3.1 && x <= 6.0 && z >= -1.6 && z <= 2.6) {
      const t = (x - 3.1) / 2.9;
      return 1.0 * (1 - t) + 0.15 * t;
    }
    return 0.15;
  }

  function update(dt) {
    state.time += dt;
    state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * 2.5);
    const moveZ = state.speed * dt;

    // 설원 텍스처 + 침목 + 나무 스크롤
    if (state.speed > 0.05) {
      tex.snow.offset.y -= moveZ * 0.088;
      for (const t of ties) {
        t.position.z += moveZ;
        if (t.position.z > 72) t.position.z -= 144;
      }
      for (const p of scrollProps) {
        p.position.z += moveZ;
        if (p.position.z > 75) p.position.z -= 150;
      }
    }

    // 기차 미세 진동 (달리는 손맛!)
    trainGroup.position.y = state.speed > 0.5 ? Math.sin(state.time * 24) * 0.022 * (state.speed / 14) : 0;

    // 굴뚝 연기
    for (const p of smokePuffs) {
      p.userData.age += dt * (0.45 + state.speed * 0.03);
      if (p.userData.age >= 1) p.userData.age = 0;
      const a = p.userData.age;
      p.position.set(
        Math.sin(a * 6 + state.time) * 0.45,
        5.5 + a * 5.2,
        -12.3 + a * (4 + state.speed * 0.9)
      );
      const s = 0.65 + a * 2.3;
      p.scale.setScalar(s);
      p.material.opacity = (1 - a) * 0.34;
    }

    // 난로 불빛·전기 코일 은은한 일렁임
    cabinLight.intensity = 3.5 + Math.sin(state.time * 9.5) * 0.35;
    for (let i = 0; i < coilGlows.length; i++) {
      const s = 2.0 + Math.sin(state.time * 5 + i) * 0.18;
      coilGlows[i].scale.set(s, s, 1);
    }

    // 눈보라 입자
    const arr = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      arr[i * 3] -= dt * 1.4;
      arr[i * 3 + 1] -= dt * 3.1;
      arr[i * 3 + 2] += dt * (2.5 + state.speed * 0.65);
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 19;
      if (arr[i * 3] < -23) arr[i * 3] = 23;
      if (arr[i * 3 + 2] > 24) arr[i * 3 + 2] = -24;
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
    barricades,
    turretHead,
    turretWorldPos: new THREE.Vector3(2.85, 2.4, -4.4),
    state,
    setBossMode,
    resetBarricades,
    getGroundY,
    update,
  };
}
