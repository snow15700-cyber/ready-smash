// 🚗 기본 로드스터 등급별 차체 비주얼 업그레이드 (5강 둥근 스포츠 튜닝카 · 8강 와이드 GT 스포츠카 · 11강 미래 하이퍼 로드스터)
//  - 진짜 빛(PointLight) 0개 · 공용 CARMAT 재질 변경 없음 · 모든 geometry/material은 caller의 geo()/mat()에 등록
//  - 좌표 규약: 앞 = -z, 뒤 = +z, 바퀴 바닥 = y 0
import * as THREE from 'three';

function extrudeProfile(shape, depth, opts = {}) {
  const { bevelThickness = 0.055, bevelSize = 0.045, bevelSegments = 3, curveSegments = 12 } = opts;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 || bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  // shape.x → car.z(앞 = -z, 뒤 = +z), shape.y → car.y, depth → car.x(-depth/2 .. +depth/2)
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

// 둥근 모서리 박스/사다리꼴 (bevel 있는 부드러운 조각)
function bevelRect(w, h, r = 0.08) {
  const s = new THREE.Shape();
  const hw = w / 2, hh = h / 2, q = Math.min(r, hw, hh);
  s.moveTo(-hw + q, -hh);
  s.lineTo(hw - q, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + q);
  s.lineTo(hw, hh - q);
  s.quadraticCurveTo(hw, hh, hw - q, hh);
  s.lineTo(-hw + q, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - q);
  s.lineTo(-hw, -hh + q);
  s.quadraticCurveTo(-hw, -hh, -hw + q, -hh);
  return s;
}

// 옆면 프로파일 생성 (진짜 휠 아치가 파인 곡선 옆 판 + 앞 펜더 볼륨)
function sideBodyShape(spec) {
  const {
    zFront, zRear, axleF, axleR, wr, archR,
    botY, noseLowY, noseTopY, fenderPeakY, cowlZ, cowlY,
    doorDipZ, doorDipY, rearHaunchZ, rearHaunchY, tailZ, tailY, tailBotY,
  } = spec;
  const s = new THREE.Shape();
  s.moveTo(zFront + 0.14, noseLowY);
  // 앞 휠 아치 전
  s.lineTo(axleF - archR, botY);
  s.absarc(axleF, wr, archR, Math.PI, 0, true);
  // 사이드 로커
  s.lineTo(axleR - archR, botY);
  s.absarc(axleR, wr, archR, Math.PI, 0, true);
  // 뒤 하단 → 리어 범퍼 곡선
  s.lineTo(zRear - 0.18, tailBotY);
  s.quadraticCurveTo(zRear + 0.04, tailBotY + 0.05, tailZ, tailY - 0.16);
  s.quadraticCurveTo(tailZ + 0.02, tailY, tailZ - 0.18, tailY + 0.02);
  // 리어 혼치(엉덩이 볼륨) → 콕핏 옆 허리선 → 앞 펜더 정점 → 낮은 노즈
  s.quadraticCurveTo(rearHaunchZ + 0.15, rearHaunchY + 0.05, rearHaunchZ, rearHaunchY);
  s.quadraticCurveTo(doorDipZ, doorDipY, cowlZ, cowlY);
  s.quadraticCurveTo(axleF + 0.44, Math.max(cowlY, fenderPeakY) + 0.03, axleF, fenderPeakY);
  s.quadraticCurveTo(zFront + 0.44, fenderPeakY + 0.02, zFront + 0.20, noseTopY);
  s.quadraticCurveTo(zFront - 0.03, noseTopY - 0.05, zFront, noseLowY + 0.12);
  s.quadraticCurveTo(zFront + 0.01, noseLowY, zFront + 0.14, noseLowY);
  return s;
}

// 보닛/뒤 데크 중앙 볼륨 프로파일 (휠 아치 없이 앞→콕핏 또는 콕핏→뒤)
function centerSectionShape(pts, botY) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], botY);
  s.lineTo(pts[pts.length - 1][0], botY);
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else s.lineTo(p[0], p[1]);
  }
  s.closePath();
  return s;
}

// 반원 휠 아치(와이드 오버펜더용)
function archFlareShape(rInner, rOuter, lipDrop = 0.06) {
  const s = new THREE.Shape();
  s.moveTo(-rOuter, -lipDrop);
  s.absarc(0, 0, rOuter, Math.PI, 0, true);
  s.lineTo(rOuter, -lipDrop);
  s.lineTo(rInner, -lipDrop);
  s.absarc(0, 0, rInner, 0, Math.PI, false);
  s.lineTo(-rOuter, -lipDrop);
  return s;
}

// 휠 하우스 안쪽 반원 가림판 (절대 펜더/보닛 위로 뚫고 나오지 않음)
function archFillShape(r, botDrop = 0.16) {
  const s = new THREE.Shape();
  s.moveTo(-r, -botDrop);
  s.absarc(0, 0, r, Math.PI, 0, true);
  s.lineTo(r, -botDrop);
  s.closePath();
  return s;
}

// 스완넥 GT 윙 지지대 프로파일
function swanNeckShape(h, backOff = 0.16) {
  const s = new THREE.Shape();
  s.moveTo(-0.18, 0);
  s.lineTo(0.06, 0);
  s.quadraticCurveTo(0.18, h * 0.48, backOff + 0.12, h + 0.04);
  s.lineTo(backOff - 0.12, h + 0.10);
  s.quadraticCurveTo(0.06, h + 0.10, -0.02, h * 0.88);
  s.quadraticCurveTo(-0.08, h * 0.45, -0.18, 0);
  return s;
}

