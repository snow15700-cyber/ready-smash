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

// 아늑한 실내 객차 영역 상수 (왼쪽 앞 갑판)
const CABIN_BOUNDS = {
  minX: -3.05,
  maxX: 0.35,
  minZ: -4.85,
  maxZ: 0.55,
  doorX: 0.35,
  doorZ: -1.0,
};

export function createWorld(scene, tex) {
  // === 1. 하늘 · 안개 · 가성비 조명 (노트북 최적화: 실시간 빛 3개 유지) ===
  const nightBg = new THREE.Color(0x0b1522);
  const dayBg = new THREE.Color(0x8bb6d9);
  const nightFog = new THREE.Color(0x112134);
  const nightCabinFog = new THREE.Color(0x281c14);
  const dayFog = new THREE.Color(0xb8d3e6);
  const dayCabinFog = new THREE.Color(0xd2c4b0);

  const nightHemiSky = new THREE.Color(0x6b92bf);
  const nightHemiGnd = new THREE.Color(0x182536);
  const cabinHemiSky = new THREE.Color(0xffd29e);
  const cabinHemiGnd = new THREE.Color(0x473020);
  const dayHemiSky = new THREE.Color(0xffe9c7);
  const dayHemiGnd = new THREE.Color(0x6b8299);

  const nightDirColor = new THREE.Color(0xa8ccf2);
  const dayDirColor = new THREE.Color(0xffe0ad);

  scene.background = nightBg.clone();
  scene.fog = new THREE.FogExp2(nightFog.getHex(), 0.0145);

  const hemi = new THREE.HemisphereLight(0x6b92bf, 0x182536, 0.85);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xa8ccf2, 1.35);
  moonLight.position.set(-18, 28, -10);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 75;
  const sc = 26;
  moonLight.shadow.camera.left = -sc;
  moonLight.shadow.camera.right = sc;
  moonLight.shadow.camera.top = sc;
  moonLight.shadow.camera.bottom = -sc;
  moonLight.shadow.bias = -0.0008;
  scene.add(moonLight);

  // 따뜻한 실내 난로/전구 포인트 라이트 (실내 전용 1개)
  const cabinLight = new THREE.PointLight(0xff9c42, 3.8, 12, 1.5);
  cabinLight.position.set(-1.15, 2.55, -2.3);
  scene.add(cabinLight);

  // 초승달 + 은은한 달무리 (밤 전용)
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

  // 겨울 아침 태양 (낮 전용)
  const sunGroup = new THREE.Group();
  sunGroup.position.set(28, 36, -64);
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff3d4, fog: false })
  );
  sunGroup.add(sunDisc, makeGlowSprite(tex.glow, 0xffd58a, 30, 0.72));
  sunGroup.visible = false;
  scene.add(sunGroup);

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
  const warmWoodMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    color: 0xb08256,
    emissive: 0x261408,
    emissiveIntensity: 0.25,
    roughness: 0.78,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    color: 0x6e4a2e,
    roughness: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    metalness: 0.7,
    roughness: 0.3,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: 0xff9f38,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.1,
  });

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

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x99dcff,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.6, 20, 16, 1, true), beamMat);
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

  // 하부 철제 섀시
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 11.8), darkIronMat);
  chassis.position.set(0, 0.25, 0.5);
  trainGroup.add(chassis);

  // === 3-3. 아늑한 실내 객차 ('집' 칸: 문·창문·지붕 자동 투명) ===
  const cabinGroup = new THREE.Group();
  const windowGlows = [];

  // 따뜻한 실내 원목 마루 + 기본 난로 앞 러그
  const cabinFloor = new THREE.Mesh(
    new THREE.BoxGeometry(3.38, 0.04, 5.38),
    new THREE.MeshStandardMaterial({
      map: tex.wood,
      color: 0xc29162,
      emissive: 0x2a1508,
      emissiveIntensity: 0.22,
      roughness: 0.72,
    })
  );
  cabinFloor.position.set(-1.35, 1.01, -2.15);
  cabinFloor.receiveShadow = true;
  cabinGroup.add(cabinFloor);

  // 기본 아늑한 난로 앞 직조 매트
  const hearthRug = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.025, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x8f3a2e, roughness: 0.95 })
  );
  hearthRug.position.set(-0.85, 1.03, -3.25);
  hearthRug.receiveShadow = true;
  const hearthRugTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.028, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xc98b44, roughness: 0.92 })
  );
  hearthRugTrim.position.set(-0.85, 1.032, -3.25);
  cabinGroup.add(hearthRug, hearthRugTrim);

  // 창문 생성 헬퍼 (격자 창틀 + 따뜻한 발광 유리 + 은은한 빛 번짐)
  function makePanedWindow(w, h, axis = 'z') {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(
      axis === 'z' ? new THREE.BoxGeometry(w, h, 0.06) : new THREE.BoxGeometry(0.06, h, w),
      windowGlassMat
    );
    g.add(glass);

    // 외곽 프레임 & 십자 창살
    const frameThick = 0.07;
    const frameDepth = 0.22;
    const addBar = (bx, by, bz, sx, sy, sz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), trimWoodMat);
      m.position.set(bx, by, bz);
      g.add(m);
    };
    if (axis === 'z') {
      addBar(0, h / 2, 0, w + frameThick, frameThick, frameDepth);
      addBar(0, -h / 2, 0, w + frameThick, frameThick, frameDepth);
      addBar(-w / 2, 0, 0, frameThick, h, frameDepth);
      addBar(w / 2, 0, 0, frameThick, h, frameDepth);
      // 십자 창살
      addBar(0, 0, 0, w, 0.045, 0.12);
      addBar(0, 0, 0, 0.045, h, 0.12);
    } else {
      addBar(0, h / 2, 0, frameDepth, frameThick, w + frameThick);
      addBar(0, -h / 2, 0, frameDepth, frameThick, w + frameThick);
      addBar(0, 0, -w / 2, frameDepth, h, frameThick);
      addBar(0, 0, w / 2, frameDepth, h, frameThick);
      addBar(0, 0, 0, 0.12, 0.045, w);
      addBar(0, 0, 0, 0.12, h, 0.045);
    }

    const gl = makeGlowSprite(tex.glow, 0xffa84c, Math.max(w, h) * 1.65, 0.52);
    if (axis === 'z') gl.position.set(0, 0, 0.22);
    else gl.position.set(0.22, 0, 0);
    g.add(gl);
    windowGlows.push(gl);
    return g;
  }

  // 벽체 구성 (높이 2.45m: y = 1.0 .. 3.45)
  const wallH = 2.45;
  const wallY = 1.0 + wallH / 2;

  // 1) 앞쪽 벽 (z = -4.85, x = -3.05 .. 0.35)
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(3.48, wallH, 0.16), warmWoodMat);
  frontWall.position.set(-1.35, wallY, -4.85);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  cabinGroup.add(frontWall);

  // 2) 왼쪽 벽 (x = -3.05, z = -4.85 .. 0.55) + 바깥쪽 창문 2개
  const leftWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 5.48), warmWoodMat);
  leftWallLower.position.set(-3.05, 1.45, -2.15);
  leftWallLower.receiveShadow = true;
  const leftWallUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 5.48), warmWoodMat);
  leftWallUpper.position.set(-3.05, 3.125, -2.15);
  const leftPillar1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 1.15), warmWoodMat);
  leftPillar1.position.set(-3.05, 2.35, -4.28);
  const leftPillar2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 1.0), warmWoodMat);
  leftPillar2.position.set(-3.05, 2.35, -2.0);
  const leftPillar3 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.95), warmWoodMat);
  leftPillar3.position.set(-3.05, 2.35, 0.08);
  cabinGroup.add(leftWallLower, leftWallUpper, leftPillar1, leftPillar2, leftPillar3);

  const leftWin1 = makePanedWindow(1.2, 0.9, 'x');
  leftWin1.position.set(-3.05, 2.35, -3.1);
  const leftWin2 = makePanedWindow(1.2, 0.9, 'x');
  leftWin2.position.set(-3.05, 2.35, -0.95);
  cabinGroup.add(leftWin1, leftWin2);

  // 3) 뒤쪽 벽 (z = 0.55, x = -3.05 .. 0.35) + 갑판을 바라보는 큰 격자 창문
  const rearWallLower = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.9, 0.16), warmWoodMat);
  rearWallLower.position.set(-1.35, 1.45, 0.55);
  rearWallLower.receiveShadow = true;
  const rearWallUpper = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.6, 0.16), warmWoodMat);
  rearWallUpper.position.set(-1.35, 3.15, 0.55);
  const rearWallL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 0.16), warmWoodMat);
  rearWallL.position.set(-2.55, 2.375, 0.55);
  const rearWallR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 0.16), warmWoodMat);
  rearWallR.position.set(-0.15, 2.375, 0.55);
  cabinGroup.add(rearWallLower, rearWallUpper, rearWallL, rearWallR);

  const rearWin = makePanedWindow(1.48, 0.95, 'z');
  rearWin.position.set(-1.35, 2.375, 0.55);
  cabinGroup.add(rearWin);

  // 4) 오른쪽 벽 (x = 0.35, 데크 통로 쪽): 앞쪽 창문 벽 + 경첩 출입문(z = -1.65..-0.35) + 뒤쪽 벽
  const rightFrontLower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 3.22), warmWoodMat);
  rightFrontLower.position.set(0.35, 1.45, -3.25);
  rightFrontLower.receiveShadow = true;
  const rightFrontUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 3.22), warmWoodMat);
  rightFrontUpper.position.set(0.35, 3.15, -3.25);
  const rightFrontP1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.9), warmWoodMat);
  rightFrontP1.position.set(0.35, 2.375, -4.4);
  const rightFrontP2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.9), warmWoodMat);
  rightFrontP2.position.set(0.35, 2.375, -2.1);
  cabinGroup.add(rightFrontLower, rightFrontUpper, rightFrontP1, rightFrontP2);

  const rightWin = makePanedWindow(1.42, 0.95, 'x');
  rightWin.position.set(0.35, 2.375, -3.25);
  cabinGroup.add(rightWin);

  // 출입문 상단 인방 + 문틀 기둥
  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 1.38), trimWoodMat);
  doorLintel.position.set(0.35, 3.29, -1.0);
  const doorFrameA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 0.09), trimWoodMat);
  doorFrameA.position.set(0.35, 2.1, -1.66);
  const doorFrameB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 0.09), trimWoodMat);
  doorFrameB.position.set(0.35, 2.1, -0.34);
  const doorSill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 1.34), trimWoodMat);
  doorSill.position.set(0.35, 1.025, -1.0);
  cabinGroup.add(doorLintel, doorFrameA, doorFrameB, doorSill);

  // 오른쪽 뒤쪽 짧은 벽 (z = -0.35 .. 0.55) + 현관 따뜻한 벽등
  const rightRearWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, wallH, 0.94), warmWoodMat);
  rightRearWall.position.set(0.35, wallY, 0.1);
  rightRearWall.castShadow = true;
  rightRearWall.receiveShadow = true;
  cabinGroup.add(rightRearWall);

  const porchLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffdf99 })
  );
  porchLamp.position.set(0.52, 2.65, 0.05);
  const porchCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 8), darkIronMat);
  porchCap.position.set(0.52, 2.75, 0.05);
  const porchGlow = makeGlowSprite(tex.glow, 0xffae4a, 2.1, 0.72);
  porchGlow.position.copy(porchLamp.position);
  cabinGroup.add(porchLamp, porchCap, porchGlow);
  windowGlows.push(porchGlow);

  // 경첩 출입문 (피벗: z = -1.63, 바깥/데크 쪽으로 부드럽게 열림)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.35, 1.04, -1.63);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.08, 1.24), trimWoodMat);
  doorPanel.position.set(0, 1.04, 0.62);
  doorPanel.castShadow = true;
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.64), windowGlassMat);
  doorGlass.position.set(0, 1.48, 0.62);
  const doorKnobOut = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  doorKnobOut.position.set(0.09, 0.98, 1.08);
  const doorKnobIn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  doorKnobIn.position.set(-0.09, 0.98, 1.08);
  doorPivot.add(doorPanel, doorGlass, doorKnobOut, doorKnobIn);
  cabinGroup.add(doorPivot);

  // 주철 난로 + 따뜻한 주황 불꽃
  const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.95, 10), darkIronMat);
  stove.position.set(-1.0, 1.48, -4.25);
  stove.castShadow = true;
  const stoveTop = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 10), darkIronMat);
  stoveTop.position.set(-1.0, 1.98, -4.25);
  const stoveFire = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.28, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xff9b38 })
  );
  stoveFire.position.set(-1.0, 1.46, -3.86);
  const stoveGlow = makeGlowSprite(tex.glow, 0xff8c2b, 2.9, 0.85);
  stoveGlow.position.set(-1.0, 1.56, -3.72);
  cabinGroup.add(stove, stoveTop, stoveFire, stoveGlow);

  // 이층 침대 (아늑한 베개 + 이불)
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x735b43, roughness: 0.88 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x4b6b5c, roughness: 0.9 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xeee0c9, roughness: 0.92 });
  for (const by of [1.45, 2.25]) {
    const bunk = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 2.0), bedMat);
    bunk.position.set(-2.42, by, -3.55);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.14, 1.38), blanketMat);
    blanket.position.set(-2.42, by + 0.1, -3.32);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.13, 0.36), pillowMat);
    pillow.position.set(-2.42, by + 0.12, -4.25);
    cabinGroup.add(bunk, blanket, pillow);
  }
  // 침대 기둥
  for (const [px, pz] of [[-2.9, -4.5], [-1.94, -4.5], [-2.9, -2.58], [-1.94, -2.58]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.08), trimWoodMat);
    post.position.set(px, 1.92, pz);
    cabinGroup.add(post);
  }

  // 무기 강화 작업대 + 황동 스탠드
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 1.7), warmWoodMat);
  bench.position.set(-2.48, 1.39, -1.1);
  bench.castShadow = true;
  const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.42, 8), brassMat);
  lampStand.position.set(-2.35, 1.98, -1.1);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe09a })
  );
  lampBulb.position.set(-2.32, 2.22, -1.1);
  const lampGlow = makeGlowSprite(tex.glow, 0xffc366, 1.9, 0.78);
  lampGlow.position.copy(lampBulb.position);
  cabinGroup.add(bench, lampStand, lampBulb, lampGlow);

  // 따뜻한 알전구 줄 (실내 천장 들보 아래)
  const beamBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.1), darkIronMat);
  beamBar.position.set(-1.35, 3.28, -4.65);
  cabinGroup.add(beamBar);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe399 });
  for (let i = 0; i < 6; i++) {
    const bx = -2.75 + i * 0.56;
    const by = 3.15 - Math.sin((i / 5) * Math.PI) * 0.2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), bulbMat);
    b.position.set(bx, by, -4.52);
    const bg = makeGlowSprite(tex.glow, 0xffb854, 1.0, 0.7);
    bg.position.copy(b.position);
    cabinGroup.add(b, bg);
  }

  // === 지붕 그룹 (플레이어가 실내 또는 문 근처일 때 부드럽게 투명해짐!) ===
  const roofGroup = new THREE.Group();
  const roofWoodMat = new THREE.MeshStandardMaterial({
    map: tex.wood,
    color: 0x4f3624,
    roughness: 0.86,
    transparent: true,
    opacity: 1,
  });
  const roofSnowMat = new THREE.MeshStandardMaterial({
    map: tex.snow,
    color: 0xcbe0f2,
    roughness: 0.82,
    transparent: true,
    opacity: 1,
  });
  const roofPipeMat = new THREE.MeshStandardMaterial({
    map: tex.rustMetal,
    color: 0x5c6873,
    roughness: 0.55,
    metalness: 0.65,
    transparent: true,
    opacity: 1,
  });
  const roofMats = [roofWoodMat, roofSnowMat, roofPipeMat];

  // 양쪽 경사 지붕판 + 눈 덮개
  const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 5.76), roofWoodMat);
  roofSlopeL.position.set(-2.28, 3.68, -2.15);
  roofSlopeL.rotation.z = 0.24;
  roofSlopeL.castShadow = true;
  const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 5.76), roofWoodMat);
  roofSlopeR.position.set(-0.42, 3.68, -2.15);
  roofSlopeR.rotation.z = -0.24;
  roofSlopeR.castShadow = true;

  const roofSnowL = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 5.66), roofSnowMat);
  roofSnowL.position.set(-2.3, 3.78, -2.15);
  roofSnowL.rotation.z = 0.24;
  const roofSnowR = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 5.66), roofSnowMat);
  roofSnowR.position.set(-0.4, 3.78, -2.15);
  roofSnowR.rotation.z = -0.24;

  const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 5.82), roofWoodMat);
  roofRidge.position.set(-1.35, 3.92, -2.15);

  // 난로 연통 (지붕 관통)
  const stovePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.35, 8), roofPipeMat);
  stovePipe.position.set(-1.0, 3.25, -4.25);
  const stovePipeCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 8), roofPipeMat);
  stovePipeCap.position.set(-1.0, 4.46, -4.25);

  roofGroup.add(roofSlopeL, roofSlopeR, roofSnowL, roofSnowR, roofRidge, stovePipe, stovePipeCap);
  cabinGroup.add(roofGroup);
  trainGroup.add(cabinGroup);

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

  // 뒤쪽 난간 (2번 객차 확장 시 자동으로 열림)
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

  // === 3-6. 2번 확장 객차 (Stage 2: setCarCount(2)로 연결) ===
  const car2Group = new THREE.Group();
  car2Group.visible = false;

  // 연결 통로 브리지 (z = 6.5 .. 7.5)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 1.3), ironMat);
  bridge.position.set(0, 0.96, 7.0);
  bridge.receiveShadow = true;
  car2Group.add(bridge);

  // 2번 객차 데크 & 섀시 (z = 7.5 .. 19.5)
  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.85, 12.0), woodMat);
  deck2.position.set(0, 0.58, 13.5);
  deck2.receiveShadow = true;
  deck2.castShadow = true;
  const chassis2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 11.6), darkIronMat);
  chassis2.position.set(0, 0.25, 13.5);
  car2Group.add(deck2, chassis2);

  // 2번 객차 좌우 난간 + 뒤쪽 난간
  for (const sx of [-3.15, 3.15]) {
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 11.6), ironMat);
    sideR.position.set(sx, 1.48, 13.5);
    sideR.castShadow = true;
    car2Group.add(sideR);
  }
  const rearRail2 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.95, 0.22), ironMat);
  rearRail2.position.set(0, 1.48, 19.45);
  car2Group.add(rearRail2);

  // 2번 객차 모서리 등불 코일 + 보급 상자 데코
  for (const [cx, cz] of [[-3.12, 19.2], [3.12, 19.2]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.5, 8), darkIronMat);
    post.position.set(cx, 1.75, cz);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.5, 8), coilMat);
    coil.position.set(cx, 2.38, cz);
    const gl = makeGlowSprite(tex.glow, 0xff9a2e, 2.1);
    gl.position.set(cx, 2.4, cz);
    car2Group.add(post, coil, gl);
    coilGlows.push(gl);
  }
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), warmWoodMat);
  crate1.position.set(-2.1, 1.43, 17.8);
  crate1.castShadow = true;
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.95), warmWoodMat);
  crate2.position.set(-1.95, 2.21, 17.85);
  crate2.rotation.y = 0.28;
  car2Group.add(crate1, crate2);

  trainGroup.add(car2Group);

  // === 4. 얼음 호수 폐역 보스전/정차 광장 ===
  const stationGroup = new THREE.Group();
  stationGroup.visible = false;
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

  // 폐역 가로등 기둥 4개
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
    carCount: 1,
    insideCabin: false,
    doorOpen: false,
    roofOpacity: 1,
    time: 0,
    turretCooldown: 0,
  };

  let insideBlend = 0;
  let dayBlend = 0;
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
    return dx * dx + dz * dz < 2.35 * 2.35;
  }

  function setDayMode(isDay) {
    state.isDay = !!isDay;
    if (state.isDay) {
      state.targetSpeed = 0;
      stationGroup.visible = true;
    } else {
      state.targetSpeed = state.bossMode ? 0 : 14;
      stationGroup.visible = state.bossMode;
    }
    moonGroup.visible = !state.isDay;
    sunGroup.visible = state.isDay;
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
    const count = Math.max(1, Math.min(2, Math.floor(n || 1)));
    state.carCount = count;
    car2Group.visible = count >= 2;
    rearRail.visible = count < 2;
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
    const maxZ = state.carCount >= 2 ? 19.3 : 6.4;
    if (x >= -3.1 && x <= 3.1 && z >= -5.4 && z <= maxZ) return 1.0;
    if ((state.bossMode || state.isDay) && x > 3.1 && x <= 6.0 && z >= -1.6 && z <= 2.6) {
      const t = (x - 3.1) / 2.9;
      return 1.0 * (1 - t) + 0.15 * t;
    }
    return 0.15;
  }

  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();

  function update(dt, playerPos = null) {
    state.time += dt;
    state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * 2.5);
    const moveZ = state.speed * dt;

    // 낮/밤 부드러운 분위기 전환 (dayBlend: 0=밤, 1=낮)
    const targetDay = state.isDay ? 1 : 0;
    dayBlend += (targetDay - dayBlend) * Math.min(1, dt * 2.4);

    // 실내 vs 바깥 감지 + 지붕 자동 투명 + 문 자동 개폐
    const inCabin = playerPos ? isInsideCabin(playerPos.x, playerPos.z) : false;
    const nearDoor = playerPos ? isNearDoorway(playerPos.x, playerPos.z) : false;
    state.insideCabin = inCabin;
    state.doorOpen = nearDoor;

    const targetInside = inCabin ? 1 : 0;
    insideBlend += (targetInside - insideBlend) * Math.min(1, dt * 4.5);

    const targetRoofOp = inCabin || nearDoor ? 0.0 : 1.0;
    state.roofOpacity += (targetRoofOp - state.roofOpacity) * Math.min(1, dt * 7.5);
    const roofVis = state.roofOpacity > 0.03;
    roofGroup.visible = roofVis;
    if (roofVis) {
      for (const m of roofMats) m.opacity = state.roofOpacity;
    }

    // 경첩 문 부드럽게 열림/닫힘
    const targetDoorAngle = nearDoor ? -1.42 : 0;
    doorAngle += (targetDoorAngle - doorAngle) * Math.min(1, dt * 8.0);
    doorPivot.rotation.y = doorAngle;

    // 하늘 · 안개 · 조명 대비 (실내 아늑한 주황 온기 vs 바깥 차가운 설원)
    scene.background.lerpColors(nightBg, dayBg, dayBlend);
    tmpColorA.lerpColors(nightFog, nightCabinFog, insideBlend * 0.72);
    tmpColorB.lerpColors(dayFog, dayCabinFog, insideBlend * 0.55);
    scene.fog.color.lerpColors(tmpColorA, tmpColorB, dayBlend);
    const baseFogDensity = THREE.MathUtils.lerp(0.0145, 0.0082, dayBlend);
    scene.fog.density = baseFogDensity * THREE.MathUtils.lerp(1.0, 0.68, insideBlend);

    tmpColorA.lerpColors(nightHemiSky, dayHemiSky, dayBlend);
    hemi.color.lerpColors(tmpColorA, cabinHemiSky, insideBlend * 0.55);
    tmpColorB.lerpColors(nightHemiGnd, dayHemiGnd, dayBlend);
    hemi.groundColor.lerpColors(tmpColorB, cabinHemiGnd, insideBlend * 0.55);
    hemi.intensity = THREE.MathUtils.lerp(0.85, 1.18, dayBlend) + insideBlend * 0.12;

    moonLight.color.lerpColors(nightDirColor, dayDirColor, dayBlend);
    moonLight.intensity = THREE.MathUtils.lerp(1.35, 1.68, dayBlend);
    moonLight.position.set(
      THREE.MathUtils.lerp(-18, 22, dayBlend),
      THREE.MathUtils.lerp(28, 34, dayBlend),
      THREE.MathUtils.lerp(-10, -16, dayBlend)
    );

    // 전조등은 밤에만 강하게
    beamMat.opacity = THREE.MathUtils.lerp(0.14, 0.02, dayBlend);
    headGlow.material.opacity = THREE.MathUtils.lerp(0.85, 0.2, dayBlend);
    windowGlassMat.emissiveIntensity = THREE.MathUtils.lerp(1.25, 0.55, dayBlend) + insideBlend * 0.18;
    for (const wg of windowGlows) {
      wg.material.opacity = THREE.MathUtils.lerp(0.58, 0.18, dayBlend);
    }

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
      p.material.opacity = (1 - a) * (state.isDay ? 0.22 : 0.34);
    }

    // 난로 불빛·전기 코일 은은한 일렁임 (실내에 들어오면 더 포근하게)
    const hearthBase = THREE.MathUtils.lerp(3.4, 4.7, insideBlend);
    cabinLight.intensity = hearthBase + Math.sin(state.time * 9.5) * 0.38;
    const stovePulse = 2.7 + Math.sin(state.time * 11) * 0.25 + insideBlend * 0.35;
    stoveGlow.scale.set(stovePulse, stovePulse, 1);

    for (let i = 0; i < coilGlows.length; i++) {
      const s = THREE.MathUtils.lerp(2.0, 1.35, dayBlend) + Math.sin(state.time * 5 + i) * 0.16;
      coilGlows[i].scale.set(s, s, 1);
    }

    // 눈보라 입자 (밤 = 거센 눈보라 / 낮 = 잔잔한 겨울 눈송이)
    const windX = THREE.MathUtils.lerp(1.6, 0.28, dayBlend);
    const fallY = THREE.MathUtils.lerp(3.2, 1.15, dayBlend);
    const driftZ = THREE.MathUtils.lerp(2.5, 0.4, dayBlend) + state.speed * 0.65;
    snowMatPoints.opacity = THREE.MathUtils.lerp(0.74, 0.42, dayBlend) * THREE.MathUtils.lerp(1.0, 0.45, insideBlend);

    const arr = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      arr[i * 3] -= dt * windX;
      arr[i * 3 + 1] -= dt * fallY;
      arr[i * 3 + 2] += dt * driftZ;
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
    cabinGroup,
    cabinBounds: CABIN_BOUNDS,
    barricades,
    turretHead,
    turretWorldPos: new THREE.Vector3(2.85, 2.4, -4.4),
    state,
    isInsideCabin,
    setDayMode,
    setCarCount,
    setBossMode,
    resetBarricades,
    getGroundY,
    update,
  };
}
