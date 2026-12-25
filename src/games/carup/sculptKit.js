// 🚗 5종 등급별 차체 진화 공용 조각 키트 (카트라이더·로켓 리그 톤, PointLight 0개, CARMAT 비변경)
//  - 좌표 규약: 앞 = -z, 뒤 = +z, 오른쪽 = +x, 위 = +y, 바퀴 바닥 = y 0
import * as THREE from 'three';

export function extrudeProfile(shape, depth, opts = {}) {
  const { bevelThickness = 0.055, bevelSize = 0.04, bevelSegments = 3, curveSegments = 12 } = opts;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 || bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  // shape.x → car.z, shape.y → car.y, depth → car.x(-depth/2 .. +depth/2)
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export function bevelRect(w, h, r = 0.08) {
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

// pts는 앞→뒤 순서, 내부 루프는 뒤→앞 순서로 그려짐(4개 원소 = [cpx, cpy, x, y])
export function centerSectionShape(pts, botY) {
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

// 반원 휠 아치(와이드 오버펜더)
export function archFlareShape(rInner, rOuter, lipDrop = 0.08) {
  const s = new THREE.Shape();
  s.moveTo(-rOuter, -lipDrop);
  s.absarc(0, 0, rOuter, Math.PI, 0, true);
  s.lineTo(rOuter, -lipDrop);
  s.lineTo(rInner, -lipDrop);
  s.absarc(0, 0, rInner, 0, Math.PI, false);
  s.lineTo(-rOuter, -lipDrop);
  return s;
}

// 휠 하우스 안쪽 반원 가림판 (보닛·펜더 위로 절대 뚫고 나오지 않음)
export function archFillShape(r, botDrop = 0.16) {
  const s = new THREE.Shape();
  s.moveTo(-r, -botDrop);
  s.absarc(0, 0, r, Math.PI, 0, true);
  s.lineTo(r, -botDrop);
  s.closePath();
  return s;
}

// 스완넥 GT 윙 지지대 프로파일
export function swanNeckShape(h, backOff = 0.18) {
  const s = new THREE.Shape();
  s.moveTo(-0.18, 0);
  s.lineTo(0.06, 0);
  s.quadraticCurveTo(0.18, h * 0.48, backOff + 0.12, h + 0.04);
  s.lineTo(backOff - 0.12, h + 0.10);
  s.quadraticCurveTo(0.06, h + 0.10, -0.02, h * 0.88);
  s.quadraticCurveTo(-0.08, h * 0.45, -0.18, 0);
  return s;
}

// 곡선 보닛 헬퍼 (줄무늬·파워돔·덕트를 곡면에 정확히 밀착)
export function buildHoodCurve(z0, y0, zCtrl, yCtrl, z1, y1) {
  const pt = (t) => {
    const u = 1 - t;
    return [
      u * u * z0 + 2 * u * t * zCtrl + t * t * z1,
      u * u * y0 + 2 * u * t * yCtrl + t * t * y1,
    ];
  };
  const slopeAt = (t) => {
    const [za, ya] = pt(Math.max(0, t - 0.03));
    const [zb, yb] = pt(Math.min(1, t + 0.03));
    return Math.atan2(yb - ya, zb - za);
  };
  const makeStripeGeo = (width, yLift = 0.044, yThick = 0.028, tStart = 0.06, tEnd = 0.94) => {
    const s = new THREE.Shape();
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const t = tStart + (i / steps) * (tEnd - tStart);
      const [sz, sy] = pt(t);
      if (i === 0) s.moveTo(sz, sy + yLift);
      else s.lineTo(sz, sy + yLift);
    }
    for (let i = steps; i >= 0; i--) {
      const t = tStart + (i / steps) * (tEnd - tStart);
      const [sz, sy] = pt(t);
      s.lineTo(sz, sy + yLift - yThick);
    }
    s.closePath();
    return extrudeProfile(s, width, { bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  };
  const makeHoodShape = (botY, cowlExtZ = 0.18, cowlExtY = 0.02) => centerSectionShape([
    [z0, y0],
    [zCtrl, yCtrl, z0, y0],
    [z1, y1],
    [z1 + cowlExtZ, y1 - cowlExtY],
  ], botY);
  return { pt, slopeAt, makeStripeGeo, makeHoodShape };
}

// 옆면 프로파일 생성 (진짜 반원 휠 아치 + 앞·뒤 볼륨 펜더)
export function makeSideBodyShape(spec) {
  const {
    zFront, zRear, axleF, axleR, wr, archR,
    botY, noseLowY, noseTopY, fenderPeakY, cowlZ, cowlY,
    beltMidZ, beltMidY, rearHaunchZ, rearHaunchY, tailZ, tailY, tailBotY,
  } = spec;
  const s = new THREE.Shape();
  s.moveTo(zFront + 0.16, noseLowY);
  s.lineTo(axleF - archR, botY);
  s.absarc(axleF, wr, archR, Math.PI, 0, true);
  s.lineTo(axleR - archR, botY);
  s.absarc(axleR, wr, archR, Math.PI, 0, true);
  s.lineTo(zRear - 0.18, tailBotY);
  s.quadraticCurveTo(zRear + 0.04, tailBotY + 0.05, tailZ, tailY - 0.16);
  s.quadraticCurveTo(tailZ + 0.02, tailY, tailZ - 0.18, tailY + 0.02);
  s.quadraticCurveTo(rearHaunchZ + 0.16, rearHaunchY + 0.04, rearHaunchZ, rearHaunchY);
  s.quadraticCurveTo(beltMidZ, beltMidY, cowlZ, cowlY);
  s.quadraticCurveTo(axleF + 0.44, Math.max(cowlY, fenderPeakY) + 0.02, axleF, fenderPeakY);
  s.quadraticCurveTo(zFront + 0.42, fenderPeakY + 0.02, zFront + 0.20, noseTopY);
  s.quadraticCurveTo(zFront - 0.03, noseTopY - 0.05, zFront, noseLowY + 0.12);
  s.quadraticCurveTo(zFront + 0.01, noseLowY, zFront + 0.16, noseLowY);
  return s;
}

// 등급별 재질 팔레트 (MeshPhysicalMaterial 클리어코트)
export function makeSculptPalette({ tier, carHex, paintOverride, trimOverride, stripeOverride, ledAccentHex = 0x38e8ff, mat, basicMat }) {
  const isPlat = tier === 'plat';
  const isGold = tier === 'gold';
  const paintColor = isPlat ? 0xf8fbff : (paintOverride ?? carHex);
  const paintMat = mat(new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: isPlat ? 0.26 : isGold ? 0.30 : 0.22,
    roughness: isPlat ? 0.16 : isGold ? 0.20 : 0.24,
    clearcoat: isPlat ? 1.0 : 0.88,
    clearcoatRoughness: 0.12,
    flatShading: false,
  }));
  const trimHex = trimOverride ?? (isPlat ? carHex : isGold ? 0xf5c542 : 0xe2eeff);
  const trimMat = mat(new THREE.MeshPhysicalMaterial({
    color: trimHex,
    metalness: isPlat ? 0.30 : isGold ? 0.56 : 0.48,
    roughness: isPlat ? 0.20 : 0.24,
    clearcoat: 0.85,
  }));
  const stripeHex = stripeOverride ?? (isPlat ? carHex : isGold ? 0xf5c542 : 0xfaf7ef);
  const stripeMat = mat(new THREE.MeshPhysicalMaterial({
    color: stripeHex,
    metalness: isGold ? 0.40 : 0.18,
    roughness: 0.22,
    clearcoat: 0.82,
  }));
  const carbonMat = mat(new THREE.MeshStandardMaterial({ color: 0x202631, roughness: 0.46, metalness: 0.22, flatShading: false }));
  const darkInnerMat = mat(new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.86, metalness: 0.05 }));
  const chromeMat = mat(new THREE.MeshPhysicalMaterial({ color: 0xf1f5fc, metalness: 0.72, roughness: 0.14, clearcoat: 0.72 }));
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
  const ledCyanMat = basicMat(ledAccentHex);
  const ledRedMat = basicMat(0xff2e3d);
  const accentBasicMat = basicMat(isPlat ? carHex : ledAccentHex);
  return {
    paintMat, trimMat, stripeMat, carbonMat, darkInnerMat, chromeMat,
    glassTintMat, engineGlassMat, ledWhiteMat, ledCyanMat, ledRedMat, accentBasicMat,
  };
}