// 고급 멀티스포크 휠 + 둥근 타이어 숄더 + 브레이크 디스크/캘리퍼
function buildPremiumWheel({ sx, wr, tireW, tier, accentHex, geo, mat, basicMat }) {
  const g = new THREE.Group();
  const phys = (color, opts = {}) => mat(new THREE.MeshPhysicalMaterial({ color, flatShading: false, ...opts }));
  const std = (color, opts = {}) => mat(new THREE.MeshStandardMaterial({ color, flatShading: false, ...opts }));

  const tireMat = std(0x16191f, { roughness: 0.86, metalness: 0.08 });
  const discMat = std(0xb9c2d0, { roughness: 0.34, metalness: 0.72 });
  const calColor = tier === 'plat' ? 0xff7a1a : tier === 'gold' ? 0xf5b82e : 0xe03131;
  const calMat = phys(calColor, { roughness: 0.25, metalness: 0.25, clearcoat: 0.9 });
  const rimCol = tier === 'plat' ? 0xf4f8ff : tier === 'gold' ? 0xffcf40 : 0xdde5f0;
  const rimMat = phys(rimCol, { roughness: 0.18, metalness: 0.65, clearcoat: 0.85 });
  const accentMat = phys(tier === 'plat' ? accentHex : rimCol, { roughness: 0.2, metalness: 0.55, clearcoat: 0.8 });
  const barrelMat = std(0x202630, { roughness: 0.38, metalness: 0.55 });

  // 광폭 타이어 본체
  const tire = new THREE.Mesh(geo(new THREE.CylinderGeometry(wr, wr, tireW, 28)), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  // 양쪽 둥근 타이어 숄더 링
  const shR = wr * 0.90;
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(geo(new THREE.TorusGeometry(shR, wr * 0.11, 10, 28)), tireMat);
    sh.rotation.y = Math.PI / 2;
    sh.position.x = side * (tireW / 2 - wr * 0.05);
    g.add(sh);
  }

  // 깊은 오목 림 배럴 + 겉 립 링
  const rimR = wr * 0.68;
  const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(rimR, rimR * 0.92, tireW + 0.015, 24, 1, true)), barrelMat);
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  const outerX = sx * (tireW / 2 + 0.032);
  const lip = new THREE.Mesh(geo(new THREE.TorusGeometry(rimR, 0.032, 10, 28)), accentMat);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = outerX;
  g.add(lip);

  // 안쪽 타공 느낌 브레이크 디스크 + 센터 허브 (고정 캘리퍼는 회전 그룹 밖에 둘 수도 있지만 휠 일체 시 가볍고 깔끔)
  const discX = sx * (tireW * 0.06);
  const disc = new THREE.Mesh(geo(new THREE.CylinderGeometry(wr * 0.46, wr * 0.46, 0.05, 20)), discMat);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = discX;
  g.add(disc);

  // 캘리퍼 (디스크 앞쪽 윗부분)
  const cal = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, wr * 0.34, wr * 0.22)), calMat);
  cal.position.set(sx * (tireW * 0.16), wr * 0.22, -wr * 0.24);
  g.add(cal);

  // 등급별 스포크 조형
  const spokeX = sx * (tireW / 2 - 0.015);
  if (tier === 'silver') {
    // 6스포크 스포츠 림
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.045, rimR * 0.96, 0.065)), rimMat);
      sp.position.set(spokeX, Math.sin(a) * rimR * 0.46, Math.cos(a) * rimR * 0.46);
      sp.rotation.x = -a + Math.PI / 2;
      g.add(sp);
    }
  } else if (tier === 'gold') {
    // 10스포크 Y형 레이싱 림
    for (let i = 0; i < 5; i++) {
      for (const spread of [-0.24, 0.24]) {
        const a = (i / 5) * Math.PI * 2 + spread * 0.45;
        const sp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.045, rimR * 0.96, 0.044)), rimMat);
        sp.position.set(spokeX, Math.sin(a) * rimR * 0.47, Math.cos(a) * rimR * 0.47);
        sp.rotation.x = -(a + spread * 0.35) + Math.PI / 2;
        g.add(sp);
      }
    }
  } else {
    // 백금 하이퍼 터빈 림 (기울어진 에어로 블레이드 + 주황 포인트)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.05, rimR * 0.94, 0.056)), i % 2 === 0 ? rimMat : accentMat);
      sp.position.set(spokeX, Math.sin(a) * rimR * 0.46, Math.cos(a) * rimR * 0.46);
      sp.rotation.x = -a + Math.PI / 2 + 0.28;
      g.add(sp);
    }
  }

  // 센터 락 너트 캡
  const cap = new THREE.Mesh(geo(new THREE.CylinderGeometry(wr * 0.16, wr * 0.19, 0.07, 14)), tier === 'plat' ? basicMat(accentHex) : accentMat);
  cap.rotation.z = Math.PI / 2;
  cap.position.x = outerX + sx * 0.01;
  g.add(cap);

  return g;
}

