// ☕ 푸드트럭 연말 메뉴 스킨 & 모닥불 쉼터 (docs/dev/xmas.md 3단계)
// - 푸드트럭 메뉴 표시 이름·카드 그림만 연말 한정 스킨으로 교체 (서버 코인·버프 규칙 rules.js는 100% 동일!)
// - 트리 남동쪽 여유 공간(9.5, 6.8)에 따뜻한 모닥불 + 둘러앉는 벤치 2개 배치 (plazaProps.js SEATS 앉기 연동)
// - 노트북 저사양: PointLight 0개 · 돌/장작 InstancedMesh · userData.glow + 바닥 빛 웅덩이 · castShadow = false
import * as THREE from 'three';
import { canvasTex, seeded } from '../arena-kit.js';

// ── 1) ☕ 푸드트럭 연말 메뉴 스킨 (rules.js ID 그대로: coffee · ade · bungeo · hotdog) ──
export const XMAS_FOOD = {
  coffee: { name: '핫초코', emo: '☕', col: '#6D2323' },
  ade: { name: '따뜻한 우유', emo: '🥛', col: '#d4b886' },
  bungeo: { name: '군고구마', emo: '🍠', col: '#8a3d52' },
  hotdog: { name: '진저브레드', emo: '🍪', col: '#b5672c' },
};