// 고급 멀티스포크 휠 (+ SUV용 오프로드 트레드 러그)
export function buildPremiumWheel({ sx, wr, tireW, tier, accentHex, offroad = false, geo, mat, basicMat }) {
  const g = new THREE.Group();
  const phys = (color, opts = {}) => mat(new THREE.MeshPhysicalMaterial({ color, flatShading: false, ...opts }));
  const std = (color, opts = {}) => mat(new THREE.MeshStandardMaterial({ color, flatShading: false, ...opts }));

  const tireMat = std(0x16191f, { roughness: offroad ? 0.90 : 0.86, metalness: 0.08 });
  const discMat = std(0xb9c2d0, { roughness: 0.34, metalness: 0.72 });
  const calColor = tier === 'plat' ? accentHex : tier === 'gold' ? 0xf5b82e : 0xe03131;
  const calMat = phys(calColor, { roughness: 0.25, metalness: 0.25, clearcoat: 0.9 });
  const rimCol = tier === 'plat' ? 0xf4f8ff : tier === 'gold' ? 0xffcf40 : 0xdde5f0;
  const rimMat = phys(rimCol, { roughness: 0.18, metalness: 0.65, clearcoat: 0.85 });
  const accentMat = phys(tier === 'plat' ? accentHex : rimCol, { roughness: 0.2, metalness: 0.55, clearcoat: 0.8 });
  const barrelMat = std(0x202630, { roughness: 0.38, metalness: 0.55 });

  const tire = new THREE.Mesh(geo(new THREE.CylinderGeometry(wr, wr, tireW, 26)), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  const shR = wr * 0.90;
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(geo(new THREE.TorusGeometry(shR, wr * 0.11, 10, 26)), tireMat);
    sh.rotation.y = Math.PI / 2;
    sh.position.x = side * (tireW / 2 - wr * 0.05);
    g.add(sh);
  }

  if (offroad) {
    // 튼튼한 오프로드 타이어 숄더 블록
    const lugGeo = geo(new THREE.BoxGeometry(tireW * 0.86, 0.036, 0.095));
    const count = 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, tireMat);
      lug.position.set(0, Math.sin(a) * (wr - 0.005), Math.cos(a) * (wr - 0.005));
      lug.rotation.x = -a + Math.PI / 2;
      g.add(lug);
    }
  }

  const rimR = wr * (offroad ? 0.60 : 0.68);
  const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(rimR, rimR * 0.92, tireW + 0.015, 22, 1, true)), barrelMat);
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  const outerX = sx * (tireW / 2 + 0.032);
  const lip = new THREE.Mesh(geo(new THREE.TorusGeometry(rimR, 0.032, 10, 26)), accentMat);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = outerX;
  g.add(lip);

  const disc = new THREE.Mesh(geo(new THREE.CylinderGeometry(wr * 0.44, wr * 0.44, 0.05, 18)), discMat);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = sx * (tireW * 0.06);
  g.add(disc);

  const cal = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, wr * 0.32, wr * 0.21)), calMat);
  cal.position.set(sx * (tireW * 0.16), wr * 0.20, -wr * 0.22);
  g.add(cal);

  const spokeX = sx * (tireW / 2 - 0.015);
  if (tier === 'silver') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.045, rimR * 0.96, 0.065)), rimMat);
      sp.position.set(spokeX, Math.sin(a) * rimR * 0.46, Math.cos(a) * rimR * 0.46);
      sp.rotation.x = -a + Math.PI / 2;
      g.add(sp);
    }
  } else if (tier === 'gold') {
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
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.05, rimR * 0.94, 0.056)), i % 2 === 0 ? rimMat : accentMat);
      sp.position.set(spokeX, Math.sin(a) * rimR * 0.46, Math.cos(a) * rimR * 0.46);
      sp.rotation.x = -a + Math.PI / 2 + 0.28;
      g.add(sp);
    }
  }

  const cap = new THREE.Mesh(geo(new THREE.CylinderGeometry(wr * 0.15, wr * 0.18, 0.07, 14)), tier === 'plat' ? basicMat(accentHex) : accentMat);
  cap.rotation.z = Math.PI / 2;
  cap.position.x = outerX + sx * 0.01;
  g.add(cap);

  return g;
}

