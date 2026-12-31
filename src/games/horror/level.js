// 10층 낡은 한국형 복도식 아파트 3D 공간 생성 (Three.js + PS1 저해상도 절차적 텍스처)
import * as THREE from 'three';

function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createTextures() {
  const concreteWall = makeCanvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#5c605c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 340; i++) {
      const v = 70 + ((Math.random() * 35) | 0);
      g.fillStyle = `rgb(${v},${v + 2},${v - 2})`;
      g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
    }
    // 아래쪽 눅눅한 물때 띠
    g.fillStyle = 'rgba(26, 30, 24, 0.42)';
    g.fillRect(0, h - 18, w, 18);
    g.fillStyle = 'rgba(18, 22, 18, 0.55)';
    g.fillRect(0, h - 6, w, 6);
  }, 6, 1);

  const floorTile = makeCanvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#3b3e3c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#252826';
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
    g.beginPath();
    g.moveTo(w / 2, 0); g.lineTo(w / 2, h);
    g.moveTo(0, h / 2); g.lineTo(w, h / 2);
    g.stroke();
    for (let i = 0; i < 160; i++) {
      const v = 45 + ((Math.random() * 38) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 1, 1);
    }
  }, 4, 24);

  const ceilingTex = makeCanvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#2f3231';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      const v = 35 + ((Math.random() * 25) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
    }
  }, 3, 18);

  const steelDoor = makeCanvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#293e37';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1b2924';
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.strokeRect(10, 14, w - 20, 42);
    g.strokeRect(10, 66, w - 20, 46);
    // 녹 자국
    g.fillStyle = 'rgba(72, 34, 18, 0.35)';
    g.fillRect(4, h - 22, w - 8, 18);
    // 문고리
    g.fillStyle = '#9aa39b';
    g.fillRect(w - 14, h * 0.52, 6, 4);
  });

  const exitSign = makeCanvasTex(128, 48, (g, w, h) => {
    g.fillStyle = '#0e4e2a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7dffab';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#c8ffe0';
    g.font = 'bold 20px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('비상구 EXIT', w / 2, h / 2 + 1);
  });

  const makeUnitPlate = (label) => makeCanvasTex(96, 40, (g, w, h) => {
    g.fillStyle = '#1e2733';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#aeb7c2';
    g.lineWidth = 2;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#e7e2d3';
    g.font = 'bold 22px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, w / 2, h / 2 + 1);
  });

  return { concreteWall, floorTile, ceilingTex, steelDoor, exitSign, makeUnitPlate };
}

/**
 * 10층 복도식 아파트 레이아웃:
 * - 주 복도: x ∈ [-1.7, 1.7], z ∈ [0, -34]
 *   - 플레이어 시작: (0, 0, -1.6) — 1001호(내 집) 현관문 앞
 *   - 비상계단 탈출문: (0, 0, -33.6)
 * - 3개의 은신용 현관/설비 틈(alcove):
 *   1) 동쪽 엘리베이터 홀: x ∈ [1.7, 4.4], z ∈ [-8.5, -12.5]
 *   2) 서쪽 우편함/계량기 틈: x ∈ [-4.2, -1.7], z ∈ [-15.5, -19.0]
 *   3) 동쪽 창고/두꺼비집 틈: x ∈ [1.7, 4.4], z ∈ [-23.0, -27.0]
 */