// 연말 메뉴 2D 일러스트 (models.js drawFood와 같은 좌표계: cx, cy 중심, s = 칸 크기)
export function drawXmasFood(x, id, cx, cy, s) {
  if (!XMAS_FOOD[id]) return false;
  x.save();
  x.translate(cx, cy);
  x.scale(s / 100, s / 100);
  x.lineJoin = x.lineCap = 'round';
  const line = (w = 4) => { x.strokeStyle = '#3a241c'; x.lineWidth = w; };

  if (id === 'coffee') {
    // ☕ 핫초코: 딥 버건디 머그컵 + 크림 휘핑 + 마시멜로 2개 + 김
    x.strokeStyle = '#547792'; x.lineWidth = 8;
    x.beginPath(); x.arc(24, 6, 14, -Math.PI * 0.45, Math.PI * 0.45); x.stroke();
    line(3.5); x.beginPath(); x.arc(24, 6, 17, -Math.PI * 0.45, Math.PI * 0.45); x.stroke();
    x.fillStyle = '#94B4C1';
    x.beginPath(); x.roundRect(-28, -16, 52, 52, [6, 6, 16, 16]); x.fill(); line(); x.stroke();
    // 샴페인 크림 띠 + 눈꽃 점
    x.fillStyle = '#EAE0CF'; x.fillRect(-26, 4, 48, 12);
    x.fillStyle = '#547792';
    for (const dx of [-14, -2, 10]) { x.beginPath(); x.arc(dx, 10, 3, 0, Math.PI * 2); x.fill(); }
    // 코코아 윗면 + 하얀 휘핑 + 미니 마시멜로
    x.fillStyle = '#5a2e1a'; x.beginPath(); x.ellipse(-2, -16, 24, 8, 0, 0, Math.PI * 2); x.fill(); line(3); x.stroke();
    x.fillStyle = '#fff9f0';
    x.beginPath(); x.arc(-10, -21, 9, 0, Math.PI * 2); x.arc(2, -24, 10, 0, Math.PI * 2); x.arc(12, -20, 8, 0, Math.PI * 2); x.fill();
    line(3); x.beginPath(); x.arc(2, -24, 10, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
    x.fillStyle = '#ffe5ec'; x.beginPath(); x.roundRect(-14, -28, 10, 8, 3); x.fill(); line(2.5); x.stroke();
    // 따뜻한 김
    x.strokeStyle = 'rgba(234,224,207,.9)'; x.lineWidth = 3.5;
    for (const dx of [-10, 6]) { x.beginPath(); x.moveTo(dx, -38); x.bezierCurveTo(dx - 6, -46, dx + 6, -50, dx, -58); x.stroke(); }
  } else if (id === 'ade') {
    // 🥛 따뜻한 우유: 크림색 둥근 잔 + 보송한 우유 거품 + 시나몬 스틱 + 김
    x.strokeStyle = '#EAE0CF'; x.lineWidth = 8;
    x.beginPath(); x.arc(24, 8, 13, -Math.PI * 0.45, Math.PI * 0.45); x.stroke();
    line(3.5); x.beginPath(); x.arc(24, 8, 16, -Math.PI * 0.45, Math.PI * 0.45); x.stroke();
    x.fillStyle = '#EAE0CF';
    x.beginPath(); x.roundRect(-27, -14, 50, 50, [6, 6, 18, 18]); x.fill(); line(); x.stroke();
    x.fillStyle = '#0C2C55'; x.fillRect(-25, 8, 46, 10);
    // 시나몬 스틱
    x.fillStyle = '#8b4e27';
    x.save(); x.translate(10, -24); x.rotate(0.35);
    x.beginPath(); x.roundRect(-4, -18, 8, 28, 3); x.fill(); line(3); x.stroke();
    x.restore();
    // 우유 거품
    x.fillStyle = '#fffdf8';
    x.beginPath(); x.ellipse(-2, -14, 24, 10, 0, 0, Math.PI * 2); x.fill(); line(3); x.stroke();
    x.fillStyle = '#d4a359'; x.beginPath(); x.arc(-6, -15, 3, 0, Math.PI * 2); x.arc(4, -13, 2.5, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(210,220,235,.9)'; x.lineWidth = 3.5;
    for (const dx of [-12, 2]) { x.beginPath(); x.moveTo(dx, -32); x.bezierCurveTo(dx - 6, -40, dx + 6, -46, dx, -54); x.stroke(); }
  } else if (id === 'bungeo') {
    // 🍠 군고구마: 보라빛 껍질이 반 갈라져 노릇한 속살 + 김
    x.rotate(-0.22);
    // 왼쪽 껍질
    x.fillStyle = '#7e2f4b';
    x.beginPath(); x.ellipse(-18, 6, 26, 18, -0.15, 0, Math.PI * 2); x.fill(); line(); x.stroke();
    // 오른쪽 껍질
    x.fillStyle = '#8f3856';
    x.beginPath(); x.ellipse(18, 8, 26, 18, 0.18, 0, Math.PI * 2); x.fill(); line(); x.stroke();
    // 갈라진 노란 속살
    x.fillStyle = '#f6c744';
    x.beginPath(); x.ellipse(0, 4, 17, 20, 0, 0, Math.PI * 2); x.fill(); line(3.5); x.stroke();
    x.fillStyle = '#ffe585';
    x.beginPath(); x.ellipse(-2, 1, 9, 12, 0, 0, Math.PI * 2); x.fill();
    // 김
    x.rotate(0.22);
    x.strokeStyle = 'rgba(234,224,207,.92)'; x.lineWidth = 3.5;
    for (const dx of [-10, 4, 16]) { x.beginPath(); x.moveTo(dx, -22); x.bezierCurveTo(dx - 5, -32, dx + 5, -38, dx, -48); x.stroke(); }
  } else if (id === 'hotdog') {
    // 🍪 진저브레드 쿠키: 귀여운 생강빵 사람 + 하얀 아이싱 + 리본
    x.fillStyle = '#b96d32';
    // 팔·다리
    x.beginPath(); x.roundRect(-34, -8, 68, 16, 8); x.fill(); line(3.5); x.stroke();
    x.beginPath(); x.roundRect(-20, 14, 15, 28, 7); x.fill(); x.stroke();
    x.beginPath(); x.roundRect(5, 14, 15, 28, 7); x.fill(); x.stroke();
    // 몸통 + 머리
    x.beginPath(); x.roundRect(-18, -10, 36, 34, 12); x.fill(); x.stroke();
    x.beginPath(); x.arc(0, -25, 18, 0, Math.PI * 2); x.fill(); x.stroke();
    // 눈·웃는 입·단추 (아이싱)
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(-6, -28, 2.8, 0, Math.PI * 2); x.arc(6, -28, 2.8, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 3;
    x.beginPath(); x.arc(0, -22, 6, 0.2, Math.PI - 0.2); x.stroke();
    // 빨간 리본 & 초록 단추
    x.fillStyle = '#94B4C1';
    x.beginPath(); x.moveTo(0, -8); x.lineTo(-9, -13); x.lineTo(-9, -3); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(0, -8); x.lineTo(9, -13); x.lineTo(9, -3); x.closePath(); x.fill();
    x.fillStyle = '#0C2C55';
    x.beginPath(); x.arc(0, 3, 3.8, 0, Math.PI * 2); x.arc(0, 14, 3.8, 0, Math.PI * 2); x.fill();
  }
  x.restore();
  return true;
}

// ── 2) 🔥 모닥불 쉼터 배치 (트리 남동쪽 여유 공간, 길/게시판/탁구대/트럭과 겹침 없음) ──
export const CAMPFIRE = { x: 9.5, z: 6.8 };
const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z)); // 캐릭터 앞 = -z

// 모닥불 북서·북동쪽에 마주 보고 둘러앉는 벤치 2개 (남쪽 카메라에서 불꽃과 앉은 얼굴이 다 잘 보임)
export const CAMPFIRE_BENCHES = [
  { x: 7.95, z: 5.25, group: 'xcamp0' },
  { x: 11.05, z: 5.25, group: 'xcamp1' },
].map((b) => {
  const yaw = yawTo(b.x, b.z, CAMPFIRE.x, CAMPFIRE.z);
  return { ...b, yaw };
});

// plazaProps.js SEATS 끝에 덧붙일 4자리 (2벤치 × 2자리, 기존 좌석 번호 0..19 그대로 보존!)
export const CAMPFIRE_SEATS = (() => {
  const out = [];
  const BENCH_Y = 0.52;
  for (const b of CAMPFIRE_BENCHES) {
    // 벤치의 +z가 등받이, -z가 앞(모닥불 쪽) — 캐릭터 앞도 -z이므로 yaw 그대로!
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    for (const lx of [-0.42, 0.42]) {
      const x = b.x + lx * c;
      const z = b.z - lx * s;
      // 걸어가는 곳: 벤치 앞쪽(모닥불과 벤치 사이)
      const sx = x - 0.62 * s;
      const sz = z - 0.62 * c;
      out.push({ x, z, y: BENCH_Y, yaw: b.yaw, stand: [sx, sz], group: b.group });
    }
  }
  return out;
})();

// arena-plaza.js PLAZA.blocks에 추가할 충돌 (모닥불 원 1개 + 벤치 2개)
export const CAMPFIRE_BLOCKS = [
  { x: CAMPFIRE.x, z: CAMPFIRE.z, r: 1.05 },
  ...CAMPFIRE_BENCHES.map((b) => ({ x: b.x, z: b.z, r: 0.72 })),
];

let FIRE_GLOW_TEX = null;
const fireGlowTex = () => (FIRE_GLOW_TEX ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,190,95,0.92)');
  gr.addColorStop(0.45, 'rgba(255,120,45,0.42)');
  gr.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
}));