export function buildWheels4({ root, axleF, axleR, wheelX, wr, tireW, tier, accentHex, offroad = false, geo, mat, basicMat }) {
  const wheels = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const az = sz < 0 ? axleF : axleR;
      const wg = buildPremiumWheel({ sx, wr, tireW, tier, accentHex, offroad, geo, mat, basicMat });
      wg.position.set(sx * wheelX, wr, az);
      root.add(wg);
      wheels.push({ g: wg, sx, sz, x: sx * wheelX, z: az });
    }
  }
  return wheels;
}

// 휠 하우스 반원 가림판 + 8·11강 곡면 와이드 오버펜더 (펜더 위로 절대 솟지 않음)
export function buildWheelArchLinersAndFlares({ bodyGroup, bw, innerSpan, axleF, axleR, wr, archR, botY, isGold, isPlat, paintMat, darkInnerMat, geo }) {
  const archLinerGeo = geo(extrudeProfile(archFillShape(archR - 0.015, Math.min(0.18, Math.max(0.06, wr - botY))), 0.08, { bevelThickness: 0, bevelSize: 0, curveSegments: 14 }));
  for (const ax of [axleF, axleR]) {
    for (const sd of [-1, 1]) {
      const liner = new THREE.Mesh(archLinerGeo, darkInnerMat);
      liner.position.set(sd * (innerSpan / 2 - 0.01), wr, ax);
      liner.receiveShadow = true;
      bodyGroup.add(liner);
    }
  }
  if (isGold || isPlat) {
    const flareGeo = geo(extrudeProfile(archFlareShape(archR - 0.04, archR + (isPlat ? 0.045 : 0.04), 0.08), isPlat ? 0.15 : 0.14, {
      bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 2, curveSegments: 16,
    }));
    for (const sd of [-1, 1]) {
      for (const ax of [axleF, axleR]) {
        const fl = new THREE.Mesh(flareGeo, paintMat);
        fl.position.set(sd * (bw / 2 + 0.035), wr, ax);
        fl.castShadow = true;
        bodyGroup.add(fl);
      }
    }
  }
}

