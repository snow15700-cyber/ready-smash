// 광장 떠다니는 입자 2단계: 비·눈 새 모습 시안 (plaza.md 9장, 사용자 확정 11/29: 비 A+B+C · 눈 G+H)
// 기본으로 켬 (사용자 확정 11/29 '좋아'). ?wx2=0 이면 예전 비·눈(plazaSky.js precip)
//  비 A 귀여운 짧은 빗방울: 길쭉한 선 대신 짧고 조금 굵은 하얀 물방울 그림(가까울수록 크게), 속도 조금씩 다르게, 바람에 살짝 흐름
//  비 B 땅에 튀는 물방울 + 동그란 파문: 카메라가 보는 돌바닥에 잠깐 생겼다 사라짐 (그리기 2번)
//  비 C 젖은 바닥: 바닥이 살짝 진하고 하늘빛을 띰(재질 계산, plazaLook.js addGroundAO) + 물웅덩이 그림(하늘빛, 밤엔 가로등 빛이 비침, 그리기 1번)
//  눈 G 크기가 다른 눈송이: 작은 눈 + 가까이 크고 흐릿한 눈 2겹, 하나하나 빙글빙글 흔들리며 내림
//  눈 H 위를 향한 면(지붕·나뭇잎·벤치 윗면)에 눈이 쌓임 (재질 계산, plazaLook.js addGroundAO)
// 노트북 생각: 알갱이 수는 예전과 같게(비 1400 · 눈 1800), 큰 판으로 화면을 덮지 않음, 진짜 반사는 안 씀(그림으로 흉내)
import * as THREE from 'three';
import { pxRatio } from './plazaLook.js';
import { canvasTex, dotTex, seeded } from './arena-kit.js';
import { ARMS, BF_DOCK, CLIFF, FOUNTAIN, PIER, heightAt } from './campusLayout.js';
import { ISLE } from './games/island/flag.js';
import { shoreAt } from './games/island/ground.js';
import { seaHeight } from './games/fishing/world.js';

export const WX2 = new URLSearchParams(location.search).get('wx2') !== '0'; // 기본으로 켬 (사용자 확정 11/29), ?wx2=0 이면 예전 비·눈
// 재질 계산(plazaLook.js addGroundAO)이 같이 쓰는 값: 지붕 위 눈 0~1 · 젖은 바닥 0~1 · 젖은 바닥에 비치는 하늘색
// west = 🏔️ 겨울 마을 쪽 섬 서쪽 끝에 늘 조금 쌓인 눈 (village.md 27장, plazaSky.js가 켬)
export const WXU = { snowTop: { value: 0 }, west: { value: 0 }, wet: { value: 0 }, wetCol: { value: new THREE.Color('#9fb4d0') } };

const FLOOR = ISLE ? { x0: FOUNTAIN[0] - 9, x1: FOUNTAIN[0] + 9, z0: FOUNTAIN[1] - 9, z1: FOUNTAIN[1] + 9 } : { x0: -22, x1: 22, z0: -10, z1: 33 }; // 광장 돌바닥 (campusBuild.js floor)
const onFloor = (x, z) => x > FLOOR.x0 && x < FLOOR.x1 && z > FLOOR.z0 && z < FLOOR.z1 && Math.hypot(x - FOUNTAIN[0], z - FOUNTAIN[1]) > 5.2; // 분수 물 빼고
// 3단계(선착장·항구): 파문이 생기는 땅 높이 — 광장 돌바닥 0 · 선착장·항구 바닥 PIER.y. 아니면 null(바다·풀밭)
const inR = (R, x, z) => x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1;
const groundY = (x, z) => (onFloor(x, z) ? 0 : inR(PIER, x, z) || ARMS.some((A) => inR(A, x, z)) || BF_DOCK.some((D) => inR(D, x, z)) ? PIER.y : ISLE && shoreAt(x, z).d > 1 ? heightAt(x, z) : null);
// 바다 (절벽 남쪽 · 섬 동쪽 끝 바깥, 선착장 판 빼고) — 파문만, 물결 높이를 따라 오르내림 (11/29 사용자 요청)
const onSea = (x, z) => (ISLE ? shoreAt(x, z).d < 0 : z > CLIFF.face + 0.3 || x > 34.5) && groundY(x, z) == null;