// 스포츠 버킷 시트 / 라운드 시트
function buildSeat({ tier, accentHex, geo, mat }) {
  const g = new THREE.Group();
  const isRace = tier !== 'silver';
  const baseMat = mat(new THREE.MeshStandardMaterial({ color: isRace ? 0x1e222a : 0x523120, roughness: 0.78 }));
  const bolsterMat = mat(new THREE.MeshStandardMaterial({ color: tier === 'plat' ? accentHex : tier === 'gold' ? 0xf5c542 : 0x6b402a, roughness: 0.6 }));
  const postMat = mat(new THREE.MeshStandardMaterial({ color: 0xbec8d6, roughness: 0.3, metalness: 0.7 }));

  const add = (geom, m, x, y, z, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo(geom), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  // 앞 = -z, 뒤 = +z → rx > 0 이 뒤로 눕는 기울기 (자연스러운 스포츠 시트 9.2°)
  const backTilt = 0.16;
  const y0 = 0.10;
  const z0 = 0.18;
  // 방석
  add(extrudeProfile(bevelRect(0.46, 0.14, 0.04), 0.54, { bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 }), baseMat, 0, 0.08, 0.0);
  // 등받이
  add(
    extrudeProfile(bevelRect(0.15, 0.64, 0.045), 0.50, { bevelThickness: 0.028, bevelSize: 0.022, bevelSegments: 2 }),
    baseMat,
    0,
    y0 + 0.32 * Math.cos(backTilt),
    z0 + 0.32 * Math.sin(backTilt),
    backTilt,
  );
  // 헤드레스트 (등받이 꼭대기에 앞쪽을 살짝 감싸듯 세움)
  add(
    extrudeProfile(bevelRect(0.13, isRace ? 0.20 : 0.17, 0.05), 0.28, { bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 2 }),
    isRace ? bolsterMat : baseMat,
    0,
    y0 + 0.72 * Math.cos(backTilt),
    z0 + 0.72 * Math.sin(backTilt) - 0.018,
    0.06,
  );
  if (!isRace) {
    // 5강 클래식 헤드레스트 금속 기둥 2개
    for (const sd of [-1, 1]) {
      add(
        new THREE.CylinderGeometry(0.014, 0.014, 0.10, 8),
        postMat,
        sd * 0.07,
        y0 + 0.65 * Math.cos(backTilt),
        z0 + 0.65 * Math.sin(backTilt),
        backTilt,
      );
    }
  }
  if (isRace) {
    // 옆 볼스터 날개 (등받이 앞쪽 -z 방향을 감싸며 같은 기울기)
    const wy = y0 + 0.28 * Math.cos(backTilt);
    const wz = z0 + 0.28 * Math.sin(backTilt) - 0.055;
    for (const sd of [-1, 1]) {
      add(new THREE.BoxGeometry(0.08, 0.50, 0.14), bolsterMat, sd * 0.265, wy, wz, backTilt, -sd * 0.06);
      add(new THREE.BoxGeometry(0.08, 0.12, 0.42), bolsterMat, sd * 0.265, 0.13, -0.02, 0, -sd * 0.10);
    }
  }
  return g;
}

// ── 메인 조립 함수: lv 5~7(silver) · 8~10(gold) · 11~13(plat)
export function buildSculptedRoadster({ lv, carHex, geo, mat, stdMat, basicMat }) {
  const tier = lv >= 11 ? 'plat' : lv >= 8 ? 'gold' : 'silver';
  const isPlat = tier === 'plat';
  const isGold = tier === 'gold';

  // 차체 기본 치수
  const bw = isPlat ? 2.66 : isGold ? 2.58 : 2.34;
  const bl = isPlat ? 4.86 : isGold ? 4.66 : 4.46;
  const wr = isPlat ? 0.42 : isGold ? 0.40 : 0.38;
  const tireW = isPlat ? 0.44 : isGold ? 0.42 : 0.34;
  const axleF = isPlat ? -1.56 : isGold ? -1.48 : -1.38;
  const axleR = isPlat ? 1.50 : isGold ? 1.44 : 1.38;
  const wheelX = bw / 2 - tireW / 2 + (isPlat ? 0.10 : isGold ? 0.09 : 0.05);
  const archR = wr + 0.08;
  const zFront = -bl / 2;
  const zRear = bl / 2;

  // 재질 팔레트 (MeshPhysicalMaterial 클리어코트 유광 도장!)
  const paintColor = isPlat ? 0xf8fbff : carHex;
  const paintMat = mat(new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: isPlat ? 0.26 : isGold ? 0.28 : 0.18,
    roughness: isPlat ? 0.16 : isGold ? 0.20 : 0.24,
    clearcoat: isPlat ? 1.0 : 0.88,
    clearcoatRoughness: 0.12,
    flatShading: false,
  }));
  const trimHex = isPlat ? carHex : isGold ? 0xf5c542 : 0xe2eeff;
  const trimMat = mat(new THREE.MeshPhysicalMaterial({
    color: trimHex,
    metalness: isPlat ? 0.28 : isGold ? 0.55 : 0.48,
    roughness: isPlat ? 0.20 : 0.24,
    clearcoat: 0.85,
  }));
  const carbonMat = mat(new THREE.MeshStandardMaterial({ color: 0x202631, roughness: 0.46, metalness: 0.22, flatShading: false }));
  const darkInnerMat = mat(new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.85, metalness: 0.05 }));
  const chromeMat = mat(new THREE.MeshPhysicalMaterial({ color: 0xf1f5fc, metalness: 0.72, roughness: 0.14, clearcoat: 0.7 }));
  const glassTintMat = mat(new THREE.MeshPhysicalMaterial({
    color: 0x16293d,
    metalness: 0.22,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: isPlat ? 0.82 : 0.86,
  }));
  const engineGlassMat = mat(new THREE.MeshPhysicalMaterial({
    color: 0x8cc8ff,
    metalness: 0.1,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  }));
  const ledWhiteMat = basicMat(isPlat ? 0xe8faff : 0xfff8dc);
  const ledCyanMat = basicMat(0x38e8ff);
  const ledRedMat = basicMat(0xff2e3d);
  const stripeMat = mat(new THREE.MeshPhysicalMaterial({
    color: isPlat ? carHex : isGold ? 0xf5c542 : 0xfaf7ef,
    metalness: isGold ? 0.38 : 0.15,
    roughness: 0.22,
    clearcoat: 0.8,
  }));

  const bodyGroup = new THREE.Group();
  const root = new THREE.Group();
  const frontBumpers = [];
  const headMeshes = [];
  const doorPivots = [];
  let wingGroup = null;

  const add = (parent, g, m, x = 0, y = 0, z = 0, cast = true) => {
    const mesh = new THREE.Mesh(geo(g), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // ── 1) 차체 높이/곡선 프로파일 (등급이 올라갈수록 더 낮고 날렵한 쐐기 실루엣 · 앞 펜더는 바퀴 위로 볼륨감 있게!)
  const prof = isPlat
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.19, noseLowY: 0.24, noseTopY: 0.56, fenderPeakY: 0.96,
        hoodCtrlY: 0.80, cowlZ: -0.58, cowlY: 0.88,
        doorDipZ: 0.22, doorDipY: 0.74, rearHaunchZ: 1.18, rearHaunchY: 1.00,
        tailZ: zRear, tailY: 0.90, tailBotY: 0.26,
        sideW: 0.44,
      }
    : isGold
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.21, noseLowY: 0.25, noseTopY: 0.60, fenderPeakY: 0.93,
        hoodCtrlY: 0.84, cowlZ: -0.52, cowlY: 0.90,
        doorDipZ: 0.25, doorDipY: 0.80, rearHaunchZ: 1.18, rearHaunchY: 0.98,
        tailZ: zRear, tailY: 0.92, tailBotY: 0.28,
        sideW: 0.44,
      }
    : {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.24, noseLowY: 0.28, noseTopY: 0.64, fenderPeakY: 0.90,
        hoodCtrlY: 0.85, cowlZ: -0.46, cowlY: 0.92,
        doorDipZ: 0.28, doorDipY: 0.86, rearHaunchZ: 1.16, rearHaunchY: 0.96,
        tailZ: zRear, tailY: 0.91, tailBotY: 0.30,
        sideW: 0.40,
      };

  // 좌·우 곡선 옆판 (진짜 반원 휠 아치!)
  const sideGeo = geo(extrudeProfile(sideBodyShape(prof), prof.sideW, {
    bevelThickness: 0.055, bevelSize: 0.04, bevelSegments: 3, curveSegments: 14,
  }));
  const innerSpan = bw - prof.sideW * 2;
  for (const sd of [-1, 1]) {
    const sx = sd * (innerSpan / 2 + prof.sideW / 2 - 0.02);
    const m = new THREE.Mesh(sideGeo, paintMat);
    m.position.x = sx;
    m.castShadow = true;
    m.receiveShadow = true;
    bodyGroup.add(m);
  }

  // 앞 보닛 중앙 덩어리 (펜더보다 살짝 낮은 유선형 곡선 보닛!)
  const hZ0 = zFront + 0.06;
  const hY0 = prof.noseTopY - 0.06;
  const hZCtrl = axleF + 0.20;
  const hYCtrl = prof.hoodCtrlY;
  const hZ1 = prof.cowlZ;
  const hY1 = prof.cowlY - 0.04;
  const hoodPt = (t) => {
    const u = 1 - t;
    return [
      u * u * hZ0 + 2 * u * t * hZCtrl + t * t * hZ1,
      u * u * hY0 + 2 * u * t * hYCtrl + t * t * hY1,
    ];
  };
  const hoodSlopeAt = (t) => {
    const [za, ya] = hoodPt(Math.max(0, t - 0.03));
    const [zb, yb] = hoodPt(Math.min(1, t + 0.03));
    return Math.atan2(yb - ya, zb - za);
  };
  const hoodShape = centerSectionShape([
    [hZ0, hY0],
    [hZCtrl, hYCtrl, hZ0, hY0],
    [hZ1, hY1],
    [prof.cowlZ + 0.22, prof.cowlY - 0.06],
  ], prof.botY + 0.04);
  add(bodyGroup, extrudeProfile(hoodShape, innerSpan + 0.14, { bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2 }), paintMat, 0, 0, 0);

  // 뒤 데크 중앙 덩어리 (11강은 엔진룸 자리를 파서 안쪽이 들여다보이게!)
  const rearDeckStart = isPlat ? 1.02 : 1.06;
  const deckShape = centerSectionShape([
    [rearDeckStart, prof.rearHaunchY - 0.04],
    [rearDeckStart + 0.25, prof.rearHaunchY + 0.02, zRear - 0.15, prof.tailY + 0.02],
    [zRear - 0.03, prof.tailY - 0.06],
  ], prof.botY + 0.04);
  if (isPlat) {
    // 11강: 낮게 깔린 엔진 베이 바닥 + 투명 유리 엔진 커버 + 빛나는 V12 코어!
    const bayBase = centerSectionShape([[rearDeckStart, 0.56], [zRear - 0.16, 0.56]], prof.botY + 0.04);
    add(bodyGroup, extrudeProfile(bayBase, innerSpan + 0.12, { bevelThickness: 0.02, bevelSize: 0.02 }), carbonMat, 0, 0, 0);
    // 뒷 테일 벽(일자형 LED 테일바를 받침)
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.14, prof.tailY - 0.28, 0.22), paintMat, 0, (prof.tailY + 0.28) / 2, zRear - 0.12);

    // V12 엔진 블록 + 실린더 뱅크 + 빛나는 하이퍼 에너지 코어
    const engY = 0.63;
    const engZ = 1.62;
    add(bodyGroup, new THREE.BoxGeometry(0.42, 0.18, 0.86), chromeMat, 0, engY, engZ, false);
    for (const sd of [-1, 1]) {
      const bank = add(bodyGroup, new THREE.BoxGeometry(0.24, 0.14, 0.82), carbonMat, sd * 0.28, engY + 0.06, engZ, false);
      bank.rotation.z = sd * 0.42;
      // 인테이크 매니폴드 은빛 파이프 4개
      for (let i = 0; i < 4; i++) {
        add(bodyGroup, new THREE.CylinderGeometry(0.032, 0.032, 0.22, 8), chromeMat, sd * 0.24, engY + 0.16, engZ - 0.27 + i * 0.18, false).rotation.z = sd * 0.35;
      }
      // 빛나는 오렌지/시안 에너지 라인
      add(bodyGroup, new THREE.BoxGeometry(0.055, 0.045, 0.78), iMatPick(sd, trimMat, ledCyanMat, basicMat, carHex), sd * 0.14, engY + 0.13, engZ, false);
    }
    // 가운데 빛나는 코어 크리스탈 바
    add(bodyGroup, new THREE.BoxGeometry(0.14, 0.08, 0.66), ledCyanMat, 0, engY + 0.14, engZ, false);

    // 투명 유리 엔진 커버 (양옆 카본 루버 프레임)
    const engCover = add(bodyGroup, new THREE.BoxGeometry(innerSpan * 0.86, 0.045, 0.96), engineGlassMat, 0, prof.rearHaunchY - 0.03, engZ - 0.02, false);
    engCover.rotation.x = 0.06;
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.BoxGeometry(0.07, 0.06, 1.0), carbonMat, sd * (innerSpan * 0.43), prof.rearHaunchY - 0.03, engZ - 0.02, false).rotation.x = 0.06;
    }
  } else {
    add(bodyGroup, extrudeProfile(deckShape, innerSpan + 0.14, { bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2 }), paintMat, 0, 0, 0);
  }

  // 콕핏 바닥 통 + 앞 그릴 뒤 가림벽 + 좌·우 반원 휠 하우스 안쪽 가림판 (보닛 위로 절대 튀어나오지 않게!)
  add(bodyGroup, new THREE.BoxGeometry(bw - 0.24, 0.12, 1.82), darkInnerMat, 0, prof.botY + 0.05, 0.30, false);
  const noseBackH = Math.max(0.18, prof.noseTopY - prof.botY - 0.14);
  add(bodyGroup, new THREE.BoxGeometry(innerSpan + 0.08, noseBackH, 0.14), darkInnerMat, 0, prof.botY + noseBackH / 2 + 0.02, zFront + 0.22, false);
  const archLinerGeo = geo(extrudeProfile(archFillShape(archR - 0.015, Math.min(0.16, wr - prof.botY)), 0.08, { bevelThickness: 0, bevelSize: 0, curveSegments: 14 }));
  for (const ax of [axleF, axleR]) {
    for (const sd of [-1, 1]) {
      const liner = new THREE.Mesh(archLinerGeo, darkInnerMat);
      liner.position.set(sd * (innerSpan / 2 - 0.01), wr, ax);
      liner.receiveShadow = true;
      bodyGroup.add(liner);
    }
  }

  // ── 2) 보닛 곡선에 딱 붙는 경주 줄무늬 & 파워 돔 / 에어덕트
  const stripeShape = new THREE.Shape();
  const sSteps = 12;
  for (let i = 0; i <= sSteps; i++) {
    const t = 0.06 + (i / sSteps) * 0.90;
    const [sz, sy] = hoodPt(t);
    if (i === 0) stripeShape.moveTo(sz, sy + 0.044);
    else stripeShape.lineTo(sz, sy + 0.044);
  }
  for (let i = sSteps; i >= 0; i--) {
    const t = 0.06 + (i / sSteps) * 0.90;
    const [sz, sy] = hoodPt(t);
    stripeShape.lineTo(sz, sy + 0.016);
  }
  stripeShape.closePath();
  const hoodStripeGeo = geo(extrudeProfile(stripeShape, isPlat ? 0.16 : 0.18, { bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }));
  for (const sd of [-1, 1]) {
    const st = new THREE.Mesh(hoodStripeGeo, stripeMat);
    st.position.x = sd * (isPlat ? 0.24 : 0.22);
    st.receiveShadow = true;
    bodyGroup.add(st);
  }
  const [, hoodMidSurfaceY] = hoodPt(0.5);
  const hoodBaseY = hoodMidSurfaceY + 0.03;
  if (isGold) {
    // 8강: 보닛 파워 돔 + 깊게 파인 듀얼 에어덕트 (곡면 기울기에 정확히 밀착)
    const [dz, dy] = hoodPt(0.58);
    const dSlope = hoodSlopeAt(0.58);
    const dome = add(bodyGroup, extrudeProfile(bevelRect(0.84, 0.075, 0.03), 0.72, { bevelThickness: 0.02, bevelSize: 0.015 }), paintMat, 0, dy + 0.036, dz);
    dome.rotation.x = -dSlope;
    const [vz, vy] = hoodPt(0.52);
    const vSlope = hoodSlopeAt(0.52);
    for (const sd of [-1, 1]) {
      const vent = add(bodyGroup, new THREE.BoxGeometry(0.24, 0.035, 0.40), darkInnerMat, sd * 0.48, vy + 0.026, vz, false);
      vent.rotation.x = -vSlope;
    }
  }
  if (isPlat) {
    // 11강: 앞 노즈 중앙 S-덕트 공기 배출구 (곡면 기울기에 정확히 밀착)
    const [sz, sy] = hoodPt(0.32);
    const sSlope = hoodSlopeAt(0.32);
    const sDuct = add(bodyGroup, new THREE.BoxGeometry(0.68, 0.06, 0.50), darkInnerMat, 0, sy + 0.026, sz, false);
    sDuct.rotation.x = -sSlope;
    add(bodyGroup, new THREE.BoxGeometry(0.05, 0.03, 0.48), ledCyanMat, 0, sy + 0.052, sz, false).rotation.x = -sSlope;
  }

  // ── 3) 앞 범퍼 · 그릴 · 스플리터 (찌그러짐 시 frontBumpers로 기울어짐!)
  const bumperGroup = new THREE.Group();
  bumperGroup.position.set(0, prof.botY, zFront);
  bodyGroup.add(bumperGroup);
  frontBumpers.push(bumperGroup);

  // 메인 스플리터 판 (깔끔하고 스포티하게 몸체 쪽으로 당김)
  const splitW = bw + (isPlat ? 0.20 : isGold ? 0.16 : 0.08);
  const splitLen = isPlat ? 0.40 : isGold ? 0.36 : 0.30;
  const splitZ = isPlat ? -0.02 : isGold ? -0.01 : 0.02;
  add(bumperGroup, extrudeProfile(bevelRect(splitLen, 0.07, 0.03), splitW, { bevelThickness: 0.02, bevelSize: 0.018 }), carbonMat, 0, 0.0, splitZ);
  // 스플리터 앞 포인트 립
  add(bumperGroup, extrudeProfile(bevelRect(0.07, 0.04, 0.015), splitW + 0.02, { bevelThickness: 0.01, bevelSize: 0.01 }), trimMat, 0, 0.025, splitZ - splitLen / 2, false);
  // 그릴 개구부
  const grilleW = isPlat ? 1.50 : isGold ? 1.44 : 1.18;
  const grilleH = isGold ? 0.28 : 0.24;
  add(bumperGroup, extrudeProfile(bevelRect(0.18, grilleH, 0.03), grilleW, { bevelThickness: 0.015, bevelSize: 0.015 }), darkInnerMat, 0, 0.18, -0.02, false);
  // 가로 슬랫 / 에어 인테이크 날
  if (isPlat || isGold) {
    for (const sd of [-1, 1]) {
      add(bumperGroup, new THREE.BoxGeometry(0.42, grilleH - 0.04, 0.20), darkInnerMat, sd * (bw * 0.36), 0.18, 0.0, false);
      // 공격적 카나드 윙렛
      const can = add(bumperGroup, new THREE.BoxGeometry(0.14, 0.045, 0.42), isPlat ? trimMat : carbonMat, sd * (bw / 2 + 0.09), 0.19, 0.04);
      can.rotation.z = sd * 0.15;
    }
    add(bumperGroup, new THREE.BoxGeometry(0.08, grilleH, 0.16), carbonMat, -grilleW * 0.26, 0.18, -0.06, false);
    add(bumperGroup, new THREE.BoxGeometry(0.08, grilleH, 0.16), carbonMat, grilleW * 0.26, 0.18, -0.06, false);
  } else {
    // 5강: 가로 은빛 그릴 바
    add(bumperGroup, new THREE.BoxGeometry(grilleW - 0.08, 0.035, 0.08), chromeMat, 0, 0.20, -0.10, false);
    add(bumperGroup, new THREE.BoxGeometry(grilleW - 0.14, 0.025, 0.08), chromeMat, 0, 0.12, -0.10, false);
  }

  // ── 4) LED 헤드라이트 (어두운 하우징 + 밝은 눈매) & 테일램프
  const hlY = isPlat ? 0.48 : isGold ? 0.53 : 0.58;
  const hlZ = zFront + 0.04;
  for (const sd of [-1, 1]) {
    if (isPlat) {
      // 11강: 날카로운 일자+송곳니 시안/화이트 DRL
      add(bodyGroup, new THREE.BoxGeometry(0.56, 0.11, 0.16), darkInnerMat, sd * (bw * 0.34), hlY, hlZ - 0.02, false);
      const hl = add(bodyGroup, new THREE.BoxGeometry(0.50, 0.055, 0.10), ledWhiteMat.clone(), sd * (bw * 0.34), hlY + 0.015, hlZ - 0.09, false);
      mat(hl.material);
      hl.rotation.z = sd * 0.10;
      headMeshes.push(hl);
      add(bodyGroup, new THREE.BoxGeometry(0.46, 0.03, 0.08), ledCyanMat, sd * (bw * 0.34), hlY - 0.03, hlZ - 0.09, false);
    } else if (isGold) {
      // 8강: 날카로운 V자/화살촉 LED 눈매
      const bez = add(bodyGroup, new THREE.BoxGeometry(0.56, 0.15, 0.16), darkInnerMat, sd * (bw * 0.34), hlY, hlZ - 0.01, false);
      bez.rotation.z = sd * 0.14;
      const hl = add(bodyGroup, new THREE.BoxGeometry(0.48, 0.085, 0.10), ledWhiteMat.clone(), sd * (bw * 0.34), hlY, hlZ - 0.08, false);
      mat(hl.material);
      hl.rotation.z = sd * 0.16;
      headMeshes.push(hl);
    } else {
      // 5강: 둥근 스포츠 LED 프로젝터 하우징
      const bez = add(bodyGroup, new THREE.BoxGeometry(0.48, 0.18, 0.14), darkInnerMat, sd * (bw * 0.33), hlY, hlZ - 0.01, false);
      bez.rotation.z = sd * 0.06;
      const hl = add(bodyGroup, new THREE.CylinderGeometry(0.085, 0.085, 0.08, 14), ledWhiteMat.clone(), sd * (bw * 0.33), hlY, hlZ - 0.07, false);
      mat(hl.material);
      hl.rotation.x = Math.PI / 2;
      headMeshes.push(hl);
    }
  }

  // 뒤 테일램프
  const tlY = prof.tailY - 0.20;
  if (isPlat) {
    // 11강: 좌우 관통 미래형 일자 LED 라이트바
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.28, 0.14, 0.10), darkInnerMat, 0, tlY, zRear + 0.02, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.36, 0.065, 0.08), ledRedMat, 0, tlY, zRear + 0.06, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.56, 0.028, 0.09), ledCyanMat, 0, tlY + 0.05, zRear + 0.065, false);
  } else {
    for (const sd of [-1, 1]) {
      if (isGold) {
        add(bodyGroup, new THREE.BoxGeometry(0.62, 0.15, 0.10), darkInnerMat, sd * (bw * 0.32), tlY, zRear + 0.02, false);
        add(bodyGroup, new THREE.BoxGeometry(0.54, 0.075, 0.08), ledRedMat, sd * (bw * 0.32), tlY, zRear + 0.06, false);
      } else {
        // 5강: 클래식 스포츠 듀얼 원형 링
        const t1 = add(bodyGroup, new THREE.TorusGeometry(0.11, 0.032, 8, 16), ledRedMat, sd * (bw * 0.33), tlY, zRear + 0.06, false);
        t1.castShadow = false;
        add(bodyGroup, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), darkInnerMat, sd * (bw * 0.33), tlY, zRear + 0.04, false).rotation.x = Math.PI / 2;
      }
    }
  }
  // 번호판 자리
  add(bodyGroup, new THREE.BoxGeometry(0.68, 0.20, 0.04), chromeMat, 0, prof.tailBotY + 0.28, zRear + 0.06, false);

  // ── 5) 사이드 스커트 · 곡면 와이드 오버펜더(8/11강) · 사이드 인테이크
  for (const sd of [-1, 1]) {
    const skirtX = sd * (bw / 2 + (isPlat ? 0.06 : isGold ? 0.05 : 0.02));
    add(bodyGroup, extrudeProfile(bevelRect(Math.abs(axleR - axleF) - archR * 1.9, 0.085, 0.025), 0.18, { bevelThickness: 0.015, bevelSize: 0.01 }), carbonMat, skirtX, prof.botY + 0.03, (axleF + axleR) / 2);
    add(bodyGroup, new THREE.BoxGeometry(0.06, 0.035, Math.abs(axleR - axleF) - archR * 1.95), trimMat, skirtX + sd * 0.07, prof.botY + 0.07, (axleF + axleR) / 2, false);

    // 8·11강: 둥근 반원형 곡면 와이드 오버펜더 (펜더 곡선 안에 딱 맞아떨어지고 바퀴 면은 100% 개방!)
    if (isGold || isPlat) {
      const flareGeo = geo(extrudeProfile(archFlareShape(archR - 0.04, archR + (isPlat ? 0.045 : 0.04), 0.08), isPlat ? 0.15 : 0.14, {
        bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 2, curveSegments: 16,
      }));
      for (const ax of [axleF, axleR]) {
        const fl = new THREE.Mesh(flareGeo, paintMat);
        fl.position.set(sd * (bw / 2 + 0.035), wr, ax);
        fl.castShadow = true;
        bodyGroup.add(fl);
      }
      // 문 뒤 사이드 에어 인테이크 (닫힌 시저 도어와 안 겹치게 뒤쪽으로 배치)
      const inZ = isPlat ? 0.80 : 0.78;
      const inG = add(bodyGroup, new THREE.BoxGeometry(0.14, isPlat ? 0.34 : 0.30, 0.36), darkInnerMat, sd * (bw / 2 + 0.01), prof.doorDipY - 0.12, inZ, false);
      inG.rotation.y = -sd * 0.10;
      add(bodyGroup, new THREE.BoxGeometry(0.05, isPlat ? 0.36 : 0.32, 0.06), trimMat, sd * (bw / 2 + 0.05), prof.doorDipY - 0.12, inZ - 0.18, false);
    }

    // 11강: 플라잉 버트레스 에어로 핀
    if (isPlat) {
      const butt = add(bodyGroup, new THREE.BoxGeometry(0.12, 0.18, 0.92), paintMat, sd * (bw * 0.38), prof.rearHaunchY + 0.06, 1.32);
      butt.rotation.x = 0.22;
      add(bodyGroup, new THREE.BoxGeometry(0.04, 0.045, 0.88), trimMat, sd * (bw * 0.38 + sd * 0.05), prof.rearHaunchY + 0.14, 1.32, false).rotation.x = 0.22;
    }
  }

  // ── 6) 앞유리 + 사이드미러 + 콕핏 실내(대시보드·계기판·핸들·시트·롤후프·스피드스터 혹)
  // 앞 = -z, 뒤 = +z → rx > 0 이 뒤로 자연스럽게 누운 앞유리
  const wsW = isPlat ? bw * 0.78 : bw * 0.82;
  const wsH = isPlat ? 0.54 : isGold ? 0.60 : 0.64;
  const wsTilt = isPlat ? 0.66 : isGold ? 0.58 : 0.48;
  const wsBotY = prof.cowlY - 0.02;
  const wsBotZ = prof.cowlZ + 0.02;
  const wsCY = wsBotY + (wsH / 2) * Math.cos(wsTilt);
  const wsCZ = wsBotZ + (wsH / 2) * Math.sin(wsTilt);
  const ws = add(bodyGroup, extrudeProfile(bevelRect(0.05, wsH, 0.02), wsW, { bevelThickness: 0.015, bevelSize: 0.01 }), glassTintMat, 0, wsCY, wsCZ, false);
  ws.rotation.x = wsTilt;
  // A필러 & 상단 프레임
  const frameM = isPlat ? carbonMat : isGold ? carbonMat : chromeMat;
  for (const sd of [-1, 1]) {
    const ap = add(bodyGroup, new THREE.BoxGeometry(0.07, wsH + 0.06, 0.08), frameM, sd * (wsW / 2), wsCY, wsCZ);
    ap.rotation.x = wsTilt;
    // 유선형 사이드미러
    add(bodyGroup, new THREE.BoxGeometry(0.14, 0.05, 0.08), frameM, sd * (bw / 2 + 0.06), prof.cowlY + 0.08, prof.cowlZ + 0.18);
    add(bodyGroup, extrudeProfile(bevelRect(0.24, 0.12, 0.04), 0.22, { bevelThickness: 0.02, bevelSize: 0.015 }), paintMat, sd * (bw / 2 + 0.18), prof.cowlY + 0.12, prof.cowlZ + 0.22);
  }
  const topY = wsBotY + wsH * Math.cos(wsTilt);
  const topZ = wsBotZ + wsH * Math.sin(wsTilt);
  const topBar = add(bodyGroup, new THREE.BoxGeometry(wsW + 0.08, 0.055, 0.07), frameM, 0, topY, topZ);
  topBar.rotation.x = wsTilt;

  // 대시보드 + 계기판 + 핸들
  add(bodyGroup, new THREE.BoxGeometry(innerSpan + 0.18, 0.24, 0.42), darkInnerMat, 0, prof.cowlY - 0.14, prof.cowlZ + 0.16, false);
  const steer = add(bodyGroup, new THREE.TorusGeometry(0.16, 0.032, 8, 16), chromeMat, -0.46, prof.cowlY - 0.04, prof.cowlZ + 0.36, false);
  steer.rotation.x = -0.5;
  for (const gx of [-0.55, -0.37]) {
    add(bodyGroup, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), isPlat ? ledCyanMat : trimMat, gx, prof.cowlY - 0.03, prof.cowlZ + 0.24, false).rotation.x = Math.PI / 2;
  }

  // 시트 2개 + 아치형 롤후프 + 스피드스터 쌍 혹(8/11강)
  for (const sd of [-1, 1]) {
    const seat = buildSeat({ tier, accentHex: carHex, geo, mat });
    seat.position.set(sd * 0.46, prof.botY + 0.11, 0.40);
    bodyGroup.add(seat);

    // 아치형 쌍 롤후프
    const hoop = add(bodyGroup, new THREE.TorusGeometry(0.24, 0.042, 8, 16, Math.PI), isPlat ? trimMat : isGold ? trimMat : chromeMat, sd * 0.46, prof.rearHaunchY - 0.02, 0.96);
    hoop.castShadow = true;

    // 8·11강: 시트 뒤 유선형 스피드스터 쌍 혹 (페어링)
    if (isGold || isPlat) {
      const hump = centerSectionShape([
        [0.98, prof.rearHaunchY],
        [1.12, prof.rearHaunchY + 0.26, 1.44, prof.rearHaunchY + 0.18],
        [1.76, prof.rearHaunchY - 0.02],
      ], prof.rearHaunchY - 0.06);
      const hm = add(bodyGroup, extrudeProfile(hump, 0.40, { bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 }), paintMat, sd * 0.48, 0, 0);
      hm.castShadow = true;
    }
  }

  // ── 7) 리어 디퓨저 + 대형 쌍 배기구 (8강+ 티타늄 열변색/발광 링)
  const diffW = bw * 0.90;
  add(bodyGroup, extrudeProfile(bevelRect(0.42, 0.22, 0.03), diffW, { bevelThickness: 0.02, bevelSize: 0.02 }), carbonMat, 0, prof.tailBotY + 0.02, zRear - 0.02);
  const finCount = isPlat ? 5 : isGold ? 4 : 3;
  for (let i = 0; i < finCount; i++) {
    const fx = ((i / (finCount - 1)) - 0.5) * (diffW * 0.78);
    add(bodyGroup, new THREE.BoxGeometry(0.05, 0.24, 0.34), isPlat ? trimMat : carbonMat, fx, prof.tailBotY + 0.03, zRear + 0.08);
  }
  const exY = prof.tailBotY + 0.14;
  const exOffset = isPlat ? 0.58 : 0.54;
  for (const sd of [-1, 1]) {
    const ex = add(bodyGroup, new THREE.CylinderGeometry(isPlat ? 0.13 : 0.115, isPlat ? 0.14 : 0.125, 0.38, 14), chromeMat, sd * exOffset, exY, zRear + 0.05);
    ex.rotation.x = Math.PI / 2;
    add(bodyGroup, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), darkInnerMat, sd * exOffset, exY, zRear + 0.22, false).rotation.x = Math.PI / 2;
    if (isGold || isPlat) {
      add(bodyGroup, new THREE.TorusGeometry(isPlat ? 0.125 : 0.112, 0.018, 8, 18), isPlat ? ledCyanMat : basicMat(0x45a3ff), sd * exOffset, exY, zRear + 0.23, false);
    }
  }

  // ── 8) 8·11강 스완넥 GT 카본 리어 윙
  if (isGold || isPlat) {
    wingGroup = new THREE.Group();
    const wingY = prof.tailY + 0.02;
    const wingZ = zRear - 0.34;
    wingGroup.position.set(0, wingY, wingZ);
    const wgW = isPlat ? bw + 0.42 : bw + 0.34;
    const wgH = isPlat ? 0.72 : 0.78;
    const snGeo = geo(extrudeProfile(swanNeckShape(wgH, 0.18), 0.075, { bevelThickness: 0.015, bevelSize: 0.012 }));
    for (const sd of [-1, 1]) {
      const sn = new THREE.Mesh(snGeo, carbonMat);
      sn.position.x = sd * 0.58;
      sn.castShadow = true;
      wingGroup.add(sn);
      // 각진 엔드플레이트
      const ep = add(wingGroup, extrudeProfile(bevelRect(0.76, 0.36, 0.06), 0.06, { bevelThickness: 0.012, bevelSize: 0.01 }), trimMat, sd * (wgW / 2), wgH + 0.04, 0.18);
      ep.rotation.x = 0.08;
    }
    // 메인 에어로 블레이드 (곡선 단면 느낌)
    const blade = add(wingGroup, extrudeProfile(bevelRect(0.56, 0.085, 0.03), wgW, { bevelThickness: 0.015, bevelSize: 0.012 }), isPlat ? paintMat : carbonMat, 0, wgH + 0.04, 0.18);
    blade.rotation.x = 0.14;
    add(wingGroup, new THREE.BoxGeometry(wgW + 0.02, 0.04, 0.09), trimMat, 0, wgH + 0.09, 0.43, false);
    bodyGroup.add(wingGroup);
  }

  // ── 9) 11강 전용 유선형 시저 도어 (닫혔을 때 옆선 밀착 · 열리면 위로 우아하게 · 깜빡임 없음)
  if (isPlat) {
    const dLen = 1.00;
    const dH = 0.48;
    const dZFront = -0.44;
    for (const sd of [-1, 1]) {
      const piv = new THREE.Group();
      piv.rotation.order = 'YXZ';
      piv.position.set(sd * (bw / 2 + 0.02), prof.doorDipY - 0.22, dZFront);
      // 바깥 백금 곡면 문 판 (로컬 X 범위 -0.075 .. +0.075)
      add(piv, extrudeProfile(bevelRect(dLen, dH, 0.08), 0.10, { bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 }), paintMat, 0, 0, dLen / 2);
      // 안쪽 카본 트림 (안쪽 면 -0.088 로 뚜렷하게 분리)
      add(piv, new THREE.BoxGeometry(0.032, dH * 0.82, dLen * 0.84), carbonMat, -sd * 0.072, 0, dLen / 2, false);
      // 주황 하이라이트 에어로 줄 (바깥 면 +0.092 로 겹침·깜빡임 0)
      add(piv, new THREE.BoxGeometry(0.026, 0.065, dLen * 0.84), trimMat, sd * 0.079, dH * 0.20, dLen / 2, false);
      // 시안 LED 악센트 슬릿 (바깥 면 +0.089 로 겹침·깜빡임 0)
      add(piv, new THREE.BoxGeometry(0.022, 0.026, dLen * 0.64), ledCyanMat, sd * 0.078, -dH * 0.12, dLen / 2 + 0.06, false);
      bodyGroup.add(piv);
      doorPivots.push({ piv, sd });
    }
  }

  // ── 10) 고급 바퀴 4개 (y = wr 회전 그룹)
  const wheels = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const az = sz < 0 ? axleF : axleR;
      const wg = buildPremiumWheel({ sx, wr, tireW, tier, accentHex: carHex, geo, mat, basicMat });
      wg.position.set(sx * wheelX, wr, az);
      root.add(wg);
      wheels.push({ g: wg, sx, sz, x: sx * wheelX, z: az });
    }
  }

  return {
    root,
    bodyGroup,
    wheels,
    frontBumpers,
    headMeshes,
    wingGroup,
    doorPivots,
    anchors: {
      bw, bl, wr, tireW, wheelX, axle: Math.abs(axleR),
      front: zFront,
      doorH: 0.44,
      hood: { z0: zFront + 0.30, z1: prof.cowlZ, y: hoodBaseY + 0.02 },
      sideWing: { z: 0.28, y: prof.botY + 0.28, span: 1.38 },
      dentSpot: { z: 0.28, y: prof.doorDipY - 0.18, x: bw / 2 + 0.02 },
      head: { x: bw * 0.34, y: hlY, z: zFront - 0.06 },
      exhaustY: exY,
      exhaustOffset: exOffset,
      rearZ: zRear + 0.06,
      bodyTopY: prof.cowlY,
      sideAccentY: prof.botY + 0.11,
      hoodLineY: hoodBaseY + 0.03,
      stanceDrop: 0, // 이미 낮춰진 프로파일!
    },
  };
}

function iMatPick(sd, trimMat, ledCyanMat, basicMat, carHex) {
  return sd < 0 ? ledCyanMat : basicMat(carHex);
}
