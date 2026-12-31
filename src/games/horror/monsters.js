// PS1 아날로그 호러풍 괴물 4종 (100% 시각 규칙 기반, 층별 절차적 스폰 지원)
// 1. watcher  (복도 끝 그림자): 쳐다보거나 손거울을 비추면 멈추고, 안 볼 때 다가온다.
// 2. redlight (적등의 이웃): 지나가는 센서등을 붉게 점멸. 손전등 ON/노출 시 돌진, 불 끄고 숨으면 지나간다.
// 3. static   (잡음 덩어리 — 중/하층): 감시자의 정반대. 정면으로 응시하면 TV 노이즈가 폭증하며 돌진, 시선을 돌리면 진정된다.
// 4. janitor  (관리인 — 하층 3~1F): 어두운 호박색 열쇠고리를 흔들며 순찰. 차단기/오입력 경보 위치로 직행하며 주변 센서등을 꺼버린다.
import * as THREE from 'three';

const DEFAULT_WAYPOINTS = [
  new THREE.Vector3(0, 0, -7.5),
  new THREE.Vector3(0, 0, -14.5),
  new THREE.Vector3(0, 0, -21.5),
  new THREE.Vector3(0, 0, -28.5),
];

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

function buildStaticMesh() {
  const g = new THREE.Group();
  const blocks = [];
  const shades = [0xd8dce0, 0x8d9399, 0x2c3035, 0xb5bcc2, 0x52575d, 0xedf2f7];

  // TV 노이즈처럼 끊임없이 뒤틀리는 저폴리곤 인간형 블록 덩어리
  const specs = [
    [0, 1.95, 0, 0.28, 0.28, 0.26],    // head core
    [0.06, 1.88, 0.05, 0.16, 0.14, 0.18],
    [0, 1.42, 0, 0.44, 0.62, 0.26],    // upper torso
    [-0.14, 1.28, 0.04, 0.22, 0.48, 0.22],
    [0.16, 1.36, -0.04, 0.22, 0.52, 0.2],
    [0, 0.92, 0, 0.38, 0.46, 0.24],    // lower torso
    [-0.28, 1.22, 0.04, 0.14, 0.68, 0.14], // left arm
    [0.28, 1.18, -0.02, 0.14, 0.68, 0.14], // right arm
    [-0.12, 0.42, 0, 0.15, 0.72, 0.16],    // left leg
    [0.12, 0.42, 0, 0.15, 0.72, 0.16],     // right leg
  ];

  specs.forEach(([x, y, z, sx, sy, sz], i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: shades[i % shades.length],
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(x, y, z);
    g.add(mesh);
    blocks.push({ mesh, mat, basePos: new THREE.Vector3(x, y, z) });
  });

  const glow = new THREE.PointLight(0xd2dde8, 0.65, 4.0, 2);
  glow.position.set(0, 1.45, 0);
  g.add(glow);

  return { group: g, blocks, glow };
}

function buildJanitorMesh() {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x101318,
    roughness: 0.92,
    metalness: 0.08,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.88,
  });
  const keyMat = new THREE.MeshBasicMaterial({ color: 0xe3a844 });

  // 거대하고 묵직한 관리인 실루엣 (약 2.52m)
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.96, 0.28), coatMat);
  legs.position.y = 0.48;
  g.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 0.36), coatMat);
  torso.position.y = 1.52;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), coatMat);
  head.position.y = 2.26;
  g.add(head);

  // 관리인 모자 챙
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.34), capMat);
  cap.position.set(0, 2.44, 0.04);
  g.add(cap);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.05, 0.16), coatMat);
  armL.position.set(-0.39, 1.42, 0.02);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.05, 0.16), coatMat);
  armR.position.set(0.39, 1.42, 0.06);
  g.add(armL, armR);

  // 흔들리는 흐린 호박색 열쇠고리
  const keyPivot = new THREE.Group();
  keyPivot.position.set(0.39, 0.94, 0.12);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 5, 10), keyMat);
  ring.position.y = -0.06;
  const key1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.015), keyMat);
  key1.position.set(-0.025, -0.15, 0);
  const key2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.015), keyMat);
  key2.position.set(0.025, -0.16, 0.01);
  const keyLight = new THREE.PointLight(0xffaa38, 0.65, 3.6, 2);
  keyLight.position.set(0, -0.12, 0.05);
  keyPivot.add(ring, key1, key2, keyLight);
  g.add(keyPivot);

  return { group: g, head, armL, armR, keyPivot, keyLight };
}

