// 🚗 드리프트 머신(sonata) & 타임 컨트롤러(grandeur) 5·8·11강 차체 진화
//  - 좌표 규약: 앞 = -z, 뒤 = +z, 바퀴 바닥 = y 0 · PointLight 0개 · 공용 CARMAT 비변경
import * as THREE from 'three';
import {
  extrudeProfile, bevelRect, centerSectionShape, swanNeckShape, buildHoodCurve, makeSideBodyShape,
  makeSculptPalette, buildWheels4, buildWheelArchLinersAndFlares,
  buildClosedCabin, buildScissorDoor, buildRearDiffuserAndExhausts,
} from './sculptKit.js';

// ── 드리프트 머신 (JDM 스트리트 → 포뮬러 드리프트 GT → 하이퍼 V10 트윈터보 GT)
export function buildSculptedDrift({ lv, carHex, geo, mat, basicMat }) {
  const tier = lv >= 11 ? 'plat' : lv >= 8 ? 'gold' : 'silver';
  const isPlat = tier === 'plat';
  const isGold = tier === 'gold';

  const bw = isPlat ? 2.86 : isGold ? 2.78 : 2.60;
  const bl = isPlat ? 5.28 : isGold ? 5.18 : 5.06;
  const wr = isPlat ? 0.45 : isGold ? 0.44 : 0.42;
  const tireW = isPlat ? 0.48 : isGold ? 0.46 : 0.42;
  const axleF = isPlat ? -1.66 : isGold ? -1.62 : -1.56;
  const axleR = isPlat ? 1.62 : isGold ? 1.58 : 1.54;
  const wheelX = bw / 2 - tireW / 2 + (isPlat ? 0.11 : isGold ? 0.10 : 0.06);
  const archR = wr + 0.08;
  const zFront = -bl / 2;
  const zRear = bl / 2;

  const P = makeSculptPalette({ tier, carHex, ledAccentHex: 0x38e8ff, mat, basicMat });
  const { paintMat, trimMat, stripeMat, carbonMat, darkInnerMat, chromeMat, glassTintMat, engineGlassMat, ledWhiteMat, ledCyanMat, ledRedMat, accentBasicMat } = P;
  const intercoolerMat = mat(new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.24, clearcoat: 0.5 }));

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
        botY: 0.18, noseLowY: 0.24, noseTopY: 0.58, fenderPeakY: 1.09,
        hoodCtrlY: 0.88, cowlZ: -0.76, cowlY: 0.96,
        beltMidZ: 0.20, beltMidY: 0.94, rearHaunchZ: 1.38, rearHaunchY: 1.08,
        tailZ: zRear, tailY: 0.98, tailBotY: 0.26,
        sideW: 0.46, roofY: 1.44,
      }
    : isGold
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.19, noseLowY: 0.25, noseTopY: 0.62, fenderPeakY: 1.06,
        hoodCtrlY: 0.90, cowlZ: -0.72, cowlY: 0.98,
        beltMidZ: 0.20, beltMidY: 0.96, rearHaunchZ: 1.36, rearHaunchY: 1.06,
        tailZ: zRear, tailY: 0.98, tailBotY: 0.28,
        sideW: 0.46, roofY: 1.46,
      }
    : {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.21, noseLowY: 0.26, noseTopY: 0.66, fenderPeakY: 1.04,
        hoodCtrlY: 0.90, cowlZ: -0.68, cowlY: 0.98,
        beltMidZ: 0.20, beltMidY: 0.97, rearHaunchZ: 1.34, rearHaunchY: 1.02,
        tailZ: zRear, tailY: 0.96, tailBotY: 0.30,
        sideW: 0.42, roofY: 1.48,
      };

  const innerSpan = bw - prof.sideW * 2;
  const sideGeo = geo(extrudeProfile(makeSideBodyShape(prof), prof.sideW, { bevelThickness: 0.055, bevelSize: 0.04, bevelSegments: 3, curveSegments: 14 }));
  for (const sd of [-1, 1]) {
    const m = new THREE.Mesh(sideGeo, paintMat);
    m.position.x = sd * (innerSpan / 2 + prof.sideW / 2 - 0.02);
    m.castShadow = true;
    m.receiveShadow = true;
    bodyGroup.add(m);
  }

  const hood = buildHoodCurve(zFront + 0.06, prof.noseTopY - 0.05, axleF + 0.24, prof.hoodCtrlY, prof.cowlZ, prof.cowlY - 0.03);
  add(bodyGroup, extrudeProfile(hood.makeHoodShape(prof.botY + 0.05, 0.22, 0.03), innerSpan + 0.14, { bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2 }), paintMat);

  // 뒤 데크 (11강: 트윈터보 V10 엔진룸 바닥을 낮추고 투명 유리로 노출)
  const bayStart = 1.08;
  if (isPlat) {
    const bayBase = centerSectionShape([[bayStart, 0.62], [zRear - 0.18, 0.62]], prof.botY + 0.05);
    add(bodyGroup, extrudeProfile(bayBase, innerSpan + 0.12, { bevelThickness: 0.02, bevelSize: 0.02 }), carbonMat);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.14, prof.tailY - 0.28, 0.24), paintMat, 0, (prof.tailY + 0.28) / 2, zRear - 0.12);
    // V10 블록 + 보라/시안 플라즈마 코어 + 크롬 트윈터보 파이프
    const ey = 0.70, ez = 1.68;
    add(bodyGroup, new THREE.BoxGeometry(0.44, 0.20, 0.90), chromeMat, 0, ey, ez, false);
    add(bodyGroup, new THREE.BoxGeometry(0.16, 0.10, 0.72), accentBasicMat, 0, ey + 0.15, ez, false);
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.BoxGeometry(0.24, 0.14, 0.84), carbonMat, sd * 0.28, ey + 0.06, ez, false).rotation.z = sd * 0.42;
      for (let i = 0; i < 4; i++) {
        add(bodyGroup, new THREE.CylinderGeometry(0.032, 0.032, 0.22, 8), chromeMat, sd * 0.24, ey + 0.16, ez - 0.28 + i * 0.18, false).rotation.z = sd * 0.35;
      }
      add(bodyGroup, new THREE.BoxGeometry(0.055, 0.045, 0.80), sd < 0 ? ledCyanMat : accentBasicMat, sd * 0.15, ey + 0.13, ez, false);
      // 트윈 터보 달팽이 하우징
      add(bodyGroup, new THREE.CylinderGeometry(0.11, 0.11, 0.10, 12), chromeMat, sd * 0.34, ey + 0.12, ez + 0.42, false).rotation.z = Math.PI / 2;
      // 플라잉 버트레스 핀
      add(bodyGroup, new THREE.BoxGeometry(0.14, 0.20, 1.06), paintMat, sd * (bw * 0.36), prof.rearHaunchY + 0.08, 1.44).rotation.x = 0.24;
      add(bodyGroup, new THREE.BoxGeometry(0.04, 0.05, 1.00), trimMat, sd * (bw * 0.36 + sd * 0.06), prof.rearHaunchY + 0.16, 1.44, false).rotation.x = 0.24;
    }
    add(bodyGroup, new THREE.BoxGeometry(innerSpan * 0.84, 0.045, 1.02), engineGlassMat, 0, prof.rearHaunchY - 0.02, ez - 0.02, false).rotation.x = 0.09;
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.BoxGeometry(0.07, 0.06, 1.06), carbonMat, sd * (innerSpan * 0.42), prof.rearHaunchY - 0.02, ez - 0.02, false).rotation.x = 0.09;
    }
  } else {
    add(bodyGroup, extrudeProfile(centerSectionShape([
      [prof.cowlZ + 0.12, prof.cowlY - 0.06],
      [1.24, prof.rearHaunchY - 0.04],
      [zRear - 0.04, prof.tailY - 0.06],
    ], prof.botY + 0.05), innerSpan + 0.14, { bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2 }), paintMat);
  }

  add(bodyGroup, new THREE.BoxGeometry(bw - 0.26, 0.12, 2.0), darkInnerMat, 0, prof.botY + 0.05, 0.10, false);
  const noseBackH = Math.max(0.20, prof.noseTopY - prof.botY - 0.14);
  add(bodyGroup, new THREE.BoxGeometry(innerSpan + 0.08, noseBackH, 0.14), darkInnerMat, 0, prof.botY + noseBackH / 2 + 0.02, zFront + 0.24, false);
  buildWheelArchLinersAndFlares({ bodyGroup, bw, innerSpan, axleF, axleR, wr, archR, botY: prof.botY, isGold, isPlat, paintMat, darkInnerMat, geo });

  // 곡면 보닛 줄무늬 + 8강 대형 열배출 덕트 + 11강 S-덕트
  const stripeGeo = geo(hood.makeStripeGeo(isPlat ? 0.17 : 0.19, 0.045, 0.028, 0.06, 0.94));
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
    const [vz, vy] = hood.pt(0.52);
    const vSlope = hood.slopeAt(0.52);
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.BoxGeometry(0.24, 0.042, 0.56), darkInnerMat, sd * 0.54, vy + 0.026, vz, false).rotation.x = -vSlope;
      for (let i = 0; i < 3; i++) {
        add(bodyGroup, new THREE.BoxGeometry(0.20, 0.022, 0.06), trimMat, sd * 0.54, vy + 0.048, vz - 0.16 + i * 0.16, false).rotation.x = -vSlope;
      }
    }
  }
  if (isPlat) {
    const [sz, sy] = hood.pt(0.36);
    const sSlope = hood.slopeAt(0.36);
    add(bodyGroup, new THREE.BoxGeometry(0.72, 0.06, 0.52), darkInnerMat, 0, sy + 0.026, sz, false).rotation.x = -sSlope;
    add(bodyGroup, new THREE.BoxGeometry(0.06, 0.03, 0.50), accentBasicMat, 0, sy + 0.052, sz, false).rotation.x = -sSlope;
  }

  // 앞 범퍼 · 노출형 알루미늄 인터쿨러 · 스플리터 · 카나드
  const bumperGroup = new THREE.Group();
  bumperGroup.position.set(0, prof.botY, zFront);
  bodyGroup.add(bumperGroup);
  frontBumpers.push(bumperGroup);

  const splitW = bw + (isPlat ? 0.22 : isGold ? 0.18 : 0.12);
  const splitLen = isPlat ? 0.42 : isGold ? 0.38 : 0.32;
  const splitZ = isPlat ? -0.02 : 0.01;
  add(bumperGroup, extrudeProfile(bevelRect(splitLen, 0.07, 0.03), splitW, { bevelThickness: 0.02, bevelSize: 0.018 }), carbonMat, 0, 0.0, splitZ);
  add(bumperGroup, extrudeProfile(bevelRect(0.07, 0.04, 0.015), splitW + 0.02, { bevelThickness: 0.01, bevelSize: 0.01 }), trimMat, 0, 0.025, splitZ - splitLen / 2, false);
  // 드리프트 머신 시그니처: 대형 노출 인터쿨러!
  const icW = isPlat ? 1.56 : isGold ? 1.48 : 1.32;
  const icH = isGold || isPlat ? 0.28 : 0.24;
  add(bumperGroup, extrudeProfile(bevelRect(0.18, icH + 0.04, 0.03), icW + 0.14, { bevelThickness: 0.015, bevelSize: 0.012 }), darkInnerMat, 0, 0.19, -0.02, false);
  add(bumperGroup, new THREE.BoxGeometry(icW - 0.14, icH - 0.04, 0.14), intercoolerMat, 0, 0.19, -0.06, false);
  for (let i = -1; i <= 1; i++) {
    add(bumperGroup, new THREE.BoxGeometry(icW - 0.16, 0.018, 0.04), darkInnerMat, 0, 0.19 + i * 0.07, -0.135, false);
  }
  for (const sd of [-1, 1]) {
    // 인터쿨러 엔드 탱크
    add(bumperGroup, new THREE.BoxGeometry(0.10, icH - 0.02, 0.15), chromeMat, sd * (icW / 2 - 0.04), 0.19, -0.06, false);
    if (isGold || isPlat) {
      add(bumperGroup, new THREE.BoxGeometry(0.15, 0.045, 0.44), isPlat ? trimMat : carbonMat, sd * (bw / 2 + 0.09), 0.19, 0.04).rotation.z = sd * 0.15;
    }
  }

  // 날카로운 JDM 사선 LED 헤드라이트
  const hlY = isPlat ? 0.49 : isGold ? 0.53 : 0.56;
  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.60, 0.13, 0.16), darkInnerMat, sd * (bw * 0.34), hlY, zFront + 0.02, false).rotation.z = sd * 0.12;
    const hl = add(bodyGroup, new THREE.BoxGeometry(0.52, 0.06, 0.10), ledWhiteMat.clone(), sd * (bw * 0.34), hlY + 0.01, zFront - 0.05, false);
    mat(hl.material);
    hl.rotation.z = sd * 0.14;
    headMeshes.push(hl);
    if (isPlat) {
      add(bodyGroup, new THREE.BoxGeometry(0.48, 0.028, 0.09), ledCyanMat, sd * (bw * 0.34), hlY - 0.032, zFront - 0.05, false).rotation.z = sd * 0.14;
    }
  }

  // 뒤 테일램프
  const tlY = prof.tailY - 0.22;
  if (isPlat) {
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.28, 0.14, 0.10), darkInnerMat, 0, tlY, zRear + 0.02, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.36, 0.065, 0.08), ledRedMat, 0, tlY, zRear + 0.06, false);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.58, 0.028, 0.09), ledCyanMat, 0, tlY + 0.05, zRear + 0.065, false);
  } else {
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.BoxGeometry(0.68, 0.15, 0.10), darkInnerMat, sd * (bw * 0.32), tlY, zRear + 0.02, false);
      add(bodyGroup, new THREE.BoxGeometry(0.58, 0.065, 0.08), ledRedMat, sd * (bw * 0.32), tlY, zRear + 0.06, false);
    }
  }
  add(bodyGroup, new THREE.BoxGeometry(0.68, 0.20, 0.04), chromeMat, 0, prof.tailBotY + 0.26, zRear + 0.06, false);

  // 닫힌 저상 패스트백 쿠페 캐빈 (+ 8강 리어 루버)
  const cabW = bw * 0.72;
  const cabPts = [
    [prof.cowlZ + 0.04, prof.cowlY - 0.06],
    [prof.cowlZ + 0.72, prof.roofY],
    [0.64, prof.roofY],
    [1.42, prof.rearHaunchY - 0.06],
  ];
  const roofPts = [
    [prof.cowlZ + 0.68, prof.roofY - 0.05],
    [prof.cowlZ + 0.78, prof.roofY + 0.04],
    [0.60, prof.roofY + 0.04],
    [0.70, prof.roofY - 0.05],
  ];
  buildClosedCabin({
    bodyGroup, cabinPts: cabPts, roofPts,
    cabinW: cabW, roofW: cabW - 0.06,
    glassTintMat, roofMat: isPlat ? trimMat : isGold ? carbonMat : paintMat,
    pillarMat: isPlat ? carbonMat : paintMat, add, geo,
  });

  if (isGold) {
    // 8강 패스트백 리어 윈도우 카본 루버 4줄
    for (let i = 0; i < 4; i++) {
      const k = (i + 0.5) / 4;
      const lz = 0.68 + k * (1.36 - 0.68);
      const ly = prof.roofY - k * (prof.roofY - prof.rearHaunchY + 0.06) + 0.03;
      add(bodyGroup, new THREE.BoxGeometry(cabW * 0.88, 0.025, 0.14), carbonMat, 0, ly, lz, false).rotation.x = 0.34;
    }
  }

  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.14, 0.05, 0.08), carbonMat, sd * (bw / 2 + 0.05), prof.cowlY + 0.08, prof.cowlZ + 0.30);
    add(bodyGroup, extrudeProfile(bevelRect(0.24, 0.12, 0.04), 0.22, { bevelThickness: 0.02, bevelSize: 0.015 }), paintMat, sd * (bw / 2 + 0.17), prof.cowlY + 0.11, prof.cowlZ + 0.34);
  }

  // 사이드 스커트 · 인테이크 · 11강 시저 도어
  for (const sd of [-1, 1]) {
    const skirtX = sd * (bw / 2 + (isPlat ? 0.06 : isGold ? 0.05 : 0.02));
    const skLen = Math.abs(axleR - axleF) - archR * 1.92;
    add(bodyGroup, extrudeProfile(bevelRect(skLen, 0.085, 0.025), 0.18, { bevelThickness: 0.015, bevelSize: 0.01 }), carbonMat, skirtX, prof.botY + 0.03, (axleF + axleR) / 2);
    add(bodyGroup, new THREE.BoxGeometry(0.06, 0.035, skLen - 0.06), trimMat, skirtX + sd * 0.07, prof.botY + 0.075, (axleF + axleR) / 2, false);

    if (isGold || isPlat) {
      const inZ = 0.72;
      add(bodyGroup, new THREE.BoxGeometry(0.14, 0.32, 0.36), darkInnerMat, sd * (bw / 2 + 0.01), prof.beltMidY - 0.24, inZ, false);
      add(bodyGroup, new THREE.BoxGeometry(0.05, 0.34, 0.06), trimMat, sd * (bw / 2 + 0.05), prof.beltMidY - 0.24, inZ - 0.18, false);
    }
    if (isPlat) {
      buildScissorDoor({
        bodyGroup, doorPivots, sd, bw, xOff: 0.02,
        y: prof.botY + 0.44, zFront: -0.82, len: 1.12, h: 0.46,
        paintMat, carbonMat, trimMat, ledMat: ledCyanMat, add,
      });
    }
  }

  // 리어 디퓨저 + 쌍 대구경 배기구 + 윙(5강 스트리트 / 8·11강 대형 스완넥 GT 드리프트 윙)
  const exOffset = 0.60;
  const exY = buildRearDiffuserAndExhausts({
    bodyGroup, bw, tailBotY: prof.tailBotY, zRear, isGold, isPlat, exOffset,
    finCount: isPlat ? 5 : isGold ? 4 : 3,
    carbonMat, trimMat, chromeMat, darkInnerMat, ledCyanMat, basicMat, add,
  });

  wingGroup = new THREE.Group();
  wingGroup.position.set(0, prof.tailY + 0.02, zRear - 0.36);
  const wgW = isPlat ? bw + 0.48 : isGold ? bw + 0.40 : bw + 0.16;
  const wgH = isPlat ? 0.84 : isGold ? 0.88 : 0.48;
  const snGeo = geo(extrudeProfile(swanNeckShape(wgH, 0.18), 0.075, { bevelThickness: 0.015, bevelSize: 0.012 }));
  for (const sd of [-1, 1]) {
    if (isGold || isPlat) {
      const sn = new THREE.Mesh(snGeo, carbonMat);
      sn.position.x = sd * 0.64;
      sn.castShadow = true;
      wingGroup.add(sn);
    } else {
      add(wingGroup, new THREE.BoxGeometry(0.08, wgH, 0.18), carbonMat, sd * 0.62, wgH / 2, 0.04).rotation.x = 0.18;
    }
    add(wingGroup, extrudeProfile(bevelRect(0.76, isGold || isPlat ? 0.38 : 0.24, 0.05), 0.06, { bevelThickness: 0.012, bevelSize: 0.01 }), trimMat, sd * (wgW / 2), wgH + 0.04, 0.18);
  }
  add(wingGroup, extrudeProfile(bevelRect(0.58, 0.085, 0.03), wgW, { bevelThickness: 0.015, bevelSize: 0.012 }), isPlat ? paintMat : carbonMat, 0, wgH + 0.04, 0.18).rotation.x = 0.14;
  add(wingGroup, new THREE.BoxGeometry(wgW + 0.02, 0.04, 0.09), trimMat, 0, wgH + 0.09, 0.44, false);
  bodyGroup.add(wingGroup);

  const wheels = buildWheels4({ root, axleF, axleR, wheelX, wr, tireW, tier, accentHex: carHex, offroad: false, geo, mat, basicMat });

  return {
    root, bodyGroup, wheels, frontBumpers, headMeshes, wingGroup, doorPivots,
    anchors: {
      bw, bl, wr, tireW, wheelX, axle: Math.abs(axleR),
      front: zFront,
      doorH: 0.46,
      hood: { z0: zFront + 0.28, z1: prof.cowlZ, y: hoodBaseY + 0.02 },
      sideWing: { z: 0.16, y: 0.44, span: 1.38 },
      dentSpot: { z: 0.06, y: prof.botY + 0.44, x: bw / 2 + 0.03 },
      head: { x: bw * 0.34, y: hlY, z: zFront - 0.07 },
      exhaustY: exY,
      exhaustOffset: exOffset,
      rearZ: zRear + 0.08,
      bodyTopY: prof.roofY,
      sideAccentY: prof.botY + 0.11,
      hoodLineY: hoodBaseY + 0.03,
      hoodSlope: -hoodSlopeAvg,
      stanceDrop: 0,
    },
  };
}