export function buildFloor10(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const tex = createTextures();
  const wallMat = new THREE.MeshStandardMaterial({ map: tex.concreteWall, roughness: 0.94, metalness: 0.04 });
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.floorTile, roughness: 0.88, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: tex.ceilingTex, roughness: 0.96 });
  const doorMat = new THREE.MeshStandardMaterial({ map: tex.steelDoor, roughness: 0.72, metalness: 0.25 });

  const H = 2.85;
  const colliders = []; // { minX, maxX, minZ, maxZ }

  function addBox(x, y, z, sx, sy, sz, mat, solid = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    group.add(m);
    if (solid) {
      colliders.push({
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2,
      });
    }
    return m;
  }

  // 주 복도 바닥 & 천장
  addBox(0, -0.05, -17, 3.6, 0.1, 35, floorMat, false);
  addBox(0, H + 0.05, -17, 3.6, 0.1, 35, ceilMat, false);

  // 3개 틈(alcove) 바닥 & 천장
  const alcoves = [
    { id: 'elevator', minX: 1.7, maxX: 4.4, minZ: -12.5, maxZ: -8.5 },
    { id: 'mailbox',  minX: -4.2, maxX: -1.7, minZ: -19.0, maxZ: -15.5 },
    { id: 'breaker',  minX: 1.7, maxX: 4.4, minZ: -27.0, maxZ: -23.0 },
  ];
  for (const a of alcoves) {
    const cx = (a.minX + a.maxX) / 2;
    const cz = (a.minZ + a.maxZ) / 2;
    const sx = a.maxX - a.minX;
    const sz = a.maxZ - a.minZ;
    addBox(cx, -0.05, cz, sx, 0.1, sz, floorMat, false);
    addBox(cx, H + 0.05, cz, sx, 0.1, sz, ceilMat, false);
  }

  // 남쪽 막힌 벽 (시작 뒤쪽 z = 0) & 북쪽 끝 벽 (비상구 z = -34)
  addBox(0, H / 2, 0.15, 3.8, H, 0.3, wallMat);
  addBox(0, H / 2, -34.15, 3.8, H, 0.3, wallMat);

  // 서쪽 벽 (x = -1.85), 우편함 틈 z ∈ [-19, -15.5] 개방
  addBox(-1.85, H / 2, -7.75, 0.3, H, 15.5, wallMat);
  addBox(-1.85, H / 2, -26.5, 0.3, H, 15.0, wallMat);
  // 우편함 틈 3면 벽
  addBox(-4.35, H / 2, -17.25, 0.3, H, 3.8, wallMat);
  addBox(-3.0, H / 2, -15.35, 2.7, H, 0.3, wallMat);
  addBox(-3.0, H / 2, -19.15, 2.7, H, 0.3, wallMat);

  // 동쪽 벽 (x = 1.85), 엘리베이터 홀 [-12.5, -8.5] & 두꺼비집 틈 [-27, -23] 개방
  addBox(1.85, H / 2, -4.25, 0.3, H, 8.5, wallMat);
  addBox(1.85, H / 2, -17.75, 0.3, H, 10.5, wallMat);
  addBox(1.85, H / 2, -30.5, 0.3, H, 7.0, wallMat);
  // 엘리베이터 홀 3면 벽
  addBox(4.55, H / 2, -10.5, 0.3, H, 4.3, wallMat);
  addBox(3.15, H / 2, -8.35, 2.8, H, 0.3, wallMat);
  addBox(3.15, H / 2, -12.65, 2.8, H, 0.3, wallMat);
  // 두꺼비집 틈 3면 벽
  addBox(4.55, H / 2, -25.0, 0.3, H, 4.3, wallMat);
  addBox(3.15, H / 2, -22.85, 2.8, H, 0.3, wallMat);
  addBox(3.15, H / 2, -27.15, 2.8, H, 0.3, wallMat);

  // 현관문들 (1001호~1006호) + 호수 표지판
  const units = [
    { x: -1.68, z: -2.2, ry: Math.PI / 2, label: '1001호' },
    { x: 1.68,  z: -4.8, ry: -Math.PI / 2, label: '1002호' },
    { x: -1.68, z: -9.5, ry: Math.PI / 2, label: '1003호' },
    { x: -1.68, z: -13.4, ry: Math.PI / 2, label: '1004호' },
    { x: 1.68,  z: -16.8, ry: -Math.PI / 2, label: '1005호' },
    { x: -1.68, z: -24.8, ry: Math.PI / 2, label: '1006호' },
    { x: -1.68, z: -30.2, ry: Math.PI / 2, label: '1007호' },
  ];
  for (const u of units) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.15, 0.98), doorMat);
    door.position.set(u.x, 1.075, u.z);
    door.rotation.y = u.ry === Math.PI / 2 ? 0 : Math.PI;
    group.add(door);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.14),
      new THREE.MeshBasicMaterial({ map: tex.makeUnitPlate(u.label) })
    );
    plate.position.set(u.x + (u.x < 0 ? 0.06 : -0.06), 1.88, u.z);
    plate.rotation.y = u.ry;
    group.add(plate);
  }

  // 고장난 엘리베이터 문 (동쪽 엘리베이터 홀)
  const elevMat = new THREE.MeshStandardMaterial({ color: 0x454c4f, roughness: 0.55, metalness: 0.45 });
  addBox(4.36, 1.15, -10.5, 0.1, 2.3, 1.45, elevMat, false);
  const elevDisplayMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const elevDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.42), elevDisplayMat);
  elevDisplay.position.set(4.34, 2.48, -10.5);
  group.add(elevDisplay);

  // 소화전 함 (한국 아파트 특유의 빨간 소화전)
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0x7c1c1c, roughness: 0.65, metalness: 0.2 });
  addBox(1.63, 1.1, -20.2, 0.16, 1.15, 0.68, hydrantMat, false);

  // 우편함 선반 (서쪽 우편함 틈)
  const mailMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.7, metalness: 0.35 });
  addBox(-4.08, 1.25, -17.25, 0.32, 1.2, 1.6, mailMat, true);

  // 환경 흔적: 어두운 젖은 발자국 (1004호 앞 ~ 복도 중앙)
  const printMat = new THREE.MeshBasicMaterial({ color: 0x0d1012, transparent: true, opacity: 0.72 });
  for (let i = 0; i < 8; i++) {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.28), printMat);
    fp.rotation.x = -Math.PI / 2;
    fp.position.set((i % 2 === 0 ? -0.22 : 0.12), 0.006, -12.5 - i * 0.95);
    group.add(fp);
  }

  // 비상계단 탈출문 (북쪽 끝 z = -33.9)
  const exitDoorMat = new THREE.MeshStandardMaterial({ color: 0x34463d, roughness: 0.6, metalness: 0.3 });
  const exitDoor = addBox(0, 1.15, -33.94, 1.25, 2.3, 0.12, exitDoorMat, false);
  const exitSignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.28),
    new THREE.MeshBasicMaterial({ map: tex.exitSign })
  );
  exitSignMesh.position.set(0, 2.52, -33.86);
  group.add(exitSignMesh);
  const exitGlow = new THREE.PointLight(0x36ff88, 1.1, 6.5, 1.8);
  exitGlow.position.set(0, 2.45, -33.3);
  group.add(exitGlow);

  // 복도 천장 센서등 (5개) — 평소 차가운 백색, 적등의 이웃 접근 시 붉게 점멸!
  const sensorLights = [];
  const lightZs = [-3.0, -10.5, -17.2, -24.8, -31.5];
  for (const lz of lightZs) {
    const fixtureMat = new THREE.MeshBasicMaterial({ color: 0xd4e2dc });
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.22), fixtureMat);
    fixture.position.set(0, H - 0.03, lz);
    group.add(fixture);

    const pt = new THREE.PointLight(0xcde0d8, 1.65, 10.5, 1.8);
    pt.position.set(0, H - 0.2, lz);
    group.add(pt);

    sensorLights.push({
      z: lz,
      light: pt,
      fixtureMat,
      baseIntensity: 1.65,
      flickerSeed: Math.random() * 100,
    });
  }

  // 두꺼비집 차단기 (동쪽 두꺼비집 틈 z = -25.0)
  const breakerBox = addBox(4.3, 1.45, -25.0, 0.16, 0.56, 0.42, new THREE.MeshStandardMaterial({ color: 0x383e42, roughness: 0.7 }), false);
  const breakerLedMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const breakerLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.08), breakerLedMat);
  breakerLed.position.set(4.2, 1.56, -25.0);
  group.add(breakerLed);
  const breakerGlow = new THREE.PointLight(0xff3b30, 0.75, 3.8, 2);
  breakerGlow.position.set(3.95, 1.55, -25.0);
  group.add(breakerGlow);

  // 비상계단 열쇠 (매 판 3곳 중 1곳에 랜덤 배치)
  const keyCandidates = [
    { pos: new THREE.Vector3(3.85, 0.92, -9.2), label: '엘리베이터 홀 소화전 선반' },
    { pos: new THREE.Vector3(-3.75, 1.05, -17.25), label: '서쪽 우편함 위' },
    { pos: new THREE.Vector3(-1.35, 0.24, -29.8), label: '1007호 현관 앞 바닥' },
  ];
  const chosenKey = keyCandidates[(Math.random() * keyCandidates.length) | 0];
  const keyGroup = new THREE.Group();
  keyGroup.position.copy(chosenKey.pos);
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xffd470, emissive: 0x553b08, roughness: 0.35, metalness: 0.7 });
  const keyHead = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 10), keyMat);
  const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.016), keyMat);
  keyBlade.position.x = 0.09;
  keyGroup.add(keyHead, keyBlade);
  const keyGlow = new THREE.PointLight(0xffd470, 0.65, 2.6, 2);
  keyGroup.add(keyGlow);
  group.add(keyGroup);

  // 기억 쪽지 (1004호 현관 문틈)
  const noteMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.3),
    new THREE.MeshBasicMaterial({ color: 0xece3c8, side: THREE.DoubleSide })
  );
  noteMesh.position.set(-1.54, 1.15, -13.4);
  noteMesh.rotation.y = Math.PI / 2;
  noteMesh.rotation.z = -0.09;
  group.add(noteMesh);

  // 상호작용 오브젝트 목록
  const interactables = [
    {
      id: 'key',
      kind: 'key',
      pos: chosenKey.pos.clone(),
      radius: 1.9,
      active: true,
      mesh: keyGroup,
      prompt: () => '[E] 비상계단 열쇠 줍기',
    },
    {
      id: 'breaker',
      kind: 'breaker',
      pos: new THREE.Vector3(4.1, 1.4, -25.0),
      radius: 2.0,
      active: true,
      mesh: breakerBox,
      ledMat: breakerLedMat,
      glow: breakerGlow,
      prompt: () => '[E] 두꺼비집 차단기 올리기',
    },
    {
      id: 'note_10f',
      kind: 'note',
      pos: new THREE.Vector3(-1.5, 1.2, -13.4),
      radius: 1.9,
      active: true,
      mesh: noteMesh,
      prompt: () => '[E] 1004호 문틈의 쪽지 읽기',
    },
    {
      id: 'exit',
      kind: 'exit',
      pos: new THREE.Vector3(0, 1.2, -33.5),
      radius: 2.2,
      active: true,
      mesh: exitDoor,
      prompt: (st) => {
        if (st.hasKey && st.breakerOn) return '[E] 비상계단 문 열고 9층으로 내려가기';
        if (!st.hasKey && !st.breakerOn) return '잠김 — 열쇠와 두꺼비집 전원이 필요하다';
        if (!st.hasKey) return '잠김 — 비상계단 열쇠가 필요하다';
        return '잠김 — 전자잠금 해제(두꺼비집 차단기)가 필요하다';
      },
    },
  ];

  function updateLights(time, redLightMonsterPos, breakerPulse) {
    let nearRedAlert = false;
    for (const s of sensorLights) {
      const distRed = redLightMonsterPos ? Math.abs(redLightMonsterPos.z - s.z) : 999;
      const redFactor = Math.max(0, 1 - distRed / 6.2);
      const flick = Math.sin(time * 13 + s.flickerSeed) * Math.sin(time * 29 + s.flickerSeed * 0.7);

      if (breakerPulse > 0) {
        const on = Math.sin(time * 42) > 0;
        s.light.intensity = on ? 1.5 : 0.08;
        s.light.color.setHex(0xd8f0e4);
        s.fixtureMat.color.setHex(on ? 0xeafff2 : 0x202624);
      } else if (redFactor > 0.15) {
        // 적등의 이웃 접근 시 센서등이 붉게 점멸 (무음 핵심 시각 단서)
        const pulse = 0.45 + 0.55 * (flick > -0.25 ? 1 : 0.15);
        s.light.color.setRGB(1.0, 0.12 * (1 - redFactor), 0.12 * (1 - redFactor));
        s.light.intensity = (0.7 + redFactor * 1.4) * pulse;
        s.fixtureMat.color.setHex(pulse > 0.5 ? 0xff2d2d : 0x450909);
        if (redFactor > 0.35) nearRedAlert = true;
      } else {
        const subtleFlick = flick > 0.86 ? 0.55 : 1.0;
        s.light.color.setHex(0xcde0d8);
        s.light.intensity = s.baseIntensity * subtleFlick;
        s.fixtureMat.color.setHex(subtleFlick < 0.8 ? 0x6c7974 : 0xcbe0d6);
      }
    }

    // 엘리베이터 표시등 불규칙 깜빡임
    elevDisplayMat.color.setHex(Math.sin(time * 7.5) > -0.4 ? 0xff3b30 : 0x3b0c0a);

    // 열쇠 미세 회전
    if (keyGroup.visible) {
      keyGroup.rotation.y = time * 1.6;
    }

    return { nearRedAlert };
  }

  function isInAlcove(x, z) {
    return alcoves.some((a) => x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ);
  }

  return {
    group,
    colliders,
    alcoves,
    interactables,
    sensorLights,
    spawnPos: new THREE.Vector3(0, 1.62, -1.6),
    updateLights,
    isInAlcove,
    keyHintLocation: chosenKey.label,
  };
}
