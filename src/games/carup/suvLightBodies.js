// 🚗 튼튼한 SUV(santafe) & 경량 해치백(pony) 5·8·11강 차체 진화
//  - 좌표 규약: 앞 = -z, 뒤 = +z, 바퀴 바닥 = y 0 · PointLight 0개 · 공용 CARMAT 비변경
import * as THREE from 'three';
import {
  extrudeProfile, bevelRect, centerSectionShape, buildHoodCurve, makeSideBodyShape,
  makeSculptPalette, buildWheels4, buildWheelArchLinersAndFlares,
  buildClosedCabin, buildScissorDoor, buildRearDiffuserAndExhausts,
} from './sculptKit.js';

// ── 튼튼한 SUV (어반 스포츠 → 바하/다카르 랠리 → 하이퍼 퓨전 SUV)
export function buildSculptedSuv({ lv, carHex, geo, mat, basicMat }) {
  const tier = lv >= 11 ? 'plat' : lv >= 8 ? 'gold' : 'silver';
  const isPlat = tier === 'plat';
  const isGold = tier === 'gold';

  const bw = isPlat ? 2.92 : isGold ? 2.84 : 2.68;
  const bl = isPlat ? 5.24 : isGold ? 5.12 : 5.00;
  const wr = isPlat ? 0.56 : isGold ? 0.55 : 0.52;
  const tireW = isPlat ? 0.50 : isGold ? 0.48 : 0.44;
  const axleF = isPlat ? -1.66 : isGold ? -1.62 : -1.56;
  const axleR = isPlat ? 1.64 : isGold ? 1.60 : 1.56;
  const wheelX = bw / 2 - tireW / 2 + (isPlat ? 0.11 : isGold ? 0.10 : 0.06);
  const archR = wr + 0.08;
  const zFront = -bl / 2;
  const zRear = bl / 2;

  const P = makeSculptPalette({ tier, carHex, mat, basicMat });
  const { paintMat, trimMat, stripeMat, carbonMat, darkInnerMat, chromeMat, glassTintMat, engineGlassMat, ledWhiteMat, ledCyanMat, ledRedMat } = P;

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

  const prof = isPlat
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.29, noseLowY: 0.36, noseTopY: 1.12, fenderPeakY: 1.44,
        hoodCtrlY: 1.32, cowlZ: -1.06, cowlY: 1.40,
        beltMidZ: 0.20, beltMidY: 1.38, rearHaunchZ: 1.52, rearHaunchY: 1.44,
        tailZ: zRear, tailY: 1.38, tailBotY: 0.38,
        sideW: 0.44, roofY: 2.26,
      }
    : isGold
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.31, noseLowY: 0.38, noseTopY: 1.16, fenderPeakY: 1.42,
        hoodCtrlY: 1.34, cowlZ: -1.02, cowlY: 1.42,
        beltMidZ: 0.20, beltMidY: 1.41, rearHaunchZ: 1.52, rearHaunchY: 1.44,
        tailZ: zRear, tailY: 1.40, tailBotY: 0.40,
        sideW: 0.44, roofY: 2.34,
      }
    : {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.34, noseLowY: 0.42, noseTopY: 1.20, fenderPeakY: 1.38,
        hoodCtrlY: 1.34, cowlZ: -0.98, cowlY: 1.42,
        beltMidZ: 0.20, beltMidY: 1.42, rearHaunchZ: 1.48, rearHaunchY: 1.42,
        tailZ: zRear, tailY: 1.38, tailBotY: 0.42,
        sideW: 0.42, roofY: 2.36,
      };

  // 좌·우 근육질 곡선 옆판
  const innerSpan = bw - prof.sideW * 2;
  const sideGeo = geo(extrudeProfile(makeSideBodyShape(prof), prof.sideW, { bevelThickness: 0.055, bevelSize: 0.04, bevelSegments: 3, curveSegments: 14 }));
  for (const sd of [-1, 1]) {
    const m = new THREE.Mesh(sideGeo, paintMat);
    m.position.x = sd * (innerSpan / 2 + prof.sideW / 2 - 0.02);
    m.castShadow = true;
    m.receiveShadow = true;
    bodyGroup.add(m);
  }

  // 앞 보닛 중앙 (곡선 경사)
  const hZ0 = zFront + 0.08;
  const hY0 = prof.noseTopY - 0.04;
  const hood = buildHoodCurve(hZ0, hY0, axleF + 0.24, prof.hoodCtrlY, prof.cowlZ, prof.cowlY - 0.03);
  add(bodyGroup, extrudeProfile(hood.makeHoodShape(prof.botY + 0.06, 0.24, 0.03), innerSpan + 0.14, { bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2 }), paintMat);

  // 뒤 차체 중앙 코어
  const deckPts = [
    [prof.cowlZ + 0.10, prof.cowlY - 0.06],
    [1.15, prof.rearHaunchY - 0.04],
    [zRear - 0.04, prof.tailY - 0.06],
  ];
  add(bodyGroup, extrudeProfile(centerSectionShape(deckPts, prof.botY + 0.06), innerSpan + 0.14, { bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }), paintMat);

  // 하부 언더트레이 + 앞 그릴 뒤 가림벽 + 휠 하우스 반원 가림판/오버펜더
  add(bodyGroup, new THREE.BoxGeometry(bw - 0.28, 0.14, bl * 0.72), darkInnerMat, 0, prof.botY + 0.06, 0.0, false);
  const noseBackH = Math.max(0.28, prof.noseTopY - prof.botY - 0.16);
  add(bodyGroup, new THREE.BoxGeometry(innerSpan + 0.10, noseBackH, 0.16), darkInnerMat, 0, prof.botY + noseBackH / 2 + 0.04, zFront + 0.22, false);
  buildWheelArchLinersAndFlares({ bodyGroup, bw, innerSpan, axleF, axleR, wr, archR, botY: prof.botY, isGold, isPlat, paintMat, darkInnerMat, geo });

  // 곡면 밀착 보닛 줄무늬 + 8강 파워 돔/덕트 + 11강 S-덕트
  const stripeGeo = geo(hood.makeStripeGeo(isPlat ? 0.18 : 0.20, 0.045, 0.028, 0.08, 0.92));
  for (const sd of [-1, 1]) {
    const st = new THREE.Mesh(stripeGeo, stripeMat);
    st.position.x = sd * 0.26;
    st.receiveShadow = true;
    bodyGroup.add(st);
  }
  const [, hMidY] = hood.pt(0.5);
  const hoodBaseY = hMidY + 0.03;
  const hoodSlopeAvg = hood.slopeAt(0.5);
  if (isGold) {
    const [dz, dy] = hood.pt(0.55);
    const dome = add(bodyGroup, extrudeProfile(bevelRect(0.76, 0.085, 0.03), 0.78, { bevelThickness: 0.02, bevelSize: 0.015 }), paintMat, 0, dy + 0.038, dz);
    dome.rotation.x = -hood.slopeAt(0.55);
    const [vz, vy] = hood.pt(0.48);
    for (const sd of [-1, 1]) {
      const vent = add(bodyGroup, new THREE.BoxGeometry(0.24, 0.038, 0.36), darkInnerMat, sd * 0.56, vy + 0.028, vz, false);
      vent.rotation.x = -hood.slopeAt(0.48);
    }
  }
  if (isPlat) {
    const [sz, sy] = hood.pt(0.36);
    const sSlope = hood.slopeAt(0.36);
    add(bodyGroup, new THREE.BoxGeometry(0.72, 0.065, 0.44), darkInnerMat, 0, sy + 0.028, sz, false).rotation.x = -sSlope;
    add(bodyGroup, new THREE.BoxGeometry(0.06, 0.032, 0.42), ledCyanMat, 0, sy + 0.055, sz, false).rotation.x = -sSlope;
  }

  // 앞 범퍼 · 스키드 플레이트 · 불바 (찌그러짐 시 frontBumpers로 기울어짐!)
  const bumperGroup = new THREE.Group();
  bumperGroup.position.set(0, prof.botY, zFront);
  bodyGroup.add(bumperGroup);
  frontBumpers.push(bumperGroup);

  const skidW = bw + (isPlat ? 0.14 : isGold ? 0.12 : 0.06);
  add(bumperGroup, extrudeProfile(bevelRect(0.36, 0.11, 0.03), skidW, { bevelThickness: 0.02, bevelSize: 0.018 }), carbonMat, 0, 0.04, 0.0);
  add(bumperGroup, extrudeProfile(bevelRect(0.14, 0.16, 0.03), bw * 0.68, { bevelThickness: 0.015, bevelSize: 0.012 }), isGold || isPlat ? trimMat : chromeMat, 0, 0.11, -0.14);
  // 그릴
  const grW = bw * 0.56;
  add(bumperGroup, extrudeProfile(bevelRect(0.16, 0.42, 0.04), grW, { bevelThickness: 0.015, bevelSize: 0.012 }), darkInnerMat, 0, 0.44, -0.02, false);
  for (let i = 0; i < 3; i++) {
    add(bumperGroup, new THREE.BoxGeometry(grW - 0.12, 0.035, 0.07), isPlat ? ledCyanMat : i === 1 && isGold ? trimMat : chromeMat, 0, 0.32 + i * 0.12, -0.10, false);
  }
  // 불바 가드 (은: 둥근 크롬 · 금: 각진 다카르 랠리 가드 · 백금: 아머 사이버 가드)
  const bullMat = isPlat ? carbonMat : isGold ? carbonMat : chromeMat;
  const barX = bw * 0.30;
  for (const sd of [-1, 1]) {
    add(bumperGroup, new THREE.BoxGeometry(0.12, 0.62, 0.12), bullMat, sd * barX, 0.36, -0.24);
    add(bumperGroup, new THREE.BoxGeometry(0.08, 0.09, 0.22), isPlat ? trimMat : bullMat, sd * barX, 0.60, -0.14, false);
  }
  add(bumperGroup, new THREE.BoxGeometry(barX * 2 + 0.16, 0.11, 0.11), bullMat, 0, 0.62, -0.24);
  add(bumperGroup, new THREE.BoxGeometry(barX * 2 + 0.12, 0.09, 0.10), isGold || isPlat ? trimMat : chromeMat, 0, 0.26, -0.24);
  if (isGold || isPlat) {
    // 불바 LED 라이트바
    add(bumperGroup, new THREE.BoxGeometry(barX * 1.65, 0.06, 0.08), isPlat ? ledCyanMat : ledWhiteMat, 0, 0.44, -0.26, false);
  } else {
    // 5강 듀얼 원형 안개등
    for (const sd of [-1, 1]) {
      add(bumperGroup, new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), ledWhiteMat, sd * 0.28, 0.44, -0.26, false).rotation.x = Math.PI / 2;
    }
  }

  // 헤드라이트 & 테일램프
  const hlY = isPlat ? 0.94 : isGold ? 0.98 : 1.00;
  for (const sd of [-1, 1]) {
    if (isPlat) {
      add(bodyGroup, new THREE.BoxGeometry(0.62, 0.14, 0.16), darkInnerMat, sd * (bw * 0.34), hlY, zFront + 0.01, false);
      const hl = add(bodyGroup, new THREE.BoxGeometry(0.54, 0.065, 0.10), ledWhiteMat.clone(), sd * (bw * 0.34), hlY + 0.02, zFront - 0.06, false);
      mat(hl.material);
      headMeshes.push(hl);
      add(bodyGroup, new THREE.BoxGeometry(0.52, 0.032, 0.09), ledCyanMat, sd * (bw * 0.34), hlY - 0.035, zFront - 0.06, false);
    } else {
      add(bodyGroup, new THREE.BoxGeometry(0.56, 0.20, 0.14), darkInnerMat, sd * (bw * 0.33), hlY, zFront + 0.02, false);
      const hl = add(bodyGroup, new THREE.BoxGeometry(0.48, 0.11, 0.10), ledWhiteMat.clone(), sd * (bw * 0.33), hlY, zFront - 0.05, false);
      mat(hl.material);
      headMeshes.push(hl);
    }
  }
  const tlY = prof.tailY - 0.28;
  if (isPlat) {
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.30, 0.15, 0.10), darkInnerMat, 0, tlY, zRear + 0.02, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.38, 0.07, 0.08), ledRedMat, 0, tlY, zRear + 0.06, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.62, 0.03, 0.09), ledCyanMat, 0, tlY + 0.055, zRear + 0.065, false);
  } else {
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.BoxGeometry(0.24, 0.50, 0.10), darkInnerMat, sd * (bw * 0.38), tlY, zRear + 0.02, false);
      add(bodyGroup, new THREE.BoxGeometry(0.12, 0.40, 0.08), ledRedMat, sd * (bw * 0.38), tlY, zRear + 0.06, false);
    }
  }
  add(bodyGroup, new THREE.BoxGeometry(0.66, 0.20, 0.04), chromeMat, 0, prof.tailBotY + 0.26, zRear + 0.06, false);

  // 닫힌 SUV 캐빈 (11강은 뒤 화물칸을 낮추고 투명 유리 아래 하이브리드 퓨전 코어 노출!)
  const cabW = bw * 0.84;
  const roofEndZ = isPlat ? 0.92 : zRear - 0.44;
  const cabPts = [
    [prof.cowlZ + 0.04, prof.cowlY - 0.06],
    [prof.cowlZ + 0.62, prof.roofY],
    [roofEndZ, prof.roofY - (isPlat ? 0.04 : 0)],
    [isPlat ? 1.12 : zRear - 0.20, prof.tailY - 0.06],
  ];
  const roofPts = [
    [prof.cowlZ + 0.58, prof.roofY - 0.05],
    [prof.cowlZ + 0.68, prof.roofY + 0.05],
    [roofEndZ + 0.04, prof.roofY + 0.04 - (isPlat ? 0.04 : 0)],
    [roofEndZ + 0.08, prof.roofY - 0.06 - (isPlat ? 0.04 : 0)],
  ];
  buildClosedCabin({
    bodyGroup, cabinPts: cabPts, roofPts,
    cabinW: cabW, roofW: cabW - 0.08,
    glassTintMat, roofMat: isPlat ? trimMat : paintMat,
    pillarMat: isPlat ? carbonMat : paintMat, add, geo,
  });

  // 지붕 위 줄무늬
  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.18, 0.024, (roofEndZ - (prof.cowlZ + 0.72))), stripeMat, sd * 0.26, prof.roofY + (isPlat ? 0.06 : 0.08), (prof.cowlZ + 0.72 + roofEndZ) / 2, false);
  }

  // 사이드 미러
  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.16, 0.07, 0.09), carbonMat, sd * (bw / 2 + 0.06), prof.cowlY + 0.14, prof.cowlZ + 0.34);
    add(bodyGroup, extrudeProfile(bevelRect(0.24, 0.17, 0.04), 0.24, { bevelThickness: 0.02, bevelSize: 0.015 }), paintMat, sd * (bw / 2 + 0.18), prof.cowlY + 0.18, prof.cowlZ + 0.38);
  }

  // 루프랙(5강) / 4구 랠리 서치라이트 바(8강) / 사이버 루프 라이트바(11강)
  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.09, 0.10, (roofEndZ - (prof.cowlZ + 0.90))), carbonMat, sd * (cabW * 0.42), prof.roofY + 0.10, (prof.cowlZ + 0.90 + roofEndZ) / 2);
  }
  if (!isGold && !isPlat) {
    for (const cz of [-0.10, 0.72, 1.54]) {
      add(bodyGroup, new THREE.BoxGeometry(cabW * 0.84, 0.06, 0.09), chromeMat, 0, prof.roofY + 0.14, cz, false);
    }
  } else if (isGold) {
    add(bodyGroup, new THREE.BoxGeometry(cabW * 0.76, 0.11, 0.20), carbonMat, 0, prof.roofY + 0.12, prof.cowlZ + 0.72);
    for (const lx of [-0.56, -0.19, 0.19, 0.56]) {
      add(bodyGroup, new THREE.CylinderGeometry(0.085, 0.085, 0.10, 12), ledWhiteMat, lx, prof.roofY + 0.12, prof.cowlZ + 0.60, false).rotation.x = Math.PI / 2;
    }
  } else {
    add(bodyGroup, new THREE.BoxGeometry(cabW * 0.82, 0.085, 0.18), carbonMat, 0, prof.roofY + 0.10, prof.cowlZ + 0.74);
    add(bodyGroup, new THREE.BoxGeometry(cabW * 0.74, 0.04, 0.08), ledCyanMat, 0, prof.roofY + 0.10, prof.cowlZ + 0.64, false);
  }

  // 11강 투명 리어 퓨전 코어룸 / 5·8강 고급 스페어 휠 커버
  if (isPlat) {
    const coreZ = 1.66;
    const coreY = prof.tailY + 0.14;
    // 코어 하우징 + 실린더 파이프 + 빛나는 시안/블루 에너지 코어
    add(bodyGroup, new THREE.BoxGeometry(innerSpan * 0.78, 0.14, 1.02), carbonMat, 0, prof.tailY + 0.02, coreZ, false);
    add(bodyGroup, new THREE.BoxGeometry(0.36, 0.24, 0.78), chromeMat, 0, coreY + 0.04, coreZ, false);
    add(bodyGroup, new THREE.BoxGeometry(0.18, 0.14, 0.66), ledCyanMat, 0, coreY + 0.18, coreZ, false);
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.CylinderGeometry(0.045, 0.045, 0.84, 10), chromeMat, sd * 0.36, coreY + 0.08, coreZ, false).rotation.x = Math.PI / 2;
      add(bodyGroup, new THREE.BoxGeometry(0.06, 0.06, 0.74), ledCyanMat, sd * 0.24, coreY + 0.14, coreZ, false);
      // 양옆 버트레스 프레임
      const bf = add(bodyGroup, new THREE.BoxGeometry(0.14, 0.18, 1.12), paintMat, sd * (cabW * 0.44), prof.tailY + 0.38, coreZ - 0.10);
      bf.rotation.x = 0.42;
      add(bodyGroup, new THREE.BoxGeometry(0.04, 0.05, 1.04), trimMat, sd * (cabW * 0.44 + sd * 0.06), prof.tailY + 0.46, coreZ - 0.10, false).rotation.x = 0.42;
    }
    // 투명 경사 해치 유리
    const hatch = add(bodyGroup, new THREE.BoxGeometry(cabW * 0.78, 0.05, 1.24), engineGlassMat, 0, prof.tailY + 0.38, coreZ - 0.06, false);
    hatch.rotation.x = 0.44;
  } else {
    // 5·8강: 바디 컬러 스페어 타이어 커버 + 링
    const sp = add(bodyGroup, new THREE.CylinderGeometry(0.46, 0.46, 0.28, 18), carbonMat, 0, prof.tailY - 0.32, zRear + 0.12);
    sp.rotation.x = Math.PI / 2;
    add(bodyGroup, new THREE.CylinderGeometry(0.36, 0.36, 0.30, 16), paintMat, 0, prof.tailY - 0.32, zRear + 0.13).rotation.x = Math.PI / 2;
    add(bodyGroup, new THREE.TorusGeometry(0.37, 0.032, 8, 22), isGold ? trimMat : chromeMat, 0, prof.tailY - 0.32, zRear + 0.28, false);
  }

  // 사이드 스텝 / 러닝보드 + 8·11강 사이드 벤트 + 11강 시저 도어
  for (const sd of [-1, 1]) {
    const skirtX = sd * (bw / 2 + (isPlat ? 0.07 : isGold ? 0.06 : 0.03));
    const skLen = Math.abs(axleR - axleF) - archR * 1.92;
    add(bodyGroup, extrudeProfile(bevelRect(skLen, 0.10, 0.025), 0.22, { bevelThickness: 0.015, bevelSize: 0.01 }), carbonMat, skirtX, prof.botY + 0.04, (axleF + axleR) / 2);
    add(bodyGroup, new THREE.BoxGeometry(0.065, 0.04, skLen - 0.06), trimMat, skirtX + sd * 0.08, prof.botY + 0.09, (axleF + axleR) / 2, false);

    if (isGold || isPlat) {
      // 닫힌 시저 도어(+0.24)와 뒤 오버펜더(+0.94) 사이에 깔끔하게 배치
      const inZ = 0.64;
      add(bodyGroup, new THREE.BoxGeometry(0.14, 0.36, 0.36), darkInnerMat, sd * (bw / 2 + 0.01), prof.beltMidY - 0.30, inZ, false);
      add(bodyGroup, new THREE.BoxGeometry(0.05, 0.38, 0.06), trimMat, sd * (bw / 2 + 0.05), prof.beltMidY - 0.30, inZ - 0.18, false);
    }
    if (isPlat) {
      buildScissorDoor({
        bodyGroup, doorPivots, sd, bw, xOff: 0.02,
        y: prof.botY + 0.60, zFront: -0.92, len: 1.16, h: 0.62,
        paintMat, carbonMat, trimMat, ledMat: ledCyanMat, add,
      });
    }
  }

  // 리어 디퓨저 + 쌍 배기구 + 8·11강 하이마운트 루프 윙
  const exOffset = 0.64;
  const exY = buildRearDiffuserAndExhausts({
    bodyGroup, bw, tailBotY: prof.tailBotY, zRear, isGold, isPlat, exOffset,
    finCount: isPlat ? 5 : isGold ? 4 : 3,
    carbonMat, trimMat, chromeMat, darkInnerMat, ledCyanMat, basicMat, add,
  });

  if (isGold || isPlat) {
    wingGroup = new THREE.Group();
    wingGroup.position.set(0, prof.roofY - 0.02, roofEndZ - 0.08);
    const wgW = bw + (isPlat ? 0.16 : 0.08);
    for (const sd of [-1, 1]) {
      add(wingGroup, new THREE.BoxGeometry(0.08, 0.42, 0.18), carbonMat, sd * 0.62, 0.20, 0.06).rotation.x = 0.32;
      add(wingGroup, extrudeProfile(bevelRect(0.68, 0.32, 0.05), 0.06, { bevelThickness: 0.012, bevelSize: 0.01 }), trimMat, sd * (wgW / 2), 0.42, 0.22);
    }
    add(wingGroup, extrudeProfile(bevelRect(0.52, 0.085, 0.03), wgW, { bevelThickness: 0.015, bevelSize: 0.01 }), isPlat ? paintMat : carbonMat, 0, 0.42, 0.22).rotation.x = 0.14;
    add(wingGroup, new THREE.BoxGeometry(wgW + 0.02, 0.04, 0.08), trimMat, 0, 0.46, 0.44, false);
    bodyGroup.add(wingGroup);
  }

  const wheels = buildWheels4({ root, axleF, axleR, wheelX, wr, tireW, tier, accentHex: carHex, offroad: true, geo, mat, basicMat });

  return {
    root, bodyGroup, wheels, frontBumpers, headMeshes, wingGroup, doorPivots,
    anchors: {
      bw, bl, wr, tireW, wheelX, axle: Math.abs(axleR),
      front: zFront,
      doorH: 0.62,
      hood: { z0: zFront + 0.30, z1: prof.cowlZ, y: hoodBaseY + 0.03 },
      sideWing: { z: 0.15, y: 0.72, span: 1.38 },
      dentSpot: { z: 0.05, y: prof.botY + 0.62, x: bw / 2 + 0.03 },
      head: { x: bw * 0.33, y: hlY, z: zFront - 0.08 },
      exhaustY: exY,
      exhaustOffset: exOffset,
      rearZ: zRear + 0.08,
      bodyTopY: prof.roofY,
      sideAccentY: prof.botY + 0.12,
      hoodLineY: hoodBaseY + 0.04,
      hoodSlope: -hoodSlopeAvg,
      stanceDrop: 0,
    },
  };
}