function buildCozyBench() {
  const g = new THREE.Group();
  const woodDark = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
  const woodSeat = new THREE.MeshLambertMaterial({ color: 0x9b6638 });
  const plaid = new THREE.MeshLambertMaterial({ color: 0x547792 });
  const cream = new THREE.MeshLambertMaterial({ color: 0xEAE0CF });

  // 다리 2개
  for (const sx of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.46), woodDark);
    leg.position.set(sx, 0.22, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  // 좌판 (높이 0.52m 맞춤)
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.54), woodSeat);
  seat.position.set(0, 0.48, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);
  // 따뜻한 겨울 방석 2개 (딥 버건디 + 샴페인 크림 테두리)
  for (const lx of [-0.42, 0.42]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.045, 0.42), plaid);
    pad.position.set(lx, 0.535, -0.01);
    pad.castShadow = false;
    pad.userData.noCast = true;
    g.add(pad);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.018, 0.44), cream);
    trim.position.set(lx, 0.522, -0.01);
    trim.castShadow = false;
    trim.userData.noCast = true;
    g.add(trim);
  }
  // 등받이 (+z 쪽)
  for (const sx of [-0.68, 0.68]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), woodDark);
    post.position.set(sx, 0.72, 0.23);
    post.castShadow = false;
    post.userData.noCast = true;
    g.add(post);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.07), woodSeat);
  back.position.set(0, 0.80, 0.24);
  back.rotation.x = -0.1;
  back.castShadow = false;
  back.userData.noCast = true;
  g.add(back);
  return g;
}

