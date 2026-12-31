import * as THREE from 'three';
import { sfx } from './sfx.js';

export const WEAPONS = [
  {
    id: 'bat',
    key: '1',
    name: '파쇄 방망이',
    role: '근접 · 패링형',
    rmbHint: '우클릭: 타이밍 패링',
    qName: '돌진 베기',
    cd: 0.34,
    qCd: 5.0,
    range: 3.1,
    dmg: 28,
    melee: true,
  },
  {
    id: 'hammer',
    key: '2',
    name: '열선 해머',
    role: '근접 · 범위형',
    rmbHint: '우클릭: 가드 (피해 75% 감소)',
    qName: '지진 강타',
    cd: 0.68,
    qCd: 6.0,
    range: 4.0,
    dmg: 54,
    melee: true,
  },
  {
    id: 'shotgun',
    key: '3',
    name: '더블배럴 산탄총',
    role: '근거리 산탄형',
    rmbHint: '우클릭: 백스텝 폭발 샷',
    qName: '화염 산탄',
    cd: 0.54,
    qCd: 6.0,
    range: 15,
    dmg: 13, // x6 pellets
    melee: false,
  },
  {
    id: 'rifle',
    key: '4',
    name: '설원 저격소총',
    role: '원거리 정밀형',
    rmbHint: '우클릭: 정밀 조준 (약점 강화)',
    qName: '관통 레일샷',
    cd: 0.42,
    qCd: 5.5,
    range: 46,
    dmg: 40,
    melee: false,
  },
];

