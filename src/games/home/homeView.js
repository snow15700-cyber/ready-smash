// 🏠 내 집 장면 (docs/dev/home.md 2단계) — 광장 3D는 쉬고(main.js body.home-on), 이 장면만 따로 그린다.
// 시점·걷기는 광장과 같게(Q5): 끌어서 돌리기 · 휠(두 손가락) 가까이/멀리 · 가장 가까이에서 한 번 더 = 1인칭 · 클릭(탭) 걷기 · ⌨️ WASD(화면 기준).
// 집은 plans.js 안 그대로, 단 🧱 잘라 낸 앞·오른쪽 벽도 높이 그대로 메움(9단계, houseKit closed).
// 3인칭: 바깥면이 카메라 쪽을 보는 벽 + 카메라와 나 사이 벽·보는 20%로 흐리게(A안, 12/19 사용자) · 그 벽의 액자는 아예 숨김.
// 걷기 막기: 방 바닥 안 + 벽(문 구멍 빼고)·붙박이에서 0.28m 떨어진 곳만. 클릭 걷기는 0.1m 칸 길 찾기(문을 돌아서 감).
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { createUse } from './furnUse.js';
import { createPlay } from './furnPlay.js';
import { createHomeLight } from './homeLight.js';
import { tickCarry } from '../../carry.js';
import { camInvert } from '../../camPrefs.js';
import { houseKit, setGrid, WALL_H } from './homeBuild.js';
import { createDeco } from './homeDeco.js';
import { addHomeGarage, garageSpot, setGarageCar, garageSpotRoad, roadRooms, rot } from './homeGarage.js';
import { stopEmote, tickEmote } from '../../emotes.js';
import { dropFigSay, sayFig, tickFigSay } from '../../motion/figSay.js';
import { playCarBump, playCarHorn, playCarJump, playEmoteSfx, playUI } from '../../audio.js';
import { bubble } from '../../crowd.js';
import { createHomeCats } from './homeCat.js';
import { buildRoof } from './roofs.js';
import { lodgeOf } from './lodgeSkin.js';
import { makeArrive } from './homeArrive.js';
import { pickSpots, takeShot } from './entryShot.js';
import { warmScenes, nextFrame } from './homeWarm.js';
import { HOME_SPEED, RUN, alongPath, restPath } from './homeWalk.js';
import { openRoom } from '../village/driveStep.js';
import { villageRoom, villageRules, groundHit, placeName, GATE, gateSpot } from '../village/walk.js';
import { roomFloor, villageField, villageFieldOff } from '../../field/villageField.js';
import { LAKE_R, walkY, groundY, PARKING, SHOPS, PARK_TABLE, PARK_SEATS, parkAt, parkIn } from '../village/map.js';
import { createDoorCut } from '../village/doorCut.js';
import { createShopDoor } from '../village/shopDoor.js';
import { createShelterTable } from '../village/shelterTable.js';
import { createSledRide, DOWN_YAW } from '../village/sledRide.js';
import { createPuckPlay } from '../village/puckPlay.js';
import { createTrain } from '../village/trainPlay.js';
import { createParty } from '../village/clubParty.js';
import { createSnowPlay } from '../village/snowPlay.js';
import { SCOPE, scopeNear, scopePin } from '../stars/villageScope.js';
import { BOOKS, bookNear, bookPin } from '../village/tipBooks.js';
import { createVillageNpc } from '../npc/villageNpc.js';
import { createVillageResidents } from '../residents/villageResidents.js';
import { createClues, reading } from '../stealth/clues.js';
import { STEALTH } from '../stealth/flag.js';
import { IS_MOBILE } from '../../ui/state.js';
import { createResident } from '../npc/resident.js';
import { createCarDrive, CAR } from '../village/carDrive.js';
import { createRiders, STILL } from '../village/carRiders.js';
import { HIT, cleanHit, createBumper, packHit } from '../village/carBump.js';
import { packCar, packStand } from '../village/carLink.js';
import { LANE } from '../village/roadNet.js';
import { createFleet, hopOut, hornVol } from '../village/otherCars.js';
import { createAutoCars } from '../village/autoCars.js';
import { probe } from '../../perfProbe.js';
import { homeRatio, homeShadow, homeStep, homeGuard, onHomeStep, shadowKeeper } from './homeLite.js';
import { rollBody, packSkate, lostPush } from '../village/skateLink.js';
import { LIFT, onIce, skateStep, skateSteer, skateBoost, addBlades, createTrails } from '../village/skate.js';

export const HOME_CAM = { dist: 6.2, minDist: 2.4, maxDist: 11, pitch: 0.6, minPitch: 0.16, maxPitch: 1.3, lookY: 1.0, follow: 1.4, fpEyeY: 1.3, fpMinPitch: -0.6, fpMaxPitch: 0.8, fpFov: 70 };
export { HOME_SPEED }; // 3.4 m/s — 광장(5)보다 느리게: 방이 5m라 광장 빠르기면 한 걸음에 끝까지 감
const R = 0.28; // 캐릭터 몸 반지름 (벽에서 이만큼 떨어져 섬)
const OUT_SPEED = 5, OUT_DIST = 7.5, OUT_MAX = 16; // 🚶 마을: 걷는 빠르기(광장과 같음) · 처음 카메라 거리 · 가장 멀리
const CELL = 0.1; // 길 찾기 칸
const TOUCH_SLOP = 8;
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// 점 p와 선분 a-b 사이 거리 (xz)
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = L2 ? clampN(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
// 두 선분이 겹치는지 (xz) — 카메라 가림
const IN_BG = '#2a2438'; // 🌌 집 안 3인칭에서 집 둘레 색 (남보라, 12/25 사용자 B-1)
const WALL_FADE = 0.2; // 흐린 벽 진하기 (A안 20%)
export function segCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

// 집 한 채의 걷는 규칙: 벽을 문 구멍 빼고 '단단한 조각'으로 나눔
export function walkRules(kit, extra = []) {
  const solid = [];
  for (const w of kit.walls) {
    if (w.beam) continue; // 머리 위 보·처마는 걷기를 안 막음
    const [ax, az] = w.sa || w.a, [bx, bz] = w.sb || w.b, L = Math.hypot(bx - ax, bz - az); // 실제 벽 줄 (바깥벽은 밀려 있음)
    const gaps = w.holes.filter((q) => q.k === 'door').map((q) => [q.u - q.w / 2, q.u + q.w / 2]).sort((p, q) => p[0] - q[0]);
    let u = 0;
    const put = (u0, u1) => { if (u1 - u0 > 1e-3) solid.push([ax + ((bx - ax) * u0) / L, az + ((bz - az) * u0) / L, ax + ((bx - ax) * u1) / L, az + ((bz - az) * u1) / L]); };
    for (const [g0, g1] of gaps) { put(u, g0); u = g1; }
    put(u, L);
  }
  const rooms = kit.rooms, blocks = kit.blocks.concat(extra); // extra = 놓은 가구 (homeDeco.blocks)
  const ok = (x, z) => {
    if (!rooms.some((r) => x >= r.x0 - 1e-3 && x <= r.x1 + 1e-3 && z >= r.z0 - 1e-3 && z <= r.z1 + 1e-3)) return false;
    for (const s of solid) if (segDist(x, z, s[0], s[1], s[2], s[3]) < R) return false;
    for (const b of blocks) if (x > b[0] - R && x < b[2] + R && z > b[1] - R && z < b[3] + R) return false;
    return true;
  };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const r of rooms) { x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); }
  // 0.1m 칸 (길 찾기용, 한 번만)
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL);
  const grid = new Uint8Array(nx * nz);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) grid[j * nx + i] = ok(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL) ? 1 : 0;
  const cellOf = (x, z) => [clampN(Math.floor((x - x0) / CELL), 0, nx - 1), clampN(Math.floor((z - z0) / CELL), 0, nz - 1)];
  const center = (i, j) => [x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL];
  // 곧게 갈 수 있나 (5cm씩 확인)
  const clear = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.05); for (let k = 1; k <= n; k++) { const f = k / n; if (!ok(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)) return false; } return true; };
  // 가장 가까운 걸을 수 있는 칸 (벽·밖을 눌렀을 때)
  function nearest(x, z) {
    if (ok(x, z)) return [x, z];
    const [ci, cj] = cellOf(x, z);
    for (let r = 1; r < Math.max(nx, nz); r++) {
      let best = null, bd = 1e9;
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (i < 0 || j < 0 || i >= nx || j >= nz || (Math.abs(i - ci) !== r && Math.abs(j - cj) !== r) || !grid[j * nx + i]) continue;
        const c = center(i, j), d = Math.hypot(c[0] - x, c[1] - z);
        if (d < bd) { bd = d; best = c; }
      }
      if (best) return best;
    }
    return null;
  }
  // 길: 곧게 못 가면 칸 위 넓이 우선 찾기 → 줄 당기기(보이는 점까지 건너뜀)
  function route(from, to) {
    if (clear(from, to)) return [to];
    const [si, sj] = cellOf(from[0], from[1]), [ti, tj] = cellOf(to[0], to[1]);
    const prev = new Int32Array(nx * nz).fill(-1);
    const s = sj * nx + si, t = tj * nx + ti;
    prev[s] = s;
    const q = [s];
    for (let h = 0; h < q.length && prev[t] < 0; h++) {
      const c = q[h], i = c % nx, j = (c / nx) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const k = b * nx + a;
        if (prev[k] >= 0 || !grid[k]) continue;
        if (di && dj && (!grid[j * nx + a] || !grid[b * nx + i])) continue; // 모서리 깎지 않기
        prev[k] = c; q.push(k);
      }
    }
    if (prev[t] < 0) return null;
    const cells = [];
    for (let c = t; c !== s; c = prev[c]) cells.push(center(c % nx, (c / nx) | 0));
    cells.reverse(); cells[cells.length - 1] = to;
    const out = [];
    let at = from, k = 0;
    while (k < cells.length) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) if (clear(at, cells[m])) { far = m; break; }
      out.push(cells[far]); at = cells[far]; k = far + 1;
    }
    return out;
  }
  return { ok, nearest, route, clear, bounds: [x0, z0, x1, z1] };
}