// ── 🔥 불꽃 모양들 (모닥불 재디자인 12/13) ──
// 예전 원뿔 불꽃 (?fire=old, 비교용)
function buildOldFire(fire, rnd, flick) {
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.76, 14), new THREE.MeshLambertMaterial({ color: 0x2d2724 }));
  ash.rotation.x = -Math.PI / 2; ash.position.y = 0.024; fire.add(ash);
  const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.18, 0), new THREE.MeshLambertMaterial({ color: 0x7d7a74, flatShading: true }), 10);
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pos.set(Math.cos(a) * 0.78, 0.11, Math.sin(a) * 0.78); eul.set(rnd() * 2, rnd() * 6, rnd() * 2); q.setFromEuler(eul);
    scl.set(1.0 + rnd() * 0.3, 0.65 + rnd() * 0.2, 0.9 + rnd() * 0.3); stones.setMatrixAt(i, m4.compose(pos, q, scl));
  }
  fire.add(stones);
  const defs = [[0.34, 0.92, 0.56, 0xff5a22, 0xff4510, [0.85, 2.0]], [0.24, 0.74, 0.52, 0xff9b28, 0xff8c1a, [1.0, 2.2]], [0.14, 0.5, 0.44, 0xffe494, 0xffd25a, [1.1, 2.4]]];
  defs.forEach(([r, h, y, col, em, glow], i) => {
    const mat = new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: glow[0], flatShading: true });
    mat.userData.glow = glow;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mat);
    m.position.y = y; m.rotation.y = i * 0.9; m.userData.noCast = true; fire.add(m);
    flick.push((t) => { const s = 1 + Math.sin(t * 7.2 + i * 1.9) * 0.1 + Math.cos(t * 11.4 + i * 2.5) * 0.06; m.scale.set(1 - (s - 1) * 0.35, s, 1 - (s - 1) * 0.35); m.position.y = y + (s - 1) * 0.25; });
  });
}

// 물방울을 뒤집은 불꽃 혀 하나 (아래 통통, 위로 뾰족)
function tongueGeo() {
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14, r = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.08) * 0.92), 0.9) * Math.pow(1 - u, 0.75) * 0.5;
    pts.push(new THREE.Vector2(Math.max(0.0005, r), u));
  }
  return new THREE.LatheGeometry(pts, 8);
}

// A안 🔥 만화풍 불꽃 혀: 빨강(바깥 5) · 주황(가운데 4) · 노랑(속 3) — 층마다 InstancedMesh 1번, 혀마다 따로 일렁임
function buildToonFlame(fire, rnd, flick) {
  const geo = tongueGeo();
  const layers = [
    { n: 5, col: 0xff4a1c, em: 0xff3a10, glow: [0.8, 0.95], R: 0.17, w: 0.42, h: [0.8, 1.2] },
    { n: 4, col: 0xff9a2a, em: 0xff8418, glow: [0.9, 1.0], R: 0.09, w: 0.31, h: [0.68, 1.0] },
    { n: 3, col: 0xffe27a, em: 0xffd04a, glow: [1.0, 1.1], R: 0.04, w: 0.2, h: [0.45, 0.65] },
  ];
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  layers.forEach((L, li) => {
    const mat = new THREE.MeshLambertMaterial({ color: L.col, emissive: L.em, emissiveIntensity: L.glow[0], flatShading: true });
    mat.userData.glow = L.glow;
    const im = new THREE.InstancedMesh(geo, mat, L.n);
    im.castShadow = false; im.receiveShadow = false; im.userData.noCast = true;
    im.frustumCulled = false; // 혀가 늘었다 줄었다 해서 경계가 바뀜 (작은 물건이라 그냥 늘 그림)
    const T = Array.from({ length: L.n }, (_, i) => ({ a: (i / L.n) * Math.PI * 2 + li * 0.7, h: L.h[0] + rnd() * (L.h[1] - L.h[0]), ph: rnd() * 6.28, sp: 0.8 + rnd() * 0.5 }));
    fire.add(im);
    flick.push((t) => {
      T.forEach((d, i) => {
        const k = Math.sin(t * 7.3 * d.sp + d.ph) * 0.12 + Math.sin(t * 12.1 * d.sp + d.ph * 1.7) * 0.07;
        pos.set(Math.cos(d.a) * L.R, 0.12, Math.sin(d.a) * L.R);
        eul.set(Math.sin(t * 4.1 + d.ph) * 0.12 + Math.sin(d.a) * 0.18 * (L.R > 0.05 ? 1 : 0), d.a, -Math.cos(d.a) * 0.18 * (L.R > 0.05 ? 1 : 0) + Math.cos(t * 3.7 + d.ph) * 0.1);
        q.setFromEuler(eul);
        scl.set(L.w * (1 - k * 0.4), d.h * (1 + k), L.w * (1 - k * 0.4));
        im.setMatrixAt(i, m4.compose(pos, q, scl));
      });
      im.instanceMatrix.needsUpdate = true;
    });
  });
}