// 닫힌 유리 캐빈 (앞유리·지붕·뒷유리가 한 덩어리 곡선으로 이어져 떠 보이거나 방향이 틀어지지 않음)
export function buildClosedCabin({ bodyGroup, cabinPts, roofPts, cabinW, roofW, glassTintMat, roofMat, pillarMat, add, geo }) {
  const cShape = new THREE.Shape();
  cShape.moveTo(cabinPts[0][0], cabinPts[0][1]);
  for (let i = 1; i < cabinPts.length; i++) cShape.lineTo(cabinPts[i][0], cabinPts[i][1]);
  cShape.closePath();
  add(bodyGroup, extrudeProfile(cShape, cabinW, { bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }), glassTintMat, 0, 0, 0, false);

  if (roofPts && roofPts.length >= 3) {
    const rShape = new THREE.Shape();
    rShape.moveTo(roofPts[0][0], roofPts[0][1]);
    for (let i = 1; i < roofPts.length; i++) rShape.lineTo(roofPts[i][0], roofPts[i][1]);
    rShape.closePath();
    add(bodyGroup, extrudeProfile(rShape, roofW, { bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 2 }), roofMat, 0, 0, 0);
  }
  if (pillarMat) {
    // 옆 A·C 필러 몰딩 (유리 바깥 면에 살짝 띄워 깜빡임 0)
    const f0 = cabinPts[0], f1 = cabinPts[1];
    const r0 = cabinPts[cabinPts.length - 1], r1 = cabinPts[cabinPts.length - 2];
    const addSlantedBar = (pA, pB, thick = 0.075) => {
      const dz = pB[0] - pA[0], dy = pB[1] - pA[1];
      const len = Math.hypot(dz, dy);
      const ang = Math.atan2(dz, dy); // +z 쪽으로 기울면 양수 rx!
      for (const sd of [-1, 1]) {
        const bar = add(bodyGroup, new THREE.BoxGeometry(0.06, len + 0.04, thick), pillarMat, sd * (cabinW / 2 + 0.032), (pA[1] + pB[1]) / 2, (pA[0] + pB[0]) / 2);
        bar.rotation.x = ang;
      }
    };
    addSlantedBar(f0, f1, 0.08);
    addSlantedBar(r0, r1, 0.095);
  }
  void geo;
}