export function createPlayer(scene, tex) {
  const root = new THREE.Group();
  root.position.set(0.6, 1.0, 2.5);
  scene.add(root);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // === 1-B 미니어처 생존자 (광장 둥근 아바타 + 방한 파카·털모자·고글·가죽 배낭) ===
  const parkaMat = new THREE.MeshStandardMaterial({ map: tex.parka, roughness: 0.88, metalness: 0.05 });
  const furMat = new THREE.MeshStandardMaterial({ color: 0xcabaa0, roughness: 0.95 });
  const knitMat = new THREE.MeshStandardMaterial({ map: tex.knit, roughness: 0.92 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb88b4a, metalness: 0.65, roughness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2e8da, roughness: 0.7 });

  // 두꺼운 방한 파카 몸통 (둥근 아바타 실루엣 유지)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.48, 8, 12), parkaMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // 털 목도리 칼라
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.11, 8, 14), furMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.06;
  bodyPivot.add(collar);

  // 둥근 머리 + 뜨개질 털모자 + 방울
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), skinMat);
  head.position.y = 1.38;
  head.castShadow = true;
  bodyPivot.add(head);

  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    knitMat
  );
  beanie.position.y = 1.44;
  beanie.castShadow = true;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), knitMat);
  pom.position.set(0, 1.88, 0.04);
  bodyPivot.add(beanie, pom);

  // 황동 설원 고글 (이마 쪽)
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.045, 6, 16), leatherMat);
  goggleStrap.rotation.x = Math.PI / 2;
  goggleStrap.position.y = 1.46;
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x6ec5e8, metalness: 0.5, roughness: 0.2 });
  for (const gx of [-0.14, 0.14]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 10), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(gx, 1.46, -0.39);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 10), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 1.46, -0.395);
    bodyPivot.add(rim, lens);
  }
  bodyPivot.add(goggleStrap);

  // 가죽 배낭 + 침낭 롤 (등 뒤에서 볼 때 1-B 디테일 핵심!)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.28), leatherMat);
  pack.position.set(0, 0.8, 0.45);
  pack.castShadow = true;
  const sleepRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 10), furMat);
  sleepRoll.rotation.z = Math.PI / 2;
  sleepRoll.position.set(0, 0.44, 0.48);
  bodyPivot.add(pack, sleepRoll);

  // 떠 있는 손 + 무기 피벗 (기존 ready-smash hands 스타일!)
  const handPivot = new THREE.Group();
  handPivot.position.set(0.52, 0.92, -0.25);
  bodyPivot.add(handPivot);

  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x423023, roughness: 0.85 });
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), gloveMat);
  handPivot.add(rightHand);

  // === 무기 4종 3D 모델 ===
  const ironMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, roughness: 0.45, metalness: 0.68 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.8 });
  const glowOrange = new THREE.MeshBasicMaterial({ color: 0xff9436 });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x72ebff });

  const weaponMeshes = {};

  // 1) 파쇄 방망이 (검날 보강)
  const batG = new THREE.Group();
  const batShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.045, 1.35, 8), woodMat);
  batShaft.rotation.x = Math.PI / 2;
  batShaft.position.z = -0.58;
  const batBlade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.72), ironMat);
  batBlade.position.set(0, 0.09, -0.82);
  batG.add(batShaft, batBlade);
  handPivot.add(batG);
  weaponMeshes.bat = batG;

  // 2) 열선 해머
  const hamG = new THREE.Group();
  const hamHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.55, 8), ironMat);
  hamHandle.rotation.x = Math.PI / 2;
  hamHandle.position.z = -0.68;
  const hamHead = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.34), ironMat);
  hamHead.position.set(0, 0, -1.35);
  const hamCoil = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.1, 0.12), glowOrange);
  hamCoil.position.set(0, 0, -1.35);
  hamG.add(hamHandle, hamHead, hamCoil);
  handPivot.add(hamG);
  weaponMeshes.hammer = hamG;

  // 3) 더블배럴 산탄총
  const sgG = new THREE.Group();
  const sgStock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.52), woodMat);
  sgStock.position.set(0, -0.04, -0.15);
  for (const bx of [-0.045, 0.045]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.76, 8), ironMat);
    b.rotation.x = Math.PI / 2;
    b.position.set(bx, 0.04, -0.66);
    sgG.add(b);
  }
  sgG.add(sgStock);
  handPivot.add(sgG);
  weaponMeshes.shotgun = sgG;

  // 4) 설원 저격소총
  const rfG = new THREE.Group();
  const rfBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.72), woodMat);
  rfBody.position.set(0, -0.02, -0.25);
  const rfBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.05, 8), ironMat);
  rfBarrel.rotation.x = Math.PI / 2;
  rfBarrel.position.set(0, 0.04, -0.92);
  const rfScope = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.36, 8), ironMat);
  rfScope.rotation.x = Math.PI / 2;
  rfScope.position.set(0, 0.15, -0.32);
  const rfLens = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), glowCyan);
  rfLens.position.set(0, 0.15, -0.51);
  rfG.add(rfBody, rfBarrel, rfScope, rfLens);
  handPivot.add(rfG);
  weaponMeshes.rifle = rfG;

  // 패링/가드 시각 링 (우클릭 시 캐릭터 앞에 황금/청색 원호 표시)
  const guardRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.76, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd470, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  guardRing.position.set(0, 1.05, -0.95);
  bodyPivot.add(guardRing);

  // 근접 휘두르기 호(Slash Arc) 이펙트
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 2.25, 18, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({
      color: 0xffd68a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.0, -0.4);
  bodyPivot.add(slashArc);

  // === 플레이어 상태 ===
  const state = {
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    kits: 3,
    scrap: 20,
    weaponIdx: 0,
    yaw: 0, // 카메라 수평 각도 (0 = -Z 앞쪽)
    pitch: 0.24,
    atkCd: 0,
    qCd: 0,
    rmbCd: 0,
    swingAnim: 0,
    swingCombo: 0,
    // 구르기 회피
    rollTimer: 0,
    rollDir: new THREE.Vector3(),
    iFrames: 0,
    // 패링 & 가드
    parryTimer: 0,
    guarding: false,
    aiming: false,
    hurtFlash: 0,
    dead: false,
  };

  function setWeapon(idx) {
    state.weaponIdx = idx;
    const id = WEAPONS[idx].id;
    for (const [k, m] of Object.entries(weaponMeshes)) m.visible = k === id;
    state.guarding = false;
    state.aiming = false;
    state.parryTimer = 0;
  }
  setWeapon(0);

  function reset() {
    state.hp = state.maxHp;
    state.stamina = state.maxStamina;
    state.kits = 3;
    state.dead = false;
    state.rollTimer = 0;
    state.iFrames = 0;
    state.parryTimer = 0;
    state.guarding = false;
    state.aiming = false;
    root.position.set(0.6, 1.0, 2.5);
    bodyPivot.rotation.set(0, 0, 0);
  }

  function tryDodge(moveVec) {
    if (state.dead || state.rollTimer > 0 || state.stamina < 25) return false;
    state.stamina -= 25;
    state.rollTimer = 0.52;
    state.iFrames = 0.36;
    state.guarding = false;
    state.parryTimer = 0;
    if (moveVec.lengthSq() > 0.01) {
      state.rollDir.copy(moveVec).normalize();
    } else {
      state.rollDir.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    }
    sfx.dodge();
    return true;
  }

  function tryHeal() {
    if (state.dead || state.kits <= 0 || state.hp >= state.maxHp) return false;
    state.kits--;
    state.hp = Math.min(state.maxHp, state.hp + 45);
    sfx.heal();
    return true;
  }

  function takeDamage(amount, isParryable = false, onParrySuccess = null) {
    if (state.dead) return 'dead';
    if (state.iFrames > 0) return 'dodged';

    // 1) 패링 성공!
    if (state.parryTimer > 0) {
      state.parryTimer = 0;
      state.iFrames = 0.45;
      state.stamina = Math.min(state.maxStamina, state.stamina + 30);
      sfx.parrySuccess();
      if (onParrySuccess) onParrySuccess(isParryable);
      return 'parried';
    }

    // 2) 해머 가드
    let finalDmg = amount;
    if (state.guarding && state.stamina >= 10) {
      finalDmg = Math.round(amount * 0.25);
      state.stamina = Math.max(0, state.stamina - 14);
      sfx.hit(false);
    } else {
      sfx.hurt();
    }

    state.hp = Math.max(0, state.hp - finalDmg);
    state.hurtFlash = 0.32;
    if (state.hp <= 0) state.dead = true;
    return state.guarding ? 'guarded' : 'hit';
  }

  function clampPosition(pos, bossMode) {
    if (!bossMode) {
      // 주행 중: 기차 오픈 데크 위에서만 이동 (생활실 침대·난로 충돌 피하기)
      pos.x = THREE.MathUtils.clamp(pos.x, -2.75, 2.75);
      pos.z = THREE.MathUtils.clamp(pos.z, -5.0, 6.0);
      if (pos.x < -1.8 && pos.z < -0.1 && pos.z > -4.6) pos.x = -1.8;
    } else {
      // 보스전 정차: 기차 데크 + 경사로 + 넓은 얼음 호수 역 광장 자유 이동!
      pos.x = THREE.MathUtils.clamp(pos.x, -4.0, 27.0);
      pos.z = THREE.MathUtils.clamp(pos.z, -15.5, 16.5);
      // 기관차 본체 충돌
      if (pos.x > -3.1 && pos.x < 3.1 && pos.z < -5.3) pos.z = -5.3;
      // 기차 좌측/전후 난간은 경사로(x>3.1, z in -1.6..2.6)로 자연스럽게 오르내림
      if (pos.x < -1.8 && pos.x > -3.1 && pos.z < -0.1 && pos.z > -4.6) pos.x = -1.8;
    }
  }

  function update(dt, keys, world, camera, shakeAmt) {
    state.atkCd = Math.max(0, state.atkCd - dt);
    state.qCd = Math.max(0, state.qCd - dt);
    state.rmbCd = Math.max(0, state.rmbCd - dt);
    state.iFrames = Math.max(0, state.iFrames - dt);
    state.parryTimer = Math.max(0, state.parryTimer - dt);
    state.hurtFlash = Math.max(0, state.hurtFlash - dt);
    state.swingAnim = Math.max(0, state.swingAnim - dt);

    // 스태미나 회복
    if (state.rollTimer <= 0 && !state.guarding) {
      state.stamina = Math.min(state.maxStamina, state.stamina + 26 * dt);
    }

    // 이동 방향 계산 (카메라 yaw 기준)
    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const move = new THREE.Vector3();
    if (!state.dead) {
      if (keys.KeyW) move.add(fwd);
      if (keys.KeyS) move.sub(fwd);
      if (keys.KeyD) move.add(right);
      if (keys.KeyA) move.sub(right);
    }

    if (state.rollTimer > 0) {
      state.rollTimer -= dt;
      const rollSpeed = 10.2;
      root.position.addScaledVector(state.rollDir, rollSpeed * dt);
      const t = 1 - Math.max(0, state.rollTimer) / 0.52;
      bodyPivot.rotation.x = -t * Math.PI * 2;
      root.rotation.y = Math.atan2(-state.rollDir.x, -state.rollDir.z);
    } else {
      bodyPivot.rotation.x = 0;
      if (move.lengthSq() > 0.001) {
        move.normalize();
        const spd = state.guarding || state.aiming ? 3.5 : 6.4;
        root.position.addScaledVector(move, spd * dt);
        // 걸을 때 살짝 통통
        bodyPivot.position.y = Math.abs(Math.sin(performance.now() * 0.013)) * 0.08;
      } else {
        bodyPivot.position.y = 0;
      }
      // 캐릭터는 카메라 정면 방향을 부드럽게 바라봄 (3인칭 액션/슈팅 직관성)
      const diff = Math.atan2(Math.sin(state.yaw - root.rotation.y), Math.cos(state.yaw - root.rotation.y));
      root.rotation.y += diff * Math.min(1, dt * 16);
    }

    clampPosition(root.position, world.state.bossMode);
    const targetY = world.getGroundY(root.position.x, root.position.z);
    root.position.y += (targetY - root.position.y) * Math.min(1, dt * 18);

    // 무기 휘두르기 / 패링 / 가드 애니메이션
    if (state.swingAnim > 0) {
      const p = state.swingAnim / 0.24;
      const dir = state.swingCombo % 2 === 0 ? 1 : -1;
      handPivot.rotation.y = dir * (1.2 - p * 2.4);
      handPivot.rotation.x = -0.35 * Math.sin(p * Math.PI);
      slashArc.material.opacity = WEAPONS[state.weaponIdx].melee ? p * 0.72 : 0;
      slashArc.rotation.z = dir * (0.4 - p * 1.1);
    } else {
      handPivot.rotation.y *= Math.max(0, 1 - dt * 14);
      handPivot.rotation.x *= Math.max(0, 1 - dt * 14);
      slashArc.material.opacity = 0;
    }

    // 패링·가드 오라 링
    if (state.parryTimer > 0) {
      guardRing.material.color.setHex(0xffd470);
      guardRing.material.opacity = 0.85;
      guardRing.scale.setScalar(1.0 + (0.28 - state.parryTimer) * 1.1);
    } else if (state.guarding) {
      guardRing.material.color.setHex(0x6fd8ff);
      guardRing.material.opacity = 0.48;
      guardRing.scale.setScalar(1.0);
    } else {
      guardRing.material.opacity = 0;
    }

    // === 3인칭 어깨 너머 카메라 ===
    const dist = state.aiming ? 3.3 : 5.4;
    const shoulder = state.aiming ? 0.62 : 0.78;
    const height = state.aiming ? 1.82 : 2.35;
    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    const camPos = new THREE.Vector3(
      root.position.x + sinY * dist + cosY * shoulder,
      root.position.y + height + Math.sin(state.pitch) * dist * 0.65,
      root.position.z + cosY * dist - sinY * shoulder
    );
    if (shakeAmt > 0.001) {
      camPos.x += (Math.random() - 0.5) * shakeAmt;
      camPos.y += (Math.random() - 0.5) * shakeAmt;
    }
    camera.position.lerp(camPos, Math.min(1, dt * 15));

    const lookAt = new THREE.Vector3(
      root.position.x - sinY * 8 + cosY * 0.35,
      root.position.y + 1.45 - Math.sin(state.pitch) * 4.5,
      root.position.z - cosY * 8 - sinY * 0.35
    );
    camera.lookAt(lookAt);

    return { move, forward: fwd };
  }

  return {
    root,
    state,
    setWeapon,
    reset,
    tryDodge,
    tryHeal,
    takeDamage,
    update,
  };
}
