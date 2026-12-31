// PS1 아날로그 호러풍 괴물 2종 (시각 규칙 기반)
// 1. 복도 끝 그림자 (감시자 / Watcher): 쳐다보면 멈추고, 안 볼 때 다가온다.
// 2. 적등의 이웃 (센서귀 / Red-Light Neighbor): 지나가는 구간의 센서등을 붉게 점멸시키며, 불을 켜면 돌진 / 불 끄고 웅크려 숨으면 지나간다.
import * as THREE from 'three';

function buildWatcherMesh() {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x090a0d,
    roughness: 0.95,
    metalness: 0.05,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe8f4ff });

  // 기괴하게 마르고 긴 비율 (약 2.42m)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.25, 0.22), darkMat);
  torso.position.y = 1.48;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), darkMat);
  head.position.y = 2.26;
  g.add(head);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.02), eyeMat);
  eyeL.position.set(-0.055, 2.28, 0.125);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.055;
  g.add(eyeL, eyeR);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.92, 0.12), darkMat);
  legL.position.set(-0.1, 0.46, 0);
  const legR = legL.clone();
  legR.position.x = 0.1;
  g.add(legL, legR);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.22, 0.1), darkMat);
  armL.position.set(-0.25, 1.32, 0.04);
  armL.rotation.z = 0.08;
  const armR = armL.clone();
  armR.position.x = 0.25;
  armR.rotation.z = -0.08;
  g.add(armL, armR);

  return { group: g, head, armL, armR };
}

function buildRedLightMesh() {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x1a1417,
    roughness: 0.9,
    metalness: 0.08,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0x2b2526,
    roughness: 0.95,
  });

  // 구부정하고 고개가 꺾인 얼굴 없는 이웃 실루엣
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.32, 6), coatMat);
  body.position.y = 0.92;
  g.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.24), faceMat);
  head.position.set(0.05, 1.72, 0.08);
  head.rotation.z = -0.34;
  g.add(head);

  const aura = new THREE.PointLight(0xff2424, 0.9, 4.2, 2);
  aura.position.set(0, 1.4, 0);
  g.add(aura);

  return { group: g, head, aura };
}