// B안 🌫️ 부드럽게 일렁이는 빛 불꽃: 카메라를 보는 판 1장에 노이즈로 불꽃 모양을 그림 (더하기 빛, 1번 그리기)
function buildSoftFlame(fire, flick) {
  const U = { uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, toneMapped: false, // 보통 섞기: 낮에도 또렷하게
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uT; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * n(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec2 uv = vUv; float y = uv.y;
        float x = (uv.x - 0.5) * 2.0;
        float nz = fbm(vec2(uv.x * 3.0, y * 2.6 - uT * 1.9));
        float w = mix(0.95, 0.06, pow(y, 0.85)) * (0.75 + nz * 0.55);   // 위로 갈수록 가늘게, 노이즈로 일렁
        x += (nz - 0.5) * 0.55 * y;                                      // 위쪽은 옆으로 흔들
        float body = smoothstep(w, w * 0.45, abs(x)) * smoothstep(1.0, 0.55, y + (nz - 0.5) * 0.35) * smoothstep(0.0, 0.08, y);
        float core = smoothstep(w * 0.55, 0.0, abs(x)) * smoothstep(0.62, 0.1, y);
        vec3 col = mix(vec3(1.0, 0.22, 0.05), vec3(1.0, 0.62, 0.12), body);
        col = mix(col, vec3(1.0, 0.95, 0.65), core * 0.9);
        float a = body * (0.85 + core * 0.3);
        gl_FragColor = vec4(col, min(1.0, a * 1.15));
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.65), mat);
  quad.position.y = 0.86;
  quad.userData.noCast = true; quad.userData.noFocus = true;
  quad.frustumCulled = false;
  // 카메라 쪽으로 돌기 (세로축만)
  quad.onBeforeRender = (r, sc, cam) => {
    const wp = quad.parent.localToWorld(new THREE.Vector3(0, quad.position.y, 0));
    quad.rotation.y = Math.atan2(cam.position.x - wp.x, cam.position.z - wp.z) - (quad.parent.rotation?.y || 0);
    quad.updateMatrix(); quad.matrixWorld.multiplyMatrices(quad.parent.matrixWorld, quad.matrix);
    quad.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, quad.matrixWorld);
    quad.normalMatrix.getNormalMatrix(quad.modelViewMatrix);
  };
  fire.add(quad);
  flick.push((t) => { U.uT.value = t % 1000; });
}