// ─── 충돌 및 시야 보조 함수 ────────────────────────────────────────────────
function collidesAABB(x, z, r, colliders) {
  if (!colliders || colliders.length === 0) return false;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) {
      return true;
    }
  }
  return false;
}

function moveWithSlide(pos, dx, dz, colliders, r = 0.34) {
  if (!colliders || colliders.length === 0) {
    pos.x += dx;
    pos.z += dz;
    return true;
  }
  let moved = false;
  const nx = pos.x + dx;
  if (!collidesAABB(nx, pos.z, r, colliders)) {
    pos.x = nx;
    moved = true;
  }
  const nz = pos.z + dz;
  if (!collidesAABB(pos.x, nz, r, colliders)) {
    pos.z = nz;
    moved = true;
  }
  return moved;
}

// 2D 선분 (ax,az) -> (bx,bz) 가 AABB colliders에 가려지는지 판정 (슬랩 테스트)
function hasLineOfSight(ax, az, bx, bz, colliders) {
  const dx = bx - ax;
  const dz = bz - az;
  const distSq = dx * dx + dz * dz;
  if (distSq < 1.0) return true;

  if (!colliders || colliders.length === 0) {
    return Math.abs(ax - bx) < 2.1 || distSq < 12.25;
  }

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (ax < b.minX || ax > b.maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (b.minX - ax) * invD;
      let t2 = (b.maxX - ax) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (az < b.minZ || az > b.maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (b.minZ - az) * invD;
      let t2 = (b.maxZ - az) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin <= tmax && tmax >= 0.02 && tmin <= 0.98) {
      return false;
    }
  }
  return true;
}