export function createMonsters(scene) {
  const watcherVis = buildWatcherMesh();
  watcherVis.group.position.set(-0.2, 0, -29.5);
  scene.add(watcherVis.group);

  const redVis = buildRedLightMesh();
  redVis.group.position.set(0.1, 0, -14.5);
  scene.add(redVis.group);

  const watcher = {
    id: 'watcher',
    mesh: watcherVis.group,
    vis: watcherVis,
    pos: watcherVis.group.position,
    stunTimer: 0,
    seenByPlayer: false,
    active: true,
    speed: 2.35,
  };

  const redlight = {
    id: 'redlight',
    mesh: redVis.group,
    vis: redVis,
    pos: redVis.group.position,
    stunTimer: 0,
    patrolDir: -1, // z 방향 순찰 (-7.5 ~ -28.5)
    chasing: false,
    chaseTimer: 0,
    speedPatrol: 1.55,
    speedChase: 4.35,
  };

  const tmpToMonster = new THREE.Vector3();
  const tmpForward = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();

  function reset() {
    watcher.pos.set(-0.2, 0, -29.5);
    watcher.stunTimer = 0;
    watcher.seenByPlayer = false;

    redlight.pos.set(0.1, 0, -14.5);
    redlight.stunTimer = 0;
    redlight.patrolDir = -1;
    redlight.chasing = false;
    redlight.chaseTimer = 0;
  }

  function stunFront(camera, duration = 3.2) {
    camera.getWorldDirection(tmpForward);
    tmpForward.y = 0;
    tmpForward.normalize();
    let hitCount = 0;
    for (const m of [watcher, redlight]) {
      tmpToMonster.subVectors(m.pos, camera.position);
      tmpToMonster.y = 0;
      const d = tmpToMonster.length();
      if (d < 11) {
        tmpToMonster.normalize();
        if (tmpForward.dot(tmpToMonster) > 0.35) {
          m.stunTimer = Math.max(m.stunTimer, duration);
          if (m.id === 'redlight') m.chasing = false;
          hitCount += 1;
        }
      }
    }
    return hitCount;
  }

  function repelAll(playerPos) {
    // 부적 발동 시 괴물들을 안전 거리로 밀어냄
    for (const m of [watcher, redlight]) {
      const dz = m.pos.z - playerPos.z;
      m.pos.z = Math.max(-32.2, Math.min(-3.0, playerPos.z + (dz >= 0 ? 7.5 : -7.5)));
      m.pos.x = 0;
      m.stunTimer = 3.0;
      if (m.id === 'redlight') m.chasing = false;
    }
  }

  function update(dt, time, ctx) {
    const {
      playerPos,
      camera,
      flashlightOn,
      isHidden,
      mirrorActive,
      onFirstSight,
    } = ctx;

    camera.getWorldDirection(tmpForward);
    tmpForward.y = 0;
    if (tmpForward.lengthSq() > 0.0001) tmpForward.normalize();
    tmpRight.set(-tmpForward.z, 0, tmpForward.x);

    let maxDanger = 0;
    const dir = { left: 0, right: 0, back: 0, front: 0 };
    let caughtBy = null;

    // ─── 1. 복도 끝 그림자 (감시자) ───────────────────────────
    {
      if (watcher.stunTimer > 0) watcher.stunTimer = Math.max(0, watcher.stunTimer - dt);

      tmpToMonster.subVectors(watcher.pos, playerPos);
      tmpToMonster.y = 0;
      const dist = tmpToMonster.length();
      const dirToM = dist > 0.001 ? tmpToMonster.clone().divideScalar(dist) : new THREE.Vector3(0, 0, -1);

      const dotF = tmpForward.dot(dirToM);
      const dotR = tmpRight.dot(dirToM);

      // 같은 주 복도 축에 있거나 가까울 때만 시선 판정
      const lateralDiff = Math.abs(watcher.pos.x - playerPos.x);
      const lineClear = lateralDiff < 2.1 || dist < 3.5;
      const lookedAt = (dotF > 0.52 && dist < 18 && lineClear) || mirrorActive;
      watcher.seenByPlayer = lookedAt;

      if (lookedAt && dist < 14 && onFirstSight) onFirstSight('watcher');

      // 쳐다보지 않을 때만 다가온다 (단, 20m 이내에서 활성화)
      if (!lookedAt && watcher.stunTimer <= 0 && dist < 24) {
        const moveStep = watcher.speed * dt;
        // 주 복도(x ≈ 0)를 따라 자연스럽게 접근, 가까우면 플레이어 쪽으로
        const targetX = dist < 4.5 ? playerPos.x : 0;
        const dx = targetX - watcher.pos.x;
        const dz = playerPos.z - watcher.pos.z;
        const len = Math.hypot(dx, dz) || 1;
        watcher.pos.x += (dx / len) * moveStep * 0.7;
        watcher.pos.z += (dz / len) * moveStep;
      }

      // 플레이어를 바라보며 미세한 경련
      watcher.mesh.lookAt(playerPos.x, 0, playerPos.z);
      watcher.vis.head.rotation.z = lookedAt ? Math.sin(time * 28) * 0.04 : Math.sin(time * 6) * 0.14;

      const dangerW = Math.max(0, 1 - dist / 11.5) * (lookedAt ? 0.55 : 1.0);
      maxDanger = Math.max(maxDanger, dangerW);
      accumulateDir(dir, dotF, dotR, dangerW);

      if (dist < 0.88 && watcher.stunTimer <= 0) {
        caughtBy = 'watcher';
      }
    }

    // ─── 2. 적등의 이웃 (센서귀) ───────────────────────────────
    {
      if (redlight.stunTimer > 0) redlight.stunTimer = Math.max(0, redlight.stunTimer - dt);

      tmpToMonster.subVectors(redlight.pos, playerPos);
      tmpToMonster.y = 0;
      const dist = tmpToMonster.length();
      const dirToM = dist > 0.001 ? tmpToMonster.clone().divideScalar(dist) : new THREE.Vector3(0, 0, -1);
      const dotF = tmpForward.dot(dirToM);
      const dotR = tmpRight.dot(dirToM);

      if (dist < 11 && dotF > 0.35 && onFirstSight) onFirstSight('redlight');

      // 감지 조건: 손전등이 켜져 있거나, 숨지 않고(isHidden=false) 가까운 복도에 노출됨
      const inMainLane = Math.abs(playerPos.x) < 1.65;
      const spotted =
        redlight.stunTimer <= 0 &&
        ((flashlightOn && dist < 11.5 && (inMainLane || dist < 5.5)) ||
          (!isHidden && inMainLane && dist < 4.6));

      if (spotted) {
        redlight.chasing = true;
        redlight.chaseTimer = 2.6;
      } else if (redlight.chasing) {
        // 플레이어가 불을 끄고 틈에 숨으면 추격 타이머 빠르게 감소
        redlight.chaseTimer -= dt * (isHidden ? 2.4 : 0.85);
        if (redlight.chaseTimer <= 0) redlight.chasing = false;
      }

      if (redlight.stunTimer <= 0) {
        if (redlight.chasing) {
          const dx = playerPos.x - redlight.pos.x;
          const dz = playerPos.z - redlight.pos.z;
          const len = Math.hypot(dx, dz) || 1;
          redlight.pos.x += (dx / len) * redlight.speedChase * dt;
          redlight.pos.z += (dz / len) * redlight.speedChase * dt;
          redlight.mesh.lookAt(playerPos.x, 0, playerPos.z);
        } else {
          // 복도 중앙선으로 복귀하며 순찰
          redlight.pos.x += (0 - redlight.pos.x) * Math.min(1, dt * 3);
          redlight.pos.z += redlight.patrolDir * redlight.speedPatrol * dt;
          if (redlight.pos.z < -28.5) redlight.patrolDir = 1;
          if (redlight.pos.z > -7.0) redlight.patrolDir = -1;
          redlight.mesh.rotation.y = redlight.patrolDir > 0 ? 0 : Math.PI;
        }
      }

      // 시각 애니메이션
      redlight.vis.head.rotation.z = -0.34 + Math.sin(time * (redlight.chasing ? 24 : 5)) * 0.12;
      redlight.vis.aura.intensity = redlight.chasing ? 1.8 : 0.75;

      const dangerR = Math.max(0, 1 - dist / 10.0) * (redlight.chasing ? 1.0 : 0.72);
      maxDanger = Math.max(maxDanger, dangerR);
      accumulateDir(dir, dotF, dotR, dangerR);

      if (dist < 0.9 && redlight.stunTimer <= 0 && !isHidden) {
        caughtBy = 'redlight';
      } else if (dist < 0.65 && redlight.stunTimer <= 0 && redlight.chasing) {
        caughtBy = 'redlight';
      }
    }

    return {
      danger: Math.min(1, maxDanger),
      dir,
      caughtBy,
      redlightPos: redlight.pos,
      redlightChasing: redlight.chasing,
      watcherLookedAt: watcher.seenByPlayer,
    };
  }

  return { watcher, redlight, update, reset, stunFront, repelAll };
}

function accumulateDir(dir, dotF, dotR, strength) {
  if (strength <= 0.05) return;
  if (dotF < -0.25) dir.back = Math.max(dir.back, strength);
  if (dotF > 0.35) dir.front = Math.max(dir.front, strength);
  if (dotR < -0.25) dir.left = Math.max(dir.left, strength);
  if (dotR > 0.25) dir.right = Math.max(dir.right, strength);
}