export function buildXmasCozy(anim) {
  const root = new THREE.Group();
  root.name = 'xmas-cozy';
  root.userData.noBake = true;

  const fire = new THREE.Group();
  fire.position.set(CAMPFIRE.x, 0, CAMPFIRE.z);
  root.add(fire);

  // 🔥 12/13 재디자인(사용자 요청, 시안 고르기 전): 공통 = 장작 원뿔 쌓기 + 빨갛게 빛나는 숯 바닥 + 고른 돌 테두리
  //    불꽃 = ?fire=a 만화풍 불꽃 혀(기본) | ?fire=b 부드럽게 일렁이는 빛 불꽃 | ?fire=old 예전 원뿔
  const FIRE_LOOK = new URLSearchParams(location.search).get('fire') || 'a';
  const rnd = seeded(122503);
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  const flick = []; // 프레임마다 부를 불꽃 움직임
  if (FIRE_LOOK === 'old') buildOldFire(fire, rnd, flick);
  else {
    // 1) 숯 바닥: 어두운 재 + 빨갛게 빛나는 숯 점 (밤엔 더 빛남)
    const coalTex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#000000'; g.fillRect(0, 0, w, h);
      const r = seeded(77);
      for (let i = 0; i < 160; i++) {
        const x = r() * w, y = r() * h, d = Math.hypot(x - w / 2, y - h / 2) / (w / 2);
        if (d > 0.95) continue;
        const k = Math.max(0, 1 - d * 0.9) * (0.4 + r() * 0.6);
        g.fillStyle = `rgba(255,${80 + Math.round(r() * 90)},20,${k})`;
        g.beginPath(); g.arc(x, y, 2 + r() * 5, 0, Math.PI * 2); g.fill();
      }
    });
    const bedM = new THREE.MeshLambertMaterial({ color: 0x2a2320, emissive: 0xffffff, emissiveMap: coalTex, emissiveIntensity: 0.6 });
    bedM.userData.glow = [0.6, 1.5];
    const bed = new THREE.Mesh(new THREE.CircleGeometry(0.72, 20), bedM);
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = 0.026;
    bed.receiveShadow = true;
    fire.add(bed);
    // 숯 덩어리 (가운데, 빛나는 주황)
    const coalM = new THREE.MeshLambertMaterial({ color: 0x3a1a10, emissive: 0xff5a1a, emissiveIntensity: 0.7, flatShading: true });
    coalM.userData.glow = [0.7, 1.6];
    const coals = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), coalM, 9);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2, r = 0.05 + rnd() * 0.26;
      pos.set(Math.cos(a) * r, 0.04, Math.sin(a) * r); eul.set(rnd() * 3, rnd() * 3, 0); q.setFromEuler(eul);
      scl.set(0.8 + rnd() * 0.6, 0.5 + rnd() * 0.3, 0.8 + rnd() * 0.6);
      coals.setMatrixAt(i, m4.compose(pos, q, scl));
    }
    coals.castShadow = false; coals.userData.noCast = true;
    fire.add(coals);

    // 2) 돌 테두리 12개: 둥글둥글, 색을 조금씩 다르게 (InstancedMesh 1번)
    const N_STONES = 12;
    // 밤엔 불빛을 받은 것처럼 주황빛 (실시간 조명 대신 발광, xmas.md 2장 규칙)
    const stoneM = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0xff6a20, emissiveIntensity: 0 });
    stoneM.userData.glow = [0.02, 0.09];
    const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.16, 1), stoneM, N_STONES);
    const sc = ['#9a958c', '#8a857d', '#a8a196', '#7e7a74', '#b3ab9c'], cT = new THREE.Color();
    for (let i = 0; i < N_STONES; i++) {
      const a = (i / N_STONES) * Math.PI * 2 + rnd() * 0.15;
      pos.set(Math.cos(a) * 0.8, 0.08, Math.sin(a) * 0.8);
      eul.set(rnd() * 2, a, rnd() * 0.6); q.setFromEuler(eul);
      scl.set(1.05 + rnd() * 0.3, 0.62 + rnd() * 0.18, 0.85 + rnd() * 0.25);
      stones.setMatrixAt(i, m4.compose(pos, q, scl));
      stones.setColorAt(i, cT.set(sc[i % sc.length]));
    }
    stones.castShadow = false; stones.receiveShadow = true; stones.userData.noCast = true;
    fire.add(stones);

    // 3) 장작: 원뿔처럼 기대 세운 6개 + 바닥에 눕힌 2개. 아래쪽은 그을려 검고, 끝은 밝은 나무 단면 (꼭짓점 색)
    const logM = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, emissive: 0xff6a20, emissiveIntensity: 0 });
    logM.userData.glow = [0.02, 0.12];
    const logGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.78, 7, 4);
    { const p = logGeo.attributes.position, col = new Float32Array(p.count * 3), bark = new THREE.Color('#87542f'), burnt = new THREE.Color('#1e1410'), cut = new THREE.Color('#d9a66b'), c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), cap = Math.abs(y) > 0.389 && Math.hypot(p.getX(i), p.getZ(i)) < 0.05;
        if (cap && y > 0) c.copy(cut); else c.copy(bark).lerp(burnt, Math.max(0, Math.min(1, (0.05 - y) / 0.3)));
        col.set([c.r, c.g, c.b], i * 3);
      }
      logGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    const logs = new THREE.InstancedMesh(logGeo, logM, 7);
    for (let i = 0; i < 5; i++) { // 기대 세운 장작: 밑동은 바깥, 윗끝은 가운데로 (그을린 쪽이 아래)
      const a = (i / 5) * Math.PI * 2 + 0.2, lean = 0.5;
      pos.set(Math.cos(a) * 0.25, 0.32, Math.sin(a) * 0.25);
      q.setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), lean); // 가운데 쪽으로 기울임
      scl.set(1, 1, 1);
      logs.setMatrixAt(i, m4.compose(pos, q, scl));
    }
    for (let i = 0; i < 2; i++) { // 바닥에 눕힌 장작 2개 (엇갈려)
      const a = i * 1.7 + 0.6;
      pos.set(Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12);
      eul.set(Math.PI / 2, 0, a + Math.PI / 2, 'YXZ'); q.setFromEuler(new THREE.Euler(0, -a, Math.PI / 2));
      scl.set(1.1, 1, 1.1);
      logs.setMatrixAt(5 + i, m4.compose(pos, q, scl));
    }
    logs.castShadow = false; logs.userData.noCast = true;
    fire.add(logs);

    if (FIRE_LOOK === 'b') buildSoftFlame(fire, flick);
    else buildToonFlame(fire, rnd, flick);
  }

  // 5) 떠오르는 불티 20개 (단일 Points)
  const N_EMBERS = 20;
  const emberBase = new Float32Array(N_EMBERS * 4);
  for (let i = 0; i < N_EMBERS; i++) {
    emberBase.set([rnd() * Math.PI * 2, 0.06 + rnd() * 0.24, 0.45 + rnd() * 0.5, rnd()], i * 4);
  }
  const emberPos = new Float32Array(N_EMBERS * 3);
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
    size: 0.1,
    sizeAttenuation: true,
    map: fireGlowTex(),
    color: 0xffcf70,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  embers.userData.noCast = true;
  embers.userData.noFocus = true;
  fire.add(embers);

  // 6) 따뜻한 바닥 빛 웅덩이 (PointLight 대신, 밤에 더 따뜻하게 빛남)
  const glowMat = new THREE.MeshBasicMaterial({
    map: fireGlowTex(),
    color: 0xffa84c,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), glowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.032;
  floorGlow.userData.noCast = true;
  floorGlow.userData.noFocus = true;
  fire.add(floorGlow);

  let nightAmt = 0;
  root.userData.nightFx = (night) => {
    nightAmt = night;
    glowMat.opacity = 0.18 + night * 0.52;
  };

  // 7) 둘러앉는 벤치 2개 배치
  for (const b of CAMPFIRE_BENCHES) {
    const bench = buildCozyBench();
    bench.position.set(b.x, 0, b.z);
    bench.rotation.y = b.yaw;
    root.add(bench);
  }

  // 불꽃 & 불티 애니메이션
  anim?.push((t) => {
    for (const f of flick) f(t);
    const pulse = 1 + Math.sin(t * 8.5) * 0.05;
    floorGlow.scale.setScalar(pulse);
    glowMat.opacity = (0.18 + nightAmt * 0.52) * (0.92 + Math.sin(t * 9.3) * 0.08);
    for (let i = 0; i < N_EMBERS; i++) {
      const k = (t * emberBase[i * 4 + 2] + emberBase[i * 4 + 3]) % 1;
      const a = emberBase[i * 4] + k * 2.4;
      const r = emberBase[i * 4 + 1] * (1 + k * 0.6);
      emberPos[i * 3] = Math.cos(a) * r;
      emberPos[i * 3 + 1] = 0.5 + k * 1.6;
      emberPos[i * 3 + 2] = Math.sin(a) * r;
    }
    emberGeo.attributes.position.needsUpdate = true;
  });

  return root;
}