// ── 타임 컨트롤러 (네오-레트로 쐐기 → 크로노 GT → 하이퍼 퀀텀 플럭스)
export function buildSculptedTime({ lv, carHex, geo, mat, basicMat }) {
  const tier = lv >= 11 ? 'plat' : lv >= 8 ? 'gold' : 'silver';
  const isPlat = tier === 'plat';
  const isGold = tier === 'gold';

  const bw = isPlat ? 2.82 : isGold ? 2.74 : 2.58;
  const bl = isPlat ? 5.56 : isGold ? 5.46 : 5.36;
  const wr = isPlat ? 0.46 : isGold ? 0.45 : 0.43;
  const tireW = isPlat ? 0.46 : isGold ? 0.44 : 0.38;
  const axleF = isPlat ? -1.78 : isGold ? -1.74 : -1.68;
  const axleR = isPlat ? 1.74 : isGold ? 1.70 : 1.66;
  const wheelX = bw / 2 - tireW / 2 + (isPlat ? 0.10 : isGold ? 0.09 : 0.05);
  const archR = wr + 0.08;
  const zFront = -bl / 2;
  const zRear = bl / 2;

  // 5·8강은 하이라이트가 잘 살아나는 브러시드 흑연색, 11강은 백금 + 다크 카본 포인트 + 시안 플럭스
  const P = makeSculptPalette({
    tier,
    carHex,
    paintOverride: isGold ? 0x3f4756 : 0x535d6e,
    trimOverride: isPlat ? 0x272d38 : isGold ? 0xf5c542 : 0x22d3ee,
    stripeOverride: isPlat ? 0x272d38 : 0x22d3ee,
    ledAccentHex: 0x38e8ff,
    mat,
    basicMat,
  });
  const { paintMat, trimMat, stripeMat, carbonMat, darkInnerMat, chromeMat, glassTintMat, engineGlassMat, ledWhiteMat, ledCyanMat, ledRedMat } = P;
  const fluxPipeMat = mat(new THREE.MeshPhysicalMaterial({ color: 0x99f6ff, metalness: 0.3, roughness: 0.15, clearcoat: 1.0 }));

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
        botY: 0.19, noseLowY: 0.25, noseTopY: 0.62, fenderPeakY: 1.12,
        hoodCtrlY: 0.92, cowlZ: -0.92, cowlY: 1.02,
        beltMidZ: 0.20, beltMidY: 1.00, rearHaunchZ: 1.54, rearHaunchY: 1.12,
        tailZ: zRear, tailY: 1.04, tailBotY: 0.26,
        sideW: 0.44, roofY: 1.58,
      }
    : isGold
    ? {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.20, noseLowY: 0.26, noseTopY: 0.65, fenderPeakY: 1.09,
        hoodCtrlY: 0.94, cowlZ: -0.88, cowlY: 1.04,
        beltMidZ: 0.20, beltMidY: 1.02, rearHaunchZ: 1.52, rearHaunchY: 1.10,
        tailZ: zRear, tailY: 1.04, tailBotY: 0.28,
        sideW: 0.44, roofY: 1.62,
      }
    : {
        zFront, zRear, axleF, axleR, wr, archR,
        botY: 0.22, noseLowY: 0.28, noseTopY: 0.68, fenderPeakY: 1.06,
        hoodCtrlY: 0.94, cowlZ: -0.84, cowlY: 1.04,
        beltMidZ: 0.18, beltMidY: 1.04, rearHaunchZ: 1.50, rearHaunchY: 1.08,
        tailZ: zRear, tailY: 1.02, tailBotY: 0.30,
        sideW: 0.42, roofY: 1.64,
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

  const hood = buildHoodCurve(zFront + 0.06, prof.noseTopY - 0.04, axleF + 0.28, prof.hoodCtrlY, prof.cowlZ, prof.cowlY - 0.03);
  add(bodyGroup, extrudeProfile(hood.makeHoodShape(prof.botY + 0.05, 0.22, 0.03), innerSpan + 0.14, { bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }), paintMat);

  // 뒤 데크 (11강: 투명 퀀텀 리액터 유리룸 + 플럭스 링 & 크리스탈!)
  const bayStart = 1.24;
  if (isPlat) {
    const bayBase = centerSectionShape([[bayStart, 0.66], [zRear - 0.18, 0.66]], prof.botY + 0.05);
    add(bodyGroup, extrudeProfile(bayBase, innerSpan + 0.12, { bevelThickness: 0.02, bevelSize: 0.02 }), carbonMat);
    add(bodyGroup, new THREE.BoxGeometry(bw - 0.14, prof.tailY - 0.28, 0.24), paintMat, 0, (prof.tailY + 0.28) / 2, zRear - 0.12);

    const rz = 1.88, ry = 0.78;
    // 빛나는 퀀텀 플럭스 링 + 중심 코어 크리스탈
    const fRing = add(bodyGroup, new THREE.TorusGeometry(0.32, 0.045, 10, 24), ledCyanMat, 0, ry + 0.06, rz, false);
    fRing.rotation.x = Math.PI / 2;
    add(bodyGroup, new THREE.OctahedronGeometry(0.16, 0), ledWhiteMat, 0, ry + 0.10, rz, false);
    // Y자 플럭스 콘딧 3갈래
    for (const [dx, dz, ang] of [[-0.26, -0.18, 0.9], [0.26, -0.18, -0.9], [0, 0.30, 0]]) {
      const arm = add(bodyGroup, new THREE.BoxGeometry(0.05, 0.05, 0.42), chromeMat, dx, ry + 0.07, rz + dz, false);
      arm.rotation.y = ang;
    }
    // 좌·우 크라이오 스러스터 벤트
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.CylinderGeometry(0.10, 0.12, 0.88, 12), chromeMat, sd * 0.56, ry + 0.08, rz, false).rotation.x = Math.PI / 2;
      add(bodyGroup, new THREE.BoxGeometry(0.05, 0.04, 0.84), ledCyanMat, sd * 0.44, ry + 0.12, rz, false);
      add(bodyGroup, new THREE.BoxGeometry(0.14, 0.20, 1.12), paintMat, sd * (bw * 0.37), prof.rearHaunchY + 0.08, 1.62).rotation.x = 0.20;
      add(bodyGroup, new THREE.BoxGeometry(0.04, 0.05, 1.06), ledCyanMat, sd * (bw * 0.37 + sd * 0.06), prof.rearHaunchY + 0.16, 1.62, false).rotation.x = 0.20;
    }
    add(bodyGroup, new THREE.BoxGeometry(innerSpan * 0.84, 0.045, 1.12), engineGlassMat, 0, prof.rearHaunchY - 0.02, rz - 0.02, false).rotation.x = 0.08;
    for (const sd of [-1, 1]) {
      add(bodyGroup, new THREE.BoxGeometry(0.07, 0.06, 1.16), carbonMat, sd * (innerSpan * 0.42), prof.rearHaunchY - 0.02, rz - 0.02, false).rotation.x = 0.08;
    }
  } else {
    add(bodyGroup, extrudeProfile(centerSectionShape([
      [prof.cowlZ + 0.12, prof.cowlY - 0.06],
      [1.40, prof.rearHaunchY - 0.04],
      [zRear - 0.04, prof.tailY - 0.06],
    ], prof.botY + 0.05), innerSpan + 0.14, { bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }), paintMat);
    // 5·8강 드로리안 스타일 리어 데크 루버 + 8강 외부 플럭스 콘딧 파이프
    for (let i = 0; i < 4; i++) {
      add(bodyGroup, new THREE.BoxGeometry(innerSpan * 0.78, 0.04, 0.14), carbonMat, 0, prof.rearHaunchY + 0.02, 1.48 + i * 0.26, false);
    }
    if (isGold) {
      for (const sd of [-1, 1]) {
        add(bodyGroup, new THREE.CylinderGeometry(0.048, 0.048, 1.40, 10), fluxPipeMat, sd * (bw * 0.34), prof.rearHaunchY + 0.10, 1.72, false).rotation.x = Math.PI / 2;
        add(bodyGroup, new THREE.BoxGeometry(0.24, 0.20, 0.44), chromeMat, sd * (bw * 0.34), prof.rearHaunchY + 0.14, zRear - 0.28);
        add(bodyGroup, new THREE.BoxGeometry(0.18, 0.10, 0.06), ledCyanMat, sd * (bw * 0.34), prof.rearHaunchY + 0.14, zRear - 0.05, false);
      }
    }
  }

  add(bodyGroup, new THREE.BoxGeometry(bw - 0.26, 0.12, 2.2), darkInnerMat, 0, prof.botY + 0.05, 0.10, false);
  const noseBackH = Math.max(0.22, prof.noseTopY - prof.botY - 0.14);
  add(bodyGroup, new THREE.BoxGeometry(innerSpan + 0.08, noseBackH, 0.14), darkInnerMat, 0, prof.botY + noseBackH / 2 + 0.02, zFront + 0.22, false);
  buildWheelArchLinersAndFlares({ bodyGroup, bw, innerSpan, axleF, axleR, wr, archR, botY: prof.botY, isGold, isPlat, paintMat, darkInnerMat, geo });

  // 곡면 보닛 줄무늬 + 8강 보닛 루버 + 11강 S-덕트
  const stripeGeo = geo(hood.makeStripeGeo(isPlat ? 0.18 : 0.14, 0.044, 0.028, 0.06, 0.94));
  for (const sd of [-1, 1]) {
    const st = new THREE.Mesh(stripeGeo, stripeMat);
    st.position.x = sd * 0.28;
    st.receiveShadow = true;
    bodyGroup.add(st);
  }
  const [, hMidY] = hood.pt(0.5);
  const hoodBaseY = hMidY + 0.03;
  const hoodSlopeAvg = hood.slopeAt(0.5);
  if (isGold) {
    const [vz, vy] = hood.pt(0.54);
    const vSlope = hood.slopeAt(0.54);
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        add(bodyGroup, new THREE.BoxGeometry(0.28, 0.028, 0.08), darkInnerMat, sd * 0.56, vy + 0.042, vz - 0.16 + i * 0.16, false).rotation.x = -vSlope;
      }
    }
  }
  if (isPlat) {
    const [sz, sy] = hood.pt(0.36);
    const sSlope = hood.slopeAt(0.36);
    add(bodyGroup, new THREE.BoxGeometry(0.76, 0.06, 0.50), darkInnerMat, 0, sy + 0.026, sz, false).rotation.x = -sSlope;
    add(bodyGroup, new THREE.BoxGeometry(0.06, 0.03, 0.48), ledCyanMat, 0, sy + 0.052, sz, false).rotation.x = -sSlope;
  }

  // 앞 범퍼 · 스플리터 · 그릴
  const bumperGroup = new THREE.Group();
  bumperGroup.position.set(0, prof.botY, zFront);
  bodyGroup.add(bumperGroup);
  frontBumpers.push(bumperGroup);

  const splitW = bw + (isPlat ? 0.22 : isGold ? 0.18 : 0.10);
  const splitLen = isPlat ? 0.42 : isGold ? 0.38 : 0.32;
  const splitZ = isPlat ? -0.02 : 0.01;
  add(bumperGroup, extrudeProfile(bevelRect(splitLen, 0.07, 0.03), splitW, { bevelThickness: 0.02, bevelSize: 0.018 }), carbonMat, 0, 0.0, splitZ);
  add(bumperGroup, extrudeProfile(bevelRect(0.07, 0.04, 0.015), splitW + 0.02, { bevelThickness: 0.01, bevelSize: 0.01 }), isPlat ? ledCyanMat : trimMat, 0, 0.025, splitZ - splitLen / 2, false);
  add(bumperGroup, extrudeProfile(bevelRect(0.16, 0.26, 0.03), 1.48, { bevelThickness: 0.015, bevelSize: 0.012 }), darkInnerMat, 0, 0.20, -0.02, false);
  add(bumperGroup, new THREE.BoxGeometry(1.36, 0.03, 0.06), ledCyanMat, 0, 0.20, -0.09, false);
  if (isGold || isPlat) {
    for (const sd of [-1, 1]) {
      add(bumperGroup, new THREE.BoxGeometry(0.14, 0.042, 0.42), isPlat ? carbonMat : trimMat, sd * (bw / 2 + 0.09), 0.20, 0.04).rotation.z = sd * 0.15;
    }
  }

  // 시그니처 일자형 시안 바이저 전조등 (좌/우 2조각으로 분리해 찌그러짐 시 한쪽만 깨짐!)
  const hlY = isPlat ? 0.54 : isGold ? 0.56 : 0.58;
  add(bodyGroup, new THREE.BoxGeometry(bw * 0.90, 0.14, 0.12), darkInnerMat, 0, hlY, zFront + 0.02, false);
  const hlHalfW = bw * 0.42;
  for (const sd of [-1, 1]) {
    const hl = add(bodyGroup, new THREE.BoxGeometry(hlHalfW, 0.065, 0.09), (isPlat ? ledCyanMat : ledCyanMat).clone(), sd * (hlHalfW / 2 + 0.015), hlY, zFront - 0.05, false);
    mat(hl.material);
    headMeshes.push(hl);
    if (isPlat) {
      add(bodyGroup, new THREE.BoxGeometry(hlHalfW - 0.04, 0.026, 0.10), ledWhiteMat, sd * (hlHalfW / 2 + 0.015), hlY + 0.04, zFront - 0.055, false);
    }
  }

  // 뒤 일자형 테일바
  const tlY = prof.tailY - 0.24;
  add(bodyGroup, new THREE.BoxGeometry(bw - 0.26, 0.15, 0.10), darkInnerMat, 0, tlY, zRear + 0.02, false);
  add(bodyGroup, new THREE.BoxGeometry(bw - 0.34, 0.075, 0.08), ledRedMat, 0, tlY, zRear + 0.06, false);
  add(bodyGroup, new THREE.BoxGeometry(bw - 0.54, 0.030, 0.09), ledCyanMat, 0, tlY + 0.055, zRear + 0.065, false);
  add(bodyGroup, new THREE.BoxGeometry(0.68, 0.20, 0.04), chromeMat, 0, prof.tailBotY + 0.26, zRear + 0.06, false);

  // 닫힌 네오-레트로 바이저 패스트백 캐빈
  const cabW = bw * 0.78;
  const cabPts = [
    [prof.cowlZ + 0.04, prof.cowlY - 0.06],
    [prof.cowlZ + 0.74, prof.roofY],
    [0.68, prof.roofY],
    [1.48, prof.rearHaunchY - 0.06],
  ];
  const roofPts = [
    [prof.cowlZ + 0.70, prof.roofY - 0.05],
    [prof.cowlZ + 0.80, prof.roofY + 0.05],
    [0.64, prof.roofY + 0.05],
    [0.74, prof.roofY - 0.05],
  ];
  buildClosedCabin({
    bodyGroup, cabinPts: cabPts, roofPts,
    cabinW: cabW, roofW: cabW - 0.06,
    glassTintMat, roofMat: isPlat ? trimMat : paintMat,
    pillarMat: isPlat ? carbonMat : paintMat, add, geo,
  });
  // 지붕 시안 플럭스 라인
  add(bodyGroup, new THREE.BoxGeometry(0.10, 0.026, 0.68 - (prof.cowlZ + 0.84)), ledCyanMat, 0, prof.roofY + 0.065, (prof.cowlZ + 0.84 + 0.68) / 2, false);

  // 사이드 미러
  for (const sd of [-1, 1]) {
    add(bodyGroup, new THREE.BoxGeometry(0.14, 0.05, 0.08), carbonMat, sd * (bw / 2 + 0.05), prof.cowlY + 0.08, prof.cowlZ + 0.34);
    add(bodyGroup, extrudeProfile(bevelRect(0.24, 0.12, 0.04), 0.22, { bevelThickness: 0.02, bevelSize: 0.015 }), paintMat, sd * (bw / 2 + 0.17), prof.cowlY + 0.11, prof.cowlZ + 0.38);
  }

  // 사이드 스커트 · 수평 시안 벨트라인(5강) · 인테이크 · 11강 시저 도어
  for (const sd of [-1, 1]) {
    const skirtX = sd * (bw / 2 + (isPlat ? 0.06 : isGold ? 0.05 : 0.02));
    const skLen = Math.abs(axleR - axleF) - archR * 1.92;
    add(bodyGroup, extrudeProfile(bevelRect(skLen, 0.085, 0.025), 0.18, { bevelThickness: 0.015, bevelSize: 0.01 }), carbonMat, skirtX, prof.botY + 0.03, (axleF + axleR) / 2);
    add(bodyGroup, new THREE.BoxGeometry(0.06, 0.035, skLen - 0.06), ledCyanMat, skirtX + sd * 0.07, prof.botY + 0.075, (axleF + axleR) / 2, false);

    if (!isPlat) {
      add(bodyGroup, new THREE.BoxGeometry(0.035, 0.045, skLen * 0.96), ledCyanMat, sd * (bw / 2 + 0.02), prof.beltMidY - 0.22, (axleF + axleR) / 2, false);
    }
    if (isGold || isPlat) {
      const inZ = 0.74;
      add(bodyGroup, new THREE.BoxGeometry(0.14, 0.34, 0.36), darkInnerMat, sd * (bw / 2 + 0.01), prof.beltMidY - 0.26, inZ, false);
      add(bodyGroup, new THREE.BoxGeometry(0.05, 0.36, 0.06), ledCyanMat, sd * (bw / 2 + 0.05), prof.beltMidY - 0.26, inZ - 0.18, false);
    }
    if (isPlat) {
      buildScissorDoor({
        bodyGroup, doorPivots, sd, bw, xOff: 0.02,
        y: prof.botY + 0.50, zFront: -0.92, len: 1.18, h: 0.50,
        paintMat, carbonMat, trimMat, ledMat: ledCyanMat, add,
      });
    }
  }

  // 리어 디퓨저 + 쌍 배기구 + 8·11강 사이버 스완넥 GT 윙
  const exOffset = 0.62;
  const exY = buildRearDiffuserAndExhausts({
    bodyGroup, bw, tailBotY: prof.tailBotY, zRear, isGold, isPlat, exOffset,
    finCount: isPlat ? 5 : isGold ? 4 : 3,
    carbonMat, trimMat, chromeMat, darkInnerMat, ledCyanMat, basicMat, add,
  });

  if (isGold || isPlat) {
    wingGroup = new THREE.Group();
    wingGroup.position.set(0, prof.tailY + 0.02, zRear - 0.38);
    const wgW = isPlat ? bw + 0.42 : bw + 0.34;
    const wgH = isPlat ? 0.76 : 0.74;
    const snGeo = geo(extrudeProfile(swanNeckShape(wgH, 0.18), 0.075, { bevelThickness: 0.015, bevelSize: 0.012 }));
    for (const sd of [-1, 1]) {
      const sn = new THREE.Mesh(snGeo, carbonMat);
      sn.position.x = sd * 0.66;
      sn.castShadow = true;
      wingGroup.add(sn);
      add(wingGroup, extrudeProfile(bevelRect(0.74, 0.36, 0.05), 0.06, { bevelThickness: 0.012, bevelSize: 0.01 }), isPlat ? trimMat : trimMat, sd * (wgW / 2), wgH + 0.04, 0.18);
    }
    add(wingGroup, extrudeProfile(bevelRect(0.56, 0.085, 0.03), wgW, { bevelThickness: 0.015, bevelSize: 0.012 }), isPlat ? paintMat : carbonMat, 0, wgH + 0.04, 0.18).rotation.x = 0.14;
    add(wingGroup, new THREE.BoxGeometry(wgW + 0.02, 0.04, 0.09), ledCyanMat, 0, wgH + 0.09, 0.44, false);
    bodyGroup.add(wingGroup);
  }

  const wheels = buildWheels4({ root, axleF, axleR, wheelX, wr, tireW, tier, accentHex: isPlat ? 0x22d3ee : carHex, offroad: false, geo, mat, basicMat });

  return {
    root, bodyGroup, wheels, frontBumpers, headMeshes, wingGroup, doorPivots,
    anchors: {
      bw, bl, wr, tireW, wheelX, axle: Math.abs(axleR),
      front: zFront,
      doorH: 0.50,
      hood: { z0: zFront + 0.30, z1: prof.cowlZ, y: hoodBaseY + 0.02 },
      sideWing: { z: 0.12, y: 0.52, span: 1.38 },
      dentSpot: { z: 0.04, y: prof.botY + 0.50, x: bw / 2 + 0.03 },
      head: { x: bw * 0.24, y: hlY, z: zFront - 0.07 },
      exhaustY: exY,
      exhaustOffset: exOffset,
      rearZ: zRear + 0.08,
      bodyTopY: prof.roofY,
      sideAccentY: prof.botY + 0.11,
      hoodLineY: hoodBaseY + 0.03,
      hoodSlope: -hoodSlopeAvg,
      stanceDrop: 0,
    },
  };
}