// ── 그림
let DROP = null, RING = null, PUDDLE = null, SOFT = null;
const dropTex = () => (DROP ||= canvasTex(64, 64, (g) => {
  // 짧고 통통한 물방울 (위는 옅고 아래가 진함)
  const gr = g.createLinearGradient(0, 10, 0, 54);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = gr; g.beginPath(); g.roundRect(28, 10, 8, 44, 4); g.fill();
}));
const ringTex = () => (RING ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 18, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}));
const puddleTex = () => (PUDDLE ||= canvasTex(128, 128, (g) => {
  // 둥글둥글한 웅덩이 모양 (타원 몇 개 겹침, 가장자리 부드럽게) + 한쪽에 하늘 반짝임
  const r = seeded(7);
  g.filter = 'blur(5px)';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(40 + r() * 48, 44 + r() * 40, 18 + r() * 16, 12 + r() * 12, r() * 3, 0, 7); g.fill(); }
  g.filter = 'none';
  g.globalCompositeOperation = 'source-atop';
  const hl = g.createLinearGradient(20, 30, 100, 100);
  hl.addColorStop(0, 'rgba(255,255,255,1)'); hl.addColorStop(0.35, 'rgba(225,235,245,0.9)'); hl.addColorStop(1, 'rgba(200,215,235,0.8)');
  g.fillStyle = hl; g.fillRect(0, 0, 128, 128);
}));
const softTex = () => (SOFT ||= canvasTex(32, 32, (g) => {
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
}));

// 카메라 둘레 상자에 감싸 돌리기 (예전 precip와 같은 방식)
const wrap = (v, c, B) => (((v - c) % (2 * B)) + 3 * B) % (2 * B) - B + c;

function pointsObj(n, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const o = new THREE.Points(g, mat);
  o.frustumCulled = false; o.visible = false; o.userData.noFocus = true;
  return o;
}