// 11강 시저 도어 (문 판 바깥/안쪽으로 뚜렷하게 띄워 Z-fighting 0 보장)
export function buildScissorDoor({ bodyGroup, doorPivots, sd, bw, xOff = 0.02, y, zFront, len, h, paintMat, carbonMat, trimMat, ledMat, add }) {
  const piv = new THREE.Group();
  piv.rotation.order = 'YXZ';
  piv.position.set(sd * (bw / 2 + xOff), y, zFront);
  // 바깥 백금 곡면 문 판 (로컬 X 범위 -0.075 .. +0.075)
  add(piv, extrudeProfile(bevelRect(len, h, 0.08), 0.10, { bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 }), paintMat, 0, 0, len / 2);
  // 안쪽 카본 트림 (안쪽 면 -0.088)
  add(piv, new THREE.BoxGeometry(0.032, h * 0.82, len * 0.84), carbonMat, -sd * 0.072, 0, len / 2, false);
  // 바깥 고유색 줄 (바깥 면 +0.092)
  add(piv, new THREE.BoxGeometry(0.026, 0.065, len * 0.84), trimMat, sd * 0.079, h * 0.20, len / 2, false);
  // 바깥 LED 슬릿 (바깥 면 +0.089)
  add(piv, new THREE.BoxGeometry(0.022, 0.026, len * 0.64), ledMat, sd * 0.078, -h * 0.12, len / 2 + 0.05, false);
  bodyGroup.add(piv);
  doorPivots.push({ piv, sd });
}

// 리어 디퓨저 + 쌍 배기구 (8강+ 파란 열변색/시안 발광 링)
export function buildRearDiffuserAndExhausts({ bodyGroup, bw, tailBotY, zRear, isGold, isPlat, exOffset, finCount, carbonMat, trimMat, chromeMat, darkInnerMat, ledCyanMat, basicMat, add }) {
  const diffW = bw * 0.88;
  add(bodyGroup, extrudeProfile(bevelRect(0.40, 0.22, 0.03), diffW, { bevelThickness: 0.02, bevelSize: 0.02 }), carbonMat, 0, tailBotY + 0.02, zRear - 0.02);
  for (let i = 0; i < finCount; i++) {
    const fx = ((i / (finCount - 1)) - 0.5) * (diffW * 0.78);
    add(bodyGroup, new THREE.BoxGeometry(0.05, 0.24, 0.34), isPlat ? trimMat : carbonMat, fx, tailBotY + 0.03, zRear + 0.08);
  }
  const exY = tailBotY + 0.14;
  for (const sd of [-1, 1]) {
    const ex = add(bodyGroup, new THREE.CylinderGeometry(isPlat ? 0.13 : 0.115, isPlat ? 0.14 : 0.125, 0.38, 14), chromeMat, sd * exOffset, exY, zRear + 0.05);
    ex.rotation.x = Math.PI / 2;
    add(bodyGroup, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), darkInnerMat, sd * exOffset, exY, zRear + 0.22, false).rotation.x = Math.PI / 2;
    if (isGold || isPlat) {
      add(bodyGroup, new THREE.TorusGeometry(isPlat ? 0.125 : 0.112, 0.018, 8, 18), isPlat ? ledCyanMat : basicMat(0x45a3ff), sd * exOffset, exY, zRear + 0.23, false);
    }
  }
  return exY;
}