/* 집 장면 만들기 — canvas에 그림. o: { plan, look, nick, layout, deco(🎨 방마다 벽지·바닥), onPov, onDeco(state), onMsg(text), onUse(놓인 가구) → true면 걷지 않음 } → { start(), stop(), dispose(), deco, debug } */
export function createHomeView(canvas, o) {
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true }); // stencil = 🪟 마법 창
  const carLk = (id) => (o.carLook ? o.carLook(id) : o.carLk) || 0; // 🚗 강화한 모습 숫자: 내 차 = o.carLook(차) · 친구 집 = 주인이 보낸 것
  ren.setPixelRatio(homeRatio());
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; // PCFSoft라고 적으면 첫 그림자 때 three가 PCF로 바꿔서, 미리 준비한 셰이더(homeWarm.js)와 어긋나 물·차가 안 보임
  ren.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfe6f2');
  scene.fog = new THREE.Fog('#cfe6f2', 26, 60);
  const hemi = new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d8', 1.9);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(homeShadow()); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 }); // 14 = 쓰리룸 + 🚗 옆 차고까지
  sun.position.set(-6, 14, 9); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.08, 200);

  // 🪶 아끼기 (homeLite.js): 집 그림자는 무언가 움직였을 때만 · 느리면 선명도·그림자를 저절로 낮춤
  const keepSh = shadowKeeper(sun);
  const offStep = onHomeStep(() => { ren.setPixelRatio(homeRatio()); if (sun.shadow.mapSize.x !== homeShadow()) { sun.shadow.mapSize.setScalar(homeShadow()); sun.shadow.map?.dispose(); sun.shadow.map = null; keepSh.force(); } });
  // 집
  const lodge = lodgeOf(o.plan.id); // 🏔️ 바깥벽·지붕·차고 = 마을과 같은 산장
  const kit = houseKit({ deco: o.deco || [], closed: true, lodge });
  const info = o.plan.build(kit) || {};
  const garage = addHomeGarage(kit, o.car || 'roadster', carLk(o.car || 'roadster'), ren, lodge); // 🚗 6-4 집 앞 차고 (집에 딸림, 보기만 · 차는 꾸미기 🚗 탭에서 고름)
  const [garX, garZ] = garageSpot(kit);
  const RY = kit.roadYaw || 0; // 🛣️ 길 쪽 방향(plans.js road) — 처음 카메라·차고 보기도 이만큼 돌림
  let focus = null; // 🚗 차고 탭: 카메라가 차고 앞을 봄 { x, z, yaw, pitch, dist }
  setGrid(kit, false);
  scene.add(kit.root);
  // 🏠 지붕 (9단계 2-②): 1인칭 = 보임(나무 천장·천창) · 3인칭 = 숨김(사르르, 12/20 사용자 확정 — 반투명은 방 전체가 지붕 색으로 물들어 안 함)
  //  재질은 지붕 것만 복사해서 흐리게 (만화 재질은 벽·광장 건물과 같이 씀)
  const roof = buildRoof(o.plan.id, lodge);
  const roofMats = [], copied = new Map();
  roof.traverse((m) => {
    if (!m.isMesh) return;
    m.material = [].concat(m.material).map((mt) => {
      if (!copied.has(mt)) { const c = mt.clone(); c.userData.op0 = mt.transparent ? mt.opacity : 1; c.userData.tr0 = mt.transparent; copied.set(mt, c); roofMats.push(c); }
      return copied.get(mt);
    });
    if (m.material.length === 1) m.material = m.material[0];
  });
  kit.root.add(roof);
  const oldEave = []; kit.root.traverse((m) => { if (m.userData.eave) oldEave.push(m); }); // 지붕 없던 때의 처마 판·지붕 뼈대 (1-A)
  const hoods = []; kit.root.traverse((m) => { if (m.userData.hood) hoods.push(m); }); const roofOut = []; roof.traverse((m) => { if (m.userData.outside) roofOut.push(m); }); // 굴뚝 = 안에서는 숨김
  let roofK = -1;
  function tickRoof(fpE) {
    const want = fpE;
    if (Math.abs(want - roofK) < 0.004) return;
    roofK = want;
    roof.visible = roofK > 0.01;
    for (const m of roofMats) { const tr = roofK < 1 || m.userData.tr0; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = m.userData.op0 * roofK; m.depthWrite = roofK > 0.5 && !m.userData.tr0; }
    for (const m of oldEave) m.visible = roofK < 0.5; for (const m of hoods) m.visible = roofK >= 0.5;
    for (const m of roofOut) m.visible = fpE < 0.5;
  }
  let rules = walkRules(kit), homeRules = rules; // rules = 지금 걷는 곳(집 안 | 🚶 마을), homeRules = 집 안
  // 바깥 땅 (창밖 풍경 밖은 잔디 한 판 — 집이 허공에 뜬 것처럼 안 보이게)
  const [bx0, bz0, bx1, bz1] = rules.bounds;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshToonMaterial({ color: 0x9fcf7c }));
  ground.rotation.x = -Math.PI / 2; ground.position.set((bx0 + bx1) / 2, -0.4, (bz0 + bz1) / 2); ground.receiveShadow = true;
  scene.add(ground);
  sun.target.position.set((bx0 + bx1) / 2, 0, (bz0 + bz1) / 2); scene.add(sun.target);
  // 🌅 집 바깥 배경 시안 (home.md 8단계, 12/20): 주소 ?homebg=beach|snow|commute|evening|picnic|cyber → 경기장 배경의 탁구대 자리에 집을 놓음 (시험용, 저장 안 함)
  let outArena = null, disposed = false;
  const pending = []; // 🔑 들어가기 화면이 열리기 전에 끝나야 하는 것 (바깥 배경·마을·마법 창) — plazaHome.js가 view.loaded()로 기다림
  const homeBg = new URLSearchParams(location.search).get('homebg');
  if (homeBg) pending.push(import('../../arenas.js').then(({ buildArena }) => {
    const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, hb = new THREE.Box3().setFromObject(kit.root), m = 0.8; // 집·차고 둘레 0.8m까지 비움
    const a = buildArena(homeBg, { keepOut: [hb.min.x - cx - m, hb.min.z - cz - m, hb.max.x - cx + m, hb.max.z - cz + m] });
    if (!a || disposed) return;
    outArena = a;
    a.root.position.set(cx, -0.02, cz);
    scene.add(a.root);
    ground.visible = false;
    scene.background = new THREE.Color(a.sky);
    scene.fog = new THREE.Fog(a.sky, Math.max(26, a.fog[0]), a.fog[1]);
    camera.far = a.far || 200; camera.updateProjectionMatrix();
    const [hs, hg, hi] = a.light.hemi; hemi.color.set(hs); hemi.groundColor.set(hg); hemi.intensity = hi;
    sun.color.set(a.light.sun[0]); sun.intensity = a.light.sun[1];
  }).catch((e) => console.warn('[집 바깥 배경 시안 실패]', e)));
  let drive = null, skipBtn = null; // 🚗 ⑤ 도착 장면 (homeArrive.js) · 건너뛰기 단추
  function showSkip() {
    skipBtn = document.createElement('button');
    skipBtn.textContent = '건너뛰기 ⏭';
    skipBtn.style.cssText = 'position:absolute;right:16px;top:16px;z-index:5;padding:7px 14px;border:0;border-radius:999px;background:rgba(20,30,45,.55);color:#fff;font:600 13px/1 inherit;cursor:pointer;backdrop-filter:blur(6px)';
    skipBtn.onclick = (e) => { e.stopPropagation(); drive?.skip(); };
    canvas.parentElement?.appendChild(skipBtn);
  }
  let village = null, timeKind = null; // 🌙 밤·노을 창밖이면 마을도 밤 (이웃 창 불·가로등 빛)
  // 🏘️ 집 바깥 = ❄️ 겨울 마을(homeWinter.js, village.md 12장, 12/22)
  //  o.land.bare = 마을을 안 지음 (🥖 광장 빵집 안)
  //  비교용: ?village=hill = 예전 언덕 마을(homeHill.js) · ?village=flat = 예전 평지 마을(homeVillage.js) · ?village=0 = 마을 없이 초록 땅만
  const vq = new URLSearchParams(location.search).get('village') ?? '1', winter = !['0', 'flat', 'hill'].includes(vq);
  const VILL_TIME = 'night'; // 🌙 겨울 마을 기본 시간 (12/22 사용자: 해 질 무렵 → 밤)
  const setVillTime = () => village?.setTime(winter && !win.id ? VILL_TIME : timeKind); // 겨울 마을은 창밖을 안 골랐으면 밤
  if (winter && !homeBg && !o.land?.bare) pending.push(import('./homeWinter.js').then((m) => m.buildHomeWinter(o.plan.id, VILL_TIME, () => !disposed, { ...o.land, ren })).then((v) => {
    if (!v) return;
    if (disposed) { v.dispose(); return; }
    village = v; ground.visible = false; scene.background = null; scene.fog.near = 800; scene.fog.far = 900; // 하늘·안개는 마을 쪽이 그림
    v.setTime(win.id ? timeKind : VILL_TIME, true); if (/[?&]debug=1/.test(location.search)) window.__homeVillage = v;
    camera.far = Math.max(camera.far, v.camFar); camera.updateProjectionMatrix();
  }).catch((e) => console.warn('[겨울 마을 실패]', e)));
  else if (vq !== '0' && !winter) pending.push((vq === 'flat' ? import('./homeVillage.js') : import('./homeHill.js')).then((m) => {
    if (disposed) return;
    const v = (m.buildHillVillage || m.buildVillage)(kit, o.plan.id);
    scene.add(v.root); ground.visible = false;
    village = v; setVillTime(); if (/[?&]debug=1/.test(location.search)) window.__homeVillage = v; // 시험용 (canalSpot 등)
    if (v.bake) console.info('[마을 합치기]', v.bake);
    // 🚗 ⑤ 도착 장면 (언덕 마을만) — 12/20 사용자: 보류 → ?arrive=1 일 때만
    if (/[?&]arrive=1/.test(location.search)) { drive = makeArrive(v, garage.userData.car, o.car || 'roadster', scene); if (drive) { showSkip(); if (/[?&]debug=1/.test(location.search)) window.__homeDrive = drive; } }
    scene.fog.far = Math.max(scene.fog.far, v.fogFar ?? 95); camera.far = Math.max(camera.far, v.camFar ?? 260); camera.updateProjectionMatrix();
  }).catch((e) => console.warn('[마을 시안 실패]', e)));
  // 🪟 마법 창 (home.md 8단계): 집 '안쪽'에서 보이는 유리에만 고른 경기장이 보임 (바깥은 그대로 마을)
  //  ① 집을 평소대로 그림 ② 안쪽을 향한 유리 자리에 표시(스텐실 1 — 가구·창틀·캐릭터가 앞에 있으면 표시 안 됨) ③ 깊이만 지우고 그 자리에만 경기장 ④ 옅은 유리 빛
  //  12/21: 꾸미기 '🌅 창밖' 탭에서 고르고 저장(o.win·o.wyaw, SQL 149) · 시험용 주소 ?homewin=beach&winyaw=180 도 그대로
  const qs = new URLSearchParams(location.search);
  const win = { scene: null, arena: null, tints: [], yaw: 0, id: null, job: 0, lights: [] };
  // 🌙 밤·노을 창밖이면 방도 저녁 빛 + 스탠드 (12/20 사용자: 어둡지 않게) — 경기장 id → 'night' | 'dusk'
  const WIN_TIME = { snow: 'night', cyber: 'night', evening: 'dusk' };
  const DAY = { hc: hemi.color.clone(), hg: hemi.groundColor.clone(), hi: hemi.intensity, sc: sun.color.clone(), si: sun.intensity, sp: sun.position.clone(), bg: scene.background.clone() }, bg = scene.background; // bg = 방 뒤 색 (겨울 마을이면 안 씀)
  // 🌌 집 안 = 창문으로만 바깥이 보임 (home.md 9단계 ③, 12/25). 그리는 순서: 바깥(마을) → 창·열린 현관문 자리에 표시(스텐실) → 표시 없는 곳을 남보라로 덮음 → (고른 창밖이면) 창 자리에 경기장 → 깊이를 지우고 집
  //  집을 맨 나중에 그려서 가구·이름표·흐린 벽이 창 앞에 있어도 그대로 보임. 덮개는 1인칭(지붕이 다 덮임)·🚗 차고 보기에서 걷힘(coverK 0)
  const veiled = winter && !homeBg; // 비교용 마을(?village=·?homebg=)은 예전처럼 다 보이고 마법 창은 없음
  if (veiled) { scene.background = null; ground.visible = false; }
  const blank = new THREE.Scene(), marks = new THREE.Scene(), veil = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  blank.background = new THREE.Color(IN_BG);
  const markMat = (ref) => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const veilM = new THREE.MeshBasicMaterial({ color: IN_BG, transparent: true, depthTest: false, depthWrite: false, fog: false, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc });
  { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), veilM); q.frustumCulled = false; veil.add(q); }
  const panes = []; // 창 유리마다: gl 유리 · mk 표시(1) · c 가운데 · inN 방 안쪽 방향
  {
    const inRoom = (x, z) => kit.rooms.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1), mm = markMat(1);
    kit.root.updateMatrixWorld(true);
    kit.root.traverse((gl) => {
      if (!gl.userData.glass) return;
      const c = new THREE.Vector3(), n = new THREE.Vector3(0, 0, 1);
      gl.getWorldPosition(c); n.transformDirection(gl.matrixWorld);
      const inN = inRoom(c.x + n.x * 0.4, c.z + n.z * 0.4) ? n : n.negate();
      const mk = new THREE.Mesh(gl.geometry, mm); mk.matrixAutoUpdate = false; mk.matrix.copy(gl.matrixWorld); marks.add(mk);
      panes.push({ gl, mk, c, inN });
    });
  }
  let coverK = -1, doorMk = null; // coverK = 덮개 진하기 · doorMk = 🎬 문이 열린 동안 현관문 자리 표시(2 = 늘 마을, 고른 창밖 아님)
  let lit = null, lampUp = 1; // 💡 homeLight.js · lampUp = 저녁·밤 창밖이면 놓은 스탠드를 더 밝게
  function roomTime(kind) { // null = 낮(처음 모습)
    for (const pl of win.lights) { scene.remove(pl); pl.dispose?.(); }
    win.lights = [];
    if (!kind) {
      hemi.color.copy(DAY.hc); hemi.groundColor.copy(DAY.hg); hemi.intensity = DAY.hi;
      sun.color.copy(DAY.sc); sun.intensity = DAY.si; sun.position.copy(DAY.sp);
      bg.copy(DAY.bg); scene.fog.color.copy(DAY.bg); ground.material.color.set(0x9fcf7c);
      lampUp = 1;
    } else {
      const night = kind === 'night';
      hemi.color.set(night ? '#ffe6c4' : '#ffe2c2'); hemi.groundColor.set(night ? '#7a6252' : '#a07a5c'); hemi.intensity = night ? 1.25 : 1.35;
      sun.color.set(night ? '#9fb0e0' : '#ffad66'); sun.intensity = night ? 0.55 : 1.2; sun.position.set(-9, night ? 10 : 5, 6);
      bg.set(night ? '#2b3158' : '#e9a066'); scene.fog.color.copy(bg);
      ground.material.color.set(night ? 0x5f7f63 : 0x9fb878);
      for (const r of kit.rooms) { // 방마다 따뜻한 천장 불빛 하나 (그림자 없음)
        const pl = new THREE.PointLight(0xffc98a, night ? 1.6 : 1.0, Math.max(r.x1 - r.x0, r.z1 - r.z0) * 1.6 + 2, 1.4);
        pl.position.set((r.x0 + r.x1) / 2, 2.3, (r.z0 + r.z1) / 2); scene.add(pl); win.lights.push(pl);
      }
      lampUp = night ? 3 : 2;
    }
    timeKind = kind; setVillTime(); lit?.base(lampUp);
  }
  function clearWin() {
    win.scene?.traverse((m) => { m.geometry?.dispose?.(); for (const mt of [].concat(m.material || [])) mt.dispose?.(); });
    win.scene = win.arena = null; win.tints = [];
  }
  // 창밖 바꾸기 (id = null → 창밖 없음 = 그냥 마을) · deg = 구도(경기장을 집 가운데 기준으로 돌림, 15°씩)
  function setWin(id, deg = 0) {
    id = id || null; win.yaw = ((deg || 0) * Math.PI) / 180;
    if (win.arena) win.arena.root.rotation.y = win.yaw;
    if (id === win.id) return Promise.resolve();
    win.id = id; const job = ++win.job;
    clearWin();
    if (!id) { roomTime(null); return Promise.resolve(); }
    return import('../../arenas.js').then(({ buildArena }) => {
      if (disposed || job !== win.job) return;
      // 구도를 바꿔도 다시 짓지 않게, 치우는 땅은 집 둘레 원을 감싼 네모(돌려도 같음)
      const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, hb = new THREE.Box3().setFromObject(kit.root);
      const rr = Math.hypot(Math.max(hb.max.x - cx, cx - hb.min.x), Math.max(hb.max.z - cz, cz - hb.min.z)) + 0.8;
      const a = buildArena(id, { keepOut: [-rr, -rr, rr, rr] });
      if (!a || disposed) return;
      const ws = new THREE.Scene();
      a.root.position.set(cx, -0.02, cz);
      a.root.rotation.y = win.yaw;
      ws.add(a.root);
      const sky = new THREE.Mesh(new THREE.SphereGeometry(Math.max(150, (a.far || 200) * 0.9), 24, 12), new THREE.MeshBasicMaterial({ color: a.sky, side: THREE.BackSide, fog: false }));
      sky.position.set(cx, 0, cz); sky.renderOrder = -1; ws.add(sky);
      ws.fog = new THREE.Fog(a.sky, a.fog[0], a.fog[1]);
      ws.add(new THREE.HemisphereLight(...a.light.hemi));
      const ls = new THREE.DirectionalLight(a.light.sun[0], a.light.sun[1]); ls.position.set(...a.light.sun[2]); ws.add(ls);
      const eq = (mt) => { mt.stencilWrite = true; mt.stencilRef = 1; mt.stencilFunc = THREE.EqualStencilFunc; mt.stencilZPass = mt.stencilFail = mt.stencilZFail = THREE.KeepStencilOp; };
      ws.traverse((m) => { if (m.material) [].concat(m.material).forEach(eq); });
      // 경기장 위 옅은 유리 빛
      const tint = new THREE.MeshBasicMaterial({ color: 0xdff1ff, transparent: true, opacity: 0.12, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false }); eq(tint);
      win.tints = panes.map((w) => { const tn = new THREE.Mesh(w.gl.geometry, tint); tn.matrixAutoUpdate = false; tn.matrix.copy(w.gl.matrixWorld); tn.renderOrder = 10; ws.add(tn); return tn; });
      win.scene = ws; win.arena = a;
      roomTime(WIN_TIME[id] || null);
      camera.far = Math.max(camera.far, a.far || 200); camera.updateProjectionMatrix();
    }).catch((e) => console.warn('[마법 창 실패]', e));
  }
  { const w0 = o.win ?? qs.get('homewin'), y0 = o.wyaw ?? +(qs.get('winyaw') || 0); if (w0) pending.push(setWin(w0, y0)); else win.yaw = (y0 * Math.PI) / 180; }
  // 높은 벽: 카메라를 가리면 흐리게 — 재질을 벽마다 따로 (만화 재질은 광장 건물과 같이 쓰는 것이라 복사해서)
  //  🎨 벽지·바닥을 바꾸면(kit.restyle) 벽 면 재질이 같이 쓰는 것으로 바뀜 → cloneWalls()로 다시 복사(이미 복사한 것은 그대로, 안 쓰게 된 것은 지움)
  const own = new Set();
  const tall = kit.walls.filter((w) => w.h > 1).map((w) => {
    const ol = Math.hypot(w.off?.[0] || 0, w.off?.[1] || 0), sa = w.sa || w.a, sb = w.sb || w.b;
    return { w, a: w.a, b: w.b, mats: [], k: 1, beam: !!w.beam, on: false,
      mid: [(sa[0] + sb[0]) / 2, (sa[1] + sb[1]) / 2], out: !w.beam && ol > 1e-6 ? [w.off[0] / ol, w.off[1] / ol] : null }; // out = 바깥벽의 바깥 방향
  });
  function cloneWalls() {
    const used = new Set();
    for (const W of tall) {
      const list = [];
      for (const ob of [W.w.mesh, W.w.mesh.userData.trim].filter(Boolean)) ob.traverse((m) => {
        if (!m.isMesh) return;
        const arr = [].concat(m.material).map((mt) => {
          if (own.has(mt)) { used.add(mt); list.push(mt); return mt; }
          const c = mt.clone(); c.userData.op0 = mt.opacity; c.userData.tr0 = mt.transparent; own.add(c); used.add(c); list.push(c); return c;
        });
        m.material = Array.isArray(m.material) ? arr : arr[0];
      });
      W.mats = list;
    }
    for (const mt of [...own]) if (!used.has(mt)) { mt.dispose(); own.delete(mt); }
  }
  cloneWalls();
  // 🎨 방마다 벽지·바닥 바꾸기 (꾸미기 미리보기 · 저장은 plazaHome) — 다시 짓지 않고 벽 면·바닥만
  function setDeco(d) { kit.restyle(d || []); cloneWalls(); }

  // 나
  const me = makeCharacter('#e0333c');
  me.setHold(true);
  applyLook(me, o.look || {});
  me.setTag(o.nick || '', true);
  scene.add(me.group);
  const meBlades = addBlades(me.group); // ⛸️ 얼음 위에서만 보이는 스케이트 날
  // 💬 빠른 채팅 말풍선 (광장과 같은 모양 · 3초) — 나와 다른 사람 모두
  const newBub = (g) => { const b = bubble(); b.scale.multiplyScalar(1.4); g.add(b); return b; };
  const meBub = { bub: newBub(me.group), bubT: -9 };
  const blobG = new THREE.CircleGeometry(0.36, 24), blobM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false });
  const blob = new THREE.Mesh(blobG, blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.06; scene.add(blob); // 발밑 그림자 (캐릭터 그룹 밖 — setOpacity가 진하게 바꾸지 않게)
  // 🚪 5단계 친구 놀러 오기: 같은 집에 있는 다른 사람 (homeVisit.js가 명단·걷기를 넘겨줌) — 받은 자리로 부드럽게 걸어감 (벽 검사 없음: 그 사람 화면이 이미 막음)
  const others = new Map(); // id → { c, blob, x, z(보이는 자리), yaw, tx, tz, ty(진짜 자리·방향), ox, oz(어긋남), walk, fresh(자리 소식 전), phase, moving, emo, key }
  // 진짜 자리를 (x, z)로: 보이는 자리는 그대로 두고 차이를 어긋남으로 (3m 넘거나 처음이면 바로)
  const shift = (f, x, z, far = 3) => { f.ox = f.x - x; f.oz = f.z - z; if (f.fresh || Math.hypot(f.ox, f.oz) > far) f.ox = f.oz = 0; f.tx = x; f.tz = z; };
  let fleet = null, autos = null; // 🚗 남의 차 (otherCars.js) · 🚙 스스로 다니는 보기용 차 (autoCars.js, 내 화면에만)
  const left = new Map(), LEFT = 4000; // 🛋️ 가구점에 들어간 사람이 세워 둔 차: 'v:' + id → 마지막으로 가게 안이라고 본 때 · 가게 드나드는 소식을 기다려 주는 ms
  function leftCars() { const t = performance.now(); for (const [id, was] of left) { const k = o.inShop?.(id.slice(2)) || 0; if (k === 2) left.set(id, t); else if (!k || t - was > LEFT) { left.delete(id); fleet?.drop(id); } } }
  const floorOf = (f) => Math.round(f.tx / (shopM?.floorDx || 1)); // 🛋️ 가구점 안 사람이 있는 층 (0부터)
  const offCar = (id, f) => { const h = fleet?.off(id); if (h) f.hop = h; }; // 🚗 차에서 내림
  function dropOther(id) {
    const f = others.get(id);
    if (!f) return;
    furn.forget(id); play.forget(id); stopEmote(f); dropFigSay(f); if (f.out) { pals?.gone(id.slice(2)); const keep = !!(fleet?.standing(id) && o.inShop?.(id.slice(2))); fleet?.drop(id, keep); if (keep) left.set(id, performance.now()); } if (f.hop?.op < 1) f.c.setOpacity(1, 1);
    f.c.group.removeFromParent(); f.blob.removeFromParent();
    f.c.group.traverse((o) => { if (o.isSprite && o.userData.draw) { o.material.map?.dispose(); o.material.dispose(); } }); // 이름표 그림은 사람마다 하나씩이라 바로 치움
    others.delete(id);
  }
  const spawn = rules.nearest(...(info.spawn || [0, 0])) || [0, 0];
  const st = { x: spawn[0], z: spawn[1], yaw: 0.55 + RY + Math.PI, phase: 0, path: [], pathId: 0, head: 0, moving: false, emo: null }; // 처음엔 카메라(나) 쪽을 봄
  const meF = { get c() { return me; }, get emo() { return st.emo; }, set emo(v) { st.emo = v; } };
  // 💬 채팅 몸짓(motion/figSay.js)을 할 수 있나: 탈것·기차놀이·춤·눕기·문 지나기·감정표현 중이면 말풍선만
  const canSay = (id, f) => !f.emo && f.c.group.visible && (id === 'me'
    ? !sled?.on && !inCar() && !train?.on && !party?.on && !doorCut.on && furn.on !== 'lie'
    : !(f.out && (sled?.riding(id) || train?.of(id) || fleet?.of(id) || pals?.riding(id.slice(2)) || party?.who.has(id.slice(2)))) && furn.palOn(id) !== 'lie');
  // 🐱 우리 집 고양이들 (6-6, homeCat.js) — setCats([{ id, wear }]) · o.catAuth = 주인 화면(할 일을 정함) · o.onCatGoal(id, goal) · o.onCatClick(id) · o.onPet(id)
  let petGo = null; // 쓰다듬으러 가는 고양이 id
  const s0 = rules.nearest(spawn[0] + 0.8, spawn[1] - 0.6) || spawn;
  const cats = createHomeCats({ scene, camera, rules: () => homeRules, items: () => deco.items, auth: !!o.catAuth, onGoal: (id, g) => o.onCatGoal?.(id, g), start: s0, here: () => !out && !store && !doorCut.on, dark: () => !!lit && !lit.room, lit: (it) => !!lit?.isOn(it), onGreet: (id) => o.onCatGreet?.(id), busy: () => (out || store ? [] : furn.busy()) });
  // ✏️ 가구 (homeDeco.js) — 놓은 가구는 걷기를 막음: 배치가 바뀌면 걷기 칸을 다시 만듦
  let blockKey = '';
  let snow = null; // ⛄ 눈사람 만들기 (처음 나갈 때 만듦)
  let shelter = null, seatTo = null, seatCam = 0; // 🏓 쉼터 탁구대 자리 칸·판 · 서러 가는 자리 (31장)
  const faceTable = (x, z) => Math.atan2(x - PARK_TABLE[0], z - PARK_TABLE[1]);
  let sled = null; // 🛷 마을 눈썰매 (처음 나갈 때 만듦)
  const rollQ = new THREE.Quaternion(); let pals = null, carU = null, palU = null; const inCar = () => !!car?.on || !!pals?.on, deepIn = () => cam.fpK > 0.85, // 🚗 1인칭 카메라가 눈 자리까지 옴 = 차 안을 그림
    carUI = () => o.onCar?.ui(palU || carU); // 👥 친구 차에 타기 (carRiders.js)
  let clues = null; // 🕵️ 횟집 예고 물건 (stealth/clues.js, 놀이가 켜진 곳에서만)
  const npcOnly = (L) => (L || []).filter((h) => h.npc); let npcLots = npcOnly(o.land?.homes); // 🏠 이사 온 단골의 땅 (산책 stroll.js)
  let npc = null, folk = null; // 🧭 숨은 단골들 (npc/villageNpc.js) · 🏘️ AI 주민 (residents/villageResidents.js)
  const resi = o.resident ? createResident({ id: o.resident, scene, camera, st, me: me.group, blob, walkTo: (x, z) => walkTo(x, z), onTalk: (v) => { st.path = []; st.moving = false; keys.clear(); mark.visible = false; o.onTalk?.(v); } }) : null; // 🏠 이사 온 단골의 집 (npc.md 11장)
  let puck = null, train = null, party = null; // 🏒 얼음 호수 퍽 · 🚂 기차놀이 · 🕺 같이 춤추기
  let fight = null, zoomK = 1; // ❄️ 눈싸움 (village.md 28장, plazaHome이 만드는 법을 넘겨 줌) · 모으는 동안 당겨 보기
  // 💥 차가 부딪힘 (village.md 26-15, village/carBump.js)
  let downT = 0; const onFoot = (id, f) => f.out && !f.fresh && !f.hop && !sled?.riding(id) && !fleet?.of(id) && !pals?.riding(id.slice(2));
  const bumper = createBumper({
    cars: () => [...(fleet?.ids() || [])].map((id) => { const R = fleet.of(id), q = R.solid(); return q && { id, q, push: R.push }; }).filter(Boolean).concat(autos?.solid() || []),
    people: () => [...others].filter(([id, f]) => onFoot(id, f)).map(([id, f]) => ({ id: id.slice(2), x: f.x, z: f.z })),
    onHit: (id, h) => { if (!struck(id, h)) return; car.thump(); o.onCar?.send(packHit(id, h)); o.onCar?.say(`💥 쿵! ${others.get('v:' + id).nick || '친구'}님과 부딪혔어요`); },
  });
  function struck(id, h) { // 눈덩이 맞은 동작 (나면 넘어진 동안 못 걸음)
    if (!fight?.knock(id, h.yaw, h.p, HIT.fly)) return false;
    const me1 = id === (o.myId?.() || 'me'), f = me1 ? st : others.get('v:' + id), v = hornVol(Math.hypot(f.x - st.x, f.z - st.z)); if (v > 0.02) playCarBump((0.4 + 0.6 * h.p) * v);
    if (me1 && h.p >= 0.9) downT = HIT.stun; return true;
  }
  // 🚙 보기용 차가 피할 것: 걷는 사람 · 세워 둔 차 · 내가 직접 모는 차 / move = 저절로 가는 내 차와 남이 모는 차 (다가오면 보기용 차가 잠깐 사라짐)
  function autoNear() {
    const L = [], man = (x, z) => L.push({ x, z, half: 0.28, nose: 0.28, man: true, v: 0 }), put = (x, z, yaw, v, move) => { const s = v < 0 ? -1 : 1; L.push({ x, z, half: 0.7, nose: 1.6, v: Math.abs(v), dx: -Math.sin(yaw) * s, dz: -Math.cos(yaw) * s, move }); };
    if (!inCar()) man(st.x, st.z); for (const [id, f] of others) if (onFoot(id, f)) man(f.x, f.z); for (const q of [...(npc?.walkers() || []), ...(folk?.walkers() || [])]) man(q.x, q.z);
    const h = car?.host(false), w = car?.standing(); if (h) put(h.x, h.z, h.yaw, h.v, !!car.wire()?.run); else if (w) put(w.x - Math.sin(w.yaw) * 0.85, w.z - Math.cos(w.yaw) * 0.85, w.yaw, 0);
    if (fleet) { for (const id of fleet.ids()) { const q = fleet.of(id).host(); if (q.alpha > 0.3) put(q.x, q.z, q.yaw, q.v, true); } for (const [, R] of fleet.still()) { const q = R.host(); if (q.alpha > 0.3) put(q.x, q.z, q.yaw, 0); } }
    return L;
  }
  const canThrow = () => !!out && on && !shot && !drive && !sled?.on && !inCar();
  let car = null, camT = 0, camWas = null; // 🚗 내 차 운전 (village.md 26장, 내 집일 때만) · camT = 마지막으로 끌어서 돌린 때 · camWas = 타기 전 카메라 거리
  let trails = null; const sk = { on: false, push: false, v: [0, 0], boostT: -9 }; // ⛸️ 날 자국 · 내 스케이트 (village.md 23장)
  let store = null, shopM = null; // 🛋️ 마을 가구점 안에 있음(village/store.js, village.md 30장) · 지어 둔 가게
  let out = null, doorGo = null, near = null, doorLots = [], place = ''; // 🚶 마을에 나가 있음 { y, rules, front } · 문으로 가는 중(다 가면 할 것) · 가까운 것('gar' 🚗 차고 | 'out' 문 안쪽 | 'in' 문 앞 | 'plaza' 길 끝 | 'tt' 🏓 쉼터 탁구대 | 'd:2-4' 그 땅 이웃 집 문 앞) · 사람이 사는 이웃 땅들
  const rewalk = () => {
    const b = deco.blocks(), key = JSON.stringify(b);
    if (key === blockKey) return;
    blockKey = key;
    homeRules = walkRules(kit, b);
    if (out || store) return; // 밖·가게에 있음 → 들어올 때 집 안 규칙으로
    rules = homeRules;
    if (!rules.ok(st.x, st.z)) { const n = rules.nearest(st.x, st.z); if (n) { st.x = n[0]; st.z = n[1]; } st.path = []; }
  };
  const deco = createDeco({
    scene, kit, camera, canvas,
    player: () => [st.x, st.z],
    onMsg: (t) => o.onMsg?.(t),
    onChange: (s) => { setGrid(kit, s.editing); rewalk(); o.onDeco?.(s); },
  });
  deco.setLayout(o.layout || []);
  rewalk();
  // 🪑 가구에 앉기·눕기 (furnUse.js, furniture-use.md)
  let useDist = null; // [앉기 전 카메라 거리, 앉았을 때 거리]
  const furn = createUse({
    deco, kit, st, me, blob, myId: () => o.myId?.() || 'me', send: (m) => o.onSeat?.(m), onPal: (pts) => cats.shoo(pts, st), cross: segCross, rules: () => homeRules, walkTo: (x, z) => walkTo(x, z), onMsg: (t) => o.onMsg?.(t),
    onOn(kind, pts) { if (kind === 'lie') { stopEmote(meF); play.down(); } useDist = [cam.dist, Math.min(cam.dist, 4.8)]; if (!cam.fp) cam.dist = useDist[1]; else cam.yaw = furn.view().yaw; cats.shoo(pts, st); playUI('click'); },
    onOff() { stopEmote(meF); if (useDist && !cam.fp && cam.dist === useDist[1]) cam.dist = useDist[0]; useDist = null; },
  });
  // 🧸 머그잔·스노볼·옷장 (furnPlay.js)
  let dressing = null; // 👕 옷장을 연 동안 { 원래 카메라 }
  const play = createPlay({ boxAt: (p) => { const r = kit.rooms.find((q) => p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1); return r && { x0: r.x0 - p.x, x1: r.x1 - p.x, z0: r.z0 - p.z, z1: r.z1 - p.z, h: 2.3, cam: camera }; }, deco, st, me, seen: furn.seen, seated: () => !!furn.on, standUp: () => furn.stand(), walkTo: (x, z) => walkTo(x, z), dress: o.onDress || null, onMsg: (t) => o.onMsg?.(t), onAct: () => { stopEmote(meF); playUI('click'); }, send: (k, m) => o.onPlay?.(k, m) });
  // 걷기 표시 (누른 곳 동그라미)
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
  mark.rotation.x = -Math.PI / 2; mark.position.y = 0.07; mark.visible = false; scene.add(mark);

  // 카메라 (광장 plazaView.js와 같은 숫자 흐름: yaw·pitch·dist, fp = 1인칭)
  const cam = { yaw: 0.55 + RY, pitch: HOME_CAM.pitch, dist: HOME_CAM.dist, fp: false, fpK: 0, saved: HOME_CAM.dist, init: false, pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const setFP = (on) => {
    if (on === cam.fp) return;
    cam.fp = on;
    if (on && furn.on) cam.yaw = furn.view().yaw; // 🪑 앉거나 누운 사람이 보는 쪽 (누우면 발치)
    if (on) { cam.saved = Math.max(4, cam.dist); cam.pitch = clampN(cam.pitch * 0.4, HOME_CAM.fpMinPitch, HOME_CAM.fpMaxPitch); }
    else { cam.dist = cam.saved; cam.pitch = clampN(Math.max(HOME_CAM.minPitch, cam.pitch), HOME_CAM.minPitch, HOME_CAM.maxPitch); }
    o.onPov?.(on);
  };
  // 📸 집 안·마을에서 사진 찍기 (ui/photoCam.js · village.md 29장): m = 'back' 1인칭 + 망원 줌(k) | 'self' 셀카(yaw0부터 끈 만큼 내 둘레) · hook = 휠·두 손가락 → 줌
  let shot = null, selfRoof = 0; // { m, yaw0, k, hook, wasFp } · selfRoof = 셀카 카메라가 방 안에 있으면 천장을 보임 (0~1)
  // 🤳 집 안 셀카: 벽에 닿기 전까지만 물러남 (바로 앞이 벽이면 1.1m까지는 뚫고 나감 → 그 벽은 흐려짐)
  function selfDist(x, z, fx, fz, hd) {
    let q = hd; const to = [x - fx * hd, z - fz * hd];
    for (const W of tall) {
      if (W.beam) continue;
      const a = W.w.sa || W.a, b = W.w.sb || W.b;
      if (!segCross([x, z], to, a, b)) continue;
      const ex = b[0] - a[0], ez = b[1] - a[1], t = ((a[0] - x) * ez - (a[1] - z) * ex) / ((to[0] - x) * ez - (to[1] - z) * ex); // 나 → 카메라 선에서 벽까지 (0~1)
      q = Math.min(q, t * hd - 0.3);
    }
    return Math.max(Math.min(1.1, hd), q);
  }
  const photo = {
    ok: () => !drive && !deco.editing && !(out && (inCar() || sled?.on)),
    start() { shot = { m: '', yaw0: cam.yaw, k: 1, hook: null, wasFp: cam.fp }; doorGo = null; zoomK = 1; }, // 문으로 가던 중이면 앞까지만
    mode(m) { if (!shot) return; shot.m = m; setFP(m === 'back'); shot.yaw0 = cam.yaw; },
    zoom(k) { if (shot) shot.k = Math.max(1, k || 1); },
    hook(fn) { if (shot) shot.hook = fn; },
    end() { if (!shot) return; const fp = shot.wasFp; shot = null; setFP(fp); },
  };
  const turnBy = (dx, dy) => { seatCam = 0;
    dx /= shot?.k || 1; dy /= shot?.k || 1; // 당겨 볼수록 천천히 돌아감
    const fp = cam.fpK > 0.5, inv = camInvert(), sx = inv.x ? -1 : 1, sy = inv.y ? -1 : 1;
    cam.yaw += sx * dx * (fp ? 0.0045 : 0.006) / zoomK;
    cam.pitch = clampN(cam.pitch - sy * dy * (fp ? 0.0038 : 0.004) / zoomK, fp ? HOME_CAM.fpMinPitch : HOME_CAM.minPitch, fp ? HOME_CAM.fpMaxPitch : HOME_CAM.maxPitch);
  };

  // ── 입력
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05), hit = new THREE.Vector3();
  function walkTo(x, z, keepPet = false) {
    if (!keepPet) petGo = null;
    furn.stand(); // 🪑 앉아 있었으면 일어나서 감
    doorGo = null; garT = 0;
    const to = rules.nearest(x, z);
    if (!to) return;
    const path = rules.route([st.x, st.z], to);
    if (!path) return;
    st.path = path; st.pathId++; keys.clear();
    mark.position.x = to[0]; mark.position.z = to[1]; mark.visible = true; mark.material.opacity = 0.9;
  }
  // 🚪 현관문: 집 좌표의 문 안쪽·바깥쪽 자리 (바깥벽 + 문짝 있는 구멍)
  const door = (() => {
    for (const w of kit.walls) for (const q of w.holes || []) if (q.k === 'door' && q.panel !== undefined && w.off) {
      const [ax, az] = w.sa || w.a, [bx, bz] = w.sb || w.b, L = Math.hypot(bx - ax, bz - az), ol = Math.hypot(...w.off) || 1, nx = w.off[0] / ol, nz = w.off[1] / ol;
      const x = ax + ((bx - ax) * q.u) / L, z = az + ((bz - az) * q.u) / L;
      return { x, z, nx, nz, w: q.w, panel: q.panel, mesh: w.mesh, wall: w, u: q.u };
    }
    return null;
  })();
  // 💡 불 켜고 끄기: 현관문 옆 스위치 · 스탠드 · 탁구공 등 · 벽난로 (furniture-use.md 2단계)
  lit = createHomeLight({ deco, hemi, sun, scene, door, walls: kit.walls, st, winLights: () => win.lights, seen: furn.seen, state: o.lights, onChange: (...a) => { playUI('click'); o.onLights?.(...a); } }); lit.base(lampUp);
  const canOut = () => !!(door && winter && village && !deco.editing && !drive && !store);
  // 문까지 걸어가서 → o.onDoor('out' | 'in') (화면을 잠깐 덮고 goOut/goIn 부르는 것은 plazaHome.js)
  //  lot = 🔔 이웃 집 문 앞으로
  const frontOf = (lot) => village.rules.nearest(...village.world.fronts[lot]);
  function toDoor(lot = null) {
    if (!out && !canOut()) return false;
    const p = lot ? frontOf(lot) : out ? out.front : [door.x - door.nx * 0.55, door.z - door.nz * 0.55];
    walkTo(...p);
    if (!st.path.length) return false;
    doorGo = lot ? 'd:' + lot : out ? 'in' : 'out'; return true;
  }
  // 🚗 집 옆 차고 누르기 = 광장으로 (village.md 25장). 길 쪽 틀(길 = +z)에서 봄
  const [grX, grZ] = garageSpotRoad(kit); let garT = 0; // 집 안에서 차고를 눌러 단추가 떠 있는 때까지(초)
  const isGarage = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(village.world.home.clone().invert()).x > grX - 1.95; // 내 땅 건물 중 차고 쪽인가 (마을 좌표)
  // 🚗 타고 내림: 카메라를 차에 맞춤 → 내리면 되돌림
  function onSeat(on, yaw = car?.yaw) {
    st.path = []; st.moving = false; doorGo = null; mark.visible = false; keys.clear(); if (st.emo) stopEmote(meF);
    if (on) { if (snow?.rolling) snow.letGo(); camWas = cam.fp ? cam.saved : cam.dist; cam.yaw = yaw; if (cam.fp) { cam.saved = CAR.cam; cam.pitch = 0; } else { cam.dist = CAR.cam; cam.pitch = CAR.pitch; } }
    else { if (cam.fp) cam.saved = camWas ?? OUT_DIST; else cam.dist = camWas ?? OUT_DIST; if (out) out.y = walkY(st.x, st.z); }
    o.onCar?.seat(on);
  }
  function toGarage() { walkTo(...out.gar); if (st.path.length) doorGo = 'gar'; }
  const garBox = new THREE.Box3(new THREE.Vector3(grX - 1.95, 0, grZ - 2.45), new THREE.Vector3(grX + 1.95, 3.1, grZ + 2.5));
  const houseBox = (() => { const [x0, z0, x1, z1] = roadRooms(kit); return new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, WALL_H, z1)); })();
  function hitsGarage(r) { // 집 안(집 좌표)에서 차고를 눌렀나 — 집에 먼저 닿으면 아님
    const at = (v) => { const [x, z] = rot(v.x, v.z, -RY); return new THREE.Vector3(x, v.y, z); }, q = new THREE.Ray(at(r.origin), at(r.direction)), g = q.intersectBox(garBox, new THREE.Vector3());
    if (!g) return false;
    const h = q.intersectBox(houseBox, new THREE.Vector3());
    return !h || h.distanceTo(q.origin) > g.distanceTo(q.origin);
  }
  const turnTo = (a) => { cam.yaw += a; st.yaw += a; };
  const moveMe = (to) => { for (const m of [me.group, blob, mark]) to.add(m); st.path = []; keys.clear(); mark.visible = false; petGo = null; doorGo = null; cam.init = false; };
  const openVillage = () => { const r = villageRules(village.world.boxes); openRoom(villageRoom(r, village.world.kerb)); return r; }; // 걷기 규칙 + 🚗 찻길 옆 폭
  function goOut(at = null) { // at = [x, z] 문 앞 대신 이 자리에 (🏓 쉼터에서 탁구 치고 돌아옴, village.md 31장)
    const G = o.land?.walk && village ? gateSpot() : null; // 🏘️ 집 없이 마을만
    if (out || !(G || canOut())) return false;
    const f = new THREE.Vector3(door.x + door.nx * 1.15, 0, door.z + door.nz * 1.15).applyMatrix4(village.toVillage); // 문 앞
    const e = new THREE.Euler().setFromRotationMatrix(village.toVillage, 'YXZ').y, R2 = (village.rules ||= openVillage()), p = R2.nearest(G ? G.x : f.x, G ? G.z : f.z);
    if (!p) return false;
    const gp = G ? null : new THREE.Vector3(grX, 0, grZ + 3.6).applyMatrix4(village.world.home); // 차고 앞 차 길 (집 없이 마을만 = 내 차고 없음)
    if (!G) { const id = garage.userData.car.userData.carId; village.setCar?.(id, carLk(id), ren, { night: 1, dusk: 0.55 }[village.sky.kind] || 0); }
    out = { front: G ? [1e6, 1e6] : p, gar: gp ? R2.nearest(gp.x, gp.z) || p : [1e6, 1e6], turn: e, y: walkY(...p), dist: cam.dist };
    moveMe(village.scene);
    st.x = p[0]; st.z = p[1]; turnTo(e);
    st.yaw = G ? G.yaw : Math.atan2(-door.nx, -door.nz) + e; cam.yaw = st.yaw; cam.pitch = cam.fp ? 0 : 0.3; if (!cam.fp) cam.dist = OUT_DIST; else cam.saved = OUT_DIST;
    rules = R2; village.shell.visible = true;
    const back = at && R2.nearest(...at); if (back) { [st.x, st.z] = back; out.y = walkY(...back); st.yaw = cam.yaw = Math.atan2(back[0] - PARK_TABLE[0], back[1] - PARK_TABLE[1]); } // 탁구대를 봄
    sled ||= createSledRide({
      scene: village.scene, me: { st, y: 0, lean: 0 }, others, nearest: (x, z) => R2.nearest(x, z), myId: () => o.myId?.() || '', send: (m) => o.onSled?.send(m), count: () => o.onSled?.count() || 0,
      nick: (k) => others.get(k)?.nick || '친구', onUI: (u) => o.onSled?.ui(u), onSeats: () => { if (near?.startsWith('sl:')) o.onNear?.(near); }, onEnd: () => { st.path = []; keys.clear(); o.onSled?.end(); }, onPush: (q) => npc?.push(q), onRide: () => npc?.ride(),
    });
    car?.wake(); (autos ||= createAutoCars(village.scene)).show(true);
    shelter ||= createShelterTable(village.scene); seatTo = null;
    trails ||= createTrails(village.scene);
    puck ||= createPuckPlay({ scene: village.scene, trails: () => trails, myId: () => o.myId?.() || 'me', name: (id) => id === (o.myId?.() || 'me') ? o.nick || '나' : others.get('v:' + id)?.nick || '친구', send: (m) => o.onPuck?.send(m), lead: () => o.onPuck?.lead() ?? true, guard: (x, z) => [...others.values()].some((f) => f.out && !f.fresh && Math.hypot(f.x - x, f.z - z) < 4), me: () => ({ on: sk.on && !sled?.on, x: st.x, z: st.z, v: sk.v }), height: () => canvas.height, onGoal: (n, s) => { village.club.goal(); o.onPuck?.goal(n, s); }, onMine: () => npc?.goal() });
    party ||= createParty({ st, sk, others, myId: () => o.myId?.() || 'me', at: () => village.club.at(), busy: () => !!sled?.on || !!train?.on || inCar(), send: (m) => o.onDance?.send(m), onUI: (u) => o.onDance?.ui(u) });
    train ||= createTrain({ scene: village.scene, me: { st, sk }, others, myId: () => o.myId?.() || 'me', name: (id) => id === (o.myId?.() || 'me') ? o.nick || '나' : others.get('v:' + id)?.nick || '친구', send: (m) => o.onTrain?.send(m), ok: (x, z) => rules.ok(x, z), height: () => canvas.height, onChange: () => { if (near?.startsWith('tr:')) near = ''; }, say: (t) => o.onTrain?.say(t) });
    const lotM = G && new THREE.Matrix4().makeRotationY(PARKING.rot).setPosition(PARKING.x, 0, PARKING.z), lotGar = G && new THREE.Vector3(PARKING.gar[0], 0, PARKING.gar[1]).applyMatrix4(lotM); // 🅿️ 집이 없으면 마을 문 앞 주차장이 차고 노릇
    if (o.drive && (G || village.world.home)) car ||= createCarDrive({ scene: village.scene, st, me, village, rules: R2, home: G ? lotM : village.world.home, lot: !!G, gar: G ? [lotGar.x, lotGar.z] : out.gar, slot: G ? PARKING.slot : [grX, grZ], ren, carLook: carLk, carId: () => garage.userData.car.userData.carId || 'roadster', onUI: (u) => { carU = u; carUI(); }, onSeat, guests: () => pals?.guests().length || 0, onOut: (why) => o.onCar?.out(why, pals.out(why)), riding: () => !!pals?.on, bodies: () => pals?.bodies(o.myId?.() || 'me') || [], onHome: () => { cam.yaw = st.yaw + 0.35; if (!G) toDoor(); }, onExit: () => o.onCar?.exit(), onHorn: () => o.onCar?.horn(), onJump: (d) => o.onCar?.send({ k: 'cj', d }), bump: bumper });
    pals ||= createRiders({
      me, st, others, myId: () => o.myId?.() || 'me', name: (id) => others.get('v:' + id)?.nick || '친구', send: (m) => o.onCar?.send(m), say: (t) => o.onCar?.say(t), nearest: (x, z) => rules.nearest(x, z), onUI: (u) => { palU = u; carUI(); },
      host: (id) => (id === (o.myId?.() || 'me') ? car?.host(cam.fpK > 0.5) : (() => { const h = fleet?.of('v:' + id)?.host(); if (h) { h.fp = cam.fpK > 0.5; h.deep = deepIn(); } return h || null; })()), hosts: () => [...(fleet?.ids() || [])].map((k) => k.slice(2)),
      onSeat: (on, yaw) => { sk.on = false; onSeat(on, yaw); }, onOut: (why, id) => o.onCar?.outOf(why, id), full: (id) => fleet?.of('v:' + id)?.full(),
      clear: (id) => { const k = 'v:' + id, f = others.get(k); offCar(k, f); f.walk = f.sk = null; f.moving = false; stopEmote(f); if (f.hop) { f.c.group.scale.setScalar(1); f.hop = null; } },
    });
    snow ||= createSnowPlay({ scene: village.scene, st, others, myId: () => o.myId?.() || 'me', nick: () => o.nick || '', send: (m) => o.onSnow?.send(m), lead: () => o.onSnow?.lead() ?? true, store: `smash-snow-${o.onSnow?.village?.() || 1}`, plate: (t) => village.plate(t), onUI: (u) => o.onSnow?.ui(u), onSay: (t) => o.onSnow?.say(t), onMade: () => npc?.made() });
    if (STEALTH && !IS_MOBILE) clues ||= createClues(village.scene, walkY, 'village');
    npc ||= createVillageNpc({ scene: village.scene, camera, st, rules: R2, homes: () => npcLots.filter((h) => village.world.fronts[h.lot]).map((h) => ({ id: h.npc, at: R2.nearest(...village.world.fronts[h.lot]) })).filter((h) => h.at), party: () => party, crew: () => train?.size() || 1, onTalk: (v) => { st.path = []; st.moving = false; sk.v = [0, 0]; keys.clear(); mark.visible = false; o.onTalk?.(v); }, free: () => !!out && on && !shot && !drive && !sled?.on && !inCar() && !train?.on && !snow?.rolling && !doorCut.on && !fight?.on }); // 🧭 숨은 단골 (npc.md)
    const handy = () => !!out && on && !shot && !drive && !sled?.on && !inCar() && !train?.on && !snow?.rolling && !doorCut.on && !fight?.on;
    folk ||= createVillageResidents({ scene: village.scene, ren, camera, rules: R2, st, count: () => 1 + [...others.values()].filter((f) => f.out).length, free: () => handy() && !npc?.talking, onTalk: (v) => { st.path = []; st.moving = false; sk.v = [0, 0]; keys.clear(); mark.visible = false; if (v) setFP(false); o.onTalk?.(v); }, quiet: () => !handy() || !!npc?.talking, mute: () => !out || !on || Math.hypot(st.x, st.z) < LAKE_R }); // 얼음 위 = 클럽 노래가 나오는 곳이라 기타등등 노래는 끔
    fight = o.fight?.({ npcs: folk?.figs, scene: village.scene, camera, canvas, st, sk, me, others, rules: () => rules, train: () => train, fp: () => cam.fpK > 0.5, can: canThrow, shown: onFoot, zoom: (k) => { zoomK = Math.max(1, k || 1); }, before: () => { if (snow?.rolling) snow.letGo(); } }) || null;
    if (!back) stroll();
    return true;
  }
  function stroll() { const p = [st.x, st.z], fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw); for (const L of [4.5, 3.5, 2.5]) { const q = [p[0] + fx * L, p[1] + fz * L]; if (rules.clear(p, q)) { st.path = [q]; st.pathId++; break; } } } // 마당 앞까지 몇 걸음 저절로 (카메라가 벽에 안 막히게)
  function goIn(shop = false) { // shop = 🛋️ 가구점으로 (길가에 세운 내 차는 그대로)
    if (!out) return; byeEnd();
    fight?.leave(); fight = null; zoomK = 1;
    pals?.leave(); if (shop) car?.rest(); else car?.leave(); sled?.leave(); snow?.leave(); train?.free(); party?.leave(); npc?.leave(); folk?.leave(); sk.on = false; trails?.lift('me');
    for (const [id, f] of [...others]) if (f.out) dropOther(id);
    fleet?.dispose(); fleet = null; left.clear(); autos?.show(false);
    photo.end(); o.photo?.end();
    turnTo(-out.turn); const d = out.dist; out = null;
    moveMe(scene); village.shell.visible = false; rules = homeRules;
    const p = rules.nearest(door.x - door.nx * 0.9, door.z - door.nz * 0.9) || spawn;
    st.x = p[0]; st.z = p[1]; st.yaw = Math.atan2(door.nx, door.nz); cam.yaw = st.yaw;
    if (cam.fp) { cam.saved = d; cam.pitch = 0; } else { cam.dist = Math.min(HOME_CAM.maxDist, d); cam.pitch = HOME_CAM.pitch; }
  }
  // 🛋️ 마을 가구점 안 (village/store.js): 문 앞에서 코드·모양을 미리 준비(prepStore) → 막 뒤에서 들어감. 마을은 닫고(goIn) 나올 때 가게 문 앞에서 다시 엶
  let prep = null;
  const prepStore = () => (prep ||= import('../village/store.js').then((m) => { if (disposed) return null; shopM = m.createStore({ walkRules, segCross }); shopM.speed = m.STORE_SPEED; shopM.floorDx = m.FLOOR_DX; shopM.build(0); if (out) { doorCut.prep('out', village.scene); doorCut.prep('in', shopM.scene); } return shopM; }).catch((e) => { prep = null; console.warn('[가구점]', e); return null; }));
  // 🎬 문 열고 들어가기 (village/doorCut.js, cutscene.md): way = 'store' 들어감 · 'store-out' 나감 → 보는 문 (go = 떠나는 쪽, arrive = 도착한 쪽)
  const doorCut = createDoorCut({ ren, camera });
  // 🏢 마을 부동산: 문이 열리며 창이 뜸 (village/shopDoor.js)
  const shopDoor = createShopDoor({ ren, camera }), realAt = () => { const s = SHOPS.real, dx = s.door[0]; return { kind: 'real', scene: village.scene, x: s.x + dx * Math.cos(s.rot), y: groundY(s.x, s.z), z: s.z - dx * Math.sin(s.rot), rot: s.rot }; };
  const shopFx = () => { if (!out || !village) return false; shopDoor.open(realAt()); return true; };
  // 🐧 가구점을 나오면 꼬마 펭귄이 문 앞까지 배웅 (village/kid.js) → 인사하고 문을 열고 다시 들어감
  let bye = null; const byeEnd = () => { if (!bye) return; bye.end(); bye = null; shopDoor.hide(); }, byeDoor = { open: (d) => shopDoor.open(doorAt('out'), d > 7), shut: () => shopDoor.close() };
  const leaf = []; door?.mesh.userData.trim.traverse((m) => { if (m.userData.leaf) leaf.push(m); }); // 진짜 현관문 (연출 동안 감춤)
  const homeRot = door ? Math.atan2(door.nx, door.nz) : 0;
  function homeDoor(kind) { // 🏠 내 집 현관: 'hin' 집 안에서 · 'hout' 마을에서 (겉모습은 가벼운 집 = 벽 바깥 면 기준)
    const kn = leaf.at(-1), F = new THREE.Matrix4().makeRotationY(homeRot).setPosition(door.x, 0, door.z); kn.updateWorldMatrix(true, false);
    const side = new THREE.Vector3().setFromMatrixPosition(kn.matrixWorld).applyMatrix4(F.clone().invert()).x > 0 ? -1 : 1; // 경첩 = 손잡이 반대쪽
    if (kind === 'hin') {
      return { kind, scene, x: door.x, y: 0, z: door.z, rot: homeRot, opt: { w: door.w, side, copy(h, hx) {
        const I = F.clone().multiply(new THREE.Matrix4().makeTranslation(hx, 0, 0)).invert();
        for (const m of leaf) { m.updateWorldMatrix(true, false); const c = new THREE.Mesh(m.geometry, m.material.clone()); c.material.opacity = m.material.userData.op0 ?? 1; c.material.depthWrite = true; I.clone().multiply(m.matrixWorld).decompose(c.position, c.quaternion, c.scale); c.castShadow = c.receiveShadow = true; h.add(c); }
      } } };
    }
    const p = new THREE.Vector3(door.x + door.nx * 0.08, 0, door.z + door.nz * 0.08).applyMatrix4(village.toVillage), e = new THREE.Euler().setFromRotationMatrix(village.toVillage, 'YXZ').y;
    return { kind, scene: village.scene, x: p.x, y: p.y, z: p.z, rot: homeRot + e, opt: { w: door.w, panel: door.panel, side } };
  }
  const prepHome = () => { if (!door || !village?.world.home || !leaf.length) return; for (const k of ['hin', 'hout']) { const d = homeDoor(k); doorCut.prep(k, d.scene, d.opt); } };
  const WAY = { store: ['out', 'in'], 'store-out': ['in', 'out'], in: ['hout', 'hin'], out: ['hin', 'hout'] }; // [떠나는 문, 도착한 문]
  const doorAt = (kind) => { if (kind[0] === 'h') return homeDoor(kind); if (kind === 'in') return { kind, scene: shopM.scene, ...shopM.doorAt }; const s = SHOPS.furn, dx = s.door[0]; return { kind, scene: village.scene, x: s.x + dx * Math.cos(s.rot), y: groundY(s.x, s.z), z: s.z - dx * Math.sin(s.rot), rot: s.rot }; };
  // 문·계단에서 먼 곳에서 눌렀으면('far') 걸어가는 장면은 빼고 빛만
  const doorGone = (way, q) => { byeEnd(); st.path = []; keys.clear(); doorGo = null; mark.visible = false; if (st.emo) stopEmote(meF); 
    if (way === 'up' || way === 'dn') { const R = store.stairAt(way, 'go'); return Math.hypot(st.x, st.z - R.from) > 2.4 ? Promise.resolve('far') : doorCut.stair({ scene: store.scene, stair: R }, 'go', q); }
    const f = way === 'store-out' && store.at ? null : doorAt(WAY[way][0]); return !f || Math.hypot(st.x - f.x, st.z - f.z) > 2.9 ? Promise.resolve('far') : doorCut.go(f, q); };
  function doorCome(way, q) {
    if (way === 'up' || way === 'dn') return doorCut.stair({ scene: store.scene, stair: store.stairAt(way, 'arrive') }, 'arrive', q);
    if (way === 'out') { const c = doorCut.arrive(doorAt('hout'), q); stroll(); return c; }
    if (way === 'store-out') { st.yaw = SHOPS.furn.rot + Math.PI; if (cam.fp) cam.yaw = st.yaw; } return doorCut.arrive(doorAt(WAY[way][1]), q); }
  let storeFl = 0; // 👥 남에게 알리는 내 층 (자리를 옮긴 뒤에 바뀜)
  const flDx = () => (store ? storeFl * shopM.floorDx : 0);
  function putStore(from) { const p = store.enterAt(from); [st.x, st.z] = store.rules.nearest(p.x + (Math.random() - 0.5) * 0.9, p.z) || [p.x, p.z]; storeFl = store.at; st.path = []; st.yaw = p.yaw; cam.yaw = cam.fp ? p.yaw : p.look ?? p.yaw; rules = store.rules; doorGo = null; mark.visible = false; petGo = null; keys.clear(); cam.init = false; if (st.emo) stopEmote(meF); near = ''; store.redraw(); lookNear(); }
  async function goStore() {
    const S = await prepStore(); if (!S || !out || disposed) return false;
    byeEnd(); S.show(0); S.visit(); await warmScenes(ren, [{ scene: S.scene, cam: camera }], () => !disposed); if (!out || disposed) return false;
    goIn(true); store = S; for (const m of [me.group, blob, mark]) S.scene.add(m);
    if (cam.fp) cam.pitch = 0; else { cam.dist = 6; cam.pitch = 0.42; } putStore('door'); return true;
  }
  async function storeFloor(d) { // 층 옮기기 (막 뒤에서)
    const n = store ? store.at + d : -1; if (!store?.floors[n]) return false;
    store.build(n); store.show(n); await warmScenes(ren, [{ scene: store.scene, cam: camera }], () => !disposed); if (!store) return false;
    putStore(d > 0 ? 'up' : 'dn'); return true;
  }
  function leaveStore() { if (!store) return false; for (const [id, f] of [...others]) if (f.shop) dropOther(id); const kid = store.kid; store = null; rules = homeRules; moveMe(scene); near = ''; const f = door && rules.nearest(door.x - door.nx * 0.9, door.z - door.nz * 0.9) || spawn; [st.x, st.z] = f; if (!goOut()) return false; atShop('furn'); byeEnd(); bye = kid; kid.seeOff(doorAt('out'), walkY, cam.fp); return true; } // 🐧 꼬마가 따라 나옴
  function toStoreItem(it) { if (store.near(st) === it.key && !st.moving) { doorGo = null; st.path = []; near = it.key; o.onNear?.(near); o.onDoor?.(near); return; } const p = store.spot(it); if (!p) return; walkTo(...p); if (st.path.length) doorGo = it.key; else o.onDoor?.(it.key); }
  function lookStore() {
    let n = store.near(st);
    if (doorGo && !st.path.length) { const g = doorGo, it = store.item(g); doorGo = null; if (it) { st.yaw = Math.atan2(-(it.x - st.x), -(it.z - st.z)); n = g; near = n; o.onNear?.(n); o.onDoor?.(n); } }
    if (n !== near) { near = n; o.onNear?.(n); }
    const pl = `🛋️ 가구점 ${store.floors[store.at].name}`; if (pl !== place) { place = pl; o.onPlace?.(pl); }
  }
  // 가까이에 무엇이 있나 → 화면 아래 단추 (바뀔 때만 알림) · 지금 있는 곳 이름
  const nearLot = (d) => { const l = doorLots.find((q) => d(...village.world.fronts[q]) < 2.2); return l ? 'd:' + l : null; };
  const nearShop = (d) => { const k = Object.keys(SHOPS).find((q) => d(...SHOPS[q].front) < 2.4); return k ? 'sh:' + k : null; }; // 🛋️🏢 마을 가게 앞
  // 집 안: 앉아 있으면 일어나기(누웠으면 + 방 불) → 스위치(문보다 가까우면) → 현관문 → 의자·침대와 등 중 가까운 것
  function nearIn(d) {
    if (furn.on) return furn.on === 'lie' ? `us:up:lie:${lit.room ? 1 : 0}` : 'us:up';
    if (resi?.talking) return null;
    if (deco.editing || drive) return canOut() && d(door.x, door.z) < 1.5 ? 'out' : null;
    const dd = door ? d(door.x, door.z) : 9, L = lit.near(st, dd); if (L?.room) return L.key;
    if (canOut() && dd < 1.5) return 'out';
    const f0 = furn.near(), f = resi && f0?.startsWith('us:lie') ? null : f0, P = play.near(), N = resi?.near(); let best = f && { /* 단골이 자는 침대엔 못 누움 */ key: f, d: furn.atD }; for (const q of [L, P, N]) if (q && (!best || q.d < best.d)) best = q;
    return best?.key || null;
  }
  function lookNear() {
    if (store) { lookStore(); return; }
    const d = (x, z) => Math.hypot(st.x - x, st.z - z);
    const sl = out && sled && !sled.on ? sled.near(st.x, st.z) : -1;
    const tr = out && sk.on && !sled?.on ? train?.near() : null;
    const clue = out && clues && !car?.on && !sled?.on && !pals?.on && !train?.on && !fight?.on ? clues.near(st.x, st.z) : '';
    const pal = out && !car?.on && !sled?.on ? pals?.near() : null;
    const n = npc?.near ? 'np:' + npc.near : npc?.talking || folk?.talking ? null : folk?.near ? 'rn:' + folk.near : clue ? 'cl:' + clue : car?.on ? (car.canPark() ? 'park' : car.atGate() ? 'plaza' : null) : sled?.on || pals?.on ? null : pal ? 'rd:' + pal : tr ? 'tr:' + tr : sl >= 0 ? 'sl:' + sl : out && sled?.atBottom(st.x, st.z) ? 'sl:up' : out ? (d(...out.gar) < 2.2 && d(...out.gar) < d(...out.front) ? 'gar' : d(...out.front) < 2.2 ? 'in' : d(GATE[0], GATE[1]) < 9 ? 'plaza' : d(...PARK_TABLE) < 2.9 ? 'tt' : bookNear(st.x, st.z) ? 'tp:' + bookNear(st.x, st.z) : scopeNear(st.x, st.z) ? 'scope' : nearShop(d) || nearLot(d) || (snow?.near() ? 'sm:' + snow.near() : null)) : garT > performance.now() / 1000 && !st.moving && !deco.editing ? 'gar' : nearIn(d);
    if (n !== near) { near = n; o.onNear?.(n); if (n === 'out' || n === 'in') prepHome(); else if (n === 'sh:real') shopDoor.prep(realAt()); }
    const pl = out ? placeName(st.x, st.z) : '';
    if (pl !== place) { place = pl; o.onPlace?.(pl); }
    if (doorGo && !st.path.length) { const g = doorGo; doorGo = null; if (n === g) o.onDoor?.(n); }
  }
  // 🌙 안내([E] 집에 들어가기 …)가 붙을 곳의 화면 자리 px (ui/nearPin.js): k = 가까운 것 · 'car' 내 차 · 'me' 내 옆 · me = 내 몸이 가리는 칸
  const pinV = new THREE.Vector3();
  function pinSpot(k) {
    const pal = (id) => { const f = others.get('v:' + id); return f?.out && !f.fresh ? [f.x, walkY(f.x, f.z) + 1.1, f.z] : null; }, by = (M, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(M).toArray(), gar = () => (village.world.home ? by(village.world.home, grX + 1.75, 1.25, grZ + 2.6) : null);
    if (store) { const it = store.item(k); if (!it) return null; if (it.nb) return [it.x, it.top, it.z]; const c = it.box.getCenter(new THREE.Vector3()); return [c.x, k === 'sx' ? 1.45 : c.y, c.z]; }
    if (!out && resi && /^(np|rs):/.test(k || '')) return resi.pin(k);
    if (!out) return k === 'out' ? [door.x, 1.45, door.z] : k === 'gar' ? (([x, z]) => [x, 1.4, z])(rot(grX, grZ + 2.4, RY)) : null;
    if (k === 'in') { const d = homeDoor('hout'); return [d.x, d.y + 1.5, d.z]; }
    if (k === 'gar' || k === 'park') return gar();
    if (k === 'car') { const c = car?.standing(); return c ? [c.x, walkY(c.x, c.z) + 1, c.z] : Math.hypot(out.gar[0] - st.x, out.gar[1] - st.z) < 2.6 ? gar() : null; }
    if (k?.startsWith('cl:')) return clues?.pin(k.slice(3)); // 🕵️
    if (k?.startsWith('np:')) return npc?.pin(k.slice(3)); // 🧭
    if (k?.startsWith('rn:')) return folk?.pin(k.slice(3)); // 🏘️
    if (k === 'scope') return scopePin(); // 🔭
    if (k === 'tt') return [PARK_TABLE[0], walkY(...PARK_TABLE) + 1.15, PARK_TABLE[1]];
    if (k === 'sm:put' || k === 'sm:look') { const p = snow.spot(); return [p[0], walkY(...p) + 1.3, p[1]]; }
    const [t, v] = [k?.slice(0, 3), k?.slice(3)];
    if (t === 'us:') return furn.pin(); // 🪑
    if (t === 'lt:') return lit.pin(); // 💡
    if (t === 'pl:') return play.pin(); // 🧸
    if (t === 'tp:') return bookPin(v); // 📖
    if (t === 'sh:') { const d = v === 'furn' ? doorAt('out') : realAt(); return [d.x, d.y + 1.5, d.z]; }
    if (t === 'sl:' && v !== 'up') { const p = sled.spot(+v); return [p[0], walkY(...p) + 0.8, p[1]]; }
    if (t === 'rd:' || (t === 'tr:' && v !== 'off')) return pal(v);
    return k?.startsWith('d:') ? village.world.doors[k.slice(2)] : null;
  }
  function nearAt(k) {
    const W = canvas.clientWidth, H = canvas.clientHeight, px = (x, y, z) => { pinV.set(x, y, z).project(camera); return pinV.z < 1 && Math.abs(pinV.x) < 1.6 && Math.abs(pinV.y) < 1.6 ? { x: ((pinV.x + 1) / 2) * W, y: ((1 - pinV.y) / 2) * H } : null; };
    let me1 = null; if (cam.fpK < 0.5) { const g = me.group.position, a = px(g.x, g.y, g.z), b = px(g.x, g.y + 2.05, g.z); if (a && b) { const w = (a.y - b.y) * 0.24; me1 = { l: b.x - w, r: b.x + w, t: b.y, b: a.y }; } }
    const s = pinSpot(k), p = s && px(...s);
    return p ? { ...p, me: me1 } : me1 ? { x: me1.r + 30, y: me1.t + (me1.b - me1.t) * 0.45, me: null } : { x: W / 2 - 60, y: H * 0.6, me: null };
  }
  // 🛋️🏢 가게 문 앞까지 걸어가서 창 열기 (이미 문 앞이면 바로)
  function toShop(k) { const [x, z] = SHOPS[k].front; if (near === 'sh:' + k && !st.moving) { o.onDoor?.(near); return; } walkTo(x, z); if (st.path.length) doorGo = 'sh:' + k; }
  function toBook(id) { if (near === 'tp:' + id && !st.moving) { o.onDoor?.(near); return; } walkTo(...BOOKS[id].front); if (st.path.length) doorGo = 'tp:' + id; } // 📖 책 앞까지 걸어가서 펼치기
  function toScope() { if (near === 'scope' && !st.moving) { o.onDoor?.(near); return; } walkTo(...SCOPE.front); if (st.path.length) doorGo = 'scope'; } // 🔭 망원경 뒤로 걸어가서 들여다보기
  function atShop(k) { if (!out) return; const s = SHOPS[k], p = rules.nearest(...s.front); if (!p) return; [st.x, st.z] = p; st.path = []; st.yaw = cam.yaw = s.rot; out.y = walkY(...p); cam.init = false; lookNear(); } // 문 앞에 세우기 (모델 하우스에서 돌아올 때, 막 뒤에서)
  // 🛷 언덕 위 썰매까지 걸어가서 바로 타기
  function toSled(l = 0) { if (!out || !sled || sled.on || inCar()) return; walkTo(...sled.spot(l)); if (st.path.length) doorGo = 'sl:' + l; }
  const maxDist = () => (out ? OUT_MAX : HOME_CAM.maxDist);
  const ptrs = new Map();
  let pinch0 = 0, pd0 = 0, on = false;
  const onDown = (e) => {
    if (!on || reading() || (out && (npc?.noWalk || folk?.talking)) || resi?.noWalk) return;
    if (drive) { drive.skip(); return; } // 🚗 도착 장면 중 = 누르면 건너뛰기
    if (e.button === 0 && !ptrs.size && fight?.down(e)) { // ❄️ 눈싸움이 떼기까지 맡음 (plazaView.js setGrab과 같음)
      ptrs.set(e.pointerId, { grab: true, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' });
      try { canvas.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
      return;
    }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), btn: e.button, moved: false });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pd0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; pinch0 = cam.dist; for (const p of ptrs.values()) p.moved = true; }
  };
  const ndcOf = (e) => { const r = canvas.getBoundingClientRect(); return ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  const onMove = (e) => {
    const p = ptrs.get(e.pointerId);
    fight?.aim(e);
    if (p?.grab) { // ❄️ 모으는 중: PC는 오른쪽 버튼 끌기 = 화면 돌리기 · 오른쪽을 누른 채 왼쪽만 떼면(pointerup이 안 옴) 던지기
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (!p.mouse) return;
      if (!(e.buttons & 1)) { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), btn: 2, moved: true }); fight?.up(e); return; }
      if (e.buttons & 2) turnBy(dx, dy);
      return;
    }
    if (on && !p && e.pointerType === 'mouse' && deco.editing) { deco.hover(ndcOf(e)); return; } // ✏️ 마우스: 든 가구가 따라옴
    if (!on || !p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - p.x0, p.y - p.y0) > TOUCH_SLOP) p.moved = true;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, ratio = d / pd0;
      if (shot?.hook) { shot.hook(ratio); pd0 = d; return; }
      if (!shot && !cam.fp && pinch0 <= HOME_CAM.minDist + 0.6 && ratio > 1.22) { setFP(true); pd0 = d; return; }
      if (cam.fp && ratio < 0.82) { setFP(false); pinch0 = cam.dist; pd0 = d; return; }
      if (!cam.fp) cam.dist = clampN(pinch0 * (pd0 / d), HOME_CAM.minDist, maxDist());
      return;
    }
    if (p.moved) { turnBy(dx, dy); camT = performance.now(); }
  };
  const onUp = (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    ptrs.delete(e.pointerId);
    if (p.grab) { fight?.up(e); return; }
    if (!on || p.moved || p.btn !== 0 || performance.now() - p.t0 > 900) return;
    ndcOf(e);
    if (deco.editing && deco.tap(ndc, e.pointerType !== 'mouse')) return; // ✏️ 가구 집기·놓기 (빈 곳이면 걷기)
    ray.setFromCamera(ndc, camera);
    if (out && train?.on) { train.hint(); return; } // 🚂 붙어 있음 = 맨 앞이 운전
    if (pals?.on) { pals.hint(); return; } // 👥 친구가 운전 중
    if (sled?.on) { sled.act(); return; } // 🛷 앉아 있음 = 누르면 밀기
    if (car?.on) { // 🚗 운전 중: 길을 누르면 저절로 그리로 · 내 집을 누르면 차고에 넣기까지
      const h = groundHit(ray.ray.origin, ray.ray.direction, rules);
      if (h?.[2]?.lot && h[2].lot === village.world.myLot) car.goHome();
      else if (h && car.driveTo(h[0], h[1])) { const [mx, mz] = [h[0], h[1]]; mark.position.x = mx; mark.position.z = mz; mark.visible = true; mark.material.opacity = 0.9; }
      return;
    }
    if (out) { // 🚶 마을: 땅의 높낮이까지 보고 누른 곳으로 · 내 집 문 쪽을 누르면 들어가기
      const h = groundHit(ray.ray.origin, ray.ray.direction, rules);
      if (!h) return;
      if (shot) { walkTo(h[0], h[1]); return; } // 📸 사진 찍는 중 = 걷기만
      const seat = hitTable(ray.ray, h); if (seat != null) { o.onTable?.(seat); return; } // 🏓 쉼터 탁구대·자리 칸
      if (h[2]?.shop) toShop(h[2].shop); // 🛋️🏢 가게
      else if (h[2]?.scope) toScope(); // 🔭
      else if (h[2]?.tip) toBook(h[2].tip); // 📖 길잡이 책
      else if (h[2]?.lot === village.world.myLot && isGarage(h[0], h[1])) toGarage(); // 🚗 내 차고 = 광장으로
      else if (h[2]?.lot === village.world.myLot && Math.hypot(h[0] - out.front[0], h[1] - out.front[1]) < 2.6) toDoor();
      else if (h[2] && doorLots.includes(h[2].lot) && Math.hypot(h[0] - village.world.fronts[h[2].lot][0], h[1] - village.world.fronts[h[2].lot][1]) < 2.6) toDoor(h[2].lot); // 🔔 이웃 집 문
      else if (sk.on && puck) walkTo(...puck.aim(h[0], h[1], st.x, st.z)); // 🏒 퍽을 누르면 달려가 부딪침
      else walkTo(h[0], h[1]);
      return;
    }
    if (store) { const h = store.hit(ray.ray); if (h?.it && !shot) toStoreItem(h.it); else if (h) walkTo(...(h.at || store.spot(h.it) || [st.x, st.z])); return; } // 🛋️ 가구점: 가구·점원·계단·문 = 그 앞까지 걸어가서
    if (!deco.editing && !shot && lit.hit(ray.ray)) { lit.toggle('room'); return; } // 💡 벽 스위치
    if (canOut() && !shot) { // 🚪 현관문 누르기 = 문 열고 나가기 (문짝 자리의 세운 네모와 만나는지)
      const D = ray.ray.direction, O = ray.ray.origin, dn = D.x * door.nx + D.z * door.nz, t = ((door.x - O.x) * door.nx + (door.z - O.z) * door.nz) / (dn || 1e-9);
      if (dn > 0.05 && t > 0) { const hx = O.x + D.x * t - door.x, hz = O.z + D.z * t - door.z, hy = O.y + D.y * t; if (Math.hypot(hx, hz) < door.w / 2 && hy > 0.05 && hy < 2.1 && !deco.pick(ndc)) { toDoor(); return; } }
    }
    if (!deco.editing) { const cid = cats.hit(ray); if (cid) { o.onCatClick?.(cid); return; } } // 🐱 고양이 누르기 = 쓰다듬기
    if (shot) { if (ray.ray.intersectPlane(floor, hit)) walkTo(hit.x, hit.z); return; } // 📸 사진 찍는 중 = 걷기·고양이만
    if (!deco.editing && o.onUse) { const it = deco.pick(ndc); if (it && resi?.tap(it)) return; if (it && lit.has(it)) { lit.toggle(it); return; } if (it && (furn.tap(it, ray.ray) || play.tap(it) || o.onUse(it))) return; } // 누르면 무언가 하는 가구 (📚 도감 책장)
    if (!deco.editing && garage.visible && hitsGarage(ray.ray)) { garT = performance.now() / 1000 + 8; return; } // 🚗 집 안에서 차고 = [광장으로 가기] 단추 (바로 나가지 않게)
    if (ray.ray.intersectPlane(floor, hit)) walkTo(hit.x, hit.z);
  };
  // 🏓 쉼터 탁구대를 눌렀나 → 칸 번호 | -1(탁구대) | null
  function hitTable(R, h) {
    const s = PARK_SEATS.findIndex(([x, z]) => Math.hypot(h[0] - x, h[1] - z) < 0.55); if (s >= 0) return s;
    const t = (0.8 + walkY(...PARK_TABLE) - R.origin.y) / (R.direction.y || 1e-9); if (!(t > 0)) return null;
    const [x, z] = parkIn(R.origin.x + R.direction.x * t, R.origin.z + R.direction.z * t); return Math.abs(x) < 1.4 && Math.abs(z) < 0.8 ? -1 : null;
  }
  const onCancel = (e) => { if (ptrs.get(e.pointerId)?.grab) fight?.cancel(); ptrs.delete(e.pointerId); };
  const onWheel = (e) => {
    if (!on) return;
    e.preventDefault();
    if (shot?.hook) { shot.hook(Math.exp(-e.deltaY * 0.0015)); return; }
    if (cam.fp) { if (e.deltaY > 0) setFP(false); return; }
    if (!shot && e.deltaY < 0 && cam.dist <= HOME_CAM.minDist + 0.06) { setFP(true); return; }
    cam.dist = clampN(cam.dist * Math.exp(e.deltaY * 0.0012), HOME_CAM.minDist, maxDist());
  };
  const keys = new Set();
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  const onKey = (e) => {
    if (dressing) return; // 👕
    if (e.code === 'Space' && on && out && sk.on && !sled?.on && !typing(e) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); if (!e.repeat) skatePush(); return; } // ⛸️ 힘주기
    if (on && car?.on && !typing(e) && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'Space' || e.code === 'KeyB')) { e.preventDefault(); if (!e.repeat) { if (e.code === 'Space' && car.canJump) car.jump(); else car.horn(); } return; } // 🚗 빵빵 · 🛹 10강부터 Space = 점프, 빵빵은 B
    if (on && car?.on && !typing(e) && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) { if (!e.repeat) car.boost(true); return; } // 🔥 9강 부스터 (누르는 동안)
    const k = KEYS[e.code];
    if (on && furn.on && e.code === 'Escape' && !typing(e)) { furn.stand(); return; } // 🪑 일어나기
    if (on && deco.editing && !typing(e) && !e.ctrlKey && !e.metaKey && !e.altKey) { // ✏️ R 돌리기 · Esc 내려놓기 취소 · Delete 넣기
      if (e.code === 'KeyR') { deco.rotate(); return; }
      if (e.code === 'Escape') { deco.cancel(); return; }
      if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); deco.stow(); return; }
    }
    if (!on || !k || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (drive) { drive.skip(); return; }
    if (e.code.startsWith('Arrow')) e.preventDefault();
    if (sled?.on) return;
    doorGo = null; furn.stand();
    keys.add(k);
  };
  const onKeyUp = (e) => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') car?.boost(false); const k = KEYS[e.code]; if (k) keys.delete(k); };
  // 🏃 마을에서 Shift 누르는 동안 달리기 (광장과 같은 1.3배). 눈싸움을 켰거나 눈덩이를 굴리는 동안·집 안은 걷기만 (1/1 사용자)
  let shiftOn = false; const onShift = (e) => { shiftOn = on && e.shiftKey && !typing(e); };
  const running = () => !!out && shiftOn && !fight?.on && !snow?.rolling;
  const wayLen = (f) => (f.out ? OUT_SPEED * (f.walk.run ? RUN : 1) : f.shop ? store.speed : HOME_SPEED) * (performance.now() - f.walk.t) / 1000; // 받은 길에서 지금까지 간 거리
  const onBlur = () => { keys.clear(); shiftOn = false; car?.boost(false); };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  const onMenu = (e) => e.preventDefault();
  canvas.addEventListener('contextmenu', onMenu);
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKeyUp);
  addEventListener('keydown', onShift); addEventListener('keyup', onShift); addEventListener('blur', onBlur);

  // ── 매 프레임
  const tv = new THREE.Vector3(), FAR = { x: 999, z: 999, yaw: 0, moving: false };
  let last = 0, raf = 0, sledK = 0, sat = false;
  // ⛸️ 얼음 위 = 미끄러지기 (village.md 23장): WASD·클릭은 '미는 쪽'만 정하고, 움직임은 속도로
  let skDir = null;
  const holdFront = (h) => { if (h && !h.holding && !h.busy) h.off.position.set(-0.16, 0.92, -0.5); }; // 🚂 한 손을 앞사람 등에
  function skateTick(dt, fwd, side) {
    if (!sk.on) { sk.on = true; const s0 = st.moving ? OUT_SPEED * (running() ? RUN : 1) : 0; sk.v = [-Math.sin(st.head) * s0, -Math.cos(st.head) * s0]; } // 걷던 기세 그대로 얼음으로
    let dir = null, want = null;
    if (sk.stun > 0) { sk.stun -= Math.max(dt, sk.dt || 0); fwd = side = 0; st.path = []; } // 💥 눈에 맞아 기차에서 튕겨 나가는 동안은 못 밈
    if (st.path.length && (sk.look = (sk.look || 0) - dt) <= 0) { // 미끄러져 길에서 벗어나 조각·골대에 가로막히면 길을 다시 찾음 (0.4초마다 봄)
      sk.look = 0.4; const at = [st.x, st.z];
      if (!rules.clear(at, st.path[0])) { st.path = rules.route(at, st.path.at(-1)) || []; st.pathId++; }
    }
    if (fwd || side) { st.path = []; mark.visible = false; const yaw = cam.yaw + Math.atan2(-side, fwd); dir = [-Math.sin(yaw), -Math.cos(yaw)]; }
    else ({ dir, want } = skateSteer(st.path, st.x, st.z));
    sk.keys = !!(fwd || side); skDir = dir;
    let r = { x: st.x, z: st.z, out: false };
    for (let left = Math.max(dt, sk.dt || 0); left > 1e-4 && !r.out; left -= 1 / 60) { // 느린 PC(1초 20장 아래)도 같은 빠르기로 → 남의 화면과 안 어긋남
      if (st.path.length) ({ dir, want } = skateSteer(st.path, r.x, r.z));
      r = skateStep(sk, r.x, r.z, dir, want, Math.min(left, 1 / 60), rules.ok);
    }
    const sp = Math.hypot(...sk.v);
    st.x = r.x; st.z = r.z;
    st.moving = sp > 0.15;
    if (sp > 0.15) st.head = Math.atan2(-sk.v[0], -sk.v[1]);
    const face = dir ? Math.atan2(-dir[0], -dir[1]) : sp > 0.3 ? st.head : st.yaw; // 미는 쪽을 봄 → 손 떼면 미끄러지는 쪽
    let d = face - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * (1 - Math.exp(-dt * 7));
    sk.push = !!dir; if (dir) st.phase += dt * (2.2 + sp * 0.35); // 한 발씩 미는 걸음 (미끄러지는 동안은 멈춤)
    if (!st.path.length && mark.visible) { mark.material.opacity -= dt * 3; if (mark.material.opacity <= 0) mark.visible = false; }
    if (r.out) { sk.on = false; sk.push = false; trails?.lift('me'); } // 얼음 밖 = 다음 프레임부터 걷기
  }
  function skatePush() { // Space = 짧게 힘주기 (미는 쪽 → 없으면 보는 쪽)
    if (train?.on) { train.hint(); return; }
    const a = skDir ? Math.atan2(-skDir[0], -skDir[1]) : st.yaw;
    if (skateBoost(sk, -Math.sin(a), -Math.cos(a), performance.now() / 1000)) { sk.kick = (sk.kick || 0) + 1; st.phase += Math.PI / 2; st.path = []; }
  }
  function step(dt) {
    // ⌨️ WASD: 화면 기준 (광장 plazaKeys.js와 같음) — 막히면 벽 따라 미끄러짐
    const fwd = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), side = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
    if (out && train?.on) { if (fwd || side) train.hint(); return; } // 🚂 앞사람을 따라감 (trainPlay.js)
    if (downT > 0) { downT -= dt; if (out) { st.moving = false; return; } } // 💥 차에 치여 넘어진 동안 (가던 길은 일어나서 이어 감)
    if (out && onIce(st.x, st.z)) { skateTick(dt, fwd, side); return; }
    if (sk.on) { sk.on = false; sk.push = false; trails?.lift('me'); }
    let mx = 0, mz = 0;
    if (fwd || side) {
      st.path = []; mark.visible = false;
      const yaw = cam.yaw + Math.atan2(-side, fwd);
      mx = -Math.sin(yaw); mz = -Math.cos(yaw);
    } else if (st.path.length) {
      const [tx, tz] = st.path[0], dx = tx - st.x, dz = tz - st.z, d = Math.hypot(dx, dz);
      if (d < 0.03) { st.path.shift(); } else { mx = dx / d; mz = dz / d; }
    }
    st.moving = !!(mx || mz);
    const px0 = st.x, pz0 = st.z;
    if (st.moving) {
      let s = (out ? OUT_SPEED * (running() ? RUN : 1) : store ? store.speed : HOME_SPEED) * dt;
      if (st.path.length) s = Math.min(s, Math.hypot(st.path[0][0] - st.x, st.path[0][1] - st.z));
      const tryGo = (ax, az) => { const nx = st.x + ax * s, nz = st.z + az * s; if (rules.ok(nx, nz)) { st.x = nx; st.z = nz; return true; } return false; };
      if (!tryGo(mx, mz)) {
        const moved = (Math.abs(mx) > 0.2 && tryGo(Math.sign(mx) * Math.max(0.5, Math.abs(mx)), 0)) || (Math.abs(mz) > 0.2 && tryGo(0, Math.sign(mz) * Math.max(0.5, Math.abs(mz))));
        if (!moved) { st.moving = false; if (st.path.length) st.path = []; }
      }
      if (st.moving) {
        if (Math.hypot(st.x - px0, st.z - pz0) > 1e-4) st.head = Math.atan2(-(st.x - px0), -(st.z - pz0)); // 진짜 걸어간 쪽 (벽 따라 미끄러지면 그쪽)
        let d = Math.atan2(-mx, -mz) - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        st.yaw += d * (1 - Math.exp(-dt * 12));
        st.phase += dt * 11 * (running() ? RUN : 1);
      }
    }
    if (petGo && !st.path.length) { // 🐱 고양이 옆에 닿음 → 쓰다듬기
      const id = petGo; petGo = null;
      const q = cats.pos(id);
      if (q && Math.hypot(q.x - st.x, q.z - st.z) < 1.3) { st.yaw = Math.atan2(-(q.x - st.x), -(q.z - st.z)); cats.pet(id, performance.now() / 1000, st.x, st.z); o.onPet?.(id); }
    }
    if (!st.path.length && mark.visible) { mark.material.opacity -= dt * 3; if (mark.material.opacity <= 0) mark.visible = false; }
  }
  // 🪩 얼음 클럽 펭귄이 피할 것: 나·친구(차면 넓게) · 굴러오는 퍽은 뛰어넘음 (iceclub.md 5장)
  function clubNear() {
    const L = [], put = (x, z, r, jump) => { if (x * x + z * z < 625) L.push({ x, z, r, jump }); };
    put(st.x, st.z, car?.on ? 1.6 : 0.5); for (const f of others.values()) if (f.out && !f.fresh) put(f.x, f.z, 0.5);
    if (puck) put(puck.p.x, puck.p.z, 0.4, Math.hypot(puck.p.vx, puck.p.vz) > 1); if (npc) L.push(...npc.dodge()); return L;
  }
  // 🔎 렉 찾기 판(?fps=1)에 알려 줄 이 화면
  let probing = false, fixAt = null; // fixAt = 📍 재는 동안 카메라를 세워 둘 자리 (lookSpots.js)
  const host = { renderer: ren, camera, get scene() { return out ? village.scene : store ? store.scene : scene; }, px: homeRatio, step: homeStep, time: () => village?.sky?.kind || '', fix: (s) => { fixAt = s; } };
  function drawScene(now, dt = 0) {
    if (document.body.classList.contains('map-on')) return; // 🗺️ 지도가 다 덮는 동안은 그리지 않음 (plazaMap.js)
    if (!probing) return drawAll(now, dt);
    if (probe.panel.beforeRender(performance.now() / 1000)) drawAll(now, dt);
    probe.panel.afterRender();
  }
  function drawAll(now, dt) {
    if (out) { village.drawOut(ren, camera, now); return; }
    if (store) { store.draw(ren, camera, [me.group, blob, mark, ...[...others.values()].filter((f) => f.shop).flatMap((f) => [f.c.group, f.blob])]); return; }
    keepSh.check(scene, now);
    if (veiled) drawIn(now, dt); else ren.render(scene, camera);
  }
  // 🌌 집 안 그리기 (위 '창문으로만' 순서)
  function drawIn(now, dt) {
    const cp = camera.position, open = !!doorMk?.visible; let any = false;
    panes.forEach((w, i) => { // 카메라가 유리 안쪽에 있을 때만 (바깥에서 보면 그냥 유리)
      const on = (cp.x - w.c.x) * w.inN.x + (cp.y - w.c.y) * w.inN.y + (cp.z - w.c.z) * w.inN.z > 0 && w.gl.parent.visible;
      w.mk.visible = on; w.gl.visible = !on; if (win.tints[i]) win.tints[i].visible = on; any ||= on;
    });
    const vill = village && (coverK < 1 || open || (any && !win.scene)); // 마을이 보일 곳이 있을 때만 그림
    if (vill) village.draw(ren, camera, now); else ren.render(blank, camera);
    ren.autoClear = false;
    if (any || open) ren.render(marks, camera);
    if (vill && coverK > 0) { veilM.opacity = coverK; ren.render(veil, flat); }
    if (any && win.scene) { win.arena.tick?.(now, dt, null, null); ren.clearDepth(); ren.render(win.scene, camera); }
    if (coverK > 0 || (any && win.scene)) ren.clearDepth();
    ren.render(scene, camera);
    ren.autoClear = true;
  }
  // 가리는 벽 흐리게 (cp 카메라 · mp 나 · low = 지금 3인칭으로 위에서 보는 중 · f = 이번에 얼마나 따라갈지 0~1)
  function fadeWalls(cp, mp, low, f1) {
    for (const W of tall) {
      const near = W.beam && segDist(cp[0], cp[1], W.a[0], W.a[1], W.b[0], W.b[1]) < 1.8; // 머리 위 보·처마는 카메라 바로 옆이어도
      let face = false;
      if (W.out) { // 바깥면이 카메라 쪽을 봄 (정면 1면 · 대각선 2면) — 45도 근처에서 깜빡이지 않게 켜고 끄는 문턱을 다르게
        const dx = cp[0] - W.mid[0], dz = cp[1] - W.mid[1], f = (dx * W.out[0] + dz * W.out[1]) / (Math.hypot(dx, dz) || 1);
        W.on = W.on ? f > 0.04 : f > 0.12; face = W.on;
      }
      const want = low && (face || near || segCross(cp, mp, W.a, W.b)) ? WALL_FADE : 1;
      if (Math.abs(W.k - want) < 0.005) continue;
      W.k += (want - W.k) * f1;
      if (Math.abs(W.k - want) < 0.01) W.k = want;
      for (const m of W.mats) { m.transparent = W.k < 1 || m.userData.tr0; m.opacity = (m.userData.op0 ?? 1) * W.k; m.depthWrite = W.k > 0.5; m.needsUpdate = true; }
      const sh = W.k > 0.5; // 흐린 벽(창틀·문틀까지)은 그림자도 안 만듦 (방이 어두워지지 않게)
      if (W.sh !== sh) { W.sh = sh; W.w.mesh.castShadow = sh; W.w.mesh.userData.trim?.traverse((m) => { if (m.isMesh) m.castShadow = sh; }); }
    }
    if (door && lit) lit.sw.visible = (tall.find((q) => q.w === lit.wall)?.k ?? 1) > 0.97; // 💡 스위치도 액자처럼
    // 벽 액자는 그 벽이 흐려지기 시작하면 아예 숨김 (12/19 사용자: 반투명 벽에 액자만 떠 보이지 않게)
    for (const it of deco.items) if (it.wall && it.obj) { const W = tall.find((q) => q.w === it.wall.w); it.obj.visible = !W || W.k > 0.97; }
  }
  // 🚪 접속 화면에 쓸 사진 (entryShot.js): 막 들어왔을 때의 카메라로 한 장 — 찍고 나면 자리·카메라·벽을 되돌리고 다시 그림
  function entryShot() { lit.force(0); lit.tick(0, 0, true); try { return entryShot0(); } finally { lit.force(null); } } // 💡 불을 꺼 뒀어도 사진은 환하게
  function entryShot0() { furn.stand(true);
    if (out || store || drive || disposed || !on) return null; keepSh.force();
    const g = me.group, now = performance.now() / 1000, yaw = 0.55 + RY, fx = -Math.sin(yaw), fz = -Math.cos(yaw), hd = Math.cos(HOME_CAM.pitch) * HOME_CAM.dist, m0 = [spawn[0], 0.05, spawn[1]];
    const was = { p: g.position.clone(), yaw: g.rotation.y, vis: g.visible, mark: mark.visible, cp: camera.position.clone(), cq: camera.quaternion.clone(), fov: camera.fov, asp: camera.aspect, ck: coverK, gar: garage.visible };
    const put = (p, y) => { g.position.set(...p); g.rotation.y = y; blob.position.x = p[0]; blob.position.z = p[2]; };
    try {
      put(m0, yaw + Math.PI); g.visible = true; mark.visible = false; if (st.op !== 1) me.setOpacity(1, 1);
      camera.position.set(m0[0] - fx * hd, HOME_CAM.lookY + Math.sin(HOME_CAM.pitch) * HOME_CAM.dist, m0[2] - fz * hd); camera.lookAt(m0[0] + fx * 0.6, HOME_CAM.lookY, m0[2] + fz * 0.6);
      const tall = document.documentElement.classList.contains('quiet-m') && innerHeight > innerWidth; camera.fov = tall ? 74 : 55; camera.aspect = tall ? 9 / 16 : 16 / 9; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      if (veiled) { coverK = 1; garage.visible = false; } tickRoof(0); fadeWalls([camera.position.x, camera.position.z], [m0[0], m0[2]], true, 1);
      const spots = pickSpots({ items: deco.items, cats: cats.ids().map((id) => cats.pos(id)).filter(Boolean), me: m0, camera, inside: (x, z) => homeRules.ok(x, z) });
      return takeShot({ ren, scene, camera, draw: () => drawScene(now, 0), spots, me: m0, tall });
    } finally {
      put(was.p.toArray(), was.yaw); g.visible = was.vis; mark.visible = was.mark; if (st.op !== 1) me.setOpacity(st.op ?? 1, 1);
      camera.position.copy(was.cp); camera.quaternion.copy(was.cq); camera.fov = was.fov; camera.aspect = was.asp; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const fpE = ease(clampN(cam.fpK, 0, 1)); tickRoof(fpE); fadeWalls([was.cp.x, was.cp.z], [st.x, st.z], cam.fpK < 0.5, 1); coverK = was.ck; garage.visible = was.gar; keepSh.force(); drawScene(now, 0);
    }
  }
  let held = false; // 🎁 start(true) ~ warm() 끝: 그리기를 쉼
  // 📱 휴대폰 꾸미기: 판이 가린 만큼(오른쪽 r · 아래 b, px) 그림을 옆·위로 밀어 보임 (plazaHome.js)
  const ins = { r: 0, b: 0, R: 0, B: 0, k: '' };
  function inset() {
    if (!ins.k && !ins.R && !ins.B) return;
    for (const [n, w] of [['r', ins.R], ['b', ins.B]]) ins[n] = Math.abs(w - ins[n]) < 1 ? w : ins[n] + (w - ins[n]) * 0.2;
    const w = canvas.clientWidth, h = canvas.clientHeight, k = ins.r || ins.b ? [w, h, ins.r.toFixed(1), ins.b.toFixed(1)].join() : '';
    if (k === ins.k) return; ins.k = k;
    if (k) camera.setViewOffset(w, h, ins.r / 2, ins.b / 2, w, h); else camera.clearViewOffset();
  }
  function fit() {
    const w = canvas.clientWidth | 0, h = canvas.clientHeight | 0;
    if (w && h && (canvas.width !== Math.round(w * ren.getPixelRatio()) || canvas.height !== Math.round(h * ren.getPixelRatio()))) { ren.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const P = document.body.classList.contains('tt-join') ? null : probe.panel, now = performance.now() / 1000; // 관전에 붙는 동안은 경기장을 짓는 main.js 쪽을 잼
    if (P) { P.use(host); P.begin(now); probing = true; }
    try { tickAll(t); } finally { probing = false; }
    if (P) P.frame(now, held ? 'etc' : out ? 'vill' : store ? 'store' : 'home');
    if (!held && document.visibilityState === 'visible') homeGuard(now, out ? 'vill' : store ? 'store' : 'home');
  }
  const indoorFloor = () => (store ? roomFloor(store.cur?.kit?.floorId(st.x, st.z), null, st.x, st.z) : roomFloor(kit.floorId(st.x, st.z), deco.items, st.x, st.z));
  function tickAll(t) {
    if (held || document.body.classList.contains('photo-cover') || document.body.classList.contains('news-cover') || document.body.classList.contains('star-cover')) { last = 0; return; } // 📁 사진 앨범이 덮은 동안도 쉼 · 🎁 막 뒤에서 짓는 중: 안 보이는 그림을 그리지 않음 (막의 움직임이 끊기지 않게)
    fit(); inset();
    const now = t / 1000, dt = Math.min(0.05, last ? now - last : 0.016);
    sk.dt = last ? Math.min(0.3, now - last) : 0; last = now; sk.at = t;
    if (car && out) { // 🚗 운전: 느린 PC에서도 같은 빠르기로 (sk.dt)
      car.tick(sk.dt || dt, keys, now);
      if (car.on && !ptrs.size && performance.now() - camT > 900 && !car.busy) { let d = car.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (1 - Math.exp(-dt * (0.6 + 3 * car.speed))); } // 카메라가 차 뒤로 (끌어서 돌리면 잠깐 그대로)
    }
    if (pals?.mine && !ptrs.size && performance.now() - camT > 900) { let d = pals.mine.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (1 - Math.exp(-dt * (0.6 + 3 * Math.min(1, Math.max(0, pals.mine.v) / CAR.max)))); }
    if (!sled?.on && !inCar() && (!doorCut.on || doorCut.free) && !reading() && !npc?.noWalk && !folk?.talking && !resi?.noWalk) step(dt); else { st.moving = false; st.path = []; mark.visible = false; }
    furn.tick(!out && !store && !drive && !deco.editing && !doorCut.on);
    if (out) { sled?.tick(dt); if (sled?.on && snow?.rolling) snow.letGo(); snow?.tick(dt); train?.tick(dt, now); puck?.tick(dt); party?.tick(dt); npc?.tick(now, dt); folk?.tick(); clues?.tick(now); }
    if (!!sled?.on !== sat) { sat = !sat; if (sat) { cam.yaw = DOWN_YAW + 0.22; cam.pitch = cam.fp ? 0 : 0.3; if (!cam.fp) cam.dist = Math.min(cam.dist, 6.5); } } // 🛷 앉으면 내려가는 쪽을 봄 (끌어서 돌리기는 그대로)
    resi?.tick(now, dt);
    lookNear();
    if (car?.on) out.y = car.y; else if (sled?.on) out.y = sled.me.y; else if (out) out.y += (walkY(st.x, st.z) - out.y) * (1 - Math.exp(-dt * 14));
    let by = out ? out.y : 0; // 발밑 높이 (집 안 = 0)
    outArena?.tick?.(now, dt, null, null);
    // 캐릭터
    const g = me.group;
    g.position.set(st.x, by + (out ? 0 : 0.05), st.z); g.rotation.y = st.yaw; blob.position.y = by + (out ? 0.03 : 0.06); mark.position.y = out ? walkY(mark.position.x, mark.position.z) + 0.05 : 0.07;
    blob.position.x = st.x; blob.position.z = st.z; blob.visible = g.visible && !sled?.on && !inCar();
    const skating = !!(out && sk.on && !sled?.on), walkK = st.moving && !skating ? 1 : 0;
    const onFoot = !sled?.on && !inCar(); // 👟 발소리·바람·물결·⛸️
    villageField(st.x, st.z, onFoot && (walkK || skating) ? st.phase : null, out ? null : indoorFloor, skating && onFoot ? { sp: Math.hypot(...sk.v), push: sk.push, kick: sk.kick || 0, back: !!skDir && skDir[0] * sk.v[0] + skDir[1] * sk.v[1] < -0.5 * Math.hypot(...sk.v) } : null);
    meBlades.visible = skating;
    me.body.position.y = walkK * Math.abs(Math.sin(st.phase)) * (running() ? 0.1 : 0.07) + Math.sin(now * 2.2) * 0.006 + (skating ? LIFT : 0);
    me.body.rotation.x += ((sled?.on ? sled.me.lean : skating ? (st.moving ? -0.24 : -0.08) : st.moving ? (snow?.rolling ? -0.3 : running() ? -0.22 : -0.13) : 0) - me.body.rotation.x) * (1 - Math.exp(-dt * 10));
    if (skating) me.body.rotation.z += (Math.sin(st.phase) * (sk.push ? 0.14 : 0.05) - me.body.rotation.z) * (1 - Math.exp(-dt * 10)); // ⛸️ 좌우로 밀며 기울기
    else me.body.rotation.z = walkK * Math.sin(st.phase) * 0.05;
    me.hands?.sway(now, skating ? (sk.push ? 0.6 : 0.15) : walkK, st.phase);
    tickCarry(me, { emo: !!st.emo || !!(skating && train?.on), now, walk: walkK, phase: st.phase }); // ✋ 평소 손에 드는 것
    if (skating && train?.on) holdFront(me.hands);
    if (skating && st.moving && Math.hypot(...sk.v) > 0.6) trails?.put('me', st.x, st.z, st.head, st.phase, now); else trails?.lift('me');
    if (car?.on) car.sit(cam.fpK > 0.5, deepIn());
    me.tickOutfit(now, dt);
    party?.body(o.myId?.() || 'me', me, meBlades, !st.emo, dt);
    furn.pose(now, dt);
    tickFigSay(meF, dt, canSay('me', meF), !!furn.on);
    if (st.emo) { if (st.moving) stopEmote(meF); else tickEmote(meF, now, playEmoteSfx); }
    play.tick(now, !out && !store && !drive && !deco.editing && !doorCut.on);
    // 다른 사람: 받은 길을 시각으로 따라 걷고, 어긋난 만큼(ox, oz)은 몸을 안 돌리고 천천히 없앰
    for (const [id, f] of others) { // f.out = 🏘️ 마을 바깥에 있는 사람 (마을 장면) · 지금 안 보이는 쪽은 쉼
      if (f.sayS?.on && !canSay(id, f)) tickFigSay(f, dt, false);
      if (f.out !== !!out || !!f.shop !== !!store) continue; // f.shop = 🛋️ 가구점 안 사람
      if (f.fresh) f.wait += dt; // 첫 자리 소식이 올 때까지 숨김 (1.5초 안 오면 문 앞에 보임, 그래도 첫 소식이 오면 바로 그 자리로)
      const rides = f.out && sled?.riding(id), tr = f.out && !rides ? train?.of(id) : null; // 🚂 tr = 앞사람을 따라가는 중
      if (f.sk && rides) f.sk = null;
      if (rides) offCar(id, f);
      if (f.out && pals?.riding(id.slice(2))) { // 👥 친구 차에 탄 사람: 자리는 아래 pals.tick이
        f.moving = false; f.walk = f.sk = null; f.blob.visible = false; if (f.blades) f.blades.visible = false; trails?.lift(id); f.c.hands?.sway(now, 0, 0); f.c.tickOutfit(now, dt); if (f.bub.visible && now - f.bubT > 3) f.bub.visible = false;
        continue;
      }
      const R = f.out && fleet?.of(id);
      if (R) { // 🚗 운전 중: 받은 키·갈 길로 똑같이 굴림 (carLink.js)
        const G = f.c.group; [f.x, f.z] = R.tick(dt, now, performance.now()); f.tx = f.x; f.tz = f.z; f.ty = f.yaw = R.yaw; f.y = R.y; f.ox = f.oz = 0; f.moving = false;
        f.blob.visible = false; if (f.blades) f.blades.visible = false; trails?.lift(id); f.c.hands?.sway(now, 0, 0); G.visible = R.sit(dt) && Math.hypot(f.x - st.x, f.z - st.z) < 90; f.c.tickOutfit(now, dt); if (f.bub.visible && now - f.bubT > 3) f.bub.visible = false;
        continue;
      }
      if (f.sk) { // ⛸️ 받은 속도·미는 쪽으로 똑같이 굴림 (skateLink.js) — 얼음 밖으로 나가면 다음 소식까지 걷기
        const b = f.sk, t1 = performance.now(); lostPush(b, t1);
        const gone = rollBody(b, (t1 - b.at) / 1000, rules.ok); b.at = t1;
        f.tx = b.x; f.tz = b.z; f.ty = b.yaw;
        if (gone) { f.sk = null; const rest = b.path.length ? b.path : b.dir ? [[b.x + b.dir[0] * 3, b.z + b.dir[1] * 3]] : []; if (rest.length) f.walk = { pts: [[b.x, b.z], ...rest], t: t1 }; }
      }
      const q = f.walk ? alongPath(f.walk.pts, wayLen(f)) : null, fRun = !!q && !!f.walk.run && f.out;
      if (q) { f.tx = q.x; f.tz = q.z; if (q.done) f.walk = null; }
      const sv = tr ? tr.v : f.sk ? Math.hypot(...f.sk.v) : 0;
      f.moving = !!f.walk || sv > 0.15;
      const o = Math.exp(-dt * 5); f.ox *= o; f.oz *= o;
      f.x = f.tx + f.ox; f.z = f.tz + f.oz;
      if (tr) f.phase = tr.phase; else if (f.sk) { if (f.sk.push) f.phase += dt * (2.2 + sv * 0.35); } else if (f.moving) f.phase += dt * 11 * (fRun ? RUN : 1);
      let a = (q ? q.yaw : f.ty) - f.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); f.yaw += a * (1 - Math.exp(-dt * (tr ? 9 : f.sk ? 7 : f.moving ? 12 : 8)));
      f.c.group.visible = f.blob.visible = f.out ? !f.fresh && Math.hypot(f.x - st.x, f.z - st.z) < 90 : f.shop ? !f.fresh && floorOf(f) === store.at : !f.away && (!f.fresh || f.wait > 1.5);
      if (f.out && !rides) { const y = walkY(f.x, f.z); f.y = f.y == null ? y : f.y + (y - f.y) * (1 - Math.exp(-dt * 14)); f.blob.position.y = f.y + 0.03; } else if (rides) f.blob.visible = false;
      const fIce = f.out && !rides && onIce(f.x, f.z), G = f.c.group, k = f.moving && !fIce ? 1 : 0, ph = f.sk || tr ? f.phase : f.phase * 0.3, push = tr ? tr.push : f.sk ? f.sk.push : f.moving; // ⛸️ 얼음 위 친구도 날·기울기·날 자국 (소식 0건)
      (f.blades ||= addBlades(G)).visible = fIce;
      const gx = f.shop ? f.x - store.at * store.floorDx : f.x; if (f.shop && !f.met && !f.fresh) { f.met = true; if (floorOf(f) === 0 && store.at === 0) store.palIn(now); }
      G.position.set(gx, f.out ? f.y : 0.05, f.z); G.rotation.y = f.yaw;
      if (f.hop && hopOut(f.hop, f.c, dt)) f.hop = null; // 🚗 방금 차에서 내림
      f.blob.position.x = gx; f.blob.position.z = f.z;
      f.c.body.position.y = k * Math.abs(Math.sin(f.phase)) * (fRun ? 0.1 : 0.07) + Math.sin(now * 2.2 + f.x) * 0.006 + (fIce ? LIFT : 0);
      f.c.body.rotation.x += ((rides ? f.lean || 0 : fIce ? (f.moving ? -0.24 : -0.08) : f.moving ? (f.out && snow?.rolls(id) ? -0.3 : fRun ? -0.22 : -0.13) : 0) - f.c.body.rotation.x) * (1 - Math.exp(-dt * 10));
      if (fIce) f.c.body.rotation.z += ((f.moving ? Math.sin(ph) * (push ? 0.14 : 0.05) : 0) - f.c.body.rotation.z) * (1 - Math.exp(-dt * 10));
      else f.c.body.rotation.z = k * Math.sin(f.phase) * 0.05;
      f.c.hands?.sway(now, fIce ? (push ? 0.6 : 0.15) : k, fIce ? ph : f.phase); tickCarry(f.c, { emo: !!f.emo || !!tr, now, walk: k, phase: f.phase }); if (tr) holdFront(f.c.hands);
      if (fIce && f.moving) trails?.put(id, f.x, f.z, tr ? tr.head : sv ? Math.atan2(-f.sk.v[0], -f.sk.v[1]) : f.yaw, ph, now); else if (f.out) trails?.lift(id);
      f.c.tickOutfit(now, dt);
      party?.body(id.slice(2), f.c, f.blades, !f.emo, dt);
      if (!f.out && !f.shop) furn.posePal(id, f, now, dt); // 🪑 앉은 친구
      tickFigSay(f, dt, canSay(id, f), !!furn.palOn(id));
      if (f.emo) { if (f.moving) stopEmote(f); else tickEmote(f, now, playEmoteSfx); }
      if (f.bub.visible && now - f.bubT > 3) f.bub.visible = false;
    }
    if (out) { if (left.size) leftCars(); fleet?.tick(dt, now, st, village.sky.kind); pals?.tick(dt); if (pals?.mine) by = out.y = pals.mine.y; fight?.tick(); autos.tick(dt, now, { me: [st.x, st.z], near: autoNear(), hush: !!car?.mist, sky: village.sky.kind }); }
    o.photo?.frame(meF, others); // 📱 손에 든 폰
    if (meBub.bub.visible && now - meBub.bubT > 3) meBub.bub.visible = false;
    cats.tick(now, dt, out || store ? FAR : st);
    const cutting = doorCut.here(out ? village.scene : store ? store.scene : scene);
    if (cutting) { doorCut.pose(sk.dt || dt, st, me, blob, walkY); for (const f of others.values()) doorCut.clear(f.c.group, f.blob); } // 🎬
    if (mark.visible) mark.scale.setScalar(1 + Math.sin(now * 6) * 0.12);
    deco.tick(now); lit.tick(now, dt, deco.editing);
    // 1인칭에서 가만히 서 있으면 몸이 시선을 따라감
    if (cam.fp && !st.moving && !furn.on) { let d = cam.yaw - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * (1 - Math.exp(-dt * 10)); }
    cam.fpK += ((cam.fp ? 1 : 0) - cam.fpK) * (1 - Math.exp(-dt * 8));
    const fpE = ease(clampN(cam.fpK, 0, 1));
    g.visible = cam.fpK < 0.72;
    const op = cam.fpK > 0.02 ? Math.max(0.05, 1 - (cam.fpK - 0.02) / 0.7) : 1;
    if (Math.abs(op - (st.op ?? 1)) > 0.01 || (op === 1 && st.op !== 1)) { st.op = op; me.setOpacity(op, 1); }
    // 카메라
    const F = focus && cam.fpK < 0.05 ? focus : null; // 🚗 차고 보기 (1인칭 아닐 때만)
    const S = shot?.m === 'self' ? shot : null; // 🤳 셀카: 내가 보는 쪽 앞에서 나를 봄 (광장 photoFocus와 같은 거리·높이)
    const U = !F && !out && !store ? furn.view() : null; if (U) by += U.dy; // 🪑 앉거나 누운 자리를 봄
    const ox = F ? F.x : U ? U.x : st.x, oz = F ? F.z : U ? U.z : st.z, dist = F ? F.dist : S ? 1.8 + (cam.dist - HOME_CAM.minDist) * 0.3 : cam.dist;
    const cy = F ? F.yaw : S ? st.yaw + cam.yaw - S.yaw0 + Math.PI : cam.yaw, fx = -Math.sin(cy), fz = -Math.cos(cy);
    const pitch = S ? clampN(cam.pitch - 0.12, -0.05, 0.9) : F ? F.pitch : cam.fpK > 0.5 ? cam.pitch : Math.max(HOME_CAM.minPitch, cam.pitch);
    const hd = S && !out && !store ? selfDist(ox, oz, fx, fz, Math.cos(pitch) * dist) : Math.cos(pitch) * dist;
    let px = ox - fx * hd, pz = oz - fz * hd, py = by + HOME_CAM.lookY + Math.sin(pitch) * dist;
    if (out) { // 카메라가 건물 속·땅 밑으로 안 들어가게: 나에게서 뒤로 가며 처음 막히는 곳까지만
      const ty = by + HOME_CAM.lookY; let q = 1;
      for (let s = 0.6; s < dist; s += 0.4) { const f = s / dist, x = ox + (px - ox) * f, z = oz + (pz - oz) * f, y = ty + (py - ty) * f, b = rules.boxAt(x, z, 0.25); if ((b?.lot || b?.shop) && y < walkY(x, z) + (b.shop ? b.h : 4.2)) { q = Math.max(0.12, f - 0.4 / dist); break; } }
      px = ox + (px - ox) * q; pz = oz + (pz - oz) * q; py = Math.max(ty + (py - ty) * q, walkY(px, pz) + 0.45);
    }
    const ahead = S ? 0 : 0.6; let lx = ox + fx * ahead, ly = by + HOME_CAM.lookY, lz = oz + fz * ahead;
    if (car?.on) { const h = car.shot(); if (h && cam.fpK < 0.5) { [px, py, pz] = h.eye; [lx, ly, lz] = h.look; } } // 🚗 차고에서 나오고 넣을 때 = 길 건너에서 봄
    const E = car?.on ? car.eye : pals?.mine?.eye || null, ex = E ? E.x : U ? U.ex : st.x, ez = E ? E.z : U ? U.ez : st.z, eyeY = E ? E.y : U ? U.ey : by + HOME_CAM.fpEyeY + (st.moving ? Math.abs(Math.sin(st.phase)) * 0.03 : 0); // 1인칭 눈 자리 (운전 중 = 운전석)
    const fpP = clampN(cam.pitch, HOME_CAM.fpMinPitch, HOME_CAM.fpMaxPitch);
    px += (ex - px) * fpE; py += (eyeY - py) * fpE; pz += (ez - pz) * fpE;
    lx += (ex + fx * Math.cos(fpP) * 8 - lx) * fpE; ly += (eyeY - Math.sin(fpP) * 8 - ly) * fpE; lz += (ez + fz * Math.cos(fpP) * 8 - lz) * fpE;
    const k = cam.init ? 1 - Math.exp(-dt * (F ? 4 : cam.fpK > 0.8 ? (inCar() ? (deepIn() ? 1e6 : 60) : 24) : car?.busy ? 3.5 : 10)) : 1; // 차고 보기는 천천히 날아감
    cam.pos.lerp(tv.set(px, py, pz), k); cam.look.lerp(tv.set(lx, ly, lz), k); cam.init = true;
    camera.position.copy(cam.pos); camera.lookAt(cam.look);
    { const a = fpE > 0.5 ? car?.on ? car.roll : pals?.mine?.roll || 0 : 0; if (a) camera.quaternion.premultiply(rollQ.setFromAxisAngle(tv.set(Math.sin(car?.on ? car.yaw : pals.mine.yaw), 0, Math.cos(car?.on ? car.yaw : pals.mine.yaw)), a)); } // 🛹 1인칭: 차와 같이 한 바퀴
    const dv = drive?.tick(dt, cam.pos, cam.look); // 🚗 도착 장면: 차 따라가는 카메라 → 끝에 평소 카메라로
    if (dv) { camera.position.copy(dv.pos); camera.lookAt(dv.look); g.visible = false; blob.visible = false; }
    else if (drive) { drive = null; skipBtn?.remove(); skipBtn = null; }
    const baseFov = Math.min(80, Math.max(55, (2 * Math.atan(Math.tan(0.4) / camera.aspect) * 180) / Math.PI));
    const fov = baseFov + (Math.max(baseFov, HOME_CAM.fpFov) - baseFov) * fpE;
    const fv = fov + (sled?.on ? (sledK += (sled.speed() - sledK) * (1 - Math.exp(-dt * 4))) : inCar() ? (sledK += ((car?.on ? car.speed : Math.min(CAR.boost, Math.abs(pals.mine?.v || 0) / CAR.max)) * 0.8 - sledK) * (1 - Math.exp(-dt * 4))) : (sledK = 0)) * 12; // 🛷🚗 빠를수록 넓게
    // 가까운 끝: 마을에선 멀게 → 먼 곳의 얇은 것(길 흰 줄·지붕 창)이 안 깜빡임 (0.08이면 먼 거리를 못 가림)
    const zk = shot ? shot.k : zoomK, fz1 = zk > 1.001 ? (2 * Math.atan(Math.tan((fv * Math.PI) / 360) / zk) * 180) / Math.PI : fv; // 📸 망원 줌 · ❄️ 눈덩이 모으는 동안 당겨 봄
    const nr = out ? (cam.fpK > 0.02 ? 0.12 : 0.3) : 0.08;
    if (Math.abs(camera.fov - fz1) > 0.01 || camera.near !== nr) { camera.fov = fz1; camera.near = nr; camera.updateProjectionMatrix(); }
    if (out) { npc?.cam(camera, dt); folk?.cam(camera, dt); } else resi?.cam(camera, dt); // 🧭 숨은 단골과 이야기
    if (cutting) doorCut.cam(cam.look, cam.fpK > 0.5); // 🎬 문 지나는 동안
    for (const m of leaf) m.visible = !doorCut.here(scene);
    shopDoor.tick(dt); if (bye && !(out ? bye.out(now, dt, st, camera, byeDoor) : byeEnd())) bye = null;
    if (out) { shelter?.tick(camera); if (seatTo != null && !st.path.length) { const q = PARK_SEATS[seatTo]; if (Math.hypot(st.x - q[0], st.z - q[1]) < 0.5) { if (!st.moving && !cam.fp) { let d = faceTable(st.x, st.z) - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * (1 - Math.exp(-dt * 8)); if (seatCam > 0) { seatCam -= dt; let c = faceTable(st.x, st.z) - cam.yaw; c = Math.atan2(Math.sin(c), Math.cos(c)); cam.yaw += c * (1 - Math.exp(-dt * 5)); } } } else if (!st.moving) seatTo = null; }
      car?.cine(camera); trails?.tick(now); village.tick(now, dt, st, clubNear(), canvas.height, party?.n || 0); if (fixAt) { camera.position.set(...fixAt[1]); camera.lookAt(...fixAt[2]); camera.fov = fixAt[3]; camera.updateProjectionMatrix(); } drawScene(now); o.onDrawn?.(); return; } // 🚶 마을에 나가 있음 = 집 안은 안 그림 (벽 흐리기·마법 창 등 건너뜀)
    if (store) { store.tick(now, dt, st, cutting ? camera.position : cam.pos, fpE, near, camera); store.hideDoor(doorCut.here(store.scene)); drawScene(now); o.onDrawn?.(); return; } // 🛋️ 가구점 안 = 집은 안 그림
    selfRoof += ((S && cam.pos.y < WALL_H - 0.35 ? 1 : 0) - selfRoof) * (1 - Math.exp(-dt * 8)); if (selfRoof < 0.005) selfRoof = 0; else if (selfRoof > 0.995) selfRoof = 1;
    tickRoof(dv ? Math.max(fpE, 1 - dv.b) : Math.max(fpE, selfRoof)); // 도착 장면 동안은 지붕 보임 (밖에서 보는 집)
    // 가리는 벽 흐리게 (1인칭이면 다 보이게 — 벽이 바로 앞에 있으니)
    const eye = cutting ? camera.position : cam.pos, cp = [eye.x, eye.z], mp = [ox, oz], snap1 = doorCut.on && !cutting; // snap1 = 🎬 빛에 덮인 동안은 한 번에
    fadeWalls(cp, mp, cam.fpK < 0.5 && !(dv && dv.b < 0.5), snap1 ? 1 : 1 - Math.exp(-dt * 10));
    if (veiled) {
      const want = focus && !cam.fp ? 0 : roofK > 0.97 ? 0 : 1; // 1인칭·셀카 = 지붕이 다 덮인 뒤 걷힘 · 🚗 차고 탭 = 마을 속 차고
      coverK = coverK < 0 || snap1 || Math.abs(want - coverK) < 0.01 ? want : coverK + (want - coverK) * (1 - Math.exp(-dt * 8));
      garage.visible = !!focus || (garage.visible && coverK < 0.5 && !cam.fp); // 🚗 차고는 차고 탭에서만
      const cutIn = doorCut.here(scene) && !!door;
      if (cutIn && !doorMk) { doorMk = new THREE.Mesh(new THREE.PlaneGeometry(door.w, 2.1), markMat(2)); doorMk.position.set(door.x, 1.05, door.z); doorMk.rotation.y = homeRot; marks.add(doorMk); }
      if (doorMk) doorMk.visible = cutIn && (camera.position.x - door.x) * door.nx + (camera.position.z - door.z) * door.nz < 0;
      village?.tick(now, dt);
    }
    drawScene(now, dt);
    o.onDrawn?.();
  }
  return {
    inset(r, b, now = false) { ins.R = r; ins.B = b; if (now) { ins.r = r; ins.b = b; inset(); } },
    start(hold = false) { if (on) return; on = true; held = hold; last = 0; if (hold) fit(); raf = requestAnimationFrame(frame); },
    // 🔑 들어가기 화면(plazaHome.js): 마을·바깥 배경을 다 지었나 → 그림 준비(셰이더)·첫 화면 몇 장까지 (막 뒤에서)
    loaded: () => Promise.race([Promise.allSettled(pending), new Promise((r) => setTimeout(r, 9000))]),
    //  밖(마을)에 나가 있을 거면 goOut()을 먼저 부르고 warm() → 차·놀이 도구까지 같이 준비됨
    async warm() {
      try {
        const list = [];
        if (winter && village) { if (!out) { village.cam.projectionMatrix.copy(camera.projectionMatrix); village.cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); } list.push({ scene: village.scene, cam: out ? camera : village.cam }); }
        if (!o.land?.walk) { list.push({ scene, cam: camera }); if (win.scene) list.push({ scene: win.scene, cam: camera }); } // 집 없이 마을만이면 집은 안 봄
        await warmScenes(ren, list, () => !disposed);
      } catch (e) { console.warn('[내 집] 그림 준비', e); }
      held = false;
      for (let i = 0; i < 3 && !disposed; i++) await nextFrame();
    },
    entryShot,
    stop() { on = false; village?.club?.hush(); villageFieldOff(); cancelAnimationFrame(raf); keys.clear(); fight?.cancel(); ptrs.clear(); },
    setFP,
    isFP: () => cam.fp,
    deco,
    dispose() {
      this.stop(); offStep(); doorCut.dispose(); shopDoor.dispose();
      car?.dispose(); car = null; sled?.leave(); goIn(); if (store) { store = null; moveMe(scene); } shopM?.dispose(); shopM = null; photo.end(); o.photo?.end(); // 나(옷·모자 재질은 광장과 같이 씀)를 마을 장면에서 빼 놓고 치움
      disposed = true; resi?.dispose();
      skipBtn?.remove(); drive?.dispose(); win.job++; clearWin();
      trails?.dispose(); trails = null; puck?.dispose(); puck = null; train?.dispose(); train = party = null; pals?.dispose(); pals = null;
      folk?.drop(); folk = null; if (winter) village?.dispose();
      deco.dispose();
      for (const id of [...others.keys()]) dropOther(id);
      furn.dispose(); play.dispose(); lit.dispose(); cats.dispose();
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel); canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onMenu); // 하나라도 남으면 치운 그림판 → 집·마을 전체가 메모리에 남음 (optimization.md 14번)
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp); removeEventListener('blur', onBlur); removeEventListener('keydown', onShift); removeEventListener('keyup', onShift);
      // 집만 정리 (캐릭터 모양·옷 재질은 광장 사람들과 같이 쓰는 것이라 그대로 — 이 렌더러가 없어지면 여기 몫은 같이 사라짐)
      kit.root.traverse((m) => {
        m.geometry?.dispose?.();
        // 만화 재질(toon)은 homeBuild가 모아 두고 광장 건물도 같이 씀 → 지우지 않음 (벽마다 복사한 것만 지움)
        for (const mt of [].concat(m.material || [])) if (!mt.isMeshToonMaterial) { mt.map?.dispose(); mt.dispose?.(); }
      });
      for (const mt of own) mt.dispose();
      own.clear();
      me.group.removeFromParent();
      for (const q of [marks, veil]) q.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
      for (const m of [ground, mark, blob]) { m.geometry.dispose(); m.material.dispose(); }
      ren.dispose();
      ren.forceContextLoss?.();
    },
    setDeco,
    // 🚪 5단계: 주인이 꾸미기를 바꿨을 때(손님 화면) — 가구·벽지·바닥·차 한 번에
    applyHome(h) { deco.setLayout(h.layout || []); rewalk(); setDeco(h.deco || []); o.carLk = h.lk || 0; setGarageCar(garage, h.car || 'roadster', carLk(h.car), ren); setWin(h.win || null, h.wyaw || 0); },
    // 같은 집 사람들 [{ id, nick, look, title, guest }] — 없어진 사람은 치우고, 새 사람은 문 앞에서 시작
    //  vill = 🏘️ 마을 바깥 사람들 (others에는 'v:' + id로)
    setPeople(list, vill = false) {
      if (vill && !out && !store) return;
      const shop = vill && !out, keep = new Set(), home = shop ? store.scene : vill ? village.scene : scene; // shop = 🛋️ 가구점 안
      for (const p0 of list) {
        const p = vill ? { ...p0, id: 'v:' + p0.id } : p0;
        keep.add(p.id);
        const key = JSON.stringify([p.nick, p.look, p.title, p.guest]);
        let f = others.get(p.id);
        if (!f) {
          const c = makeCharacter('#e0333c');
          c.setHold(true);
          const b = new THREE.Mesh(blobG, blobM); b.rotation.x = -Math.PI / 2; b.position.y = 0.06;
          home.add(c.group); home.add(b); c.group.visible = b.visible = false;
          f = { out: vill && !shop, shop, c, blob: b, x: spawn[0], z: spawn[1], yaw: 0, tx: spawn[0], tz: spawn[1], ty: 0, ox: 0, oz: 0, walk: null, fresh: true, wait: 0, phase: 0, moving: false, emo: null, key: '', bub: newBub(c.group), bubT: -9 };
          others.set(p.id, f);
        }
        f.nick = p.nick || '';
        if (f.key !== key) { f.key = key; applyLook(f.c, p.look || {}); f.c.setTag(p.nick || '', false, p.title || '', !!p.guest); fleet?.of(p.id)?.reseat(); if (vill && !shop) pals?.reseat(p0.id); }
      }
      for (const id of [...others.keys()]) if (!keep.has(id) && (others.get(id).out || others.get(id).shop) === vill) dropOther(id);
    },
    isFresh: (id) => !!others.get(id)?.fresh, // 아직 자리를 모르는 사람
    // 마을 사람 모두(나 포함)의 지금 자리·갈 길 (새로 온 사람에게 한 번에, villageLink.js)
    whereAll(myId) {
      if (!out && !store) return null;
      const cm = (v) => Math.round(v * 100), pt = ([x, z]) => [cm(x), cm(z)], row = (i, x, z, yaw, rest, run) => (rest?.length ? { i, s: [cm(x), cm(z)], p: rest.slice(0, 40).map(pt), ...(run ? { u: 1 } : {}) } : { i, x: cm(x), z: cm(z), y: Math.round(yaw * 100) / 100 });
      const w = car?.wire(), l = [w ? { i: myId, r: packCar(w) } : sk.on && !train?.on ? { i: myId, g: packSkate(this.walkInfo().skate) } : row(myId, st.x + flDx(), st.z, st.yaw, st.path.map(([x, z]) => [x + flDx(), z]), running())];
      for (const [id, f] of others) if ((f.out || f.shop) && !f.fresh) { const R = fleet?.of(id), q = fleet?.standing(id), e = R ? { i: id.slice(2), r: packCar({ ...R.b, id: R.id }) } : f.sk ? { i: id.slice(2), g: packSkate(f.sk) } : row(id.slice(2), f.tx, f.tz, f.ty, f.walk ? restPath(f.walk.pts, wayLen(f)) : null, f.walk?.run); if (q) e.q = packStand(q); l.push(e); }
      const q = car?.standing(); if (q) l[0].q = packStand(q);
      return l;
    },
    moveOther(id, x, z, yaw) { const f = others.get(id); if (!f) return; offCar(id, f); f.away = false; f.walk = f.sk = null; shift(f, x, z); if (Number.isFinite(yaw)) { f.ty = yaw; if (f.fresh) f.yaw = yaw; } f.fresh = false; },
    // ⛸️ 얼음 위 다른 사람: 받은 몸을 늦은 만큼(age ms) 앞으로 감고, 화면과의 차이는 shift가 살살 없앰
    skateOther(id, b, age) {
      const f = others.get(id);
      if (!f || !out) return;
      offCar(id, f); f.away = false; f.walk = null;
      rollBody(b, age / 1000, rules.ok); b.at = b.heard = performance.now(); f.sk = b;
      shift(f, b.x, b.z, 7); f.ty = b.yaw; if (f.fresh) f.yaw = b.yaw;
      f.fresh = false;
    },
    // 🚗 운전하는 다른 사람: b = carLink.js cleanCar
    carOther(id, b, age) {
      const f = others.get(id); if (!f || !out || sled?.riding(id)) return;
      const seen = !f.fresh && !f.away && f.c.group.visible; if (f.hop) { f.c.group.scale.setScalar(1); f.hop = null; }
      f.away = f.fresh = false; f.walk = f.sk = null; stopEmote(f); left.delete(id); (fleet ||= createFleet(village.scene, ren)).drive(id, f.c, b, age, seen);
    },
    standOther(id, p) { const f = others.get(id); if (!f || !out || (!p && !fleet)) return; left.delete(id); const h = (fleet ||= createFleet(village.scene, ren)).stand(id, p); if (h) f.hop = h; }, // 길가에 세우고 내림 (p 없음 = 치움)
    carHit(id, m) { // 💥 id가 모는 차에 누가 치임 (운전자 화면이 정함)
      const h = cleanHit(m), R = out && fleet?.of('v:' + id), me1 = h?.id === (o.myId?.() || 'me'), f = me1 ? st : h && others.get('v:' + h.id); if (!R || !f || h.id === id) return;
      if (me1 ? sled?.on || inCar() : !onFoot('v:' + h.id, f)) return;
      if (Math.hypot(f.x - R.b.x, f.z - R.b.z) > HIT.far || !bumper.take(h.id, performance.now())) return;
      if (struck(h.id, h) && me1) o.onCar?.say(`💥 쿵! ${others.get('v:' + id).nick || '친구'}님 차에 부딪혔어요`);
    },
    hornOther(id) { const f = others.get(id); if (f && out && fleet?.of(id)) { const v = hornVol(Math.hypot(f.x - st.x, f.z - st.z)); if (v > 0.02) playCarHorn(v); } }, // 📣 가까울수록 크게
    jumpOther(id, d) { const f = others.get(id), R = f && out && fleet?.of(id); if (!R || !R.jump(d)) return; const v = hornVol(Math.hypot(R.b.x - st.x, R.b.z - st.z)); if (v > 0.02) playCarJump(v); }, // 🛹
    iceOk: (x, z) => rules.ok(x, z), nickOf: (id) => others.get(id)?.nick || '친구',
    // 🚶 다른 사람이 걸어갈 길을 받음 (homeWalk.js): 받은 때부터 s → pts를 같은 빠르기로 (소식이 늦은 만큼 계속 조금 뒤에서 → 멈출 때 지나치지 않음)
    walkOther(id, s, pts, run = false) { // run = 🏃 달리는 중
      const f = others.get(id);
      if (!f) return;
      offCar(id, f); f.away = false; f.sk = null; furn.walked(id);
      f.walk = { pts: [s, ...pts], t: performance.now(), run };
      shift(f, s[0], s[1]);
      const e = alongPath(f.walk.pts, Infinity);
      f.ty = e.yaw; if (f.fresh) f.yaw = alongPath(f.walk.pts, 0).yaw;
      f.fresh = false;
    },
    useOther(id, m) { const f = others.get(id); if (f && !f.out && !f.shop) furn.other(id, f, m); }, // 🪑 친구가 앉거나 일어남
    awayOther(id) { const f = others.get(id); if (f) { offCar(id, f); furn.forget(id); play.forget(id); f.away = f.fresh = true; } }, // 🚶 마을에 나감 → 숨김 (돌아오면 자리 소식이 와서 다시 보임)
    playOther(id, m) { const f = others.get(id); if (f && !f.out && !f.shop) { if (m.a === 'mug' && m.f) stopEmote(f); play.other(id, f.c, m); } }, // 🧸 친구가 잔을 듦·스노볼을 흔듦
    play: () => play,
    // 👕 옷장: 내가 화면 쪽으로 돌아서고 가까이서 봄 (끄면 원래 카메라로) · wear = 옷 갈아입기
    dress(v) {
      if (!v === !dressing) return;
      if (v) { furn.stand(true); play.down(); setFP(false); keys.clear(); st.path = []; mark.visible = false; dressing = { yaw: cam.yaw, dist: cam.dist, pitch: cam.pitch }; st.yaw = cam.yaw + Math.PI; cam.dist = 2.9; cam.pitch = 0.2; }
      else { stopEmote(meF); cam.yaw = dressing.yaw; cam.dist = dressing.dist; cam.pitch = dressing.pitch; dressing = null; }
    },
    wear(look) { o.look = look; stopEmote(meF); applyLook(me, look); },
    // 내 걷기를 알릴 때 쓰는 것 (homeWalk.js createWalkSender)
    walkInfo: () => ({ x: st.x + flDx(), z: st.z, yaw: st.yaw, moving: st.moving, run: running(), path: store && storeFl ? st.path.map(([x, z]) => [x + flDx(), z]) : st.path, pathId: st.pathId, head: st.head, ride: !!sled?.on || inCar(), car: inCar(), carried: Math.abs(pals?.mine?.v || 0) > STILL, wire: car?.wire() || null, stand: car?.standing() || null, train: !!train?.on, dance: !!party?.on, skate: out && sk.on && !sled?.on && !train?.on ? { at: sk.at, x: st.x, z: st.z, v: sk.v, dir: sk.keys ? skDir : null, path: st.path, pathId: st.pathId, yaw: st.yaw, slow: sk.slow || 0, kick: sk.kick || 0 } : null }),
    walkAhead(a, L) { const dx = -Math.sin(a), dz = -Math.cos(a); let d = 0; while (d < L && rules.ok(st.x + dx * (d + 0.1), st.z + dz * (d + 0.1))) d += 0.1; return [st.x + flDx() + dx * d, st.z + dz * d]; },
    // 😀 감정표현 (id = 'me' 이면 나) · 걷는 중이면 멈춤
    emote(id, key, sound = false) {
      const f = id === 'me' ? meF : others.get(id);
      if (id === 'me' && furn.on === 'lie') furn.stand(true); // 🛏️ 누운 채로는 못 하니 일어나서
      if (!f || (f.shop && (!store || floorOf(f) !== store.at))) return false; // 다른 층 = 안 보이고 안 들림
      if (fleet?.of(id) || (id === 'me' ? st.moving || inCar() : pals?.riding(id.slice(2)))) return false;
      if (id === 'me') play.down(); else play.forget(id); // ☕ 손을 비움
      stopEmote(f);
      f.emo = { id: key, sound, play: null, t0: performance.now() / 1000 };
      return true;
    },
    // 🐱 우리 집 고양이
    setCats: (list) => cats.set(list),
    catIds: () => cats.ids(),
    catGoal: (id, g, snap) => cats.setGoal(id, g, snap),
    catGoals: () => cats.goals(),
    catPetFx: (id, x, z) => cats.pet(id, performance.now() / 1000, x, z), // 다른 사람이 쓰다듬음 (연출만)
    petCat(id) { // 내가 쓰다듬기: 고양이 앞 0.6m까지 걸어감 → 닿으면 onPet
      const q = cats.pos(id);
      if (!q) return;
      if (q.y > 0.1 || Math.hypot(q.x - st.x, q.z - st.z) < 0.9) { if (Math.hypot(q.x - st.x, q.z - st.z) < 1.5) { cats.pet(id, performance.now() / 1000, st.x, st.z); o.onPet?.(id); return; } }
      const d = Math.hypot(st.x - q.x, st.z - q.z) || 1;
      walkTo(q.x + ((st.x - q.x) / d) * 0.6, q.z + ((st.z - q.z) / d) * 0.6, true);
      petGo = id;
    },
    // 💬 말풍선 (id = 'me' 이면 나)
    say(id, text, phrase = 0) { // phrase = 문구 번호: 몸짓도 같이
      const f = id === 'me' ? meBub : others.get(id);
      if (!f) return;
      const F = id === 'me' ? meF : f; if (phrase && canSay(id, F)) sayFig(F, phrase, (g) => ren.compileAsync?.(g, camera, host.scene));
      f.bub.draw(text); f.bub.visible = true; f.bubT = performance.now() / 1000;
    },
    // 🚶 문 열고 나가기 (village.md 15장)
    setHomes: (h) => { if (!village?.setHomes) return; village.setHomes(h); npcLots = npcOnly(h); doorLots = h.map((q) => q.lot).filter((l) => l !== village.world.myLot && village.world.fronts[l]); }, // 🏘️ 마을 문패·불빛·문 앞 단추
    palPlace: (id) => { const f = others.get('v:' + id); if (f?.shop && store && !f.fresh) return store.floors[floorOf(f)]?.name || ''; return out && f?.out && !f.fresh ? `${fleet?.of('v:' + id) ? '🚗 운전 중 · ' : ''}${placeName(f.x, f.z)}` : ''; }, // 지금 있는 곳 이름
    // 👥 마을 사람 앞(1.2m)까지 걸어가기 → 못 가면 까닭
    toPal(id) {
      const f = others.get('v:' + id);
      if (!(out && f?.out) && !(store && f?.shop) || f.fresh) return '아직 어디 있는지 몰라요 · 잠시 뒤 다시 눌러 주세요';
      if (inCar()) return '🚗 차에서 내린 뒤 갈 수 있어요';
      if (sled?.on || train?.on) return '타고 있는 것에서 내린 뒤 갈 수 있어요';
      if (f.shop && floorOf(f) !== store.at) return `${store.floors[floorOf(f)]?.name || '다른 층'}에 있어요 · 🪜 계단으로 가 보세요`;
      const fx = f.shop ? f.x - flDx() : f.x, dx = st.x - fx, dz = st.z - f.z, d = Math.hypot(dx, dz);
      if (d < 1.6) return '바로 옆에 있어요!';
      const to = [fx + (dx / d) * 1.2, f.z + (dz / d) * 1.2]; if (store) { const q = rules.nearest(...to); if (q) walkTo(...q); } else walkTo(...to);
      return st.path.length ? '' : '지금은 걸어서 갈 수 없는 곳에 있어요';
    },
    // 🏠 이웃 집 문 앞까지만 걸어가기 (들어가기·두드리기는 문 앞 단추로) → 못 가면 까닭
    toFront(lot) {
      if (!out) return '가게 밖으로 나가면 갈 수 있어요';
      if (inCar()) return '차에서 내린 뒤 갈 수 있어요';
      if (sled?.on || train?.on) return '타고 있는 것에서 내린 뒤 갈 수 있어요';
      if (near === 'd:' + lot) return '이미 그 집 앞이에요';
      walkTo(...frontOf(lot)); return st.path.length ? '' : '지금은 걸어서 갈 수 없는 곳이에요';
    },
    // 🏓 쉼터 탁구대 (31장): 자리로 걸어가기 · 판·칸 모습 + 서 있는 사람은 탁구대를 봄 · 화면에서 탁구대 자리(px)
    toSeat(i, now = false) { if (now) { const [x, z] = PARK_SEATS[i]; this.putAt([x, z], faceTable(x, z)); } else walkTo(...PARK_SEATS[i]); seatTo = i; seatCam = now ? 0 : 1.4; }, // 서면 카메라가 내 등 뒤로
    setShelter(s, ids) { shelter?.set(s); ids.forEach((id, i) => { const f = id && others.get('v:' + id); if (f?.out && !f.fresh && !f.moving && !f.walk && Math.hypot(f.x - PARK_SEATS[i][0], f.z - PARK_SEATS[i][1]) < 0.7) f.ty = faceTable(f.x, f.z); }); },
    // 👀 쉼터 관전 (31장): 지금 카메라 쪽 · 경기장에서 돌아온 자리에 서기
    tablePts: () => { camera.updateMatrixWorld(); const y = walkY(...PARK_TABLE) + 0.76; return [[-1.37, -0.76], [-1.37, 0.76], [1.37, 0.76], [1.37, -0.76]].map(([a, b]) => { const [x, z] = parkAt(a, b), v = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse); v.z = Math.min(v.z, -0.35); v.applyMatrix4(camera.projectionMatrix); return [v.x, v.y]; }); }, // 💡 쉼터 탁구대 네 귀퉁이가 화면 어디인지 (ui/plazaBubble.js 불 꺼짐)
    camYaw: () => cam.yaw,
    putAt([x, z], yaw) { const p = out && rules.nearest(x, z); if (!p) return; [st.x, st.z] = p; st.path = []; st.pathId++; st.moving = false; st.yaw = cam.yaw = yaw; out.y = walkY(...p); mark.visible = false; cam.init = false; lookNear(); },
    furn: () => furn, light: () => lit, nearAt, toDoor, atShop, toSled, sled: () => sled, snow: () => snow, npc: () => resi || npc, resident: () => resi, folk: () => folk, frontAt: (lot) => village?.world.fronts[lot] || null, puck: () => puck, train: () => train, party: () => party, fight: () => fight, car: () => car, pals: () => pals, snapCar: () => (car?.on || car?.fogged ? car.snap(ren, camera, (grab) => { drawScene(last); grab(); }) : null), driveIn() { if (!car) return false; car.ride('bridge'); cam.init = false; return true; },
    // 👥 친구 차로 같이 오고 감 (village.md 26-13의 4-2): rideIn 다리에서 운전자를 기다림 → fogIn 앉은 뒤 안개 속에서 시작 → fogGo(-1 걷힘 · 1 짙어짐)
    rideIn(id, s) { const p = rules.nearest(LANE, 81) || [st.x, st.z]; [st.x, st.z] = p; st.path = []; st.yaw = cam.yaw = 0; pals?.come(id, s); cam.init = false; },
    driverAt(id) { const f = others.get('v:' + id); return !f?.out ? 0 : f.fresh || fleet?.of('v:' + id) ? 1 : 2; },
    rideOff(id) { pals?.quit(); car?.palFog(null); const f = others.get('v:' + id), p = f?.out && !f.fresh ? rules.nearest(f.x + 1.2, f.z) : rules.nearest(LANE, 81); if (p) [st.x, st.z] = p; st.path = []; cam.init = false; return !!(f?.out && !f.fresh); },
    fogGo(way, k) { const id = pals?.driver, hc = id && fleet?.of('v:' + id)?.car; if (!hc) { car?.palWay(way); return false; } /* 그사이 내렸으면 안개만 마저 */ if (k) cam.init = false; car?.palFog(() => [hc.g, me.group, ...pals.bodies(id).filter((g) => g !== me.group)], way, k); return true; },
    goOut, goIn, doorGone, doorCome, doorEnd: () => doorCut.end(), shopFx, shopShut: () => shopDoor.close(), isOut: () => !!out, canOut, photo, goStore, storeFloor, leaveStore, prepStore, inStore: () => !!store, storeSpeed: () => store?.speed, isAway: () => !!(out || store), storeBusy: (on, id) => store?.busy(on, id), storeThanks: () => store?.thanks(performance.now() / 1000), storeSay: (t) => store?.say(t, performance.now() / 1000), storeHello: () => store?.hello(performance.now() / 1000),
    mapWalk: (q) => { const p = q || out?.front; if (!out || !p) return false; walkTo(...p); return st.path.length > 0; }, // 🗺️ 지도에서 고른 곳으로 (없으면 내 집 앞)
    myPos: () => ({ x: st.x, z: st.z, yaw: st.yaw, moving: st.moving }),
    // 📸 다른 장면(sc, cm)을 px×px 사진 한 장으로 (6-5 폴라로이드 — 이 렌더러를 빌려 씀, 새 WebGL 안 만듦)
    //  화면 왼쪽 아래 칸에 그리고 바로 그림판에 옮긴 뒤 원래 집 화면을 다시 그림 → 한 장면 사이라 깜빡임 없음
    snap(sc, cm, px) {
      const W = canvas.width, H = canvas.height, pr = ren.getPixelRatio();
      if (W < px || H < px) return null;
      const out = document.createElement('canvas'); out.width = out.height = px;
      ren.setViewport(0, 0, px / pr, px / pr);
      ren.render(sc, cm);
      out.getContext('2d').drawImage(canvas, 0, H - px, px, px, 0, 0, px, px);
      ren.setViewport(0, 0, W / pr, H / pr);
      if (!held) drawScene(last);
      return out;
    },
    setWin, // 🌅 창밖 바꾸기 (꾸미기 미리보기 · 저장은 plazaHome) → Promise
    winOf: () => ({ id: win.id, deg: Math.round((win.yaw * 180) / Math.PI) }),
    setCar: (id) => setGarageCar(garage, id, carLk(id), ren), // 🚗 차고에 세운 차 바꾸기 (미리보기 · 저장은 plazaHome)
    lookGarage: (on) => { focus = on ? { x: garX - 0.6 * Math.cos(RY) + 1.2 * Math.sin(RY), z: garZ + 0.6 * Math.sin(RY) + 1.2 * Math.cos(RY), yaw: 0.42 + RY, pitch: 0.42, dist: 8.5 } : null; },
    zones: () => kit.zones.map((z) => z.name), // 방 이름 (deco 차례)
    zoneHere: () => { const r = kit.rooms.find((q) => st.x >= q.x0 && st.x <= q.x1 && st.z >= q.z0 && st.z <= q.z1); return r ? r.zone : 0; }, // 지금 서 있는 방
    debug: { sk, get npc() { return npc; }, get folk() { return folk; }, get store() { return store; }, get fleet() { return fleet; }, get autos() { return autos; }, get train() { return train; }, get party() { return party; }, get fight() { return fight; }, get pals() { return pals; }, get puck() { return puck; }, get me() { return me; }, get car() { return car; }, setCar: (id) => { setGarageCar(garage, id, carLk(id), ren); village?.setCar?.(id, carLk(id), ren); }, get trails() { return trails; }, goOut, setWin, get rules() { return rules; }, get cats() { return cats.debug(); }, catDo: (id, k) => cats.goNow(id, k), catGo: (id, g) => cats.setGoal(id, g), st, cam, camera, walkTo, door, get out() { return out; }, get village() { return village; }, kit, scene, deco, others, get sled() { return sled; }, get snow() { return snow; } },
  };
}