// ── 경량 해치백 (스트리트 핫해치 → WRC 랠리 → 하이퍼 포켓 로켓)
export function buildSculptedLight({ lv, carHex, geo, mat, basicMat }) {
  const tier = lv >= 11 ? 'plat' : lv >= 8 ? 'gold' : 'silver';
  const isPlat = tier === 'plat';
  const isGold = tier === 'gold';

  const bw = isPlat ? 2.48 : isGold ? 2.40 : 2.22;
  const bl = isPlat ? 4.24 : isGold ? 4.14 : 4.02;
  const wr = isPlat ? 0.42 : isGold ? 0.40 : 0.38;
  const tireW = isPlat ? 0.42 : isGold ? 0.40 : 0.34;
  const axleF = isPlat ? -1.32 : isGold ? -1.28 : -1.24;
  const axleR = isPlat ? 1.30 : isGold ? 1.28 : 1.24;
  const wheelX = bw / 2 - tireW / 2 + (isPlat ? 0.10 : isGold ? 0.09 : 0.05);
  const archR = wr + 0.08;
  const zFront = -bl / 2;
  const zRear = bl / 2;

  const P = makeSculptPalette({ tier, carHex, mat, basicMat });
  const { paintMat, trimMat, stripeMat, carbonMat, darkInnerMat, chromeMat, glassTintMat, engineGlassMat, ledWhiteMat, ledCyanMat, ledRedMat } = P;
  const contrastRoofMat = mat(new THREE.MeshPhysicalMaterial({
    color: isPlat ? carHex : 0xf4f7fc,
    metalness: isPlat ? 0.28 : 0.12,
    roughness: 0.20,
    clearcoat: 0.90,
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

  const prof = isPlat
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.20, noseLowY: 0.26, noseTopY: 0.80, fenderPeakY: 1.12,
        hoodCtrlY: 0.98, cowlZ: -0.72, cowlY: 1.06,
        beltMidZ: 0.18, beltMidY: 1.04, rearHaunchZ: 1.22, rearHaunchY: 1.14,
        tailZ: zRear, tailY: 1.06, tailBotY: 0.28,
        sideW: 0.38, roofY: 1.82,
      }
    : isGold
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.22, noseLowY: 0.28, noseTopY: 0.84, fenderPeakY: 1.08,
        hoodCtrlY: 1.00, cowlZ: -0.70, cowlY: 1.08,
        beltMidZ: 0.18, beltMidY: 1.07, rearHaunchZ: 1.22, rearHaunchY: 1.12,
        tailZ: zRear, tailY: 1.08, tailBotY: 0.30,
        sideW: 0.38, roofY: 1.86,
      }
    : {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.24, noseLowY: 0.30, noseTopY: 0.86, fenderPeakY: 1.04,
        hoodCtrlY: 1.00, cowlZ: -0.68, cowlY: 1.08,
        beltMidZ: 0.16, beltMidY: 1.08, rearHaunchZ: 1.18, rearHaunchY: 1.10,
        tailZ: zRear, tailY: 1.06, tailBotY: 0.32,
        sideW: 0.36, roofY: 1.88,
      };

  const innerSpan = bw - prof.sideW * 2;
  const sideGeo = geo(extrudeProfile(makeSideBodyShape(prof), prof.sideW, { bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 14 }));
  for (const sd of [-1, 1]) {
    const m = new THREE.Mesh(sideGeo, paintMat);
    m.position.x = sd * (innerSpan / 2 + prof.sideW / 2 - 0.02);
    m.castShadow = true;
    m.receiveShadow = true;
    bodyGroup.add(m);
  }

  const hood = buildHoodCurve(zFront + 0.08, prof.noseTopY - 0.04, axleF + 0.20, prof.hoodCtrlY, prof.cowlZ, prof.cowlY - 0.03);
  add(bodyGroup, extrudeProfile(hood.makeHoodShape(prof.botY + 0.05, 0.22, 0.03), innerSpan + 0.14, { bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }), paintMat);

  add(bodyGroup, extrudeProfile(centerSectionShape([
    [prof.cowlZ + 0.10, prof.cowlY - 0.06],
    [1.00, prof.rearHaunchY - 0.04],
    [zRear - 0.04, prof.tailY - 0.06],
  ], prof.botY + 0.05), innerSpan + 0.14, { bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }), paintMat);

  add(bodyGroup, new THREE.BoxGeometry(bw - 0.24, 0.12, bl * 0.68), darkInnerMat, 0, prof.botY + 0.05, 0.0, false);
  const noseBackH = Math.max(0.22, prof.noseTopY - prof.botY - 0.14);
  add(bodyGroup, new THREE.BoxGeometry(innerSpan + 0.08, noseBackH, 0.14), darkInnerMat, 0, prof.botY + noseBackH / 2 + 0.03, zFront + 0.20, false);
  buildWheelArchLinersAndFlares({ bodyGroup, bw, innerSpan, axleF, axleR, wr, archR, botY: prof.botY, isGold, isPlat, paintMat, darkInnerMat, geo });

  // 곡면 보닛 줄무늬 + 8강 터보 스쿱/덕트 + 11강 S-덕트
  const stripeGeo = geo(hood.makeStripeGeo(isPlat ? 0.15 : 0.17, 0.044, 0.028, 0.08, 0.92));
  for (const sd of [-1, 1]) {
    const st = new THREE.Mesh(stripeGeo, stripeMat);
    st.position.x = sd * 0.22;
    st.receiveShadow = true;
    bodyGroup.add(st);
  }
  const [, hMidY] = hood.pt(0.5);
  const hoodBaseY = hMidY + 0.03;
  const hoodSlopeAvg = hood.slopeAt(0.5);
  if (isGold) {
    const [sz, sy] = hood.pt(0.58);
    const sSlope = hood.slopeAt(0.58);
    add(bodyGroup, extrudeProfile(bevelRect(0.46, 0.12, 0.03), 0.64, { bevelThickness: 0.02, bevelSize: 0.015 }), carbonMat, 0, sy + 0.055, sz).rotation.x = -sSlope;
    add(bodyGroup, new THREE.BoxGeometry(0.48, 0.06, 0.08), darkInnerMat, 0, sy + 0.06, sz - 0.22, false).rotation.x = -sSlope;
  }
  if (isPlat) {
    const [sz, sy] = hood.pt(0.38);
    const sSlope = hood.slopeAt(0.38);
    add(bodyGroup, new THREE.BoxGeometry(0.60, 0.06, 0.36), darkInnerMat, 0, sy + 0.026, sz, false).rotation.x = -sSlope;
    add(bodyGroup, new THREE.BoxGeometry(0.05, 0.03, 0.34), ledCyanMat, 0, sy + 0.052, sz, false).rotation.x = -sSlope;
  }

  // 앞 범퍼 · 스플리터 · 랠리 안개등(8강)
  const bumperGroup = new THREE.Group();
  bumperGroup.position.set(0, prof.botY, zFront);
  bodyGroup.add(bumperGroup);
  frontBumpers.push(bumperGroup);

  const splitW = bw + (isPlat ? 0.18 : isGold ? 0.14 : 0.08);
  const splitLen = isPlat ? 0.36 : isGold ? 0.32 : 0.26;
  const splitZ = isPlat ? -0.02 : 0.02;
  add(bumperGroup, extrudeProfile(bevelRect(splitLen, 0.07, 0.03), splitW, { bevelThickness: 0.018, bevelSize: 0.016 }), carbonMat, 0, 0.02, splitZ);
  add(bumperGroup, extrudeProfile(bevelRect(0.07, 0.04, 0.015), splitW + 0.02, { bevelThickness: 0.01, bevelSize: 0.01 }), trimMat, 0, 0.045, splitZ - splitLen / 2, false);
  const grW = bw * 0.56;
  add(bumperGroup, extrudeProfile(bevelRect(0.16, 0.24, 0.04), grW, { bevelThickness: 0.015, bevelSize: 0.012 }), darkInnerMat, 0, 0.22, -0.02, false);
  add(bumperGroup, new THREE.BoxGeometry(grW - 0.10, 0.03, 0.06), isPlat ? ledCyanMat : isGold ? trimMat : chromeMat, 0, 0.22, -0.09, false);
  if (isGold) {
    // 8강 WRC 랠리 4구 포드 램프 + 카나드
    for (const sd of [-1, 1]) {
      add(bumperGroup, new THREE.CylinderGeometry(0.105, 0.115, 0.12, 14), carbonMat, sd * 0.26, 0.44, -0.10).rotation.x = Math.PI / 2;
      add(bumperGroup, new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), ledWhiteMat, sd * 0.26, 0.44, -0.15, false).rotation.x = Math.PI / 2;
      add(bumperGroup, new THREE.BoxGeometry(0.13, 0.04, 0.34), carbonMat, sd * (bw / 2 + 0.07), 0.18, 0.04).rotation.z = sd * 0.15;
    }
  }
  if (isPlat) {
    for (const sd of [-1, 1]) {
      add(bumperGroup, new THREE.BoxGeometry(0.13, 0.04, 0.36), trimMat, sd * (bw / 2 + 0.08), 0.18, 0.04).rotation.z = sd * 0.16;
    }
  }

  // 경차 시그니처 둥근 LED 헤일로 헤드라이트
  const hlY = isPlat ? 0.66 : isGold ? 0.70 : 0.72;
  for (const sd of [-1, 1]) {
    const bez = add(bodyGroup, new THREE.CylinderGeometry(0.185, 0.19, 0.12, 16), darkInnerMat, sd * (bw * 0.33), hlY, zFront + 0.02, false);
    bez.rotation.x = Math.PI / 2;
    const hl = add(bodyGroup, new THREE.CylinderGeometry(0.135, 0.135, 0.08, 16), ledWhiteMat.clone(), sd * (bw * 0.33), hlY, zFront - 0.04, false);
    mat(hl.material);
    hl.rotation.x = Math.PI / 2;
    headMeshes.push(hl);
    if (isPlat || isGold) {
      add(bodyGroup, new THREE.TorusGeometry(0.155, 0.022, 8, 20), isPlat ? ledCyanMat : trimMat, sd * (bw * 0.33), hlY, zFront - 0.06, false);
    }
  }

  // 테일램프
  const tlY = prof.tailY - 0.22;
  if (isPlat) {
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.28, 0.14, 0.10), darkInnerMat, 0, tlY, zRear + 0.02, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.36, 0.065, 0.08), ledRedMat, 0, tlY, zRear + 0.06, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.56, 0.028, 0.09), ledCyanMat, 0, tlY + 0.05, zRear + 0.065, false);
  } else {
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16), darkInnerMat, sd * (bw * 0.34), tlY, zRear + 0.03, false).rotation.x = Math.PI / 2;
      add(bodyGroup, new THREE.TorusGeometry(0.105, 0.032, 8, 16), ledRedMat, sd * (bw * 0.34), tlY, zRear + 0.06, false);
    }
  }
  add(bodyGroup, new THREE.BoxGeometry(0.58, 0.18, 0.04), chromeMat, 0, prof.tailBotY + 0.24, zRear + 0.06, false);

  // 닫힌 투톤 플로팅 루프 캐빈 (11강: 뒤 해치 유리 아래 에메랄드/시안 터보 하이브리드 코어!)
  const cabW = bw * 0.82;
  const roofEndZ = isPlat ? 0.96 : zRear - 0.36;
  const cabPts = [
    [prof.cowlZ + 0.04, prof.cowlY - 0.06],
    [prof.cowlZ + 0.56, prof.roofY],
    [roofEndZ, prof.roofY - (isPlat ? 0.04 : 0)],
    [isPlat ? 1.10 : zRear - 0.16, prof.tailY - 0.06],
  ];
  const roofPts = [
    [prof.cowlZ + 0.52, prof.roofY - 0.05],
    [prof.cowlZ + 0.62, prof.roofY + 0.05],
    [roofEndZ + 0.04, prof.roofY + 0.04 - (isPlat ? 0.04 : 0)],
    [roofEndZ + 0.08, prof.roofY - 0.05 - (isPlat ? 0.04 : 0)],
  ];
  buildClosedCabin({
    bodyGroup, cabinPts: cabPts, roofPts,
    cabinW: cabW, roofW: cabW - 0.06,
    glassTintMat, roofMat: contrastRoofMat,
    pillarMat: isPlat ? carbonMat : contrastRoofMat, add, geo,
  });

  // 지붕 스트라이프
  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.15, 0.022, (roofEndZ - (prof.cowlZ + 0.66))), isPlat ? mat(new THREE.MeshPhysicalMaterial({ color: 0xf8fbff, roughness: 0.2, clearcoat: 0.9 })) : stripeMat, sd * 0.22, prof.roofY + 0.06, (prof.cowlZ + 0.66 + roofEndZ) / 2, false);
  }

  // 사이드 미러
  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.14, 0.05, 0.08), carbonMat, sd * (bw / 2 + 0.05), prof.cowlY + 0.12, prof.cowlZ + 0.28);
    add(bodyGroup, extrudeProfile(bevelRect(0.22, 0.14, 0.04), 0.20, { bevelThickness: 0.02, bevelSize: 0.015 }), contrastRoofMat, sd * (bw / 2 + 0.16), prof.cowlY + 0.15, prof.cowlZ + 0.32);
  }

  // 11강 투명 해치 터보-하이브리드 코어룸
  if (isPlat) {
    const cz = 1.46;
    const cy = prof.tailY + 0.12;
    add(bodyGroup, new THREE.BoxGeometry(innerSpan * 0.78, 0.12, 0.78), carbonMat, 0, prof.tailY + 0.02, cz, false);
    add(bodyGroup, new THREE.BoxGeometry(0.32, 0.20, 0.56), chromeMat, 0, cy + 0.04, cz, false);
    add(bodyGroup, new THREE.BoxGeometry(0.16, 0.12, 0.48), ledCyanMat, 0, cy + 0.15, cz, false);
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.CylinderGeometry(0.04, 0.04, 0.62, 10), chromeMat, sd * 0.30, cy + 0.08, cz, false).rotation.x = Math.PI / 2;
      add(bodyGroup, new THREE.BoxGeometry(0.05, 0.05, 0.52), P.accentBasicMat, sd * 0.20, cy + 0.12, cz, false);
      add(bodyGroup, new THREE.BoxGeometry(0.12, 0.16, 0.88), paintMat, sd * (cabW * 0.44), prof.tailY + 0.32, cz - 0.06).rotation.x = 0.48;
    }
    add(bodyGroup, new THREE.BoxGeometry(cabW * 0.76, 0.045, 0.94), engineGlassMat, 0, prof.tailY + 0.34, cz - 0.04, false).rotation.x = 0.48;
  }

  // 사이드 스커트 · 인테이크 · 11강 시저 도어
  for (const sd of [-1, 1]) {
    const skirtX = sd * (bw / 2 + (isPlat ? 0.06 : isGold ? 0.05 : 0.02));
    const skLen = Math.abs(axleR - axleF) - archR * 1.92;
    add(bodyGroup, extrudeProfile(bevelRect(skLen, 0.085, 0.025), 0.18, { bevelThickness: 0.015, bevelSize: 0.01 }), carbonMat, skirtX, prof.botY + 0.03, (axleF + axleR) / 2);
    add(bodyGroup, new THREE.BoxGeometry(0.06, 0.035, skLen - 0.06), trimMat, skirtX + sd * 0.07, prof.botY + 0.075, (axleF + axleR) / 2, false);

    if (isGold || isPlat) {
      const inZ = 0.52;
      add(bodyGroup, new THREE.BoxGeometry(0.14, 0.30, 0.30), darkInnerMat, sd * (bw / 2 + 0.01), prof.beltMidY - 0.26, inZ, false);
      add(bodyGroup, new THREE.BoxGeometry(0.05, 0.32, 0.06), trimMat, sd * (bw / 2 + 0.05), prof.beltMidY - 0.26, inZ - 0.15, false);
    }
    if (isPlat) {
      buildScissorDoor({
        bodyGroup, doorPivots, sd, bw, xOff: 0.02,
        y: prof.botY + 0.48, zFront: -0.72, len: 0.94, h: 0.50,
        paintMat, carbonMat, trimMat, ledMat: ledCyanMat, add,
      });
    }
  }

  // 리어 디퓨저 + 쌍 배기구 + 5강 립 / 8·11강 2단 WRC 랠리 루프 윙
  const exOffset = 0.52;
  const exY = buildRearDiffuserAndExhausts({
    bodyGroup, bw, tailBotY: prof.tailBotY, zRear, isGold, isPlat, exOffset,
    finCount: isPlat ? 5 : isGold ? 4 : 3,
    carbonMat, trimMat, chromeMat, darkInnerMat, ledCyanMat, basicMat, add,
  });

  if (isGold || isPlat) {
    wingGroup = new THREE.Group();
    wingGroup.position.set(0, prof.roofY - 0.02, roofEndZ - 0.06);
    const wgW = bw + (isPlat ? 0.18 : 0.10);
    for (const sd of [-1, 1]) {
      add(wingGroup, new THREE.BoxGeometry(0.08, 0.44, 0.20), carbonMat, sd * 0.56, 0.20, 0.06).rotation.x = 0.26;
      add(wingGroup, extrudeProfile(bevelRect(0.68, 0.36, 0.05), 0.06, { bevelThickness: 0.012, bevelSize: 0.01 }), trimMat, sd * (wgW / 2), 0.34, 0.22);
    }
    // 2단 랠리 에어로 블레이드
    add(wingGroup, extrudeProfile(bevelRect(0.46, 0.08, 0.03), wgW, { bevelThickness: 0.012, bevelSize: 0.01 }), isPlat ? paintMat : carbonMat, 0, 0.42, 0.22).rotation.x = 0.16;
    add(wingGroup, extrudeProfile(bevelRect(0.30, 0.055, 0.02), wgW - 0.10, { bevelThickness: 0.01, bevelSize: 0.008 }), trimMat, 0, 0.24, 0.26).rotation.x = 0.12;
    bodyGroup.add(wingGroup);
  } else {
    add(bodyGroup, extrudeProfile(bevelRect(0.32, 0.075, 0.025), cabW + 0.06, { bevelThickness: 0.012, bevelSize: 0.01 }), contrastRoofMat, 0, prof.roofY + 0.04, roofEndZ + 0.10).rotation.x = 0.14;
  }

  const wheels = buildWheels4({ root, axleF, axleR, wheelX, wr, tireW, tier, accentHex: carHex, offroad: false, geo, mat, basicMat });

  return {
    root, bodyGroup, wheels, frontBumpers, headMeshes, wingGroup, doorPivots,
    anchors: {
      bw, bl, wr, tireW, wheelX, axle: Math.abs(axleR),
      front: zFront,
      doorH: 0.50,
      hood: { z0: zFront + 0.26, z1: prof.cowlZ, y: hoodBaseY + 0.03 },
      sideWing: { z: 0.08, y: 0.52, span: 1.18 },
      dentSpot: { z: 0.04, y: prof.botY + 0.48, x: bw / 2 + 0.03 },
      head: { x: bw * 0.33, y: hlY, z: zFront - 0.07 },
      exhaustY: exY,
      exhaustOffset: exOffset,
      rearZ: zRear + 0.08,
      bodyTopY: prof.roofY,
      sideAccentY: prof.botY + 0.11,
      hoodLineY: hoodBaseY + 0.04,
      hoodSlope: -hoodSlopeAvg,
      stanceDrop: 0,
    },
  };
}