// ───── 비 (A 빗방울 · B 파문·튀김 · C 웅덩이) ─────
export function createRain2(plaza) {
  const rnd = seeded(31), N = 1400, B = 14, H = 14;
  const root = new THREE.Group(); root.name = 'rain2';
  // A 빗방울
  const base = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) base.set([(rnd() - 0.5) * 2 * B, rnd() * H, (rnd() - 0.5) * 2 * B, 0.8 + rnd() * 0.4], i * 4);
  const drops = pointsObj(N, new THREE.PointsMaterial({ size: 0.42, sizeAttenuation: true, map: dropTex(), color: '#e4eeff', transparent: true, opacity: 0.6, depthWrite: false }));
  // B 파문 (납작한 고리, 더하기 섞기, 점점 커지며 사라짐) + 튀는 물방울 (파문마다 3개)
  const NR = 100, LIFE = 0.75; // 바다까지 넉넉히 (그리기는 그대로 1번)
  const ringGeo = new THREE.PlaneGeometry(1, 1); ringGeo.rotateX(-Math.PI / 2);
  const rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex(), color: '#dfeaff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), NR);
  rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NR * 3), 3);
  rings.frustumCulled = false; rings.userData.noFocus = true; rings.renderOrder = 4;
  const rp = new Float32Array(NR * 3), rph = new Float32Array(NR), rcyc = new Int32Array(NR).fill(-1), rsea = new Uint8Array(NR);
  for (let i = 0; i < NR; i++) rph[i] = rnd();
  const splash = pointsObj(NR * 3, new THREE.PointsMaterial({ size: 2.5 * pxRatio(), sizeAttenuation: false, map: dotTex(), color: '#eef4ff', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  // C 물웅덩이: 돌바닥 위 정해진 자리 (모든 PC 같게) — 가로등 옆에도 몇 개 (밤에 불빛이 비치게)
  const spots = [];
  if (!ISLE) for (const [x, z] of [[-20.6, 7], [20.6, 7], [20.4, 19], [-20.4, -5], [20.5, 30]]) spots.push([x, z, 1.3]);
  const pr = seeded(48);
  for (let k = 0; spots.length < 30 && k < 400; k++) {
    const x = FLOOR.x0 + 1 + pr() * (FLOOR.x1 - FLOOR.x0 - 2), z = FLOOR.z0 + 1 + pr() * (FLOOR.z1 - FLOOR.z0 - 2);
    if (!onFloor(x, z) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue;
    spots.push([x, z, 0.8 + pr() * 1.1]);
  }
  for (const [x, z, sz] of [[6, 43.6, 1.1], [15, 44.8, 0.9], [-4, 51, 0.8], [26, 53, 0.9]]) spots.push([x, z, sz, PIER.y]); // 선착장 판 위 (3단계)
  const pGeo = new THREE.PlaneGeometry(1, 1); pGeo.rotateX(-Math.PI / 2);
  const puddles = new THREE.InstancedMesh(pGeo, new THREE.MeshBasicMaterial({ map: puddleTex(), transparent: true, opacity: 0, depthWrite: false, fog: true }), spots.length);
  puddles.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(spots.length * 3), 3);
  puddles.frustumCulled = false; puddles.userData.noFocus = true; puddles.renderOrder = 3; puddles.visible = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  let lampOf = null; // 웅덩이마다 가장 가까운 가로등까지의 가까움 0~1
  spots.forEach(([x, z, s, y = 0], i) => {
    q.setFromAxisAngle(sv.set(0, 1, 0), pr() * 6.28);
    m4.compose(pv.set(x, y + 0.04, z), q, sv.set(s * 2.2, 1, s * 1.5)); puddles.setMatrixAt(i, m4);
  });
  root.add(puddles, rings, drops, splash);
  const fwd = new THREE.Vector3(), lampC = new THREE.Color('#ffcf84'), c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), nv = new THREE.Vector3();
  let fallen = 0;

  return {
    root,
    // amount: 비 0~1, wet: 젖은 정도 0~1, sky: 웅덩이에 비치는 하늘색, glowK: 불빛 정도
    // gy: 카메라가 보는 곳의 땅 높이(광장 0 · 선착장 쪽은 바다 높이) — 빗방울이 그 아래까지 떨어짐 (3단계)
    update(t, dt, cam, amount, wet, sky, glowK, gy = 0) {
      const on = amount > 0.02;
      drops.visible = splash.visible = rings.visible = on;
      puddles.visible = wet > 0.02;
      // C 웅덩이
      if (puddles.visible) {
        if (!lampOf) {
          const lamps = (plaza.lamps || []).map((h) => h.getWorldPosition(new THREE.Vector3()));
          if (lamps.length) lampOf = spots.map(([x, z]) => Math.max(0, ...lamps.map((l) => 1 - Math.hypot(l.x - x, l.z - z) / 5)));
        }
        puddles.material.color.copy(sky);
        puddles.material.opacity = 0.7 * wet;
        spots.forEach((_, i) => { c.setRGB(1, 1, 1).lerp(lampC, Math.min(1, (lampOf?.[i] || 0) * glowK * 1.6)).multiplyScalar(1 + (lampOf?.[i] || 0) * glowK * 4); puddles.setColorAt(i, c); });
        puddles.instanceColor.needsUpdate = true;
      }
      if (!on) return;
      const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      // A 빗방울 (카메라 2.2m 안은 숨김 — 가까이서 너무 커지지 않게)
      drops.material.opacity = 0.6 * Math.min(1, amount);
      fallen += dt;
      const shown = Math.floor(N * Math.min(1, amount));
      const a = drops.geometry.attributes.position.array;
      for (let i = 0; i < N; i++) {
        const sp = base[i * 4 + 3];
        let x = wrap(base[i * 4] + fallen * 0.9 * sp, cx, B), z = wrap(base[i * 4 + 2], cz, B);
        let y = gy + (((base[i * 4 + 1] - fallen * 9.5 * sp) % H) + H) % H;
        if (i >= shown || (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < 4.8) y = -50;
        a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
      }
      drops.geometry.attributes.position.needsUpdate = true;
      // B 파문·튀김: 카메라 앞 7m 둘레 9m 안의 돌바닥에
      cam.getWorldDirection(fwd);
      const fx = cx + fwd.x * 7, fz = cz + fwd.z * 7;
      const sa = splash.geometry.attributes.position.array;
      for (let i = 0; i < NR; i++) {
        const life = t / LIFE + rph[i], cyc = Math.floor(life), age = life - cyc;
        if (cyc !== rcyc[i]) {
          rcyc[i] = cyc;
          const r = Math.sqrt(Math.random()) * 9, an = Math.random() * 6.28;
          const x = fx + Math.cos(an) * r, z = fz + Math.sin(an) * r;
          const g = groundY(x, z), sea = g == null && onSea(x, z);
          rsea[i] = sea ? 1 : 0;
          rp.set([x, (g != null || sea) && Math.random() < amount ? (g ?? 0) + 0.05 : -50, z], i * 3);
        }
        const x = rp[i * 3], z = rp[i * 3 + 2];
        let y = rp[i * 3 + 1];
        if (rsea[i] && y > -40) y = seaHeight(x, z, t) + 0.06; // 바다: 물결 위에 (튀는 물방울은 없음 — 물 위에선 동그랗게 퍼지기만)
        const s = rsea[i] ? 0.1 + age * 0.6 : 0.06 + age * 0.4; // 바다 파문은 조금 크게
        if (rsea[i] && y > -40) {
          // 바다 파문은 물결 기울기에 맞춰 눕힘 (평평하면 물결에 반쯤 묻혀 'C'처럼 보임)
          const hx = seaHeight(x + 0.3, z, t) - seaHeight(x - 0.3, z, t), hz = seaHeight(x, z + 0.3, t) - seaHeight(x, z - 0.3, t);
          q.setFromUnitVectors(UP, nv.set(-hx / 0.6, 1, -hz / 0.6).normalize());
          m4.compose(pv.set(x, y, z), q, sv.set(s, 1, s));
        } else m4.makeScale(s, 1, s).setPosition(x, y, z);
        rings.setMatrixAt(i, m4);
        const k = Math.pow(1 - age, 2) * 0.5;
        rings.setColorAt(i, c.setRGB(k, k, k));
        // 튀는 물방울: 처음 0.3 동안 작은 포물선
        const sk = age / 0.3;
        for (let j = 0; j < 3; j++) {
          const an = (j / 3) * 6.28 + rph[i] * 6.28, d = 0.05 + sk * 0.12;
          const hy = sk < 1 && !rsea[i] ? y + 0.02 + sk * (1 - sk) * 0.5 : -50;
          sa.set([x + Math.cos(an) * d, hy, z + Math.sin(an) * d], (i * 3 + j) * 3);
        }
      }
      rings.instanceMatrix.needsUpdate = true; rings.instanceColor.needsUpdate = true;
      splash.geometry.attributes.position.needsUpdate = true;
      splash.material.opacity = 0.8 * Math.min(1, amount);
    },
  };
}

// ───── 눈 (G 크기가 다른 눈송이 2겹) ─────
export function createSnow2() {
  const rnd = seeded(41), B = 14, H = 14;
  const root = new THREE.Group(); root.name = 'snow2';
  const layers = [
    // 작은 눈 (많이, 또렷하게)
    { n: 1550, size: 0.13, tex: dotTex(), op: 0.95, near: 1 },
    // 큰 눈송이 (적게, 흐릿하게 — 가까이 오면 크고 부드럽게 보임)
    { n: 250, size: 0.3, tex: softTex(), op: 0.75, near: 1.6 },
  ].map((L) => {
    const base = new Float32Array(L.n * 6);
    // x · y · z · 떨어지는 빠르기 · 빙글 반지름 · 빙글 빠르기
    for (let i = 0; i < L.n; i++) base.set([(rnd() - 0.5) * 2 * B, rnd() * H, (rnd() - 0.5) * 2 * B, 0.6 + rnd() * 0.7, 0.15 + rnd() * 0.45, (0.6 + rnd() * 1.2) * (rnd() < 0.5 ? -1 : 1)], i * 6);
    const o = pointsObj(L.n, new THREE.PointsMaterial({ size: L.size, sizeAttenuation: true, map: L.tex, color: '#ffffff', transparent: true, opacity: L.op, depthWrite: false }));
    root.add(o);
    return { ...L, base, o };
  });
  let fallen = 0;
  return {
    root,
    update(t, dt, cam, amount, gy = 0) {
      const on = amount > 0.02;
      fallen += dt;
      const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      for (const L of layers) {
        L.o.visible = on;
        if (!on) continue;
        L.o.material.opacity = L.op * Math.min(1, amount);
        const a = L.o.geometry.attributes.position.array, b = L.base, shown = Math.floor(L.n * Math.min(1, amount));
        for (let i = 0; i < L.n; i++) {
          const k = i * 6, an = t * b[k + 5] + i, r = b[k + 4];
          // 빙글빙글 내려옴 (바람에 조금 흐름)
          let x = wrap(b[k] + Math.cos(an) * r + fallen * 0.25, cx, B), z = wrap(b[k + 2] + Math.sin(an) * r * 0.8, cz, B);
          let y = gy + (((b[k + 1] - fallen * b[k + 3]) % H) + H) % H;
          if (i >= shown || (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < L.near * L.near) y = -50;
          a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
        }
        L.o.geometry.attributes.position.needsUpdate = true;
      }
    },
  };
}