function nearestWaypointIndex(pos, waypoints) {
  let bestIdx = 0;
  let bestD = Infinity;
  for (let i = 0; i < waypoints.length; i++) {
    const d = Math.hypot(waypoints[i].x - pos.x, waypoints[i].z - pos.z);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function normalizeWaypoints(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_WAYPOINTS.map((v) => v.clone());
  }
  return raw.map((p) => new THREE.Vector3(p.x ?? 0, 0, p.z ?? 0));
}

function pickSpawnWaypointIndex(waypoints, spawnPos, slotIndex, totalSlots) {
  const valid = [];
  for (let i = 0; i < waypoints.length; i++) {
    const d = Math.hypot(waypoints[i].x - spawnPos.x, waypoints[i].z - spawnPos.z);
    if (d >= 8.0) valid.push({ idx: i, dist: d });
  }
  if (valid.length === 0) {
    // 8m 이상인 웨이포인트가 없다면 가장 먼 웨이포인트 선택
    let farIdx = waypoints.length - 1;
    let farD = -1;
    for (let i = 0; i < waypoints.length; i++) {
      const d = Math.hypot(waypoints[i].x - spawnPos.x, waypoints[i].z - spawnPos.z);
      if (d > farD) { farD = d; farIdx = i; }
    }
    return farIdx;
  }
  // 먼 순서대로 정렬 후 괴물마다 분산 배치
  valid.sort((a, b) => b.dist - a.dist);
  const pick = Math.min(valid.length - 1, Math.floor((slotIndex / Math.max(1, totalSlots)) * valid.length));
  return valid[pick].idx;
}

function ensureSafeSpawnPosition(targetVec, spawnPos, colliders) {
  const dx = targetVec.x - spawnPos.x;
  const dz = targetVec.z - spawnPos.z;
  const d = Math.hypot(dx, dz);
  if (d >= 8.0) return targetVec;
  const nx = d > 0.01 ? dx / d : 0;
  const nz = d > 0.01 ? dz / d : -1;
  const candidateX = spawnPos.x + nx * 8.5;
  const candidateZ = spawnPos.z + nz * 8.5;
  if (!collidesAABB(candidateX, candidateZ, 0.34, colliders)) {
    targetVec.set(candidateX, 0, candidateZ);
  }
  return targetVec;
}

function advanceAlongPatrol(m, speed, dt, waypoints, isLoop, colliders) {
  if (waypoints.length === 0) return;
  const target = waypoints[m.wpIdx];
  const dx = target.x - m.pos.x;
  const dz = target.z - m.pos.z;
  const dist = Math.hypot(dx, dz);

  if (dist < 0.45) {
    if (isLoop) {
      m.wpIdx = (m.wpIdx + 1) % waypoints.length;
    } else {
      m.wpIdx += m.patrolDir;
      if (m.wpIdx >= waypoints.length) {
        m.wpIdx = Math.max(0, waypoints.length - 2);
        m.patrolDir = -1;
      } else if (m.wpIdx < 0) {
        m.wpIdx = Math.min(waypoints.length - 1, 1);
        m.patrolDir = 1;
      }
    }
    return;
  }

  const step = Math.min(dist, speed * dt);
  const vx = (dx / dist) * step;
  const vz = (dz / dist) * step;
  moveWithSlide(m.pos, vx, vz, colliders);
  m.mesh.rotation.y = Math.atan2(dx, dz);
}

// 벽에 막혀 있을 때 웨이포인트 체인을 따라 목표 지점으로 이동
function steerTowardTarget(m, targetX, targetZ, speed, dt, waypoints, colliders) {
  const direct = hasLineOfSight(m.pos.x, m.pos.z, targetX, targetZ, colliders);
  let goalX = targetX;
  let goalZ = targetZ;

  if (!direct && waypoints.length > 1) {
    const myIdx = nearestWaypointIndex(m.pos, waypoints);
    const tgtIdx = nearestWaypointIndex({ x: targetX, z: targetZ }, waypoints);
    let nextIdx = myIdx;
    if (myIdx < tgtIdx) nextIdx = myIdx + 1;
    else if (myIdx > tgtIdx) nextIdx = myIdx - 1;
    const wp = waypoints[nextIdx];
    goalX = wp.x;
    goalZ = wp.z;
  }

  const dx = goalX - m.pos.x;
  const dz = goalZ - m.pos.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return;

  const step = Math.min(len, speed * dt);
  moveWithSlide(m.pos, (dx / len) * step, (dz / len) * step, colliders);
  m.mesh.rotation.y = Math.atan2(dx, dz);
}

function accumulateDir(dir, dotF, dotR, strength) {
  if (strength <= 0.05) return;
  if (dotF < -0.25) dir.back = Math.max(dir.back, strength);
  if (dotF > 0.35) dir.front = Math.max(dir.front, strength);
  if (dotR < -0.25) dir.left = Math.max(dir.left, strength);
  if (dotR > 0.25) dir.right = Math.max(dir.right, strength);
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

/**
 * 층별 괴물 매니저 생성
 * @param {THREE.Scene} scene
 * @param {object} floorSpec
 * @param {number} [floorSpec.floorNum=10]
 * @param {boolean} [floorSpec.isSafeFloor=false]
 * @param {string[]} [floorSpec.monsterIds]
 * @param {Array<{x:number,z:number}>} [floorSpec.patrolWaypoints]
 * @param {THREE.Vector3|{x:number,y?:number,z:number}} [floorSpec.spawnPos]
 * @param {Array<{minX:number,maxX:number,minZ:number,maxZ:number}>} [floorSpec.colliders]
 */
export function createFloorMonsters(scene, floorSpec = {}) {
  const floorNum = floorSpec?.floorNum ?? 10;
  const isSafeFloor = Boolean(floorSpec?.isSafeFloor);
  const waypoints = normalizeWaypoints(floorSpec?.patrolWaypoints);
  const spawnPos = floorSpec?.spawnPos
    ? new THREE.Vector3(floorSpec.spawnPos.x ?? 0, 0, floorSpec.spawnPos.z ?? 0)
    : new THREE.Vector3(0, 0, -1.8);
  const colliders = Array.isArray(floorSpec?.colliders) ? floorSpec.colliders : [];

  // O자형 루프 여부: 명시적 layout === 'O' 또는 끝점→시작점이 첫 구간과 수직 축정렬되고 시야가 트인 경우
  const isLoop = (() => {
    if (floorSpec?.layout === 'O') return waypoints.length >= 4;
    if (waypoints.length < 4) return false;
    const first = waypoints[0];
    const second = waypoints[1];
    const last = waypoints[waypoints.length - 1];
    const wrapSameX = Math.abs(first.x - last.x) < 0.5 && Math.abs(first.x - second.x) > 1.0;
    const wrapSameZ = Math.abs(first.z - last.z) < 0.5 && Math.abs(first.z - second.z) > 1.0;
    return (wrapSameX || wrapSameZ) && hasLineOfSight(first.x, first.z, last.x, last.z, colliders);
  })();

  const requestedIds = isSafeFloor
    ? []
    : (Array.isArray(floorSpec?.monsterIds) ? floorSpec.monsterIds : ['watcher', 'redlight']);

  const group = new THREE.Group();
  group.name = `monsters_floor_${floorNum}`;
  scene.add(group);

  // 층이 내려갈수록 미세하게 긴장감 상승 (과하지 않게 제한)
  const depthScale = 1 + Math.max(0, Math.min(9, 10 - floorNum)) * 0.02;

  const activeMonsters = [];
  const byId = {
    watcher: null,
    redlight: null,
    static: null,
    janitor: null,
  };

  const uniqueIds = [...new Set(requestedIds)].filter(
    (id) => id === 'watcher' || id === 'redlight' || id === 'static' || id === 'janitor'
  );

  uniqueIds.forEach((id, idx) => {
    const startWpIdx = pickSpawnWaypointIndex(waypoints, spawnPos, idx, uniqueIds.length);
    const startPos = ensureSafeSpawnPosition(waypoints[startWpIdx].clone(), spawnPos, colliders);

    if (id === 'watcher') {
      const vis = buildWatcherMesh();
      vis.group.position.copy(startPos);
      group.add(vis.group);
      const m = {
        id: 'watcher',
        mesh: vis.group,
        vis,
        pos: vis.group.position,
        spawnPosInit: startPos.clone(),
        wpIdx: startWpIdx,
        patrolDir: -1,
        stunTimer: 0,
        seenByPlayer: false,
        speed: 2.32 * depthScale,
      };
      activeMonsters.push(m);
      byId.watcher = m;
    } else if (id === 'redlight') {
      const vis = buildRedLightMesh();
      vis.group.position.copy(startPos);
      group.add(vis.group);
      const m = {
        id: 'redlight',
        mesh: vis.group,
        vis,
        pos: vis.group.position,
        spawnPosInit: startPos.clone(),
        wpIdx: startWpIdx,
        patrolDir: startWpIdx > waypoints.length / 2 ? -1 : 1,
        stunTimer: 0,
        chasing: false,
        chaseTimer: 0,
        speedPatrol: 1.55 * depthScale,
        speedChase: 4.25 * depthScale,
      };
      activeMonsters.push(m);
      byId.redlight = m;
    } else if (id === 'static') {
      const vis = buildStaticMesh();
      vis.group.position.copy(startPos);
      group.add(vis.group);
      const m = {
        id: 'static',
        mesh: vis.group,
        vis,
        pos: vis.group.position,
        spawnPosInit: startPos.clone(),
        wpIdx: startWpIdx,
        patrolDir: 1,
        stunTimer: 0,
        glare: 0,
        jitterAccum: 0,
        speedPatrol: 1.15 * depthScale,
        speedSurge: 4.55 * depthScale,
      };
      activeMonsters.push(m);
      byId.static = m;
    } else if (id === 'janitor') {
      const vis = buildJanitorMesh();
      vis.group.position.copy(startPos);
      group.add(vis.group);
      const m = {
        id: 'janitor',
        mesh: vis.group,
        vis,
        pos: vis.group.position,
        spawnPosInit: startPos.clone(),
        wpIdx: startWpIdx,
        patrolDir: -1,
        stunTimer: 0,
        alerted: false,
        alertTimer: 0,
        alertTarget: new THREE.Vector3(),
        speedPatrol: 1.32 * depthScale,
        speedAlert: 2.85 * depthScale,
      };
      activeMonsters.push(m);
      byId.janitor = m;
    }
  });

  const tmpToMonster = new THREE.Vector3();
  const tmpForward = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  let lastFlashStunBonus = 0;
  let lastFlashRangeMult = 1.0;

  function reset() {
    for (const m of activeMonsters) {
      m.pos.copy(m.spawnPosInit);
      m.stunTimer = 0;
      if (m.id === 'watcher') {
        m.seenByPlayer = false;
      } else if (m.id === 'redlight') {
        m.chasing = false;
        m.chaseTimer = 0;
      } else if (m.id === 'static') {
        m.glare = 0;
      } else if (m.id === 'janitor') {
        m.alerted = false;
        m.alertTimer = 0;
      }
    }
  }

  function stunFront(camera, duration = 3.2, mods = null) {
    if (activeMonsters.length === 0) return 0;
    const bonus = mods?.flashStunBonus ?? lastFlashStunBonus ?? 0;
    const rangeMult = mods?.flashRangeMult ?? lastFlashRangeMult ?? 1.0;
    const totalDur = duration + bonus;
    const maxDist = 11.5 * rangeMult;

    camera.getWorldDirection(tmpForward);
    tmpForward.y = 0;
    if (tmpForward.lengthSq() > 0.0001) tmpForward.normalize();

    let hitCount = 0;
    for (const m of activeMonsters) {
      tmpToMonster.subVectors(m.pos, camera.position);
      tmpToMonster.y = 0;
      const d = tmpToMonster.length();
      if (d < maxDist) {
        if (d > 0.001) tmpToMonster.divideScalar(d);
        if (tmpForward.dot(tmpToMonster) > 0.35 && hasLineOfSight(camera.position.x, camera.position.z, m.pos.x, m.pos.z, colliders)) {
          m.stunTimer = Math.max(m.stunTimer, totalDur);
          if (m.id === 'redlight') {
            m.chasing = false;
            m.chaseTimer = 0;
          } else if (m.id === 'static') {
            m.glare = 0;
          } else if (m.id === 'janitor') {
            m.alerted = false;
            m.alertTimer = 0;
          }
          hitCount += 1;
        }
      }
    }
    return hitCount;
  }

  function repelAll(playerPos) {
    if (activeMonsters.length === 0) return;
    // 플레이어로부터 최소 7.5m 이상 떨어진 안전한 웨이포인트로 밀어냄
    const farIndices = [];
    for (let i = 0; i < waypoints.length; i++) {
      const d = Math.hypot(waypoints[i].x - playerPos.x, waypoints[i].z - playerPos.z);
      if (d >= 7.5) farIndices.push({ idx: i, dist: d });
    }
    farIndices.sort((a, b) => b.dist - a.dist);

    activeMonsters.forEach((m, k) => {
      if (farIndices.length > 0) {
        const pick = farIndices[k % farIndices.length].idx;
        m.pos.copy(waypoints[pick]);
        m.wpIdx = pick;
      } else {
        const dz = m.pos.z - playerPos.z;
        const targetZ = playerPos.z + (dz >= 0 ? 7.5 : -7.5);
        moveWithSlide(m.pos, 0, targetZ - m.pos.z, colliders);
      }
      m.stunTimer = 3.2;
      if (m.id === 'redlight') {
        m.chasing = false;
        m.chaseTimer = 0;
      } else if (m.id === 'static') {
        m.glare = 0;
      } else if (m.id === 'janitor') {
        m.alerted = false;
        m.alertTimer = 0;
      }
    });
  }

  function alertJanitor(targetPos) {
    const j = byId.janitor;
    if (!j || !targetPos) return false;
    j.alerted = true;
    j.alertTimer = 14.0;
    j.alertTarget.set(targetPos.x ?? 0, 0, targetPos.z ?? 0);
    return true;
  }

  function update(dt, time, ctx) {
    const dir = { left: 0, right: 0, back: 0, front: 0 };

    if (activeMonsters.length === 0) {
      return {
        danger: 0,
        dir,
        caughtBy: null,
        redlightPos: null,
        redlightChasing: false,
        janitorPos: null,
        janitorAlerted: false,
        staticGlare: 0,
        watcherLookedAt: false,
      };
    }

    const {
      playerPos,
      camera,
      flashlightOn,
      isHidden,
      mirrorActive,
      onFirstSight,
      mods,
    } = ctx;

    const noiseRangeMult = mods?.noiseRangeMult ?? 1.0;
    const stepNoiseMult = mods?.stepNoiseMult ?? 1.0;
    if (mods && typeof mods.flashStunBonus === 'number') {
      lastFlashStunBonus = mods.flashStunBonus;
    }
    if (mods && typeof mods.flashRangeMult === 'number') {
      lastFlashRangeMult = mods.flashRangeMult;
    }

    camera.getWorldDirection(tmpForward);
    tmpForward.y = 0;
    if (tmpForward.lengthSq() > 0.0001) tmpForward.normalize();
    tmpRight.set(-tmpForward.z, 0, tmpForward.x);

    let maxDanger = 0;
    let caughtBy = null;
    let watcherLookedAt = false;
    let staticGlare = 0;

    for (let i = 0; i < activeMonsters.length; i++) {
      const m = activeMonsters[i];
      if (m.stunTimer > 0) m.stunTimer = Math.max(0, m.stunTimer - dt);

      tmpToMonster.subVectors(m.pos, playerPos);
      tmpToMonster.y = 0;
      const dist = tmpToMonster.length();
      const invD = dist > 0.001 ? 1 / dist : 0;
      const dirX = dist > 0.001 ? tmpToMonster.x * invD : 0;
      const dirZ = dist > 0.001 ? tmpToMonster.z * invD : -1;

      const dotF = tmpForward.x * dirX + tmpForward.z * dirZ;
      const dotR = tmpRight.x * dirX + tmpRight.z * dirZ;
      const los = hasLineOfSight(playerPos.x, playerPos.z, m.pos.x, m.pos.z, colliders);

      // ─── 1. 복도 끝 그림자 (Watcher) ────────────────────────────
      if (m.id === 'watcher') {
        const lookedAt = (dotF > 0.52 && dist < 18 && los) || Boolean(mirrorActive);
        m.seenByPlayer = lookedAt;
        watcherLookedAt = lookedAt;

        if (lookedAt && dist < 14 && onFirstSight) onFirstSight('watcher');

        if (!lookedAt && m.stunTimer <= 0 && dist < 26) {
          steerTowardTarget(m, playerPos.x, playerPos.z, m.speed, dt, waypoints, colliders);
        }

        m.mesh.lookAt(playerPos.x, 0, playerPos.z);
        m.vis.head.rotation.z = lookedAt ? Math.sin(time * 28) * 0.04 : Math.sin(time * 6) * 0.14;

        const dangerW = Math.max(0, 1 - dist / (11.5 * noiseRangeMult)) * (lookedAt ? 0.55 : 1.0);
        maxDanger = Math.max(maxDanger, dangerW);
        accumulateDir(dir, dotF, dotR, dangerW);

        if (dist < 0.88 && m.stunTimer <= 0) {
          caughtBy = 'watcher';
        }
      }

      // ─── 2. 적등의 이웃 (Red-Light Neighbor) ────────────────────
      else if (m.id === 'redlight') {
        if (dist < 11 && dotF > 0.35 && los && onFirstSight) onFirstSight('redlight');

        const exposeRange = 4.8 * stepNoiseMult;
        const flashRange = 11.5 * Math.max(0.75, stepNoiseMult);
        const spotted =
          m.stunTimer <= 0 &&
          los &&
          ((flashlightOn && dist < flashRange) || (!isHidden && dist < exposeRange));

        if (spotted) {
          m.chasing = true;
          m.chaseTimer = 2.6;
        } else if (m.chasing) {
          m.chaseTimer -= dt * (isHidden ? 2.5 : 0.85);
          if (m.chaseTimer <= 0) m.chasing = false;
        }

        if (m.stunTimer <= 0) {
          if (m.chasing) {
            steerTowardTarget(m, playerPos.x, playerPos.z, m.speedChase, dt, waypoints, colliders);
            m.mesh.lookAt(playerPos.x, 0, playerPos.z);
          } else {
            advanceAlongPatrol(m, m.speedPatrol, dt, waypoints, isLoop, colliders);
          }
        }

        m.vis.head.rotation.z = -0.34 + Math.sin(time * (m.chasing ? 24 : 5)) * 0.12;
        m.vis.aura.intensity = m.chasing ? 1.85 : 0.8;

        const dangerR = Math.max(0, 1 - dist / (10.0 * noiseRangeMult)) * (m.chasing ? 1.0 : 0.72);
        maxDanger = Math.max(maxDanger, dangerR);
        accumulateDir(dir, dotF, dotR, dangerR);

        if (m.stunTimer <= 0 && ((dist < 0.9 && !isHidden) || (dist < 0.65 && m.chasing))) {
          caughtBy = 'redlight';
        }
      }

      // ─── 3. 잡음 덩어리 (Static — Watcher의 정반대) ─────────────
      else if (m.id === 'static') {
        const staredAt = m.stunTimer <= 0 && dotF > 0.62 && dist < 14 && los;
        if (staredAt && dist < 13 && onFirstSight) onFirstSight('static');

        if (staredAt) {
          const proximityBoost = 1 + Math.max(0, 1 - dist / 14) * 0.9;
          m.glare = Math.min(1, m.glare + dt * 1.45 * proximityBoost);
        } else {
          m.glare = Math.max(0, m.glare - dt * 1.15);
        }

        if (m.stunTimer <= 0) {
          if (m.glare > 0.22) {
            const surgeSpeed = m.speedPatrol + (m.speedSurge - m.speedPatrol) * m.glare;
            steerTowardTarget(m, playerPos.x, playerPos.z, surgeSpeed, dt, waypoints, colliders);
            m.mesh.lookAt(playerPos.x, 0, playerPos.z);
          } else {
            advanceAlongPatrol(m, m.speedPatrol, dt, waypoints, isLoop, colliders);
          }
        }

        // TV 정전기 블록 지터 애니메이션
        m.jitterAccum += dt;
        const jitterInterval = m.glare > 0.2 ? 0.03 : 0.07;
        if (m.jitterAccum >= jitterInterval) {
          m.jitterAccum = 0;
          const amp = 0.035 + m.glare * 0.11;
          for (let b = 0; b < m.vis.blocks.length; b++) {
            const blk = m.vis.blocks[b];
            blk.mesh.position.set(
              blk.basePos.x + (Math.random() - 0.5) * amp,
              blk.basePos.y + (Math.random() - 0.5) * amp,
              blk.basePos.z + (Math.random() - 0.5) * amp
            );
            const gVal = (40 + Math.random() * (145 + m.glare * 70)) | 0;
            blk.mat.color.setRGB(gVal / 255, gVal / 255, Math.min(255, gVal + 8) / 255);
          }
        }
        m.vis.glow.intensity = 0.55 + m.glare * 1.45;

        staticGlare = Math.max(staticGlare, m.glare);
        const dangerS = Math.max(
          Math.max(0, 1 - dist / (9.5 * noiseRangeMult)) * 0.65,
          m.glare * 0.95
        );
        maxDanger = Math.max(maxDanger, dangerS);
        accumulateDir(dir, dotF, dotR, dangerS);

        if (m.stunTimer <= 0 && ((dist < 0.86 && m.glare > 0.2) || dist < 0.55)) {
          caughtBy = 'static';
        }
      }

      // ─── 4. 관리인 (Janitor — 하층 3~1F) ────────────────────────
      else if (m.id === 'janitor') {
        if (dist < 12 && dotF > 0.35 && los && onFirstSight) onFirstSight('janitor');

        // 근거리에서 손전등/노출 시 플레이어 위치를 경보 목표로 갱신
        const nearSpotted =
          m.stunTimer <= 0 &&
          los &&
          ((flashlightOn && dist < 7.5 * Math.max(0.75, stepNoiseMult)) ||
            (!isHidden && dist < 5.0 * stepNoiseMult));

        if (nearSpotted) {
          m.alerted = true;
          m.alertTimer = Math.max(m.alertTimer, 6.0);
          m.alertTarget.set(playerPos.x, 0, playerPos.z);
        }

        if (m.alerted) {
          m.alertTimer -= dt;
          if (m.alertTimer <= 0) m.alerted = false;
        }

        if (m.stunTimer <= 0) {
          if (m.alerted) {
            const distToTarget = Math.hypot(m.alertTarget.x - m.pos.x, m.alertTarget.z - m.pos.z);
            if (distToTarget > 1.1) {
              steerTowardTarget(m, m.alertTarget.x, m.alertTarget.z, m.speedAlert, dt, waypoints, colliders);
            } else {
              // 경보 지점 도착 후 잠시 수색하다 순찰 복귀
              m.alertTimer = Math.min(m.alertTimer, 2.2);
              m.mesh.rotation.y += Math.sin(time * 2.2) * dt * 1.4;
            }
          } else {
            advanceAlongPatrol(m, m.speedPatrol, dt, waypoints, isLoop, colliders);
          }
        }

        // 무거운 걸음 + 호박색 열쇠고리 흔들림
        const swingSpeed = m.alerted ? 9.5 : 4.2;
        const swingAmp = m.alerted ? 0.52 : 0.28;
        m.vis.keyPivot.rotation.z = Math.sin(time * swingSpeed) * swingAmp;
        m.vis.keyPivot.rotation.x = Math.cos(time * swingSpeed * 0.7) * (swingAmp * 0.5);
        m.vis.keyLight.intensity = m.alerted ? 1.15 : 0.65;
        m.vis.armL.rotation.x = Math.sin(time * swingSpeed) * 0.16;
        m.vis.armR.rotation.x = -Math.sin(time * swingSpeed) * 0.16;

        const dangerJ = Math.max(0, 1 - dist / (11.0 * noiseRangeMult)) * (m.alerted ? 1.0 : 0.78);
        maxDanger = Math.max(maxDanger, dangerJ);
        accumulateDir(dir, dotF, dotR, dangerJ);

        if (m.stunTimer <= 0 && ((dist < 0.92 && !isHidden) || dist < 0.62)) {
          caughtBy = 'janitor';
        }
      }
    }

    return {
      danger: Math.min(1, maxDanger),
      dir,
      caughtBy,
      redlightPos: byId.redlight ? byId.redlight.pos : null,
      redlightChasing: byId.redlight ? byId.redlight.chasing : false,
      janitorPos: byId.janitor ? byId.janitor.pos : null,
      janitorAlerted: byId.janitor ? byId.janitor.alerted : false,
      staticGlare,
      watcherLookedAt,
    };
  }

  function dispose() {
    scene.remove(group);
    disposeGroup(group);
  }

  return {
    group,
    activeMonsters,
    watcher: byId.watcher,
    redlight: byId.redlight,
    static: byId.static,
    janitor: byId.janitor,
    update,
    reset,
    stunFront,
    repelAll,
    alertJanitor,
    dispose,
  };
}

// 1단계 호환용 래퍼
export function createMonsters(scene) {
  return createFloorMonsters(scene, {
    floorNum: 10,
    isSafeFloor: false,
    monsterIds: ['watcher', 'redlight'],
    patrolWaypoints: DEFAULT_WAYPOINTS,
    spawnPos: new THREE.Vector3(0, 1.62, -1.8),
    colliders: [],
  });
}
